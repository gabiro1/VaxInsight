import unicodedata
from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.narrative import (
    NarrativeLanguage,
    NarrativePublicationStatus,
    NarrativeStatus,
)
from app.models.review import ReviewStatus

MAX_NARRATIVE_CONTENT_LENGTH = 10_000
MAX_NARRATIVE_TOPIC_LENGTH = 255
MAX_NARRATIVE_SOURCE_CONTEXT_LENGTH = 100


class NarrativeCreate(BaseModel):
    """Validate a CHW/community narrative and its research intake metadata."""

    content: str = Field(
        min_length=1,
        max_length=MAX_NARRATIVE_CONTENT_LENGTH,
        description="The submitted vaccine-related narrative text.",
    )
    language: NarrativeLanguage = Field(
        default=NarrativeLanguage.RW,
        description="Language used for the submitted narrative.",
    )
    topic: str | None = Field(
        default=None,
        max_length=MAX_NARRATIVE_TOPIC_LENGTH,
        description="Optional vaccine topic or theme supplied by the submitter.",
    )
    source_context: str | None = Field(
        default=None,
        max_length=MAX_NARRATIVE_SOURCE_CONTEXT_LENGTH,
        description="Optional non-identifying context where the narrative was heard.",
    )

    model_config = ConfigDict(extra="forbid")

    @field_validator("content")
    @classmethod
    def content_must_not_be_blank(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("content must contain non-whitespace characters")
        if any(
            unicodedata.category(character) == "Cc" and character not in "\t\n\r"
            for character in normalized
        ):
            raise ValueError("content contains unsupported control characters")
        return normalized

    @field_validator("topic", "source_context")
    @classmethod
    def optional_text_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("optional text must not be blank")
        if any(
            unicodedata.category(character) == "Cc" and character not in "\t\n\r"
            for character in normalized
        ):
            raise ValueError("optional text contains unsupported control characters")
        return normalized


class NarrativeUpdate(NarrativeCreate):
    """Validate an owner update without allowing lifecycle fields to be changed."""


class NarrativeListQuery(BaseModel):
    """Validate owner-scoped narrative list filters."""

    page: int = Field(default=1, ge=1, le=10_000)
    page_size: int = Field(default=20, ge=1, le=100)
    status: NarrativeStatus | None = Field(
        default=None,
        description="Filter by the currently supported neutral lifecycle state.",
    )
    submitted_after: datetime | None = Field(
        default=None,
        description="Include narratives submitted at or after this timestamp.",
    )
    submitted_before: datetime | None = Field(
        default=None,
        description="Include narratives submitted at or before this timestamp.",
    )

    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="after")
    def date_range_is_valid(self):
        if (
            self.submitted_after is not None
            and self.submitted_before is not None
            and self.submitted_after > self.submitted_before
        ):
            raise ValueError("submitted_after must be before submitted_before")
        return self


class NarrativeHistoryQuery(BaseModel):
    """Validate pagination for owner-visible narrative revisions."""

    page: int = Field(default=1, ge=1, le=10_000)
    page_size: int = Field(default=20, ge=1, le=100)

    model_config = ConfigDict(extra="forbid")


class NarrativeResponse(BaseModel):
    id: UUID = Field(description="Unique narrative identifier.")
    reference: str = Field(description="Human-readable tracking reference.")
    tracking_code: str | None = Field(
        default=None,
        description=(
            "One-time guest tracking credential returned only on the original submission."
        ),
    )
    submitted_by_id: UUID | None = Field(
        default=None,
        description="Account that submitted the narrative, when authenticated.",
    )
    is_guest: bool = Field(
        description="Whether the narrative was submitted without an account."
    )
    content: str = Field(description="Submitted narrative text.")
    language: NarrativeLanguage
    topic: str | None
    source_context: str | None
    status: NarrativeStatus = Field(description="Current submission lifecycle state.")
    publication_status: NarrativePublicationStatus
    published_content: str | None = Field(
        default=None,
        description="Approved communication text, when published.",
    )
    published_at: datetime | None = None
    review_status: ReviewStatus | None = Field(
        default=None,
        description=(
            "Status-only metadata for the owner's active review assignment. "
            "Internal notes, outcomes, evidence, and Health Expert history are excluded."
        ),
    )
    version: int = Field(ge=1, description="Current narrative revision number.")
    submitted_at: datetime = Field(description="UTC narrative submission timestamp.")
    updated_at: datetime = Field(description="UTC timestamp of the latest update.")

    model_config = ConfigDict(from_attributes=True)


class NarrativeTrackingRequest(BaseModel):
    """Credentials required to retrieve a guest narrative tracking view."""

    reference: str = Field(min_length=10, max_length=32)
    tracking_code: str = Field(min_length=32, max_length=128)

    model_config = ConfigDict(extra="forbid")

    @field_validator("reference", "tracking_code")
    @classmethod
    def credentials_must_not_be_blank(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("tracking credentials must not be blank")
        return normalized


class GuestTrackingLookup(BaseModel):
    """Older clients may also send the original reference."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    tracking_code: str = Field(min_length=32, max_length=128)
    reference: str | None = Field(default=None, min_length=10, max_length=32)


class NarrativeTrackingEventResponse(BaseModel):
    status: str
    occurred_at: datetime


class NarrativeTrackingEvidenceResponse(BaseModel):
    id: UUID
    source_title: str
    publisher: str
    url: str | None
    publication_date: date | None
    accessed_at: datetime
    relevance: str


class NarrativeTrackingResponse(BaseModel):
    followup_available: bool = False
    reference: str
    is_guest: bool
    content: str
    language: NarrativeLanguage
    topic: str | None
    submitted_at: datetime
    updated_at: datetime
    current_status: str
    events: list[NarrativeTrackingEventResponse]
    reviewer_response: str | None = None
    response_date: datetime | None = None
    evidence: list[NarrativeTrackingEvidenceResponse] = Field(default_factory=list)


class NarrativePageResponse(BaseModel):
    items: list[NarrativeResponse] = Field(
        description="Narratives in the current page."
    )
    page: int = Field(description="Current one-based page number.")
    page_size: int = Field(description="Requested number of narratives per page.")
    total: int = Field(description="Total number of matching narratives.")
    total_pages: int = Field(description="Total number of available pages.")


class NarrativeImportResponse(BaseModel):
    """Return safe counts for an administrator-owned narrative import."""

    filename: str
    rows_processed: int = Field(ge=1)
    narratives_created: int = Field(ge=1)


class NarrativeRevisionResponse(BaseModel):
    id: UUID = Field(description="Unique revision identifier.")
    narrative_id: UUID = Field(description="Narrative represented by this revision.")
    changed_by_user_id: UUID | None = Field(
        default=None,
        description="Account that made the change, when authenticated.",
    )
    version: int = Field(ge=1, description="Revision number within the narrative.")
    action: Literal["created", "updated"] = Field(
        description="Type of change recorded for the revision."
    )
    content: str = Field(description="Narrative content at this revision.")
    changed_at: datetime = Field(description="UTC revision timestamp.")

    model_config = ConfigDict(from_attributes=True)


class PublishedNarrativeQuery(BaseModel):
    """Validate filters for the approved communication feed."""

    page: int = Field(default=1, ge=1, le=10_000)
    page_size: int = Field(default=20, ge=1, le=100)
    language: NarrativeLanguage | None = None
    topic: str | None = Field(default=None, max_length=MAX_NARRATIVE_TOPIC_LENGTH)

    model_config = ConfigDict(extra="forbid")

    @field_validator("topic")
    @classmethod
    def topic_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("topic must not be blank")
        return normalized


class PublishedNarrativeResponse(BaseModel):
    """Public-safe narrative communication after Health Expert approval."""

    id: UUID
    language: NarrativeLanguage
    topic: str | None
    published_content: str
    published_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PublishedNarrativePageResponse(BaseModel):
    items: list[PublishedNarrativeResponse]
    page: int
    page_size: int
    total: int
    total_pages: int


class NarrativeRevisionPageResponse(BaseModel):
    items: list[NarrativeRevisionResponse] = Field(
        description="Narrative revisions in the current page."
    )
    page: int = Field(description="Current one-based page number.")
    page_size: int = Field(description="Requested number of revisions per page.")
    total: int = Field(description="Total number of revisions.")
    total_pages: int = Field(description="Total number of available pages.")
