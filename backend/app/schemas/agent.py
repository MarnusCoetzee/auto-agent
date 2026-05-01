from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ModelConfig(BaseModel):
    provider_id: str = Field(..., alias="providerId")
    model: str
    temperature: float = 0.7
    max_tokens: int | None = Field(default=None, alias="maxTokens")

    model_config = ConfigDict(populate_by_name=True, protected_namespaces=())


class AgentBase(BaseModel):
    name: str
    description: str | None = None
    role: str
    system_prompt: str = Field(..., alias="systemPrompt")
    user_prompt_template: str | None = Field(default=None, alias="userPromptTemplate")
    input_schema: dict[str, Any] | None = Field(default=None, alias="inputSchema")
    output_schema: dict[str, Any] | None = Field(default=None, alias="outputSchema")
    model_config_data: ModelConfig = Field(..., alias="modelConfig")

    model_config = ConfigDict(populate_by_name=True, protected_namespaces=())


class AgentCreate(AgentBase):
    pass


class AgentUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    role: str | None = None
    system_prompt: str | None = Field(default=None, alias="systemPrompt")
    user_prompt_template: str | None = Field(default=None, alias="userPromptTemplate")
    input_schema: dict[str, Any] | None = Field(default=None, alias="inputSchema")
    output_schema: dict[str, Any] | None = Field(default=None, alias="outputSchema")
    model_config_data: ModelConfig | None = Field(default=None, alias="modelConfig")

    model_config = ConfigDict(populate_by_name=True, protected_namespaces=())


class AgentOut(AgentBase):
    id: str
    created_at: datetime = Field(..., alias="createdAt")
    updated_at: datetime = Field(..., alias="updatedAt")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True, protected_namespaces=())


class AgentTestRequest(BaseModel):
    input: Any


class AgentTestResponse(BaseModel):
    output: Any
    prompt: str
    raw_model_response: Any | None = None
    duration_ms: int | None = None
    token_usage: dict[str, Any] | None = None
    error: str | None = None
