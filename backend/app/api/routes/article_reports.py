from typing import Annotated, Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.api.dependencies import require_permissions
from app.core.config import settings
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.article_report import ArticleReport
from app.models.user import User
from app.models.vaccine_content import VaccineContent
from app.services.audit import add_audit_event
from app.services.rate_limit import enforce_rate_limit

router = APIRouter(tags=["Article reports"])
Database = Annotated[Session, Depends(get_db)]
Reader = Annotated[User, Depends(require_permissions(Permission.VACCINE_CONTENT_READ))]
Moderator = Annotated[User, Depends(require_permissions(Permission.VACCINE_CONTENT_MANAGE))]
Category = Literal["misleading", "inappropriate"]
Decision = Literal["dismissed", "resolved"]


class ReportInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    article_version: int = Field(ge=1, strict=True)
    category: Category
    note: str | None = Field(default=None, max_length=500)


class DecisionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    article_version: int = Field(ge=1, strict=True)
    decision: Decision


class QueueItem(BaseModel):
    id: int
    article_id: UUID
    article_version: int
    title: str
    category: Category
    note: str | None
    current_public_revision: bool


class Page(BaseModel):
    items: list[QueueItem]
    next_before: int | None


@router.post("/vaccine-content/{article_id}/reports")
def report(article_id: UUID, body: ReportInput, request: Request, actor: Reader, db: Database):
    """Report an issue with a vaccine article."""
    if not settings.RATE_LIMIT_ENABLED:
        raise HTTPException(503, "Report intake unavailable")
    enforce_rate_limit(db, request, scope="article_report", limit=settings.ARTICLE_REPORT_RATE_LIMIT, identity=str(actor.id))
    article = db.scalar(select(VaccineContent).where(VaccineContent.id == article_id,
        VaccineContent.status == "published").with_for_update())
    if article is None:
        raise HTTPException(404, "Article unavailable")
    if article.version != body.article_version:
        raise HTTPException(409, "Article revision changed")
    existing = db.scalar(select(ArticleReport.id).where(ArticleReport.article_id == article_id,
        ArticleReport.article_version == article.version, ArticleReport.reporter_id == actor.id))
    if existing is None:
        row = ArticleReport(article_id=article_id, article_version=article.version, reporter_id=actor.id,
                            category=body.category, note=body.note or None)
        db.add(row)
        try:
            db.flush()
            add_audit_event(db, action="article_report_received", outcome="success",
                            details={"report_id": row.id, "article_id": str(article_id), "version": article.version})
            db.commit()
        except SQLAlchemyError:
            db.rollback()
            raise HTTPException(503, "Report storage unavailable") from None
    return {"status":"received"}


@router.get("/admin/article-reports", response_model=Page)
def queue(actor: Moderator, db: Database, before: Annotated[int | None, Query(ge=1)] = None):
    """List article reports for moderation."""
    query = select(ArticleReport, VaccineContent).join(VaccineContent).where(ArticleReport.state == "open")
    if before is not None:
        query = query.where(ArticleReport.id < before)
    rows = db.execute(query.order_by(ArticleReport.id.desc()).limit(21)).all()
    items = [QueueItem(id=r.id, article_id=r.article_id, article_version=r.article_version, category=r.category,
                       note=r.note, title=a.title, current_public_revision=a.version == r.article_version and a.status == "published")
             for r,a in rows[:20]]
    return Page(items=items, next_before=items[-1].id if len(rows)>20 else None)


@router.post("/admin/article-reports/{report_id}/decision")
def decide(report_id: int, body: DecisionInput, actor: Moderator, db: Database):
    """Record a moderation decision for an article report."""
    result = db.execute(update(ArticleReport).where(ArticleReport.id == report_id, ArticleReport.state == "open",
        ArticleReport.article_version == body.article_version).values(state=body.decision).returning(ArticleReport.article_id))
    article_id = result.scalar_one_or_none()
    if article_id is None:
        db.rollback()
        raise HTTPException(409, "Report changed or unavailable")
    add_audit_event(db, action="article_report_decided", outcome="success", actor_user_id=actor.id,
                    details={"report_id": report_id, "article_id": str(article_id), "version": body.article_version,
                             "decision": body.decision})
    db.commit()
    return {"status": body.decision}
