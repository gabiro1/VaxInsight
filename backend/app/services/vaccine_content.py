from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.user import User
from app.models.vaccine_content import (
    ContentLanguage,
    VaccineContent,
    VaccineContentStatus,
    VaccineSource,
)
from app.services.audit import add_audit_event


class VaccineContentPersistenceError(Exception):
    """Raised when registry content cannot be stored or read safely."""


class VaccineContentConflict(Exception):
    """Raised when a content version already exists for a source and locale."""


def create_vaccine_content(
    db: Session,
    *,
    actor: User,
    source_authority: str,
    source_name: str,
    source_url: str,
    source_jurisdiction: str,
    language: ContentLanguage,
    category: str,
    title: str,
    summary: str,
    body: str,
    version: int,
    status: VaccineContentStatus,
) -> VaccineContent:
    """Create content and reuse an identical source in one transaction."""

    try:
        source = db.scalar(
            select(VaccineSource)
            .where(
                VaccineSource.authority == source_authority,
                VaccineSource.name == source_name,
                VaccineSource.url == source_url,
                VaccineSource.jurisdiction == source_jurisdiction,
            )
            .with_for_update()
        )
        if source is None:
            source = VaccineSource(
                authority=source_authority,
                name=source_name,
                url=source_url,
                jurisdiction=source_jurisdiction,
                created_by_user_id=actor.id,
            )
            db.add(source)
            db.flush()

        now = datetime.now(UTC)
        published = status == VaccineContentStatus.PUBLISHED
        content = VaccineContent(
            source_id=source.id,
            language=language.value,
            category=category,
            title=title,
            summary=summary,
            body=body,
            version=version,
            status=status.value,
            push_pending_at=now if published and settings.EXPO_PUSH_ENABLED else None,
            published_at=now if published else None,
            created_by_user_id=actor.id,
            approved_by_user_id=actor.id if published else None,
            approved_at=now if published else None,
        )
        db.add(content)
        db.flush()
        add_audit_event(
            db,
            action="vaccine_content_created",
            outcome="success",
            actor_user_id=actor.id,
            details={"status": status.value},
        )
        db.commit()
        db.refresh(content)
        return content
    except IntegrityError as error:
        db.rollback()
        raise VaccineContentConflict from error
    except SQLAlchemyError as error:
        db.rollback()
        raise VaccineContentPersistenceError from error


def list_published_content(
    db: Session,
    *,
    language: ContentLanguage | None = None,
    category: str | None = None,
) -> list[VaccineContent]:
    """Return only published registry rows with optional safe filters."""

    filters = [
        VaccineContent.status == VaccineContentStatus.PUBLISHED.value,
        ~VaccineContent.category.like("article/%"),
    ]
    if language is not None:
        filters.append(VaccineContent.language == language.value)
    if category is not None:
        filters.append(VaccineContent.category == category)

    try:
        return list(
            db.scalars(
                select(VaccineContent)
                .options(joinedload(VaccineContent.source))
                .where(*filters)
                .order_by(
                    VaccineContent.published_at.desc(),
                    VaccineContent.created_at.desc(),
                    VaccineContent.id.desc(),
                )
            )
        )
    except SQLAlchemyError as error:
        db.rollback()
        raise VaccineContentPersistenceError from error


def list_managed_content(
    db: Session,
    *,
    language: ContentLanguage | None = None,
) -> list[VaccineContent]:
    """Return all content versions for authorized management screens."""

    filters = []
    if language is not None:
        filters.append(VaccineContent.language == language.value)

    try:
        return list(
            db.scalars(
                select(VaccineContent)
                .options(joinedload(VaccineContent.source))
                .where(*filters)
                .order_by(
                    VaccineContent.updated_at.desc(),
                    VaccineContent.created_at.desc(),
                    VaccineContent.id.desc(),
                )
            )
        )
    except SQLAlchemyError as error:
        db.rollback()
        raise VaccineContentPersistenceError from error


def update_vaccine_content(
    db: Session,
    *,
    actor: User,
    content_id: UUID,
    source_authority: str,
    source_name: str,
    source_url: str,
    source_jurisdiction: str,
    language: ContentLanguage,
    category: str,
    title: str,
    summary: str,
    body: str,
    version: int,
    status: VaccineContentStatus,
) -> VaccineContent | None:
    """Update one managed content record while preserving approval state safely."""

    try:
        content = db.scalar(
            select(VaccineContent)
            .options(joinedload(VaccineContent.source))
            .where(VaccineContent.id == content_id)
            .with_for_update(of=VaccineContent)
        )
        if content is None:
            return None

        source = db.scalar(
            select(VaccineSource)
            .where(
                VaccineSource.authority == source_authority,
                VaccineSource.name == source_name,
                VaccineSource.url == source_url,
                VaccineSource.jurisdiction == source_jurisdiction,
            )
            .with_for_update()
        )
        if source is None:
            source = VaccineSource(
                authority=source_authority,
                name=source_name,
                url=source_url,
                jurisdiction=source_jurisdiction,
                created_by_user_id=actor.id,
            )
            db.add(source)
            db.flush()

        now = datetime.now(UTC)
        content.source_id = source.id
        content.language = language.value
        content.category = category
        content.title = title
        content.summary = summary
        content.body = body
        content.version = version
        if status != VaccineContentStatus.PUBLISHED:
            content.push_pending_at = None
        elif content.status != status.value and settings.EXPO_PUSH_ENABLED:
            content.push_pending_at = now
        content.status = status.value
        content.published_at = now if status == VaccineContentStatus.PUBLISHED else None
        content.approved_by_user_id = actor.id if status == VaccineContentStatus.PUBLISHED else None
        content.approved_at = now if status == VaccineContentStatus.PUBLISHED else None

        add_audit_event(
            db,
            action="vaccine_content_updated",
            outcome="success",
            actor_user_id=actor.id,
            details={"status": status.value},
        )
        db.commit()
        db.refresh(content)
        return content
    except IntegrityError as error:
        db.rollback()
        raise VaccineContentConflict from error
    except SQLAlchemyError as error:
        db.rollback()
        raise VaccineContentPersistenceError from error


def delete_vaccine_content(
    db: Session,
    *,
    actor: User,
    content_id: UUID,
) -> bool:
    """Delete one managed content record and audit the destructive action."""

    try:
        content = db.scalar(
            select(VaccineContent)
            .where(VaccineContent.id == content_id)
            .with_for_update(of=VaccineContent)
        )
        if content is None:
            return False

        db.delete(content)
        add_audit_event(
            db,
            action="vaccine_content_deleted",
            outcome="success",
            actor_user_id=actor.id,
            details={"status": content.status},
        )
        db.commit()
        return True
    except SQLAlchemyError as error:
        db.rollback()
        raise VaccineContentPersistenceError from error


def get_published_content(
    db: Session,
    *,
    content_id: UUID,
) -> VaccineContent | None:
    """Return a registry row only when its current state is published."""

    try:
        return db.scalar(
            select(VaccineContent)
            .options(joinedload(VaccineContent.source))
            .where(
                VaccineContent.id == content_id,
                ~VaccineContent.category.like("article/%"),
                VaccineContent.status == VaccineContentStatus.PUBLISHED.value,
            )
        )
    except SQLAlchemyError as error:
        db.rollback()
        raise VaccineContentPersistenceError from error


def import_local_article_drafts(db: Session, *, actor: User) -> list[VaccineContent]:
    """Import on-disk article drafts as managed draft records (idempotent)."""

    import json
    from pathlib import Path

    from app.services.vaccine_articles import PREFIX, SLUGS

    drafts = Path(__file__).resolve().parents[1] / "articles"
    created: list[VaccineContent] = []
    for slug in SLUGS:
        path = drafts / f"{slug}.json"
        if not path.exists():
            continue
        row = json.loads(path.read_text(encoding="utf-8"))
        body = row["body"]
        category = row.get("category") or f"{PREFIX}{slug}"
        language = row.get("language", "en")
        version = int(row.get("version", 1))
        existing = db.scalar(
            select(VaccineContent.id).where(
                VaccineContent.category == category,
                VaccineContent.language == language,
                VaccineContent.version == version,
            )
        )
        if existing is not None:
            continue
        source = row.get("source") or {}
        try:
            content = create_vaccine_content(
                db,
                actor=actor,
                source_authority=source.get("authority", "Rwanda Ministry of Health / RBC"),
                source_name=source.get("name", "VaxInfo vaccine article draft"),
                source_url=source.get("url", "https://rbc.gov.rw"),
                source_jurisdiction=source.get("jurisdiction", "Rwanda / international evidence"),
                language=ContentLanguage(language),
                category=category,
                title=row["title"],
                summary=row["summary"],
                body=json.dumps(body, ensure_ascii=False),
                version=version,
                status=VaccineContentStatus.DRAFT,
            )
        except VaccineContentConflict:
            continue
        created.append(content)
    return created
