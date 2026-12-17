from uuid import UUID
from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.database.database import Base


class GuestSubscription(Base):
    __tablename__ = "guest_subscriptions"
    id: Mapped[UUID] = mapped_column(primary_key=True)
    question_id: Mapped[UUID | None] = mapped_column(ForeignKey("vaccine_questions.id", ondelete="CASCADE"), unique=True)
    narrative_id: Mapped[UUID | None] = mapped_column(ForeignKey("narratives.id", ondelete="CASCADE"), unique=True)
    address: Mapped[str] = mapped_column(String(254))
    language: Mapped[str] = mapped_column(String(2))
    challenge_hash: Mapped[str | None] = mapped_column(String(64))
    expires: Mapped[int]
    verified: Mapped[bool]


class GuestAlertEvent(Base):
    __tablename__ = "guest_alert_events"
    subscription_id: Mapped[UUID] = mapped_column(ForeignKey("guest_subscriptions.id", ondelete="CASCADE"), primary_key=True)
    version: Mapped[int] = mapped_column(primary_key=True)
    attempts: Mapped[int]
    due: Mapped[int] = mapped_column(index=True)
