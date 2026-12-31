import secrets
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy import and_, or_, select, update
from sqlalchemy.orm import Session

from app.api.dependencies import require_permissions, require_roles
from app.core.config import settings
from app.core.account import is_active_account
from app.core.permissions import Permission, has_permission
from app.database.dependencies import get_db
from app.models.questions import VaccineQuestion
from app.models.user import User, UserRole
from app.schemas.questions import ExpertCitation, PrivateAnswerCreate, QuestionCreate
from app.services.question_routing import RULE_VERSION, classify
from app.services.narratives import _hash_tracking_code
from app.services.guest_alerts import enqueue
from app.services.guest_question_tracking import find_guest_question
from app.services.audit import add_audit_event
from app.services.rate_limit import enforce_rate_limit

router = APIRouter(tags=["Private human questions"])
Database = Annotated[Session, Depends(get_db)]
# A Health Expert reviews these private questions and cannot submit one to the
# same Health Expert queue. They may still use the separate public question and
# analysis workflow governed by QUESTION_CREATE.
Asker = Annotated[
    User,
    Depends(
        require_roles(
            UserRole.COMMUNITY_MEMBER.value,
            UserRole.CHW.value,
        )
    ),
]
Expert = Annotated[User, Depends(require_permissions(Permission.QUESTION_REVIEW))]


@router.post("/human-questions", status_code=201)
def ask(body: QuestionCreate, request: Request, actor: Asker, db: Database):
    """Send a private question to a human expert."""
    enforce_rate_limit(db, request, scope="question_write", limit=settings.QUESTION_RATE_LIMIT, identity=str(actor.id))
    question = VaccineQuestion(asked_by_user_id=actor.id, mode="private_human", is_guest=False,
                               content=body.content, language=body.language.value, topic=body.topic,
                               routing_category=classify(body.content), routing_rule_version=RULE_VERSION,
                               status="awaiting_review")
    db.add(question)
    db.flush()
    add_audit_event(db, action="private_question_created", outcome="success", actor_user_id=actor.id)
    result = {"id": question.id}
    db.commit()
    return result


class GuestReceipt(BaseModel):
    reference: UUID
    tracking_code: str


class GuestLookup(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reference: UUID | None = None
    tracking_code: SecretStr = Field(min_length=32, max_length=128)


class GuestAnswer(BaseModel):
    status: Literal["awaiting_review", "responded"]
    answer: str | None = None
    expert_supplied_citations: list[ExpertCitation] = Field(default_factory=list)


def guest_questions_enabled():
    return settings.GUEST_EXPERT_QUESTIONS_ENABLED and settings.RATE_LIMIT_ENABLED


def protect_guest(db, request, response, scope, limit):
    response.headers["Cache-Control"] = "no-store"
    tracking_only = scope == "guest_question_track" and settings.GUEST_QUESTION_TRACKING_ENABLED
    if not settings.RATE_LIMIT_ENABLED or not (guest_questions_enabled() or tracking_only):
        raise HTTPException(503, "Guest expert questions unavailable")
    enforce_rate_limit(db, request, scope=scope, limit=limit)


@router.post("/guest-human-questions", response_model=GuestReceipt, status_code=201)
def guest_ask(body: QuestionCreate, request: Request, response: Response, db: Database):
    """Send a private guest question to a human expert."""
    protect_guest(db, request, response, "guest_question_write", settings.QUESTION_RATE_LIMIT)
    code = secrets.token_urlsafe(32)
    question = VaccineQuestion(mode="private_guest", is_guest=True, guest_tracking_hash=_hash_tracking_code(code),
                               content=body.content, language=body.language.value, topic=body.topic,
                               routing_category=classify(body.content), routing_rule_version=RULE_VERSION,
                               status="awaiting_review")
    db.add(question)
    db.flush()
    receipt = GuestReceipt(reference=question.id, tracking_code=code)
    db.commit()
    return receipt


@router.post("/guest-human-questions/track", response_model=GuestAnswer)
def guest_track(body: GuestLookup, request: Request, response: Response, db: Database):
    """Look up a private guest question using its tracking credentials."""
    protect_guest(db, request, response, "guest_question_track", settings.NARRATIVE_TRACK_RATE_LIMIT)
    row = find_guest_question(db, body.tracking_code.get_secret_value(), body.reference)
    if row is None:
        raise HTTPException(404, "Invalid tracking details")
    if row.status == "responded":
        return GuestAnswer(status="responded", answer=row.private_answer,
                           expert_supplied_citations=row.private_citations or [])
    return GuestAnswer(status="awaiting_review")


def pending(actor):
    eligible = and_(VaccineQuestion.mode == "private_human", VaccineQuestion.is_guest.is_(False),
                    VaccineQuestion.asked_by_user_id != actor.id)
    if (guest_questions_enabled() and is_active_account(actor) and actor.role == "reviewer"
            and has_permission(actor, Permission.QUESTION_REVIEW)):
        eligible = or_(eligible, and_(VaccineQuestion.mode == "private_guest", VaccineQuestion.is_guest.is_(True),
                       VaccineQuestion.asked_by_user_id.is_(None), VaccineQuestion.guest_tracking_hash.is_not(None)))
    return eligible, VaccineQuestion.status == "awaiting_review"


@router.get("/review/human-questions")
def queue(actor: Expert, db: Database):
    """List private questions available to the expert."""
    rows = db.execute(select(VaccineQuestion.id, VaccineQuestion.content, VaccineQuestion.language,
                             VaccineQuestion.routing_category, VaccineQuestion.routing_rule_version, VaccineQuestion.is_guest)
                      .where(*pending(actor)).order_by(VaccineQuestion.created_at, VaccineQuestion.id))
    result = []
    for row in rows.mappings():
        item = dict(row)
        if item.pop("is_guest"):
            item["guest_code_delivery"] = True
        result.append(item)
    return result


@router.post("/review/human-questions/{question_id}/answer")
def answer(question_id: UUID, body: PrivateAnswerCreate, actor: Expert, db: Database):
    # Questions cannot be edited. The single pending-to-answered transition claims this exact question.
    """Respond privately to a question as an expert."""
    fields = {"private_answer": body.response, "status": "responded",
              "private_citations": [s.model_dump(mode="json") for s in body.citations] or None}
    statement = update(VaccineQuestion).where(VaccineQuestion.id == question_id, *pending(actor))
    if body.routing_category is not None:
        statement = statement.where(VaccineQuestion.routing_rule_version.is_not(None))
        fields["routing_category"] = body.routing_category
    result = db.execute(statement.values(**fields))
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "Question is no longer available")
    add_audit_event(db, action="private_question_answered", outcome="success", actor_user_id=actor.id,
                    details={"question_id": str(question_id)})
    if settings.GUEST_EMAIL_ALERTS_ENABLED and db.get(VaccineQuestion, question_id).mode == "private_guest":
        enqueue(db,"question",question_id,1)
    db.commit()
    return {"status": "responded"}
