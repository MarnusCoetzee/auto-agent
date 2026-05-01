"""Templates allow users to instantiate a starter workflow.

A template's workflow_definition contains:
  - agents: list of agent specs (name, role, system_prompt, output_schema)
  - nodes: list of {id, type, label, agent_name?}
  - edges: list of {source_node_id, target_node_id}

When instantiated, agents are created (or reused if a same-named agent
already exists with the user's chosen provider/model), then a workflow is
created with those nodes and edges referencing the new agent IDs.
"""
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.agent import Agent
from app.models.provider import Provider
from app.models.template import Template
from app.models.workflow import Workflow, WorkflowEdge, WorkflowNode
from app.schemas.template import TemplateInstantiateRequest, TemplateOut
from app.schemas.workflow import WorkflowDetail

router = APIRouter(prefix="/templates", tags=["templates"])


def _to_out(record: Template) -> TemplateOut:
    return TemplateOut.model_validate(
        {
            "id": record.id,
            "name": record.name,
            "description": record.description,
            "category": record.category,
            "workflow_definition": record.workflow_definition,
            "created_at": record.created_at,
            "updated_at": record.updated_at,
        }
    )


@router.get("", response_model=list[TemplateOut])
def list_templates(db: Session = Depends(get_db)) -> list[TemplateOut]:
    rows = db.query(Template).order_by(Template.name).all()
    return [_to_out(t) for t in rows]


@router.get("/{template_id}", response_model=TemplateOut)
def get_template(template_id: str, db: Session = Depends(get_db)) -> TemplateOut:
    record = db.get(Template, template_id)
    if not record:
        raise HTTPException(404, "Template not found")
    return _to_out(record)


@router.post("/{template_id}/create-workflow", response_model=WorkflowDetail)
def instantiate_template(
    template_id: str,
    payload: TemplateInstantiateRequest,
    db: Session = Depends(get_db),
) -> WorkflowDetail:
    record = db.get(Template, template_id)
    if not record:
        raise HTTPException(404, "Template not found")

    if not payload.provider_id:
        raise HTTPException(400, "providerId is required to instantiate a template")
    provider = db.get(Provider, payload.provider_id)
    if not provider:
        raise HTTPException(400, f"Provider '{payload.provider_id}' not found")

    model = payload.model or provider.default_model
    if not model:
        raise HTTPException(400, "model is required (or set a default model on the provider)")

    definition: dict[str, Any] = record.workflow_definition or {}
    agent_specs: list[dict[str, Any]] = definition.get("agents", [])
    node_specs: list[dict[str, Any]] = definition.get("nodes", [])
    edge_specs: list[dict[str, Any]] = definition.get("edges", [])

    # Create agents fresh — each instantiation gets its own copy bound to the
    # chosen provider/model.
    agents_by_name: dict[str, Agent] = {}
    for spec in agent_specs:
        agent = Agent(
            name=spec["name"],
            description=spec.get("description"),
            role=spec["role"],
            system_prompt=spec["system_prompt"],
            user_prompt_template=spec.get("user_prompt_template"),
            output_schema=spec.get("output_schema"),
            model_config_json={
                "provider_id": provider.id,
                "model": model,
                "temperature": spec.get("temperature", 0.7),
            },
        )
        db.add(agent)
        db.flush()
        agents_by_name[spec["name"]] = agent

    workflow = Workflow(
        name=payload.name_override or record.name,
        description=record.description,
    )
    db.add(workflow)
    db.flush()

    for ns in node_specs:
        agent_id = None
        agent_name = ns.get("agent_name") or ns.get("agentName")
        if agent_name:
            ag = agents_by_name.get(agent_name)
            if ag is None:
                raise HTTPException(
                    400, f"Template references unknown agent '{agent_name}'"
                )
            agent_id = ag.id
        db.add(
            WorkflowNode(
                workflow_id=workflow.id,
                node_key=ns["id"],
                type=ns["type"],
                label=ns["label"],
                agent_id=agent_id,
                position=ns.get("position", {"x": 0, "y": 0}),
            )
        )

    for es in edge_specs:
        db.add(
            WorkflowEdge(
                workflow_id=workflow.id,
                source_node_key=es.get("source_node_id") or es["sourceNodeId"],
                target_node_key=es.get("target_node_id") or es["targetNodeId"],
            )
        )

    db.commit()
    db.refresh(workflow)

    from app.api.workflows import _detail
    return _detail(workflow)
