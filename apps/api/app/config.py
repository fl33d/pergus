from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

import os


def _prefer_pergus_env() -> None:
    """Pergus is the canonical env prefix; the legacy prefix keeps working."""
    for key, value in list(os.environ.items()):
        if value and key.upper().startswith("PERGUS_"):
            os.environ["FLEEDAI_" + key.upper()[len("PERGUS_"):]] = value


_prefer_pergus_env()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="FLEEDAI_", case_sensitive=False)

    database_url: str = "postgresql+asyncpg://fleedai:fleedai@localhost:5432/fleedai"
    private_dir: Path = Path("./private")

    # Backwards-compatible single OpenAI-compatible gateway settings.
    # PERGUS_GATEWAYS_JSON takes precedence when a multi-gateway registry is configured.
    gateway_base_url: str = "http://127.0.0.1:3001/v1"
    gateway_api_key: str = ""
    gateways_json: str = ""
    gateway_fallback_attempts: int = Field(default=3, ge=1, le=8)

    planner_model: str = ""
    researcher_model: str = ""
    analyst_model: str = ""
    builder_model: str = ""
    critic_model: str = ""
    synthesis_model: str = ""
    searxng_url: str = ""
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    import_max_bytes: int = 536_870_912

    @property
    def cors_origins(self) -> list[str]:
        return [item.strip() for item in self.allowed_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
