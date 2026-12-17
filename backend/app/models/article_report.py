from uuid import UUID
from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.database.database import Base


class ArticleReport(Base):
    __tablename__ = "article_reports"
    __table_args__ = (UniqueConstraint("article_id", "article_version", "reporter_id", name="uq_article_report_reader"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("vaccine_contents.id"))
    article_version: Mapped[int]
    reporter_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    category: Mapped[str] = mapped_column(String(24))
    note: Mapped[str | None] = mapped_column(String(500))
    state: Mapped[str] = mapped_column(String(12), default="open", index=True)
