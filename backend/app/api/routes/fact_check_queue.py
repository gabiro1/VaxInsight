from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_, select

from app.api.dependencies import require_roles
from app.api.routes.fact_checks import Database, Manager
from app.core.permissions import Permission, has_permission
from app.models.fact_check import FactCheckRevision as Revision
from app.models.narrative import Narrative
from app.models.user import User, UserRole
from app.services.fact_checks import load_work, require_active_role

router = APIRouter(prefix="/private-fact-checks", tags=["Private fact-checks"])
Staff = Annotated[User, Depends(require_roles(UserRole.ADMINISTRATOR, UserRole.CHW, UserRole.REVIEWER))]
Offset = Annotated[int, Query(ge=0)]
PAGE_SIZE = 30


def require_manager(actor):
    require_active_role(actor, UserRole.ADMINISTRATOR)
    if not has_permission(actor, Permission.NARRATIVE_ASSIGN):
        raise HTTPException(403, "Assignment permission required")


@router.get("")
def queue(db: Database, actor: Staff, offset: Offset = 0):
    role = actor.role
    if role == UserRole.ADMINISTRATOR:
        require_manager(actor)
    elif role in (UserRole.CHW, UserRole.REVIEWER):
        require_active_role(actor, role)
    else:
        raise HTTPException(403, "Staff access required")
    latest = select(Revision.narrative_id, func.max(Revision.version).label("version")).group_by(
        Revision.narrative_id).subquery()
    query = select(Narrative.id, Narrative.reference, Revision.version, Revision.state).outerjoin(
        latest, latest.c.narrative_id == Narrative.id).outerjoin(Revision, and_(
            Revision.narrative_id == Narrative.id, Revision.version == latest.c.version
        )).where(Narrative.is_guest.is_(False))
    if role != UserRole.ADMINISTRATOR:
        assigned = Revision.chw_id if role == UserRole.CHW else Revision.expert_id
        query = query.where(assigned == actor.id, Narrative.submitted_by_id != actor.id)
        if role == UserRole.REVIEWER:
            query = query.where(Revision.state != "draft")
    rows = db.execute(query.order_by(Narrative.id).offset(offset).limit(PAGE_SIZE + 1)).all()
    return {"items": [dict(row._mapping) for row in rows[:PAGE_SIZE]],
            "next_offset": offset + PAGE_SIZE if len(rows) > PAGE_SIZE else None}


@router.get("/{narrative_id}/eligible")
def eligible(narrative_id: UUID, db: Database, actor: Manager, offset: Offset = 0):
    require_manager(actor)
    narrative, current = load_work(db, narrative_id)
    query = select(User.id, User.role, User.full_name).where(
        User.is_active.is_(True), or_(User.status.is_(None), User.status == "active"),
        User.role.in_([UserRole.CHW, UserRole.REVIEWER]), User.id != narrative.submitted_by_id
    ).order_by(User.role, User.full_name, User.id)
    rows = db.execute(query.offset(offset).limit(PAGE_SIZE + 1)).all()
    return {"items": [dict(row._mapping) for row in rows[:PAGE_SIZE]],
            "next_offset": offset + PAGE_SIZE if len(rows) > PAGE_SIZE else None,
            "version": current.version if current else 0, "state": current.state if current else None}
