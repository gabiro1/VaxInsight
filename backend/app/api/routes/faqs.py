from typing import Annotated, Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.dependencies import require_roles
from app.database.dependencies import get_db
from app.models.faq import FAQ
from app.models.user import User, UserRole
from app.schemas.questions import ExpertCitation
from app.services.audit import add_audit_event

router = APIRouter(tags=["FAQs"])
Database = Annotated[Session, Depends(get_db)]
Editor = Annotated[User, Depends(require_roles(UserRole.ADMINISTRATOR))]
Reviewer = Annotated[User, Depends(require_roles(UserRole.REVIEWER))]
Locale = Literal["en","rw","fr"]


class Draft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    locale: Locale
    kind: Literal["support","health"]
    question: str = Field(min_length=1,max_length=250)
    answer: str = Field(min_length=1,max_length=5000)
    citations: list[ExpertCitation] = Field(default_factory=list,max_length=5)

    @model_validator(mode="after")
    def check_sources(self):
        if self.kind == "health" and not self.citations:
            raise ValueError("Health FAQs need attributed sources")
        urls = [str(c.url) for c in self.citations]
        if len(set(urls)) != len(urls) or any(len(u)>2048 for u in urls):
            raise ValueError("Use distinct bounded citation URLs")
        return self


class Version(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int = Field(ge=1,strict=True)


class Edit(Draft, Version):
    pass


def view(row):
    return {**row.draft,"id":row.id,"version":row.version,"state":row.state}


def record(db,row,actor,action):
    add_audit_event(db,action="faq_"+action,outcome="success",actor_user_id=actor.id,
                    details={"faq_id":str(row.id),"version":row.version,"locale":row.locale,"kind":row.kind})
    result=view(row)
    db.commit()
    return result


def locked(db,faq_id,version):
    row=db.scalar(select(FAQ).where(FAQ.id==faq_id).with_for_update().execution_options(populate_existing=True))
    if not row:
        raise HTTPException(404,"FAQ unavailable")
    if row.version != version:
        raise HTTPException(409,"FAQ version changed")
    return row


@router.get("/faqs")
def public(locale: Locale,db: Database):
    """Browse published frequently asked questions."""
    return list(db.scalars(select(FAQ.published).where(FAQ.locale==locale, FAQ.published.is_not(None)).order_by(FAQ.id)))


@router.get("/admin/faqs")
def editorial(locale: Locale,actor: Editor,db: Database):
    """List FAQ entries for editorial management."""
    return [view(row) for row in db.scalars(select(FAQ).where(FAQ.locale==locale).order_by(FAQ.id))]


@router.get("/review/faqs")
def reviews(locale: Locale,actor: Reviewer,db: Database):
    """List FAQs available for expert review."""
    return [view(row) for row in db.scalars(select(FAQ).where(FAQ.locale==locale,FAQ.kind=="health",FAQ.state=="draft").order_by(FAQ.id))]


@router.post("/admin/faqs",status_code=201)
def create(body: Draft,actor: Editor,db: Database):
    """Create an FAQ draft."""
    row=FAQ(locale=body.locale,kind=body.kind,version=1,state="draft",draft=body.model_dump(mode="json"))
    db.add(row)
    db.flush()
    return record(db,row,actor,"drafted")


@router.put("/admin/faqs/{faq_id}")
def edit(faq_id: UUID,body: Edit,actor: Editor,db: Database):
    """Update an FAQ using its current version."""
    row=locked(db,faq_id,body.version)
    if row.state=="archived" or (row.locale,row.kind)!=(body.locale,body.kind):
        raise HTTPException(409,"FAQ unavailable for this edit")
    row.version+=1
    row.state="draft"
    row.draft=body.model_dump(mode="json",exclude={"version"})
    return record(db,row,actor,"edited")


@router.post("/review/faqs/{faq_id}/approve")
def approve(faq_id: UUID,body: Version,actor: Reviewer,db: Database):
    """Approve an FAQ after expert review."""
    row=locked(db,faq_id,body.version)
    if row.kind!="health" or row.state!="draft":
        raise HTTPException(409,"Revision unavailable for review")
    row.state="reviewed"
    return record(db,row,actor,"health_approved")


@router.post("/admin/faqs/{faq_id}/{decision}")
def decide(faq_id: UUID,decision: Literal["publish","archive"],body: Version,actor: Editor,db: Database):
    """Publish or archive the selected FAQ version."""
    row=locked(db,faq_id,body.version)
    if decision=="archive" and row.state!="archived":
        row.published=None
        row.state="archived"
    elif decision=="publish" and row.state==("reviewed" if row.kind=="health" else "draft"):
        row.published={**row.draft,"id":str(row.id),"version":row.version}
        row.state="published"
    else:
        raise HTTPException(409,"Revision unavailable for this decision")
    return record(db,row,actor,decision)
