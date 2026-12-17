from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, StringConstraints

from app.schemas.narrative import NarrativeTrackingResponse


class StrictInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Source(StrictInput):
    title: str = Field(min_length=1, max_length=255)
    url: HttpUrl


class Versioned(StrictInput):
    expected_version: int = Field(ge=0, strict=True)


class Assignment(Versioned):
    chw_id: UUID
    expert_id: UUID


class Draft(Versioned):
    response: str = Field(min_length=1, max_length=10000)
    sources: list[Source] = Field(max_length=20)


class Decision(Versioned):
    state: Literal["approved", "returned", "rejected"]
    internal_reason: Annotated[str, StringConstraints(min_length=1, max_length=2000)] | None = None


class OwnerReply(BaseModel):
    resolved: bool = False
    response: str
    sources: list[Source]


class OwnerTracking(NarrativeTrackingResponse):
    approved_fact_check: OwnerReply | None = None


class Receipt(BaseModel):
    version: int
    state: str


class StaffDetail(Receipt):
    can_resolve: bool = False
    resolved: bool = False
    narrative: str
    response: str
    sources: list[Source]
    internal_reason: str | None
