from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class ProviderBase(BaseModel):
    name: str
    type: Literal["openai_compatible", "ollama"] = "openai_compatible"
    base_url: str
    default_model: str | None = None


class ProviderCreate(ProviderBase):
    api_key: str | None = None


class ProviderUpdate(BaseModel):
    name: str | None = None
    type: Literal["openai_compatible", "ollama"] | None = None
    base_url: str | None = None
    default_model: str | None = None
    api_key: str | None = None


class ProviderOut(ProviderBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    has_api_key: bool
    created_at: datetime
    updated_at: datetime


class ProviderTestRequest(BaseModel):
    model: str | None = None


class ProviderTestResponse(BaseModel):
    ok: bool
    message: str
    model: str | None = None
