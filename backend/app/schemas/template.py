from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class TemplateOut(BaseModel):
    id: str
    name: str
    description: str | None = None
    category: str | None = None
    workflow_definition: dict[str, Any] = Field(..., alias="workflowDefinition")
    created_at: datetime = Field(..., alias="createdAt")
    updated_at: datetime = Field(..., alias="updatedAt")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class TemplateInstantiateRequest(BaseModel):
    name_override: str | None = Field(default=None, alias="nameOverride")
    provider_id: str | None = Field(default=None, alias="providerId")
    model: str | None = None

    model_config = ConfigDict(populate_by_name=True)
