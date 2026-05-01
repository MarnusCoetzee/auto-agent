from dataclasses import dataclass, field
from typing import Any, Literal, Protocol


@dataclass
class ModelMessage:
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass
class ModelGenerateInput:
    model: str
    messages: list[ModelMessage]
    temperature: float = 0.7
    max_tokens: int | None = None
    response_format: dict[str, Any] | None = None


@dataclass
class ModelGenerateOutput:
    content: str
    raw: dict[str, Any] = field(default_factory=dict)
    token_usage: dict[str, Any] = field(default_factory=dict)
    model: str | None = None


class ModelProvider(Protocol):
    def generate(self, input: ModelGenerateInput) -> ModelGenerateOutput: ...
