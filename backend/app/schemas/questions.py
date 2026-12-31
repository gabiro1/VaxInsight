import unicodedata
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.fact_check import Source
from app.services.question_routing import Category
from app.models.questions import (
    ProfessionalResponseStatus,
    QuestionAnalysisStatus,
    QuestionStatus,
)
from app.models.vaccine_content import ContentLanguage

MAX_QUESTION_CONTENT_LENGTH = 10_000


def _question_text(value: str, *, max_length: int) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError("text must contain non-whitespace characters")
    if any(
        unicodedata.category(character) == "Cc" and character not in "\t\n\r"
        for character in normalized
    ):
        raise ValueError("text contains unsupported control characters")
    if len(normalized) > max_length:
        raise ValueError(f"text must be at most {max_length} characters")
    return normalized


class QuestionCreate(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=MAX_QUESTION_CONTENT_LENGTH,
    )
    language: ContentLanguage
    topic: str | None = Field(default=None, min_length=1, max_length=255)

    model_config = ConfigDict(extra="forbid")

    @field_validator("content")
    @classmethod
    def normalize_content(cls, value: str) -> str:
        return _question_text(value, max_length=MAX_QUESTION_CONTENT_LENGTH)

    @field_validator("topic")
    @classmethod
    def normalize_topic(cls, value: str | None) -> str | None:
        return _question_text(value, max_length=255) if value is not None else None


class AnalysisConsent(BaseModel):
    external_ai: bool = Field(default=False, strict=True)


class AssistantQuestionCreate(QuestionCreate, AnalysisConsent):
    language: Literal["rw", "en", "fr"]


class VaccineQuestionResponse(BaseModel):
    mode: Literal["legacy", "private_human"] = "legacy"
    id: UUID
    asked_by_user_id: UUID | None
    is_guest: bool
    content: str
    language: Literal["rw", "en", "fr"]
    topic: str | None
    status: QuestionStatus
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class QuestionAnalysisResponse(BaseModel):
    id: UUID
    question_id: UUID
    status: QuestionAnalysisStatus
    provider: str | None
    model: str | None
    dataset_version: str | None
    category: str | None
    answer: str | None
    explanation: str | None
    explanation_method: str | None
    confidence: float | None = Field(default=None, ge=0, le=1)
    limitations: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProfessionalResponseCreate(BaseModel):
    response: str = Field(min_length=1, max_length=10_000)
    review_notes: str | None = Field(default=None, max_length=10_000)

    model_config = ConfigDict(extra="forbid")

    @field_validator("response")
    @classmethod
    def normalize_response(cls, value: str) -> str:
        return _question_text(value, max_length=10_000)

    @field_validator("review_notes")
    @classmethod
    def normalize_review_notes(cls, value: str | None) -> str | None:
        return _question_text(value, max_length=10_000) if value is not None else None


class AnswerNoteCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str = Field(min_length=1, max_length=10_000)

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str) -> str:
        return _question_text(value, max_length=10_000)


class QuestionReviewNoteResponse(BaseModel):
    analysis_id: UUID | None = None
    id: UUID
    question_id: UUID
    note: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ExpertCitation(Source):
    publisher: str = Field(min_length=1, max_length=255)

    @field_validator("url")
    @classmethod
    def require_https(cls, url):
        if url.scheme != "https" or url.username or url.password:
            raise ValueError("A credential-free HTTPS URL is required")
        return url


class PrivateAnswerCreate(ProfessionalResponseCreate):
    citations: list[ExpertCitation] = Field(default_factory=list, max_length=5)
    routing_category: Category | None = None

    @field_validator("citations")
    @classmethod
    def reject_duplicate_urls(cls, citations):
        if len({str(citation.url) for citation in citations}) != len(citations):
            raise ValueError("Each citation must have a distinct URL")
        return citations


class ProfessionalResponseResponse(BaseModel):
    id: UUID
    question_id: UUID
    professional_user_id: UUID | None
    response: str
    status: ProfessionalResponseStatus
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class QuestionDetailResponse(BaseModel):
    private_answer: str | None = None
    expert_supplied_citations: list[ExpertCitation] = Field(default_factory=list)
    reviewed_at: datetime | None = None
    answer_notes: list[QuestionReviewNoteResponse] = Field(default_factory=list)
    review_notes: list[QuestionReviewNoteResponse] = Field(default_factory=list)
    question: VaccineQuestionResponse
    latest_analysis: QuestionAnalysisResponse | None
    latest_professional_response: ProfessionalResponseResponse | None


class PublicQuestionResponse(BaseModel):
    """Public-safe question fields for questions with a published answer."""

    @model_validator(mode="before")
    @classmethod
    def exclude_private_questions(cls, value):
        mode = value.get("mode", "legacy") if isinstance(value, dict) else getattr(value, "mode", "legacy")
        if mode != "legacy":
            raise ValueError("Private question cannot be serialized publicly")
        return value

    id: UUID
    content: str
    language: Literal["rw", "en", "fr"]
    topic: str | None
    status: QuestionStatus
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PublicProfessionalResponseResponse(BaseModel):
    """Public-safe professional answer fields without reviewer identity."""

    id: UUID
    question_id: UUID
    response: str
    status: ProfessionalResponseStatus
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PublicQuestionDetailResponse(BaseModel):
    """A question and its published professional answer."""

    question: PublicQuestionResponse
    latest_professional_response: PublicProfessionalResponseResponse


class PublicQuestionAnalysisResponse(BaseModel):
    """Public-safe AI output without provider, model, or internal run metadata."""

    status: QuestionAnalysisStatus
    category: str | None
    answer: str | None
    explanation: str | None
    dataset_version: str | None
    explanation_method: str | None
    confidence: float | None = Field(default=None, ge=0, le=1)
    limitations: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class GuestQuestionSubmissionResponse(BaseModel):
    """Safe detail returned to a guest immediately after question submission."""

    question: PublicQuestionResponse
    latest_analysis: PublicQuestionAnalysisResponse | None = None
    latest_professional_response: PublicProfessionalResponseResponse | None = None


    review_receipt: UUID | None = None


class GuestReviewLookup(BaseModel):
    receipt: UUID


class GuestAnswerNote(BaseModel):
    note: str
    created_at: datetime


class GuestReviewStatus(BaseModel):
    reviewed_at: datetime | None
    answer_notes: list[GuestAnswerNote]
