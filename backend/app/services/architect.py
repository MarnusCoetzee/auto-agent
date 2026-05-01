"""AI workflow architect.

Takes a user description of input + desired output and asks an LLM to propose a
workflow: which agents are needed, what each does, and how they're connected.

Output is structured JSON validated against GeneratedWorkflow.
"""
import json
import re
from typing import Any

from sqlalchemy.orm import Session

from app.config import settings
from app.models.provider import Provider
from app.schemas.workflow import GeneratedWorkflow
from app.services.providers import (
    ModelGenerateInput,
    ModelMessage,
    build_provider_from_record,
)


SYSTEM_PROMPT = """You are an expert AI workflow architect.

Your job: given a user's input description and desired output, design a
multi-agent workflow that transforms the input into the output.

Rules:
- The workflow MUST start with exactly one node of type "input" (id: "input")
  and end with exactly one node of type "output" (id: "output").
- Use "agent" nodes for each LLM step. Each agent node MUST set agentName to
  the name of one of the agents you list.
- Use "merge" nodes when multiple parallel branches need to combine before a
  downstream step.
- Identify opportunities for parallel execution (e.g. independent analyses
  that don't depend on each other).
- Every agent node has at least one incoming edge and one outgoing edge.
- No cycles. Every non-input node must be reachable from "input"; every
  non-output node must reach "output".
- Each agent must have a focused role and a strong, specific systemPrompt.

MANDATORY SEPARATION OF CONCERNS: If the workflow involves distinct phases,
each phase MUST be a separate agent. Common phase patterns:
  - "parse then analyze" → at least 2 agents (Parser + Analyzer)
  - "analyze then synthesize" → at least 2 agents (Analyzer + Synthesizer)
  - "extract then transform then present" → at least 3 agents
  - "ingest data, process it, format output" → at least 3 agents
A single "input → one agent → output" pipeline is almost never acceptable.

Aim for 3-8 agents. Fewer than 3 agents is a red flag — reconsider your design.

Respond with ONLY a JSON object matching this schema (no prose, no fences):

{
  "workflowName": string,
  "workflowDescription": string,
  "explanation": string,
  "agents": [
    { "name": string, "role": string, "systemPrompt": string }
  ],
  "nodes": [
    { "id": string, "type": "input"|"agent"|"merge"|"output",
      "label": string, "agentName": string|null }
  ],
  "edges": [
    { "sourceNodeId": string, "targetNodeId": string }
  ]
}
"""


def _strip_fence(text: str) -> str:
    stripped = text.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", stripped, re.DOTALL)
    return fenced.group(1).strip() if fenced else stripped


def _select_provider(db: Session, provider_id: str | None) -> Provider:
    if provider_id:
        provider = db.get(Provider, provider_id)
        if provider is None:
            raise ValueError(f"Provider '{provider_id}' not found")
        return provider
    if settings.architect_provider_id:
        provider = db.get(Provider, settings.architect_provider_id)
        if provider is not None:
            return provider
    # Fall back to first provider in DB.
    provider = db.query(Provider).first()
    if provider is None:
        raise ValueError("No providers configured. Add a provider first.")
    return provider


def generate_workflow(
    db: Session,
    *,
    input_description: str,
    desired_output: str,
    constraints: str | None,
    provider_id: str | None = None,
    model: str | None = None,
) -> GeneratedWorkflow:
    provider_record = _select_provider(db, provider_id)
    chosen_model = model or settings.architect_model or provider_record.default_model
    if not chosen_model:
        raise ValueError(
            "No model specified. Provide 'model' or set a default model on the provider."
        )

    user_message = (
        f"Input description:\n{input_description}\n\n"
        f"Desired output:\n{desired_output}\n\n"
        f"Constraints:\n{constraints or '(none)'}\n\n"
        "Design the workflow now. Respond with ONLY the JSON object."
    )

    provider = build_provider_from_record(provider_record)
    result = provider.generate(
        ModelGenerateInput(
            model=chosen_model,
            messages=[
                ModelMessage(role="system", content=SYSTEM_PROMPT),
                ModelMessage(role="user", content=user_message),
            ],
            temperature=0.3,
            max_tokens=4096,
        )
    )

    raw_text = _strip_fence(result.content)
    try:
        data: dict[str, Any] = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise ValueError(
            f"Architect returned invalid JSON: {exc}.\n\nRaw response:\n{result.content}"
        ) from exc

    return GeneratedWorkflow.model_validate(data)
