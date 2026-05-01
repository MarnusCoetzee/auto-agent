from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class RunStepOut(BaseModel):
    id: str
    run_id: str = Field(..., alias="runId")
    node_key: str = Field(..., alias="nodeKey")
    status: str
    input: Any | None = None
    prompt: str | None = None
    output: Any | None = None
    raw_model_response: Any | None = Field(default=None, alias="rawModelResponse")
    provider_id: str | None = Field(default=None, alias="providerId")
    model: str | None = None
    token_usage: dict[str, Any] | None = Field(default=None, alias="tokenUsage")
    duration_ms: int | None = Field(default=None, alias="durationMs")
    error: str | None = None
    started_at: datetime | None = Field(default=None, alias="startedAt")
    completed_at: datetime | None = Field(default=None, alias="completedAt")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class RunSummary(BaseModel):
    id: str
    workflow_id: str = Field(..., alias="workflowId")
    status: str
    started_at: datetime = Field(..., alias="startedAt")
    completed_at: datetime | None = Field(default=None, alias="completedAt")
    error: str | None = None

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class RunDetail(RunSummary):
    input: Any | None = None
    final_output: Any | None = Field(default=None, alias="finalOutput")
    steps: list[RunStepOut] = []

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)
