from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles, require_permissions
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.user import User, UserRole
from app.schemas.fact_check import Assignment, Decision, Draft, Receipt, StaffDetail, Versioned
from app.services import fact_checks

router = APIRouter(prefix="/narratives/{narrative_id}/private-fact-check", tags=["Private fact-checks"])
Database = Annotated[Session, Depends(get_db)]
Actor = Annotated[User, Depends(require_roles(UserRole.CHW, UserRole.REVIEWER))]
Manager = Annotated[User, Depends(require_permissions(Permission.NARRATIVE_ASSIGN))]


@router.put("/assignment", response_model=Receipt)
def assign(narrative_id: UUID, body: Assignment, db: Database, actor: Manager):
    """Assign a reviewer to a private fact-check."""
    return fact_checks.assign(db, actor, narrative_id, body)


@router.get("", response_model=StaffDetail)
def read(narrative_id: UUID, db: Database, actor: Actor):
    """Read the authorized private fact-check for a narrative."""
    return fact_checks.staff_detail(db, actor, narrative_id)


@router.put("/draft", response_model=Receipt)
def save(narrative_id: UUID, body: Draft, db: Database, actor: Actor):
    """Save the current fact-check draft without submitting it."""
    return fact_checks.edit(db, actor, narrative_id, body)


@router.post("/submit", response_model=Receipt)
def submit(narrative_id: UUID, body: Draft, db: Database, actor: Actor):
    """Submit the fact-check for a decision."""
    return fact_checks.edit(db, actor, narrative_id, body, submit=True)


@router.post("/decision", response_model=Receipt)
def decide(narrative_id: UUID, body: Decision, db: Database, actor: Actor):
    """Record a decision on a submitted fact-check."""
    return fact_checks.decide(db, actor, narrative_id, body)


@router.post("/resolve", response_model=Receipt)
def resolve(narrative_id: UUID, body: Versioned, db: Database,
            actor: Annotated[User, Depends(require_permissions(Permission.NARRATIVE_REVIEW))]):
    """Resolve a private fact-check."""
    return fact_checks.resolve(db, actor, narrative_id, body)
