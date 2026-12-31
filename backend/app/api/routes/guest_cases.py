"""Private conversation for one guest narrative and its assigned Health Expert."""
from typing import Annotated, Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.api.dependencies import require_permissions
from app.core.account import is_active_account
from app.core.config import settings
from app.core.permissions import Permission, has_permission
from app.database.dependencies import get_db
from app.models.fact_check import FactCheckResolution
from app.models.guest_case import GuestCaseMessage
from app.models.narrative import Narrative
from app.models.review import NarrativeAssignment
from app.models.user import User, UserRole
from app.schemas.narrative import NarrativeTrackingRequest
from app.services.guest_alerts import enqueue
from app.services.narratives import matches_guest_credentials
from app.services.rate_limit import enforce_rate_limit

router = APIRouter(tags=["Private guest follow-up"])
Database = Annotated[Session, Depends(get_db)]
Expert = Annotated[User, Depends(require_permissions(Permission.NARRATIVE_REVIEW))]


class Addition(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_sequence: int = Field(ge=0, strict=True)
    narrative_version: int = Field(ge=1, strict=True)
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class GuestAddition(NarrativeTrackingRequest, Addition):
    pass


class Message(BaseModel):
    sequence: int
    kind: Literal["guest", "expert_approved"]
    message: str


class Thread(BaseModel):
    narrative_version: int
    sequence: int
    closed: bool
    duplicate: bool = False
    messages: list[Message]


def followup_available():
    return settings.GUEST_CASE_FOLLOWUP_ENABLED and settings.RATE_LIMIT_ENABLED


def enabled(response):
    response.headers["Cache-Control"] = "no-store"
    if not followup_available():
        raise HTTPException(404, "Unavailable")


def guest_case(db, data, lock):
    query = select(Narrative).where(Narrative.reference == data.reference, Narrative.is_guest.is_(True))
    case = db.scalar(query.with_for_update() if lock else query)
    if not matches_guest_credentials(case, data.tracking_code):
        raise HTTPException(404, "Unavailable")
    return case


def staff_case(db, actor, assignment_id, lock):
    if not is_active_account(actor) or actor.role != UserRole.REVIEWER or not has_permission(actor, Permission.NARRATIVE_REVIEW):
        raise HTTPException(403, "Unavailable")
    query = select(Narrative).join(NarrativeAssignment).where(
        Narrative.is_guest.is_(True), NarrativeAssignment.id == assignment_id,
        NarrativeAssignment.status == "active", NarrativeAssignment.reviewer_id == actor.id)
    case = db.scalar(query.with_for_update() if lock else query)
    if case is None:
        raise HTTPException(404, "Unavailable")
    return case


def conversation(db, case, addition=None, assignment_id=None, expert_id=None):
    q = select(GuestCaseMessage).where(GuestCaseMessage.narrative_id == case.id)
    tail = db.scalar(select(func.max(GuestCaseMessage.sequence)).where(GuestCaseMessage.narrative_id == case.id)) or 0
    closed = db.scalar(select(FactCheckResolution.approval_version).where(FactCheckResolution.narrative_id == case.id).limit(1)) is not None
    duplicate = False
    if addition:
        kind = "expert_approved" if expert_id else "guest"
        if addition.narrative_version != case.version:
            raise HTTPException(409, "Revision changed")
        sequence = addition.expected_sequence + 1
        previous = db.get(GuestCaseMessage, (case.id, sequence))
        if previous and (previous.body, previous.kind, previous.assignment_id, previous.expert_id,
                         previous.narrative_version) == (addition.message, kind, assignment_id, expert_id, case.version):
            duplicate = True
        elif closed or tail != addition.expected_sequence:
            raise HTTPException(409, "Closed" if closed else "Conversation changed")
        else:
            db.add(GuestCaseMessage(narrative_id=case.id, sequence=sequence, narrative_version=case.version,
                body=addition.message, kind=kind, assignment_id=assignment_id, expert_id=expert_id))
            db.flush()
            if expert_id:
                enqueue(db,"narrative",case.id,sequence)
            tail = sequence
    rows = db.scalars(q.where((GuestCaseMessage.kind == "guest") |
        ((GuestCaseMessage.kind == "expert_approved") & (GuestCaseMessage.narrative_version == case.version)))
        .order_by(GuestCaseMessage.sequence)).all()
    result = Thread(narrative_version=case.version, sequence=tail, closed=closed, duplicate=duplicate,
        messages=[Message(sequence=row.sequence, kind=row.kind, message=row.body) for row in rows])
    if addition:
        db.commit()
    return result


def protect(db, request, scope):
    enforce_rate_limit(db, request, scope=scope, limit=settings.NARRATIVE_TRACK_RATE_LIMIT)


@router.post("/guest-follow-up/read", response_model=Thread)
def guest_read(data: NarrativeTrackingRequest, request: Request, response: Response, db: Database):
    """Read the private follow-up using guest credentials."""
    enabled(response)
    protect(db, request, "guest_case_read")
    return conversation(db, guest_case(db, data, False))


@router.post("/guest-follow-up/message", response_model=Thread)
def guest_append(data: GuestAddition, request: Request, response: Response, db: Database):
    """Add a guest message to the private follow-up."""
    enabled(response)
    protect(db, request, "guest_case_write")
    return conversation(db, guest_case(db, data, True), data)


@router.get("/assignments/{assignment_id}/guest-follow-up", response_model=Thread)
def expert_read(assignment_id: UUID, response: Response, db: Database, actor: Expert):
    """Read the guest conversation for an authorized assignment."""
    enabled(response)
    return conversation(db, staff_case(db, actor, assignment_id, False))


@router.post("/assignments/{assignment_id}/guest-follow-up/approve", response_model=Thread)
def expert_approve(assignment_id: UUID, data: Addition, request: Request, response: Response, db: Database, actor: Expert):
    """Approve the follow-up for this assignment."""
    enabled(response)
    protect(db, request, "guest_case_approval")
    return conversation(db, staff_case(db, actor, assignment_id, True), data, assignment_id, actor.id)
