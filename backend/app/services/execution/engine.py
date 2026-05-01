"""Workflow execution engine.

Loads a workflow from the DB, validates the graph, and runs nodes in
topologically ordered levels. Within a level, agent nodes run concurrently via
a thread pool (each request is I/O-bound on the model API).

Each step is persisted to workflow_run_steps so the run inspector can show
input, prompt, output, raw response, model, duration, and token usage.
"""
import json
import re
import time
import traceback
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.agent import Agent
from app.models.provider import Provider
from app.models.run import WorkflowRun, WorkflowRunStep
from app.models.workflow import Workflow
from app.services.execution.graph import (
    GraphEdge,
    GraphNode,
    parents_map,
    topological_levels,
    validate_graph,
)
from app.services.execution.prompt import build_agent_prompt, merge_parent_outputs
from app.services.providers import (
    ModelGenerateInput,
    ModelMessage,
    build_provider_from_record,
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _try_parse_json(text: str) -> Any:
    """Best-effort JSON extraction. Falls back to raw text if parsing fails."""
    if not text:
        return text
    stripped = text.strip()
    # Strip ```json fences
    fenced = re.match(r"^```(?:json)?\s*(.*?)```\s*$", stripped, re.DOTALL)
    if fenced:
        stripped = fenced.group(1).strip()
    try:
        return json.loads(stripped)
    except (json.JSONDecodeError, ValueError):
        return text


class ExecutionEngine:
    def __init__(self, db: Session) -> None:
        self.db = db

    def run(self, workflow_id: str, input_value: Any) -> WorkflowRun:
        workflow = self.db.get(Workflow, workflow_id)
        if not workflow:
            raise ValueError(f"Workflow not found: {workflow_id}")

        graph_nodes = [
            GraphNode(
                key=n.node_key,
                type=n.type,
                label=n.label,
                agent_id=n.agent_id,
                config=n.config,
            )
            for n in workflow.nodes
        ]
        graph_edges = [
            GraphEdge(source=e.source_node_key, target=e.target_node_key)
            for e in workflow.edges
        ]
        validate_graph(graph_nodes, graph_edges)

        run = WorkflowRun(
            workflow_id=workflow_id,
            status="running",
            input=input_value,
            started_at=_now(),
        )
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)

        try:
            final = self._execute(run, graph_nodes, graph_edges, input_value)
            run.final_output = final
            run.status = "completed"
            run.completed_at = _now()
        except Exception as exc:  # noqa: BLE001 - we want to surface any failure
            run.status = "failed"
            run.error = f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"
            run.completed_at = _now()
        finally:
            self.db.commit()
            self.db.refresh(run)

        return run

    def _execute(
        self,
        run: WorkflowRun,
        nodes: list[GraphNode],
        edges: list[GraphEdge],
        workflow_input: Any,
    ) -> Any:
        levels = topological_levels(nodes, edges)
        parents = parents_map(edges)
        node_outputs: dict[str, Any] = {}
        node_labels = {n.key: n.label for n in nodes}
        # Capture run_id as plain string so worker threads don't touch the
        # ORM instance owned by self.db (Session is not thread-safe).
        run_id = run.id

        for level in levels:
            agent_nodes_in_level = [n for n in level if n.type == "agent"]

            # Non-agent nodes execute synchronously and cheaply.
            for node in level:
                if node.type == "agent":
                    continue
                node_outputs[node.key] = self._run_passthrough(
                    run_id, node, parents, node_outputs, node_labels, workflow_input
                )

            if not agent_nodes_in_level:
                continue

            if len(agent_nodes_in_level) == 1:
                node = agent_nodes_in_level[0]
                node_outputs[node.key] = self._run_agent_node(
                    self.db, run_id, node, parents, node_outputs, node_labels, workflow_input
                )
            else:
                # Parallel agent execution: each worker uses its own session
                # because SQLAlchemy Session is not thread-safe.
                def _worker(node: GraphNode) -> tuple[str, Any]:
                    worker_db = SessionLocal()
                    try:
                        out = self._run_agent_node(
                            worker_db, run_id, node, parents, node_outputs, node_labels, workflow_input
                        )
                        return node.key, out
                    finally:
                        worker_db.close()

                with ThreadPoolExecutor(max_workers=len(agent_nodes_in_level)) as pool:
                    futures = [pool.submit(_worker, n) for n in agent_nodes_in_level]
                    for fut in as_completed(futures):
                        key, out = fut.result()
                        node_outputs[key] = out

        # Final output = whatever feeds the output node.
        output_node = next(n for n in nodes if n.type == "output")
        upstream = self._collect_upstream(output_node, parents, node_outputs, node_labels)
        return merge_parent_outputs(upstream)

    def _run_passthrough(
        self,
        run_id: str,
        node: GraphNode,
        parents: dict[str, list[str]],
        node_outputs: dict[str, Any],
        node_labels: dict[str, str],
        workflow_input: Any,
    ) -> Any:
        started = _now()
        if node.type == "input":
            value: Any = workflow_input
        else:
            upstream = self._collect_upstream(node, parents, node_outputs, node_labels)
            value = merge_parent_outputs(upstream)

        step = WorkflowRunStep(
            run_id=run_id,
            node_key=node.key,
            status="completed",
            input=workflow_input if node.type == "input" else value,
            output=value,
            started_at=started,
            completed_at=_now(),
            duration_ms=int((_now() - started).total_seconds() * 1000),
        )
        self.db.add(step)
        self.db.commit()
        return value

    def _collect_upstream(
        self,
        node: GraphNode,
        parents: dict[str, list[str]],
        node_outputs: dict[str, Any],
        node_labels: dict[str, str],
    ) -> dict[str, Any]:
        result: dict[str, Any] = {}
        for parent_key in parents.get(node.key, []):
            label = node_labels.get(parent_key, parent_key)
            result[label] = node_outputs.get(parent_key)
        return result

    def _run_agent_node(
        self,
        db: Session,
        run_id: str,
        node: GraphNode,
        parents: dict[str, list[str]],
        node_outputs: dict[str, Any],
        node_labels: dict[str, str],
        workflow_input: Any,
    ) -> Any:
        upstream = self._collect_upstream(node, parents, node_outputs, node_labels)
        node_input = merge_parent_outputs(upstream)

        step = WorkflowRunStep(
            run_id=run_id,
            node_key=node.key,
            status="running",
            input=node_input,
            started_at=_now(),
        )
        db.add(step)
        db.commit()
        db.refresh(step)

        try:
            agent = db.get(Agent, node.agent_id) if node.agent_id else None
            if agent is None:
                raise ValueError(f"Agent not found for node '{node.label}'")

            cfg = agent.model_config_json or {}
            provider_id = cfg.get("provider_id") or cfg.get("providerId")
            model = cfg.get("model")
            temperature = float(cfg.get("temperature", 0.7))
            max_tokens = cfg.get("max_tokens") or cfg.get("maxTokens")

            if not provider_id or not model:
                raise ValueError(
                    f"Agent '{agent.name}' is missing provider_id/model in modelConfig"
                )

            provider_record = db.get(Provider, provider_id)
            if provider_record is None:
                raise ValueError(f"Provider '{provider_id}' not found")

            prompt = build_agent_prompt(
                agent_role=agent.role,
                user_prompt_template=agent.user_prompt_template,
                workflow_input=workflow_input,
                upstream_outputs=upstream,
                output_schema=agent.output_schema,
            )
            step.prompt = prompt
            step.model = model
            step.provider_id = provider_id
            db.commit()

            provider = build_provider_from_record(provider_record)
            t0 = time.monotonic()
            result = provider.generate(
                ModelGenerateInput(
                    model=model,
                    messages=[
                        ModelMessage(role="system", content=agent.system_prompt),
                        ModelMessage(role="user", content=prompt),
                    ],
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
            )
            duration_ms = int((time.monotonic() - t0) * 1000)

            parsed = _try_parse_json(result.content) if agent.output_schema else result.content

            step.status = "completed"
            step.output = parsed
            step.raw_model_response = result.raw
            step.token_usage = result.token_usage
            step.duration_ms = duration_ms
            step.completed_at = _now()
            db.commit()
            return parsed
        except Exception as exc:  # noqa: BLE001
            step.status = "failed"
            step.error = f"{type(exc).__name__}: {exc}"
            step.completed_at = _now()
            db.commit()
            raise


def run_workflow(db: Session, workflow_id: str, input_value: Any) -> WorkflowRun:
    return ExecutionEngine(db).run(workflow_id, input_value)
