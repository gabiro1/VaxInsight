from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.account import is_active_account
from app.core.permissions import Permission, has_permission
from app.services.guest_alerts import enqueue_review
from app.models.fact_check import FactCheckRevision, FactCheckResolution
from app.models.narrative import Narrative
from app.models.user import User, UserRole
from app.schemas.fact_check import OwnerReply, Receipt, StaffDetail


def conflict():
    raise HTTPException(409, "The private fact-check has changed or this action is unavailable")


def require_active_role(actor, role):
    if not is_active_account(actor) or actor.role != role:
        raise HTTPException(403, "Role unavailable for this action")


def latest(db, narrative_id):
    return db.scalar(select(FactCheckRevision).where(
        FactCheckRevision.narrative_id == narrative_id
    ).order_by(FactCheckRevision.version.desc()).limit(1))


def load_work(db, narrative_id, *, lock=False):
    query = select(Narrative).where(Narrative.id == narrative_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    narrative = db.scalar(query)
    if narrative is None:
        raise HTTPException(404, "Fact-check unavailable")
    return narrative, latest(db, narrative_id)


def require_assignee(actor, narrative, current, role):
    require_active_role(actor, role)
    if role == UserRole.CHW:
        return
    if current is None or current.state == "draft":
        raise HTTPException(404, "Fact-check unavailable")


def append(db, actor, narrative, current, expected, state, *, chw_id, expert_id,
           response="", sources=(), reason=None):
    version = current.version if current else 0
    if expected != version or (current and current.state in {"approved", "rejected"}):
        conflict()
    row = FactCheckRevision(narrative_id=narrative.id, narrative_version=narrative.version,
                            version=version + 1, state=state, actor_id=actor.id, chw_id=chw_id,
                            expert_id=expert_id, response=response, sources=list(sources),
                            internal_reason=reason)
    db.add(row)
    receipt = Receipt(version=row.version, state=state)
    if state == "approved":
        enqueue_review(db, narrative)
    db.commit()
    return receipt


def assign(db: Session, actor, narrative_id, data):
    require_active_role(actor, UserRole.ADMINISTRATOR)
    if not has_permission(actor, Permission.NARRATIVE_ASSIGN):
        raise HTTPException(403, "Assignment permission required")
    narrative, current = load_work(db, narrative_id, lock=True)
    if len({narrative.submitted_by_id, data.chw_id, data.expert_id}) != 3:
        raise HTTPException(422, "Submitter, drafter and expert must be distinct")
    for user_id, role in ((data.chw_id, UserRole.CHW), (data.expert_id, UserRole.REVIEWER)):
        user = db.get(User, user_id)
        if user is None or not is_active_account(user) or user.role != role:
            raise HTTPException(422, "Ineligible assignee")
    # Reassignment starts a fresh draft and invalidates outstanding decisions.
    return append(db, actor, narrative, current, data.expected_version, "draft",
                  chw_id=data.chw_id, expert_id=data.expert_id)


def eligible_approval(actor, narrative, current):
    return (current.state == "approved" and current.narrative_version == narrative.version
            and is_active_account(actor) and actor.role == UserRole.REVIEWER
            and has_permission(actor, Permission.NARRATIVE_REVIEW))


def resolve(db, actor, narrative_id, data):
    narrative, current = load_work(db, narrative_id, lock=True)
    require_assignee(actor, narrative, current, UserRole.REVIEWER)
    if current.version != data.expected_version or not eligible_approval(actor, narrative, current):
        conflict()
    key = (narrative_id, current.version)
    if db.get(FactCheckResolution, key) is None:
        db.add(FactCheckResolution(narrative_id=narrative_id, approval_version=current.version, actor_id=actor.id))
        db.commit()
    return Receipt(version=data.expected_version, state="resolved")


def staff_detail(db, actor, narrative_id):
    narrative, current = load_work(db, narrative_id)
    role = UserRole.CHW if getattr(actor, "role", None) == UserRole.CHW else UserRole.REVIEWER
    if role == UserRole.CHW and current is None:
        current = FactCheckRevision(
            narrative_id=narrative.id,
            version=1,
            narrative_version=narrative.version,
            state="draft",
            chw_id=actor.id,
            expert_id=None,
            actor_id=actor.id,
            response="",
            sources=[],
        )
        db.add(current)
        db.commit()
        db.refresh(current)
    require_assignee(actor, narrative, current, role)
    if role == UserRole.REVIEWER and current.state == "draft":
        raise HTTPException(404, "No submitted revision")
    resolved = (current.state == "approved" and current.narrative_version == narrative.version
                and db.get(FactCheckResolution, (narrative.id,current.version)) is not None)
    return StaffDetail(resolved=resolved, can_resolve=not resolved and eligible_approval(actor,narrative,current),
                       version=current.version, state=current.state, narrative=narrative.content,
                       response=current.response, sources=current.sources, internal_reason=current.internal_reason)


def edit(db, actor, narrative_id, data, *, submit=False):
    narrative, current = load_work(db, narrative_id, lock=True)
    require_active_role(actor, UserRole.CHW)
    if current is not None and (current.state not in {"draft", "returned"}
                                or narrative.version != current.narrative_version):
        conflict()
    if current is None and data.expected_version != 0:
        conflict()
    return append(db, actor, narrative, current, data.expected_version, "submitted" if submit else "draft",
                  chw_id=actor.id, expert_id=current.expert_id if current else None, response=data.response,
                  sources=[source.model_dump(mode="json") for source in data.sources])


def decide(db, actor, narrative_id, data):
    narrative, current = load_work(db, narrative_id, lock=True)
    require_active_role(actor, UserRole.REVIEWER)
    if (current is None or current.state != "submitted"
            or narrative.version != current.narrative_version):
        conflict()
    return append(db, actor, narrative, current, data.expected_version, data.state,
                  chw_id=current.chw_id, expert_id=actor.id, response=current.response,
                  sources=current.sources, reason=data.internal_reason)


def visible_approval_conditions(owner_id):
    return (Narrative.submitted_by_id == owner_id,
            FactCheckRevision.state == "approved",
            FactCheckRevision.narrative_version == Narrative.version)


def owner_reply(db, narrative_id, owner_id):
    row = db.scalar(select(FactCheckRevision).join(Narrative).where(
        Narrative.id == narrative_id, *visible_approval_conditions(owner_id),
    ))
    return OwnerReply(response=row.response, sources=row.sources,
                      resolved=db.get(FactCheckResolution,(narrative_id,row.version)) is not None) if row else None
