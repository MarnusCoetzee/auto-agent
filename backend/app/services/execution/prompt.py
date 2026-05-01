"""Prompt construction for agent nodes."""
import json
from typing import Any


def _stringify(value: Any) -> str:
    if value is None:
        return "(none)"
    if isinstance(value, str):
        return value
    return json.dumps(value, indent=2, ensure_ascii=False, default=str)


def build_agent_prompt(
    *,
    agent_role: str,
    user_prompt_template: str | None,
    workflow_input: Any,
    upstream_outputs: dict[str, Any],
    output_schema: dict[str, Any] | None,
) -> str:
    upstream = _stringify(upstream_outputs) if upstream_outputs else "(none)"
    task = (
        user_prompt_template.strip()
        if user_prompt_template and user_prompt_template.strip()
        else "Complete your role using the available context."
    )

    schema_block = ""
    if output_schema:
        schema_block = (
            "\nDesired output schema (JSON):\n"
            f"{json.dumps(output_schema, indent=2, ensure_ascii=False)}\n"
            "Respond ONLY with JSON matching that schema."
        )

    return (
        "You are running as part of a multi-agent workflow.\n\n"
        f"Agent role:\n{agent_role}\n\n"
        f"Current workflow input:\n{_stringify(workflow_input)}\n\n"
        f"Upstream context:\n{upstream}\n\n"
        f"Task:\n{task}\n"
        f"{schema_block}\n"
        "Return the best possible output for the next agent in the workflow."
    )


def merge_parent_outputs(parent_outputs: dict[str, Any]) -> Any:
    """Combine parent outputs into a single payload.

    Single parent → that parent's output verbatim. Multiple parents → dict keyed
    by parent label/key.
    """
    if not parent_outputs:
        return None
    if len(parent_outputs) == 1:
        return next(iter(parent_outputs.values()))
    return parent_outputs
