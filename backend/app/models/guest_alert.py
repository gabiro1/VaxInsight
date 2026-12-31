from uuid import UUID
from sqlalchemy import BigInteger, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.database.database import Base


class GuestAlertProfile(Base):
    __tablename__ = "guest_alert_profiles"
    id: Mapped[UUID] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    address: Mapped[str] = mapped_column(String(254))
    language: Mapped[str] = mapped_column(String(2))
    challenge_hash: Mapped[str | None] = mapped_column(String(64))
    expires: Mapped[int] = mapped_column(BigInteger)


class GuestSubscription(Base):
    __tablename__ = "guest_subscriptions"
    id: Mapped[UUID] = mapped_column(primary_key=True)
    profile_id: Mapped[UUID | None] = mapped_column(ForeignKey("guest_alert_profiles.id", ondelete="CASCADE"), index=True)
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
