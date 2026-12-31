from dataclasses import dataclass
from typing import Protocol
from uuid import UUID, uuid4

from fastapi import Request
from sqlalchemy import func, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.questions import (
    ProfessionalResponse,
    ProfessionalResponseStatus,
    QuestionAnalysis,
    QuestionAnalysisStatus,
    QuestionReviewNote,
    QuestionStatus,
    VaccineQuestion,
)
from app.models.faq import FAQ
from app.models.user import User
from app.models.vaccine_content import VaccineContent, VaccineContentStatus
from app.services.audit import add_audit_event
from app.services.guest_alerts import attach_profile, enqueue
from app.services.llm import (
    AllLLMProvidersFailed,
    LLMAnalysisResult,
)
from app.services.vaxinfo_qa import VaxInfoQuestionAnalysisProvider, get_vaxinfo_provider
from app.services.question_routing import _COURTESY_MESSAGES, is_courtesy_message

NO_ANALYSIS_PROVIDER_LIMITATIONS = (
    "An approved Phase 1 model/dataset is not configured; no AI or medical output "
    "was generated."
)
ANALYSIS_PROVIDER_FAILURE_LIMITATIONS = (
    "The configured analysis provider was unavailable; no AI or medical output was "
    "generated."
)


class QuestionPersistenceError(Exception):
    """Raised when question workflow storage cannot complete safely."""


class QuestionAnalysisProvider(Protocol):
    """Explicit boundary for the configured approved analysis implementation."""

    def analyze(
        self,
        question: VaccineQuestion,
        approved_context: list[dict[str, str]],
    ) -> LLMAnalysisResult:
        ...


def get_analysis_provider() -> QuestionAnalysisProvider | None:
    """Return the VaxInfo provider with local retrieval as a guaranteed fallback."""

    # The provider now always exists because the local VaxInfo retrieval model is
    # packaged with the application.  A configured multilingual LLM is still used
    # first, but a network/API failure cannot turn a valid source-backed question
    # into an empty answer.
    return get_vaxinfo_provider()


@dataclass(frozen=True)
class QuestionDetail:
    question: VaccineQuestion
    latest_analysis: QuestionAnalysis | None
    latest_professional_response: ProfessionalResponse | None
    review_notes: list[QuestionReviewNote]


def _approved_context(
    db: Session,
    *,
    language: str,
    topic: str | None,
) -> list[dict[str, str]]:
    """Load a bounded set of published content as cleaned answer context."""

    filters = [
        VaccineContent.status == VaccineContentStatus.PUBLISHED.value,
        VaccineContent.language == language,
    ]
    if topic:
        filters.append(VaccineContent.category == topic)

    def query_content(query_filters):
        return list(
            db.scalars(
                select(VaccineContent)
                .options(selectinload(VaccineContent.source))
                .where(*query_filters)
                .order_by(
                    VaccineContent.published_at.desc(),
                    VaccineContent.created_at.desc(),
                    VaccineContent.id.desc(),
                )
                .limit(8)
            )
        )

    content = query_content(filters)
    if not content and topic:
        content = query_content(
            [
                VaccineContent.status == VaccineContentStatus.PUBLISHED.value,
                VaccineContent.language == language,
            ]
        )
    database_context = [
        {
            "title": item.title,
            "summary": item.summary,
            "body": item.body,
            "source": item.source.url if item.source is not None else "",
        }
        for item in content
    ]
    return database_context


def _analysis_from_provider(
    db: Session, question: VaccineQuestion, *, external_ai: bool = False
) -> QuestionAnalysis:
    provider = get_analysis_provider() if external_ai else VaxInfoQuestionAnalysisProvider()
    if provider is None:
        return QuestionAnalysis(
            question_id=question.id,
            status=QuestionAnalysisStatus.UNAVAILABLE.value,
            limitations=NO_ANALYSIS_PROVIDER_LIMITATIONS,
        )

    try:
        result = provider.analyze(
            question,
            list(db.scalars(select(FAQ.published).where(
                FAQ.locale == question.language, FAQ.kind == "health", FAQ.state == "published", FAQ.published.is_not(None),
                FAQ.published["version"].as_integer() == FAQ.version,
                FAQ.published["question"].as_string() == question.content.strip(),
            ).limit(2))),
        )
    except AllLLMProvidersFailed:
        return QuestionAnalysis(
            question_id=question.id,
            status=QuestionAnalysisStatus.FAILED.value,
            limitations=ANALYSIS_PROVIDER_FAILURE_LIMITATIONS,
        )

    return QuestionAnalysis(
        question_id=question.id,
        status=QuestionAnalysisStatus.READY.value,
        provider=result.provider,
        model=result.model,
        dataset_version="vaxinfo-qa-v2",
        category=result.category,
        answer=result.answer,
        explanation=result.explanation,
        explanation_method="routing-shap" if "SHAP" in result.explanation else "retrieval-or-faq",
        confidence=result.confidence,
        limitations=result.limitations,
    )


def _latest_analysis(db: Session, question_id: UUID) -> QuestionAnalysis | None:
    return db.scalar(
        select(QuestionAnalysis)
        .where(QuestionAnalysis.question_id == question_id)
        .order_by(QuestionAnalysis.created_at.desc(), QuestionAnalysis.id.desc())
        .limit(1)
    )


def _question_detail(db: Session, question: VaccineQuestion) -> QuestionDetail:
    return _threads(db, _thread_query().where(VaccineQuestion.id == question.id))[0]


def create_question(
    db: Session,
    *,
    actor: User | None,
    content: str,
    language: str,
    topic: str | None,
    request: Request | None = None,
    external_ai: bool = False,
) -> QuestionDetail:
    """Store an authenticated or guest question and one analysis run atomically."""

    try:
        question = VaccineQuestion(
            asked_by_user_id=actor.id if actor is not None else None,
            is_guest=actor is None,
            content=content,
            language=language,
            topic=topic,
            status=QuestionStatus.PENDING.value,
        )
        db.add(question)
        db.flush()
        analysis = _analysis_from_provider(db, question, external_ai=external_ai)
        if actor is None:
            analysis.guest_receipt = uuid4()
            if analysis.status == QuestionAnalysisStatus.READY.value:
                attach_profile(db, request, "ai", question.id)
        db.add(analysis)
        question.status = QuestionStatus.AWAITING_REVIEW.value
        add_audit_event(
            db,
            action="question_created",
            outcome="success",
            actor_user_id=actor.id if actor is not None else None,
            target_user_id=actor.id if actor is not None else None,
            request=request,
            details={
                "status": question.status,
                "ai_permission": "external_v1" if external_ai else "local_v1",
                **({"submission_type": "guest"} if actor is None else {}),
            },
        )
        db.commit()
        db.refresh(question)
        return _question_detail(db, question)
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def list_owned_questions(db: Session, *, owner_id: UUID, offset=0, limit=None) -> list[VaccineQuestion]:
    """List only questions asked by the authenticated account."""

    try:
        return list(
            db.scalars(
                select(VaccineQuestion)
                .where(VaccineQuestion.asked_by_user_id == owner_id)
                .order_by(VaccineQuestion.created_at.desc(), VaccineQuestion.id.desc())
                .offset(offset).limit(limit)
            )
        )
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def get_owned_question_detail(
    db: Session,
    *,
    question_id: UUID,
    owner_id: UUID,
) -> QuestionDetail | None:
    """Return a question detail only after applying the owner predicate."""

    try:
        question = db.scalar(
            select(VaccineQuestion).where(
                VaccineQuestion.id == question_id,
                VaccineQuestion.asked_by_user_id == owner_id,
            )
        )
        return _question_detail(db, question) if question is not None else None
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def get_public_question_detail(
    db: Session,
    *,
    question_id: UUID,
) -> QuestionDetail | None:
    """Return only a question with a published professional answer."""

    try:
        question = db.scalar(
            select(VaccineQuestion).where(
                VaccineQuestion.id == question_id,
                VaccineQuestion.mode == "legacy",
                VaccineQuestion.status == QuestionStatus.RESPONDED.value,
            )
        )
        if question is None:
            return None
        detail = _question_detail(db, question)
        return detail if detail.latest_professional_response is not None else None
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def request_question_analysis(
    db: Session,
    *,
    actor: User,
    question_id: UUID,
    external_ai: bool = False,
) -> QuestionAnalysis | None:
    """Append another immutable provider-bound analysis run for an owned question."""

    try:
        question = db.scalar(
            select(VaccineQuestion)
            .where(
                VaccineQuestion.id == question_id,
                VaccineQuestion.mode == "legacy",
                VaccineQuestion.asked_by_user_id == actor.id,
            )
            .with_for_update()
        )
        if question is None:
            return None

        analysis = _analysis_from_provider(db, question, external_ai=external_ai)
        db.add(analysis)
        if question.status != QuestionStatus.RESPONDED.value:
            question.status = QuestionStatus.AWAITING_REVIEW.value
        add_audit_event(
            db,
            action="question_analysis_requested",
            outcome="success",
            actor_user_id=actor.id,
            target_user_id=actor.id,
            details={"status": analysis.status, "ai_permission": "external_v1" if external_ai else "local_v1"},
        )
        db.commit()
        db.refresh(analysis)
        return analysis
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def _thread_query():
    """Fetch the newest eligible children with indexed lookups in one statement."""
    def latest(model, *criteria):
        return (
            select(model.id)
            .where(model.question_id == VaccineQuestion.id, *criteria)
            .order_by(model.created_at.desc(), model.id.desc())
            .limit(1).correlate(VaccineQuestion).scalar_subquery()
        )

    return (
        select(VaccineQuestion, QuestionAnalysis, ProfessionalResponse, QuestionReviewNote)
        .outerjoin(QuestionAnalysis, QuestionAnalysis.id == latest(QuestionAnalysis))
        .outerjoin(ProfessionalResponse, ProfessionalResponse.id == latest(
            ProfessionalResponse, ProfessionalResponse.status == ProfessionalResponseStatus.PUBLISHED.value
        ))
        .outerjoin(QuestionReviewNote, QuestionReviewNote.question_id == VaccineQuestion.id)
    )


def _threads(db, statement):
    statement = statement.order_by(QuestionReviewNote.created_at, QuestionReviewNote.id)
    threads = {}
    for question, analysis, response, note in db.execute(statement):
        if question.id not in threads:
            threads[question.id] = QuestionDetail(question, analysis, response, [])
        if note is not None:
            threads[question.id].review_notes.append(note)
    return list(threads.values())


def _thread_page(db, filters, order, offset, limit):
    # Page questions before joining notes so a thread never spans two pages.
    ids = (select(VaccineQuestion.id).where(*filters).order_by(*order)
           .offset(offset).limit(limit).correlate(None))
    return _threads(db, _thread_query().where(VaccineQuestion.id.in_(ids)).order_by(*order))


def list_owned_threads(db: Session, *, owner_id: UUID, offset=0, limit=None) -> list[QuestionDetail]:
    try:
        return _thread_page(db, [VaccineQuestion.asked_by_user_id == owner_id],
                            [VaccineQuestion.created_at.desc(), VaccineQuestion.id.desc()], offset, limit)
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def list_review_questions(db: Session, *, offset=0, limit=None) -> list[QuestionDetail]:
    try:
        normalized = func.lower(func.rtrim(func.ltrim(VaccineQuestion.content, " \t\r\n"), "!.?, \t\r\n"))
        return _thread_page(db, [
            VaccineQuestion.mode == "legacy",
            VaccineQuestion.status.in_((QuestionStatus.PENDING.value, QuestionStatus.AWAITING_REVIEW.value)),
            normalized.not_in(_COURTESY_MESSAGES),
        ], [VaccineQuestion.created_at, VaccineQuestion.id], offset, limit)
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def get_review_question_detail(
    db: Session,
    *,
    question_id: UUID,
) -> QuestionDetail | None:
    """Return only questions still requiring a professional response."""

    try:
        question = db.scalar(
            select(VaccineQuestion).where(
                VaccineQuestion.id == question_id,
                VaccineQuestion.mode == "legacy",
                VaccineQuestion.status.in_(
                    (
                        QuestionStatus.PENDING.value,
                        QuestionStatus.AWAITING_REVIEW.value,
                    )
                ),
            )
        )
        if question is not None and is_courtesy_message(question.content):
            return None
        return _question_detail(db, question) if question is not None else None
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def publish_professional_response(
    db: Session,
    *,
    actor: User,
    question_id: UUID,
    response_text: str,
    review_notes: str | None = None,
) -> ProfessionalResponse | None:
    """Publish a new answer while retaining every previous response row."""

    try:
        question = db.scalar(
            select(VaccineQuestion)
            .where(VaccineQuestion.id == question_id, VaccineQuestion.mode == "legacy")
            .with_for_update()
        )
        if question is None:
            return None

        db.execute(
            update(ProfessionalResponse)
            .where(
                ProfessionalResponse.question_id == question_id,
                ProfessionalResponse.status
                == ProfessionalResponseStatus.PUBLISHED.value,
            )
            .values(status=ProfessionalResponseStatus.SUPERSEDED.value)
        )
        response = ProfessionalResponse(
            question_id=question_id,
            professional_user_id=actor.id,
            response=response_text,
            status=ProfessionalResponseStatus.PUBLISHED.value,
        )
        db.add(response)
        if review_notes:
            db.add(
                QuestionReviewNote(
                    question_id=question_id,
                    reviewer_user_id=actor.id,
                    note=review_notes,
                )
            )
        question.status = QuestionStatus.RESPONDED.value
        add_audit_event(
            db,
            action="question_professional_response_published",
            outcome="success",
            actor_user_id=actor.id,
            target_user_id=question.asked_by_user_id,
            details={"status": ProfessionalResponseStatus.PUBLISHED.value},
        )
        db.commit()
        db.refresh(response)
        return response
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error


def add_answer_note(db: Session, *, actor: User, question_id: UUID,
                    analysis_id: UUID, note: str) -> QuestionReviewNote | None:
    """Share a note with the asker without publishing or replacing an answer."""
    try:
        question = db.scalar(
            select(VaccineQuestion).where(
                VaccineQuestion.id == question_id,
                VaccineQuestion.mode == "legacy",
            ).with_for_update()
        )
        if question is None or question.asked_by_user_id == actor.id or is_courtesy_message(question.content):
            return None
        analysis = _latest_analysis(db, question_id)
        if (analysis is None or analysis.id != analysis_id
                or analysis.status != QuestionAnalysisStatus.READY.value
                or not analysis.answer or not analysis.answer.strip()):
            return None
        entry = QuestionReviewNote(
            question_id=question_id, analysis_id=analysis_id,
            reviewer_user_id=actor.id, note=note,
        )
        db.add(entry)
        if question.is_guest and analysis.guest_receipt:
            enqueue(db, "ai", question.id, 1)
        add_audit_event(
            db, action="ai_answer_reviewed", outcome="success",
            actor_user_id=actor.id, target_user_id=question.asked_by_user_id,
            details={"analysis_id": str(analysis_id)},
        )
        db.commit()
        db.refresh(entry)
        return entry
    except SQLAlchemyError as error:
        db.rollback()
        raise QuestionPersistenceError from error
