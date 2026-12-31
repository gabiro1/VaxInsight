from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.api.dependencies import require_permissions
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.narrative import Narrative, NarrativeStatus
from app.models.review import NarrativeAssignment, AssignmentStatus
from app.models.user import User, UserRole, AccountStatus

router = APIRouter()
manager = require_permissions(Permission.NARRATIVE_ASSIGN)
PAGE_SIZE = 20


class Option(BaseModel):
    id: UUID
    label: str


class OptionsPage(BaseModel):
    items: list[Option]
    next_offset: int | None


@router.get("/reviews/assignment-options", response_model=OptionsPage, tags=["Narrative Reviews"])
def list_options(kind: Literal["narratives", "experts"], db: Annotated[Session, Depends(get_db)],
                 actor: Annotated[User, Depends(manager)], offset: Annotated[int, Query(ge=0)] = 0):
    """Find narratives or experts available for assignment."""
    if kind == "narratives":
        active = select(NarrativeAssignment.id).where(
            NarrativeAssignment.narrative_id == Narrative.id,
            NarrativeAssignment.status == AssignmentStatus.ACTIVE.value,
        ).exists()
        query = select(Narrative.id, Narrative.reference).where(
            Narrative.status == NarrativeStatus.SUBMITTED.value, ~active
        ).order_by(Narrative.submitted_at, Narrative.id)
    else:
        query = select(User.id, User.full_name).where(
            User.role == UserRole.REVIEWER.value, User.is_active.is_(True),
            or_(User.status == AccountStatus.ACTIVE.value, User.status.is_(None)),
        ).order_by(User.full_name, User.id)
    rows = db.execute(query.offset(offset).limit(PAGE_SIZE + 1)).all()
    return OptionsPage(items=[Option(id=id_, label=label or str(id_)) for id_, label in rows[:PAGE_SIZE]],
                       next_offset=offset + PAGE_SIZE if len(rows) > PAGE_SIZE else None)
