from typing import Any

from openai import OpenAI

from app.services.providers.base import (
    ModelGenerateInput,
    ModelGenerateOutput,
    ModelProvider,
)


class OpenAICompatibleProvider(ModelProvider):
    """Works with any OpenAI-compatible /v1/chat/completions endpoint:
    OpenAI, OpenRouter, MiniMax, DeepSeek, local Ollama (with /v1 base URL), etc.
    """

    def __init__(self, base_url: str, api_key: str | None) -> None:
        self.base_url = base_url
        # OpenAI client requires a non-empty key. Local providers (Ollama) often
        # don't enforce auth, so substitute a placeholder.
        self.client = OpenAI(base_url=base_url, api_key=api_key or "not-needed")

    def generate(self, input: ModelGenerateInput) -> ModelGenerateOutput:
        kwargs: dict[str, Any] = {
            "model": input.model,
            "messages": [{"role": m.role, "content": m.content} for m in input.messages],
            "temperature": input.temperature,
        }
        if input.max_tokens is not None:
            kwargs["max_tokens"] = input.max_tokens
        if input.response_format is not None:
            kwargs["response_format"] = input.response_format

        response = self.client.chat.completions.create(**kwargs)
        raw = response.model_dump()

        choice = raw["choices"][0] if raw.get("choices") else {}
        message = choice.get("message", {})
        content = message.get("content") or ""

        usage = raw.get("usage") or {}
        token_usage = {
            "promptTokens": usage.get("prompt_tokens"),
            "completionTokens": usage.get("completion_tokens"),
            "totalTokens": usage.get("total_tokens"),
        }

        return ModelGenerateOutput(
            content=content,
            raw=raw,
            token_usage=token_usage,
            model=raw.get("model") or input.model,
        )
