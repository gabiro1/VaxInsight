"""Moderated product suggestions. Public responses omit authors and voters."""
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import require_authenticated_user, require_roles
from app.database.dependencies import get_db
from app.services.rate_limit import enforce_rate_limit

router = APIRouter(prefix="/feedback", tags=["Dashboard"])


class Idea(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=3, max_length=90)
    description: str = Field(min_length=5, max_length=600)
    category: Literal["Navigation", "Accessibility", "Feature", "Other"]


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["new", "planned", "done", "rejected"]


@router.get("")
def board(user=Depends(require_authenticated_user), db: Session = Depends(get_db)):
    """List published suggestions and include the pending queue for administrators."""
    return db.execute(text("""
        SELECT i.id, title, description, category, status, count(v.voter) AS votes,
               coalesce(bool_or(v.voter = :uid), false) AS voted
        FROM ideas i LEFT JOIN idea_votes v ON v.idea=i.id
        WHERE status IN ('new','planned','done') OR (:admin AND status='pending')
        GROUP BY i.id ORDER BY (status='pending') DESC, votes DESC, created DESC
    """), {"admin": user.role == "administrator", "uid": user.id}).mappings().all()


@router.post("", status_code=201)
def submit(body: Idea, request: Request, user=Depends(require_authenticated_user),
           db: Session = Depends(get_db)):
    """Submit an unpublished idea for manual moderation."""
    enforce_rate_limit(db, request, scope="ideas", limit=5, identity=str(user.id))
    key = uuid4()
    db.execute(text("""
        INSERT INTO ideas(id, author, title, description, category)
        VALUES (:id, :author, :title, :description, :category)
    """), {**body.model_dump(), "id": key, "author": user.id})
    db.commit()
    return {"id": key, "status": "pending"}


@router.patch("/{idea_id}")
def moderate(idea_id: UUID, body: Decision, admin=Depends(require_roles("administrator")),
             db: Session = Depends(get_db)):
    """Publish, change roadmap status or permanently discard an idea."""
    if body.status == "rejected":
        query = "DELETE FROM ideas WHERE id=:id"
    else:
        query = "UPDATE ideas SET status=:status WHERE id=:id AND author<>:admin"
    if not db.execute(text(query), {"status": body.status, "id": idea_id, "admin": admin.id}).rowcount:
        raise HTTPException(404, "No eligible idea")
    db.commit()
    return {"status": body.status}


@router.post("/{idea_id}/vote")
def vote(idea_id: UUID, request: Request, user=Depends(require_authenticated_user),
         db: Session = Depends(get_db)):
    """Record one vote per account for another person's approved idea."""
    enforce_rate_limit(db, request, scope="idea_votes", limit=60, identity=str(user.id))
    if not db.execute(text("""
        INSERT INTO idea_votes(idea,voter)
        SELECT id,:uid FROM ideas WHERE id=:id AND author<>:uid AND status IN ('new','planned','done')
        ON CONFLICT DO NOTHING RETURNING idea
    """), {"uid": user.id, "id": idea_id}).scalar():
        raise HTTPException(409, "Vote unavailable or already counted")
    db.commit()
    return {"voted": True}
