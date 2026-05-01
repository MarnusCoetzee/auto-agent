from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = f"sqlite:///{Path(__file__).resolve().parent.parent / 'app.db'}"
    obfuscation_key: str = "auto-agent-local-dev-key"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    architect_provider_id: str | None = None
    architect_model: str | None = None


settings = Settings()
