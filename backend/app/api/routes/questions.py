from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.dependencies import allow_guest_or_permission, require_permissions
from app.api.docs import documented_responses
from app.core.config import settings
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.user import User
from app.schemas.questions import (
    AnswerNoteCreate, GuestReviewLookup, GuestReviewStatus,
    QuestionReviewNoteResponse,
    GuestQuestionSubmissionResponse,
    ProfessionalResponseCreate,
    ProfessionalResponseResponse,
    PublicProfessionalResponseResponse,
    PublicQuestionAnalysisResponse,
    PublicQuestionDetailResponse,
    PublicQuestionResponse,
    QuestionAnalysisResponse,
    AnalysisConsent, AssistantQuestionCreate,
    QuestionDetailResponse,
    VaccineQuestionResponse,
)
from app.services.questions import (
    add_answer_note,
    create_question,
    get_owned_question_detail,
    get_public_question_detail,
    get_review_question_detail,
    list_owned_questions,
    list_owned_threads,
    list_review_questions,
    publish_professional_response,
    request_question_analysis,
)
from app.services.rate_limit import enforce_rate_limit

from app.api.routes import human_questions

router = APIRouter()
router.include_router(human_questions.router)
question_create_dependency = allow_guest_or_permission(Permission.QUESTION_CREATE)
question_read_dependency = require_permissions(Permission.QUESTION_READ_OWN)
question_detail_dependency = require_permissions(
    Permission.QUESTION_READ_OWN,
    Permission.VACCINE_ANALYSIS_READ,
)
question_analysis_dependency = require_permissions(
    Permission.QUESTION_READ_OWN,
    Permission.VACCINE_ANALYSIS_REQUEST,
)
question_review_dependency = require_permissions(Permission.QUESTION_REVIEW)


def _question_detail_response(detail, *, owner_view=False) -> QuestionDetailResponse:
    notes = [
        n for n in detail.review_notes
        if detail.latest_analysis is not None and n.analysis_id == detail.latest_analysis.id
    ]
    return QuestionDetailResponse(
        reviewed_at=notes[-1].created_at if notes else None,
        answer_notes=notes,
        expert_supplied_citations=(detail.question.private_citations or [])
        if owner_view and detail.question.mode == "private_human" and detail.question.private_answer else [],
        private_answer=detail.question.private_answer if detail.question.mode == "private_human" else None,
        review_notes=[n for n in detail.review_notes if n.analysis_id is None] if owner_view else [],
        question=VaccineQuestionResponse.model_validate(detail.question),
        latest_analysis=(
            QuestionAnalysisResponse.model_validate(detail.latest_analysis)
            if detail.latest_analysis is not None
            else None
        ),
        latest_professional_response=(
            ProfessionalResponseResponse.model_validate(
                detail.latest_professional_response
            )
            if detail.latest_professional_response is not None
            else None
        ),
    )


def _guest_question_submission_response(detail) -> GuestQuestionSubmissionResponse:
    return GuestQuestionSubmissionResponse(
        review_receipt=detail.latest_analysis.guest_receipt if detail.latest_analysis else None,
        question=PublicQuestionResponse.model_validate(detail.question),
        latest_analysis=(
            PublicQuestionAnalysisResponse.model_validate(detail.latest_analysis)
            if detail.latest_analysis is not None
            else None
        ),
        latest_professional_response=(
            PublicProfessionalResponseResponse.model_validate(
                detail.latest_professional_response
            )
            if detail.latest_professional_response is not None
            else None
        ),
    )


@router.post(
    "/questions",
    response_model=QuestionDetailResponse | GuestQuestionSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
    response_description=(
        "The created question detail. Guest submissions receive a public-safe "
        "projection with the bounded AI answer and without identity or internal "
        "provider fields."
    ),
    summary="Ask a vaccine question",
    description=(
        "Create an authenticated or guest question and append one immutable analysis "
        "run through the configured provider boundary. Authenticated responses include "
        "the full analysis run; guest responses include only the public-safe answer, "
        "explanation, limitations, and status. If no approved provider is configured, "
        "the run is recorded as unavailable and the question awaits professional review."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_429_TOO_MANY_REQUESTS,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Questions"],
    openapi_extra={"security": [{}]},
)
def ask_question(
    request: Request,
    question_data: AssistantQuestionCreate,
    current_user: User | None = Depends(question_create_dependency),
    db: Session = Depends(get_db),
):
    enforce_rate_limit(
        db,
        request,
        scope="question_write",
        limit=settings.QUESTION_RATE_LIMIT,
        identity=str(current_user.id) if current_user is not None else None,
    )
    detail = create_question(
        db,
        actor=current_user,
        content=question_data.content,
        language=question_data.language,
        topic=question_data.topic,
        external_ai=question_data.external_ai,
        request=request,
    )
    return (
        _guest_question_submission_response(detail)
        if current_user is None
        else _question_detail_response(detail)
    )


@router.get(
    "/questions/{question_id}/public",
    response_model=PublicQuestionDetailResponse,
    status_code=status.HTTP_200_OK,
    response_description="A question with its published professional answer.",
    summary="Read a published question answer",
    description=(
        "Return only the public question text and published professional answer. "
        "Questions without a published answer remain private to their owner."
    ),
    responses=documented_responses(
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Questions"],
)
def get_public_question(
    question_id: UUID,
    db: Session = Depends(get_db),
):
    detail = get_public_question_detail(db, question_id=question_id)
    if detail is None or detail.latest_professional_response is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Published question answer not found",
        )
    return PublicQuestionDetailResponse(
        question=PublicQuestionResponse.model_validate(
            detail.question,
            from_attributes=True,
        ),
        latest_professional_response=PublicProfessionalResponseResponse.model_validate(
            detail.latest_professional_response,
            from_attributes=True,
        ),
    )


@router.get(
    "/questions",
    response_model=list[VaccineQuestionResponse],
    status_code=status.HTTP_200_OK,
    response_description="Questions owned by the authenticated account.",
    summary="List owned questions",
    description="Return only questions asked by the authenticated account.",
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Questions"],
)
def list_questions(
    current_user: User = Depends(question_read_dependency),
    db: Session = Depends(get_db),
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
):
    return list_owned_questions(db, offset=offset, limit=limit, owner_id=current_user.id)


@router.get("/questions/threads", response_model=list[QuestionDetailResponse], tags=["Questions"])
def question_threads(
    current_user: User = Depends(question_detail_dependency),
    db: Session = Depends(get_db),
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
):
    """List the signed-in user's question threads."""
    return [_question_detail_response(item, owner_view=True)
            for item in list_owned_threads(db, offset=offset, limit=limit, owner_id=current_user.id)]


@router.get(
    "/questions/{question_id}",
    response_model=QuestionDetailResponse,
    status_code=status.HTTP_200_OK,
    response_description="The owner-safe question detail.",
    summary="Get an owned question",
    description=(
        "Return the question, latest analysis run, and latest published professional "
        "response only when the authenticated account owns the question."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Questions"],
)
def get_question(
    question_id: UUID,
    current_user: User = Depends(question_detail_dependency),
    db: Session = Depends(get_db),
):
    detail = get_owned_question_detail(
        db,
        question_id=question_id,
        owner_id=current_user.id,
    )
    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found",
        )
    return _question_detail_response(detail, owner_view=True)


@router.post(
    "/questions/{question_id}/analysis",
    response_model=QuestionAnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    response_description="The newly created immutable analysis run.",
    summary="Request another question analysis",
    description=(
        "Append another analysis run through the same explicit provider boundary. An "
        "unavailable provider never creates fabricated AI or medical output."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_429_TOO_MANY_REQUESTS,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Questions"],
)
def request_analysis(
    question_id: UUID,
    request: Request,
    current_user: User = Depends(question_analysis_dependency),
    db: Session = Depends(get_db),
    consent: AnalysisConsent | None = None,
):
    enforce_rate_limit(
        db,
        request,
        scope="question_analysis",
        limit=settings.QUESTION_RATE_LIMIT,
        identity=str(current_user.id),
    )
    analysis = request_question_analysis(
        db,
        external_ai=bool(consent and consent.external_ai),
        actor=current_user,
        question_id=question_id,
    )
    if analysis is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found",
        )
    return analysis


@router.get(
    "/review/questions",
    response_model=list[QuestionDetailResponse],
    status_code=status.HTTP_200_OK,
    response_description="Questions awaiting professional response.",
    summary="List questions for professional review",
    description=(
        "Return the unassigned Health Expert queue. The question, latest analysis, and "
        "latest published response are available only to Health Experts."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Question Reviews"],
)
def list_questions_for_review(
    _current_user: User = Depends(question_review_dependency),
    db: Session = Depends(get_db),
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
):
    return [_question_detail_response(item) for item in list_review_questions(db, offset=offset, limit=limit)]


@router.get(
    "/review/questions/{question_id}",
    response_model=QuestionDetailResponse,
    status_code=status.HTTP_200_OK,
    response_description="One question awaiting professional response.",
    summary="Get a question for professional review",
    description="Return one queue item and its separate analysis output to a Health Expert.",
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Question Reviews"],
)
def get_question_for_review(
    question_id: UUID,
    _current_user: User = Depends(question_review_dependency),
    db: Session = Depends(get_db),
):
    detail = get_review_question_detail(db, question_id=question_id)
    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question is not awaiting professional review",
        )
    return _question_detail_response(detail)


@router.post(
    "/review/questions/{question_id}/response",
    response_model=ProfessionalResponseResponse,
    status_code=status.HTTP_201_CREATED,
    response_description="The newly published professional response.",
    summary="Publish a professional response",
    description=(
        "Publish a public professional answer, mark prior published answers as "
        "superseded, preserve the prior rows, and mark the question responded."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Question Reviews"],
)
def publish_response(
    question_id: UUID,
    response_data: ProfessionalResponseCreate,
    current_user: User = Depends(question_review_dependency),
    db: Session = Depends(get_db),
):
    response = publish_professional_response(
        db,
        actor=current_user,
        question_id=question_id,
        response_text=response_data.response,
        review_notes=response_data.review_notes,
    )
    if response is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found",
        )
    return response


@router.post(
    "/review/questions/{question_id}/analyses/{analysis_id}/notes",
    response_model=QuestionReviewNoteResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Question Reviews"],
)
def note_ai_answer(
    question_id: UUID, analysis_id: UUID, payload: AnswerNoteCreate,
    current_user: User = Depends(question_review_dependency),
    db: Session = Depends(get_db),
):
    """Attach a user-visible expert note to the current ready answer without publishing a professional response."""
    entry = add_answer_note(db, actor=current_user, question_id=question_id,
                            analysis_id=analysis_id, note=payload.note)
    if entry is None:
        raise HTTPException(status_code=409, detail="This answer is unavailable for review. Refresh the question before adding a note.")
    return entry

@router.post("/questions/guest/review-status", response_model=GuestReviewStatus, tags=["Questions"])
def guest_review_status(payload: GuestReviewLookup, db: Session = Depends(get_db)):
    """Return only notes on the guest answer identified by this private receipt."""
    from sqlalchemy import select
    from app.models.questions import QuestionAnalysis, QuestionReviewNote, VaccineQuestion

    analysis = db.scalar(select(QuestionAnalysis).join(
        VaccineQuestion, VaccineQuestion.id == QuestionAnalysis.question_id
    ).where(QuestionAnalysis.guest_receipt == payload.receipt,
            VaccineQuestion.is_guest.is_(True), VaccineQuestion.mode == "legacy"))
    if analysis is None:
        raise HTTPException(status_code=404, detail="Answer not found")
    notes = list(db.scalars(select(QuestionReviewNote).where(
        QuestionReviewNote.analysis_id == analysis.id
    ).order_by(QuestionReviewNote.created_at, QuestionReviewNote.id)))
    return {"reviewed_at": notes[-1].created_at if notes else None,
            "answer_notes": [{"note": n.note, "created_at": n.created_at} for n in notes]}
