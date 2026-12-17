import uuid
from datetime import UTC, datetime
import secrets
from enum import Enum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.database import Base


def generate_narrative_reference() -> str:
    """Generate a readable fallback reference for direct model-created records."""

    return f"VAX-{datetime.now(UTC).year:04d}-{secrets.randbelow(1_000_000):06d}"


class NarrativeStatus(str, Enum):
    """Submission lifecycle for a community vaccine narrative."""

    SUBMITTED = "submitted"


class NarrativeLanguage(str, Enum):
    """Supported languages for narrative collection."""

    RW = "rw"
    EN = "en"


class NarrativePublicationStatus(str, Enum):
    """Visibility of the Health Expert-approved communication."""

    PENDING_REVIEW = "pending_review"
    PUBLISHED = "published"
    WITHHELD = "withheld"


class NarrativeRevisionAction(str, Enum):
    """Changes captured in the owner-visible narrative history."""

    CREATED = "created"
    UPDATED = "updated"


class Narrative(Base):
    __tablename__ = "narratives"
    __table_args__ = (
        CheckConstraint(
            "length(content) BETWEEN 1 AND 10000 AND length(trim(content)) > 0",
            name="ck_narratives_content_valid",
        ),
        CheckConstraint(
            "language IN ('rw', 'en')",
            name="ck_narratives_language",
        ),
        CheckConstraint(
            "publication_status IN ('pending_review', 'published', 'withheld')",
            name="ck_narratives_publication_status",
        ),
        CheckConstraint(
            "(is_guest AND submitted_by_id IS NULL) OR "
            "(NOT is_guest AND submitted_by_id IS NOT NULL)",
            name="ck_narratives_submission_source",
        ),
        CheckConstraint("version >= 1", name="ck_narratives_version_positive"),
        Index(
            "ix_narratives_submitted_by_submitted_at",
            "submitted_by_id",
            "submitted_at",
        ),
        Index(
            "ix_narratives_publication_status_published_at",
            "publication_status",
            "published_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    reference: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        unique=True,
        default=generate_narrative_reference,
    )
    tracking_secret_hash: Mapped[str | None] = mapped_column(
        String(64),
        nullable=True,
    )
    submitted_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id"),
        nullable=True,
    )
    is_guest: Mapped[bool] = mapped_column(
        default=False,
        server_default="false",
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(
        String(8),
        default=NarrativeLanguage.RW.value,
        server_default=NarrativeLanguage.RW.value,
        nullable=False,
    )
    topic: Mapped[str | None] = mapped_column(String(255), nullable=True)
    source_context: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(
        String(32),
        default=NarrativeStatus.SUBMITTED.value,
        server_default=NarrativeStatus.SUBMITTED.value,
        nullable=False,
    )
    version: Mapped[int] = mapped_column(
        Integer,
        default=1,
        server_default="1",
        nullable=False,
    )
    publication_status: Mapped[str] = mapped_column(
        String(32),
        default=NarrativePublicationStatus.PENDING_REVIEW.value,
        server_default=NarrativePublicationStatus.PENDING_REVIEW.value,
        nullable=False,
    )
    published_content: Mapped[str | None] = mapped_column(Text, nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    published_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class NarrativeRevision(Base):
    __tablename__ = "narrative_revisions"
    __table_args__ = (
        CheckConstraint(
            "length(content) BETWEEN 1 AND 10000 AND length(trim(content)) > 0",
            name="ck_narrative_revisions_content_valid",
        ),
        CheckConstraint(
            "version >= 1",
            name="ck_narrative_revisions_version_positive",
        ),
        CheckConstraint(
            "action IN ('created', 'updated')",
            name="ck_narrative_revisions_action",
        ),
        UniqueConstraint(
            "narrative_id",
            "version",
            name="uq_narrative_revisions_narrative_version",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    narrative_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("narratives.id", ondelete="CASCADE"),
        nullable=False,
    )
    changed_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id"),
        nullable=True,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    action: Mapped[str] = mapped_column(String(32), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
