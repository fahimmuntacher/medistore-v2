from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from AI_SERVICE_* environment variables."""

    model_config = SettingsConfigDict(env_prefix="AI_SERVICE_")

    # Shared with the NestJS API, the only caller. No default: never start unprotected.
    token: str = Field(min_length=16)
    reader: Literal["demo"] = "demo"
    max_bytes: int = 10 * 1024 * 1024
