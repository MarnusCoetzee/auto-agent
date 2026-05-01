from app.models.provider import Provider
from app.services.providers.base import ModelProvider
from app.services.providers.openai_compat import OpenAICompatibleProvider
from app.services.secrets import deobfuscate


def build_provider(provider_type: str, base_url: str, api_key: str | None) -> ModelProvider:
    # Both openai_compatible and ollama use the same interface (Ollama exposes
    # OpenAI-compatible endpoints at <base>/v1).
    if provider_type in {"openai_compatible", "ollama"}:
        return OpenAICompatibleProvider(base_url=base_url, api_key=api_key)
    raise ValueError(f"Unknown provider type: {provider_type}")


def build_provider_from_record(record: Provider) -> ModelProvider:
    api_key = deobfuscate(record.api_key_obfuscated) if record.api_key_obfuscated else None
    return build_provider(record.type, record.base_url, api_key)
