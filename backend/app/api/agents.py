import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.agent import Agent
from app.models.provider import Provider
from app.schemas.agent import (
    AgentCreate,
    AgentOut,
    AgentTestRequest,
    AgentTestResponse,
    AgentUpdate,
)
from app.services.execution.engine import _try_parse_json
from app.services.execution.prompt import build_agent_prompt
from app.services.providers import (
    ModelGenerateInput,
    ModelMessage,
    build_provider_from_record,
)

router = APIRouter(prefix="/agents", tags=["agents"])


def _to_out(record: Agent) -> AgentOut:
    return AgentOut.model_validate(
        {
            "id": record.id,
            "name": record.name,
            "description": record.description,
            "role": record.role,
            "system_prompt": record.system_prompt,
            "user_prompt_template": record.user_prompt_template,
            "input_schema": record.input_schema,
            "output_schema": record.output_schema,
            "model_config_data": record.model_config_json,
            "created_at": record.created_at,
            "updated_at": record.updated_at,
        }
    )


@router.get("", response_model=list[AgentOut])
def list_agents(db: Session = Depends(get_db)) -> list[AgentOut]:
    return [_to_out(a) for a in db.query(Agent).order_by(Agent.name).all()]


@router.post("", response_model=AgentOut, status_code=201)
def create_agent(payload: AgentCreate, db: Session = Depends(get_db)) -> AgentOut:
    record = Agent(
        name=payload.name,
        description=payload.description,
        role=payload.role,
        system_prompt=payload.system_prompt,
        user_prompt_template=payload.user_prompt_template,
        input_schema=payload.input_schema,
        output_schema=payload.output_schema,
        model_config_json=payload.model_config_data.model_dump(by_alias=False),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.get("/{agent_id}", response_model=AgentOut)
def get_agent(agent_id: str, db: Session = Depends(get_db)) -> AgentOut:
    record = db.get(Agent, agent_id)
    if not record:
        raise HTTPException(404, "Agent not found")
    return _to_out(record)


@router.patch("/{agent_id}", response_model=AgentOut)
def update_agent(
    agent_id: str, payload: AgentUpdate, db: Session = Depends(get_db)
) -> AgentOut:
    record = db.get(Agent, agent_id)
    if not record:
        raise HTTPException(404, "Agent not found")
    data = payload.model_dump(exclude_unset=True, by_alias=False)
    if "model_config_data" in data and data["model_config_data"] is not None:
        record.model_config_json = data.pop("model_config_data")
    else:
        data.pop("model_config_data", None)
    for k, v in data.items():
        setattr(record, k, v)
    db.commit()
    db.refresh(record)
    return _to_out(record)


@router.delete("/{agent_id}", status_code=204)
def delete_agent(agent_id: str, db: Session = Depends(get_db)) -> None:
    record = db.get(Agent, agent_id)
    if not record:
        raise HTTPException(404, "Agent not found")
    db.delete(record)
    db.commit()


@router.post("/{agent_id}/test", response_model=AgentTestResponse)
def test_agent(
    agent_id: str, payload: AgentTestRequest, db: Session = Depends(get_db)
) -> AgentTestResponse:
    record = db.get(Agent, agent_id)
    if not record:
        raise HTTPException(404, "Agent not found")
    cfg = record.model_config_json or {}
    provider_id = cfg.get("provider_id") or cfg.get("providerId")
    model = cfg.get("model")
    if not provider_id or not model:
        raise HTTPException(400, "Agent missing provider_id/model")

    provider_record = db.get(Provider, provider_id)
    if not provider_record:
        raise HTTPException(400, f"Provider '{provider_id}' not found")

    prompt = build_agent_prompt(
        agent_role=record.role,
        user_prompt_template=record.user_prompt_template,
        workflow_input=payload.input,
        upstream_outputs={},
        output_schema=record.output_schema,
    )

    try:
        provider = build_provider_from_record(provider_record)
        t0 = time.monotonic()
        result = provider.generate(
            ModelGenerateInput(
                model=model,
                messages=[
                    ModelMessage(role="system", content=record.system_prompt),
                    ModelMessage(role="user", content=prompt),
                ],
                temperature=float(cfg.get("temperature", 0.7)),
                max_tokens=cfg.get("max_tokens") or cfg.get("maxTokens"),
            )
        )
        duration_ms = int((time.monotonic() - t0) * 1000)
        parsed = _try_parse_json(result.content) if record.output_schema else result.content
        return AgentTestResponse(
            output=parsed,
            prompt=prompt,
            raw_model_response=result.raw,
            duration_ms=duration_ms,
            token_usage=result.token_usage,
        )
    except Exception as exc:  # noqa: BLE001
        return AgentTestResponse(
            output=None,
            prompt=prompt,
            error=f"{type(exc).__name__}: {exc}",
        )
