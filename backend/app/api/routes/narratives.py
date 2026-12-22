from datetime import datetime
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Request,
    UploadFile,
    status,
)
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.dependencies import (
    allow_guest_or_permission,
    require_permissions,
    require_roles,
)
from app.api.routes import fact_checks, fact_check_queue, guest_cases, guest_alert_settings
from app.schemas.fact_check import OwnerTracking
from app.services.fact_checks import owner_reply
from app.api.docs import documented_responses
from app.core.config import settings
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.user import User, UserRole
from app.schemas.narrative import (
    NarrativeCreate,
    NarrativeHistoryQuery,
    NarrativeImportResponse,
    NarrativeListQuery,
    NarrativePageResponse,
    NarrativeResponse,
    NarrativeRevisionPageResponse,
    NarrativeTrackingRequest,
    NarrativeTrackingResponse,
    NarrativeUpdate,
    PublishedNarrativePageResponse,
    PublishedNarrativeQuery,
    PublishedNarrativeResponse,
)
from app.services.narrative_import import (
    MAX_IMPORT_FILE_BYTES,
    NarrativeImportError,
    NarrativeImportValidationError,
    import_narratives,
)
from app.services.narratives import (
    NarrativeNotEditable,
    create_narrative_submission,
    get_guest_narrative_tracking,
    get_owned_narrative,
    get_owned_narrative_tracking,
    list_owned_narrative_revisions,
    list_owned_narratives,
    list_published_narratives,
    update_owned_narrative,
)
from app.services.rate_limit import enforce_rate_limit

router = APIRouter()
router.include_router(guest_alert_settings.router)
router.include_router(guest_cases.router)
router.include_router(fact_checks.router)
router.include_router(fact_check_queue.router)
narrative_create_dependency = allow_guest_or_permission(Permission.NARRATIVE_CREATE)
narrative_read_own_dependency = require_permissions(Permission.NARRATIVE_READ_OWN)
narrative_update_own_dependency = require_permissions(Permission.NARRATIVE_UPDATE_OWN)
narrative_import_dependency = require_roles(UserRole.ADMINISTRATOR.value)


@router.post(
    "/admin/narratives/import",
    response_model=NarrativeImportResponse,
    status_code=status.HTTP_201_CREATED,
    response_description="The imported administrator-owned narrative batch.",
    summary="Import narratives from a CSV or Excel file",
    description=(
        "Validate and atomically create submitted narratives owned by the importing "
        "administrator. The file must contain a content or narrative column and may "
        "include language, topic, and source_context columns."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Narratives"],
)
def import_narrative_file(
    file: UploadFile = File(...),
    current_user: User = Depends(narrative_import_dependency),
    db: Session = Depends(get_db),
):
    try:
        summary = import_narratives(
            db,
            actor=current_user,
            filename=file.filename,
            file_data=file.file.read(MAX_IMPORT_FILE_BYTES + 1),
        )
    except NarrativeImportValidationError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": str(error), "errors": error.errors},
        ) from None
    except NarrativeImportError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(error),
        ) from None

    return summary


def get_narrative_list_query(
    page: int = Query(default=1, ge=1, le=10_000),
    page_size: int = Query(default=20, ge=1, le=100),
    narrative_status: str | None = Query(
        default=None,
        alias="status",
        description="Filter by the supported narrative lifecycle state.",
    ),
    submitted_after: datetime | None = Query(default=None),
    submitted_before: datetime | None = Query(default=None),
) -> NarrativeListQuery:
    try:
        return NarrativeListQuery(
            page=page,
            page_size=page_size,
            status=narrative_status,
            submitted_after=submitted_after,
            submitted_before=submitted_before,
        )
    except ValidationError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid narrative filters",
        ) from error


def get_narrative_history_query(
    page: int = Query(default=1, ge=1, le=10_000),
    page_size: int = Query(default=20, ge=1, le=100),
) -> NarrativeHistoryQuery:
    return NarrativeHistoryQuery(page=page, page_size=page_size)


def get_published_narrative_query(
    page: int = Query(default=1, ge=1, le=10_000),
    page_size: int = Query(default=20, ge=1, le=100),
    language: str | None = Query(default=None),
    topic: str | None = Query(default=None),
) -> PublishedNarrativeQuery:
    try:
        return PublishedNarrativeQuery(
            page=page,
            page_size=page_size,
            language=language,
            topic=topic,
        )
    except ValidationError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid published narrative filters",
        ) from error


@router.post(
    "/narratives",
    response_model=NarrativeResponse,
    status_code=status.HTTP_201_CREATED,
    response_description="The owner-scoped narrative record.",
    summary="Submit a narrative record",
    description=(
        "Store a validated narrative for an authenticated account or guest submitter. "
        "Guest submissions are not owner-readable and do not create an account."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
    openapi_extra={"security": [{}]},
)
def submit_narrative(
    request: Request,
    narrative_data: NarrativeCreate,
    current_user: User | None = Depends(narrative_create_dependency),
    db: Session = Depends(get_db),
):
    enforce_rate_limit(
        db,
        request,
        scope="narrative_write",
        limit=settings.NARRATIVE_RATE_LIMIT,
        identity=str(current_user.id) if current_user is not None else None,
    )
    submission = create_narrative_submission(
        db,
        actor=current_user,
        content=narrative_data.content,
        language=narrative_data.language,
        topic=narrative_data.topic,
        source_context=narrative_data.source_context,
        request=request,
    )
    response = NarrativeResponse.model_validate(
        submission.narrative,
        from_attributes=True,
    )
    return response.model_copy(update={"tracking_code": submission.tracking_code})


def _tracking_response(tracking) -> NarrativeTrackingResponse:
    response = tracking.reviewer_response
    response_text = (
        response.public_message
        if response
        else tracking.fact_check_response or tracking.narrative.published_content
    )
    response_date = (
        response.reviewed_at
        if response
        else tracking.fact_check_response_date or tracking.narrative.published_at
    )
    return NarrativeTrackingResponse(
        reference=tracking.narrative.reference,
        is_guest=tracking.narrative.is_guest,
        content=tracking.narrative.content,
        language=tracking.narrative.language,
        topic=tracking.narrative.topic,
        submitted_at=tracking.narrative.submitted_at,
        updated_at=tracking.narrative.updated_at,
        current_status=tracking.current_status,
        events=[
            {"status": event_status, "occurred_at": occurred_at}
            for event_status, occurred_at in tracking.events
        ],
        reviewer_response=response_text,
        response_date=response_date,
        evidence=[
            {
                "id": item.id,
                "source_title": item.source_title,
                "publisher": item.publisher,
                "url": item.url,
                "publication_date": item.publication_date,
                "accessed_at": item.accessed_at,
                "relevance": item.relevance,
            }
            for item in tracking.evidence
        ],
    )


@router.post(
    "/narratives/track",
    response_model=NarrativeTrackingResponse,
    status_code=status.HTTP_200_OK,
    response_description="The securely authorized narrative tracking view.",
    summary="Track a narrative submission",
    description=(
        "Return submission progress and explicitly submitter-facing review content "
        "when the supplied human-readable reference and guest tracking credential match. "
        "Invalid credentials return the same not-found response as an unknown reference."
    ),
    responses=documented_responses(
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def track_guest_narrative(
    request: Request,
    tracking_data: NarrativeTrackingRequest,
    db: Session = Depends(get_db),
):
    enforce_rate_limit(
        db,
        request,
        scope="narrative_tracking",
        limit=settings.NARRATIVE_TRACK_RATE_LIMIT,
    )
    tracking = get_guest_narrative_tracking(
        db,
        reference=tracking_data.reference,
        tracking_code=tracking_data.tracking_code,
    )
    if tracking is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Narrative not found or tracking details invalid",
        )
    return _tracking_response(tracking)


@router.get(
    "/narratives",
    response_model=NarrativePageResponse,
    status_code=status.HTTP_200_OK,
    response_description="The authenticated user's narrative page.",
    summary="List owned narrative records",
    description=(
        "Return only narratives submitted by the authenticated account, with "
        "database-side pagination and neutral filters."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def list_narratives(
    query: NarrativeListQuery = Depends(get_narrative_list_query),
    current_user: User = Depends(narrative_read_own_dependency),
    db: Session = Depends(get_db),
):
    result = list_owned_narratives(
        db,
        owner_id=current_user.id,
        page=query.page,
        page_size=query.page_size,
        status=query.status,
        submitted_after=query.submitted_after,
        submitted_before=query.submitted_before,
    )
    return NarrativePageResponse(
        items=result.narratives,
        page=query.page,
        page_size=query.page_size,
        total=result.total,
        total_pages=(result.total + query.page_size - 1) // query.page_size,
    )


@router.get(
    "/narratives/published",
    response_model=PublishedNarrativePageResponse,
    status_code=status.HTTP_200_OK,
    response_description="Health Expert-approved vaccine communication.",
    summary="List approved narrative communications",
    description=(
        "Return only anonymized communication messages explicitly published after "
        "Health Expert review. Raw CHW submissions and internal review records are "
        "never returned by this endpoint."
    ),
    responses=documented_responses(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def list_published_narrative_communications(
    query: PublishedNarrativeQuery = Depends(get_published_narrative_query),
    db: Session = Depends(get_db),
):
    result = list_published_narratives(
        db,
        page=query.page,
        page_size=query.page_size,
        language=query.language,
        topic=query.topic,
    )
    items = [
        PublishedNarrativeResponse.model_validate(
            narrative,
            from_attributes=True,
        )
        for narrative in result.narratives
    ]
    return PublishedNarrativePageResponse(
        items=items,
        page=query.page,
        page_size=query.page_size,
        total=result.total,
        total_pages=(result.total + query.page_size - 1) // query.page_size,
    )


@router.get(
    "/narratives/{narrative_id}/history",
    response_model=NarrativeRevisionPageResponse,
    status_code=status.HTTP_200_OK,
    response_description="The owner-visible narrative revision history.",
    summary="List narrative history",
    description=(
        "Return immutable content revisions for a narrative owned by the "
        "authenticated account. Health Expert and administrator access is not implied."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def list_narrative_history(
    narrative_id: UUID,
    query: NarrativeHistoryQuery = Depends(get_narrative_history_query),
    current_user: User = Depends(narrative_read_own_dependency),
    db: Session = Depends(get_db),
):
    result = list_owned_narrative_revisions(
        db,
        owner_id=current_user.id,
        narrative_id=narrative_id,
        page=query.page,
        page_size=query.page_size,
    )
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Narrative not found",
        )
    return NarrativeRevisionPageResponse(
        items=result.revisions,
        page=query.page,
        page_size=query.page_size,
        total=result.total,
        total_pages=(result.total + query.page_size - 1) // query.page_size,
    )


@router.get(
    "/narratives/{narrative_id}/tracking",
    response_model=OwnerTracking,
    status_code=status.HTTP_200_OK,
    response_description="The authenticated owner's narrative tracking view.",
    summary="Get owned narrative tracking",
    description=(
        "Return the same progress view available to a guest with the secure tracking "
        "credential, using the authenticated submitter's ownership instead."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def get_narrative_tracking(
    narrative_id: UUID,
    current_user: User = Depends(narrative_read_own_dependency),
    db: Session = Depends(get_db),
):
    tracking = get_owned_narrative_tracking(
        db,
        narrative_id=narrative_id,
        owner_id=current_user.id,
    )
    if tracking is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Narrative not found",
        )
    return OwnerTracking(
        **_tracking_response(tracking).model_dump(),
        approved_fact_check=owner_reply(db, narrative_id, current_user.id),
    )


@router.get(
    "/narratives/{narrative_id}",
    response_model=NarrativeResponse,
    status_code=status.HTTP_200_OK,
    response_description="The requested owner-scoped narrative record.",
    summary="Get an owned narrative",
    description=(
        "Return a narrative only when it belongs to the authenticated account. "
        "No model prediction or health conclusion is included."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def get_narrative(
    narrative_id: UUID,
    current_user: User = Depends(narrative_read_own_dependency),
    db: Session = Depends(get_db),
):
    narrative = get_owned_narrative(
        db,
        narrative_id=narrative_id,
        owner_id=current_user.id,
    )
    if narrative is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Narrative not found",
        )
    return narrative


@router.patch(
    "/narratives/{narrative_id}",
    response_model=NarrativeResponse,
    status_code=status.HTTP_200_OK,
    response_description="The updated owner-scoped narrative record.",
    summary="Update an owned narrative",
    description=(
        "Update narrative content while retaining the neutral submitted state and "
        "appending an immutable revision. Lifecycle transitions are not exposed."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_409_CONFLICT,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    ),
    tags=["Narratives"],
)
def update_narrative(
    narrative_id: UUID,
    request: Request,
    narrative_data: NarrativeUpdate,
    current_user: User = Depends(narrative_update_own_dependency),
    db: Session = Depends(get_db),
):
    enforce_rate_limit(
        db,
        request,
        scope="narrative_write",
        limit=settings.NARRATIVE_RATE_LIMIT,
        identity=str(current_user.id),
    )
    try:
        narrative = update_owned_narrative(
            db,
            actor=current_user,
            narrative_id=narrative_id,
            content=narrative_data.content,
            language=narrative_data.language,
            topic=narrative_data.topic,
            source_context=narrative_data.source_context,
        )
    except NarrativeNotEditable:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Narrative cannot be updated in its current state",
        ) from None

    if narrative is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Narrative not found",
        )
    return narrative
