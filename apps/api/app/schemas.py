from typing import Literal

from pydantic import BaseModel, Field, field_validator


class RunRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=20_000)
    mode: Literal["quick", "normal", "deep"] = "normal"
    model_strategy: Literal["fast", "balanced", "smart"] = "smart"
    include_memory: bool = False


class RunUpdateRequest(BaseModel):
    pinned: bool | None = None
    archived: bool | None = None
    folder: str | None = Field(default=None, max_length=120)

    @field_validator("folder")
    @classmethod
    def strip_folder(cls, value: str | None) -> str | None:
        return value.strip() if isinstance(value, str) else value


class FolderRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Folder name cannot be empty.")
        return cleaned


class MemoryReviewRequest(BaseModel):
    approved: bool
    external_allowed: bool = False


class SearchResult(BaseModel):
    title: str
    url: str
    content: str = ""


class GroupChatRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=20_000)
    model_strategy: Literal["fast", "balanced", "smart"] = "smart"
    include_memory: bool = False
    discussion_rounds: Literal[1, 2] = 1
    model_ids: list[str] = Field(default_factory=list, max_length=3)
    use_web_search: bool = False

    @field_validator("model_ids")
    @classmethod
    def validate_model_ids(cls, value: list[str]) -> list[str]:
        if value and len(value) < 2:
            raise ValueError("Choose at least two models, or clear the selection for automatic routing.")
        if len(set(value)) != len(value):
            raise ValueError("Choose each participant model only once.")
        if any(not item.strip() or len(item) > 256 for item in value):
            raise ValueError("A participant model ID is invalid.")
        return value
