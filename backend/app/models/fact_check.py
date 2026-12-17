from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKeyConstraint, func

from sqlalchemy import JSON, CheckConstraint, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.database import Base


class FactCheckRevision(Base):
    """Append-only private workflow snapshots. Version identifies the exact staff action."""

    __tablename__ = "fact_check_revisions"
    __table_args__ = (
        CheckConstraint("state IN ('draft','submitted','returned','rejected','approved')",
                        name="ck_fact_check_state"),
        CheckConstraint("version > 0 AND narrative_version > 0", name="ck_fact_check_versions"),
        CheckConstraint("chw_id <> expert_id", name="ck_fact_check_distinct_roles"),
    )

    narrative_id: Mapped[UUID] = mapped_column(ForeignKey("narratives.id", ondelete="CASCADE"), primary_key=True)
    version: Mapped[int] = mapped_column(primary_key=True)
    narrative_version: Mapped[int]
    state: Mapped[str] = mapped_column(String(12))
    chw_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    expert_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    response: Mapped[str] = mapped_column(Text)
    sources: Mapped[list] = mapped_column(JSON)
    internal_reason: Mapped[str | None] = mapped_column(Text)


class FactCheckResolution(Base):
    """One explicit expert closure per immutable approved revision."""
    __tablename__ = "fact_check_resolutions"
    __table_args__ = (ForeignKeyConstraint(
        ["narrative_id", "approval_version"],
        ["fact_check_revisions.narrative_id", "fact_check_revisions.version"],
        ondelete="CASCADE"),)

    narrative_id: Mapped[UUID] = mapped_column(primary_key=True)
    approval_version: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    resolved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
