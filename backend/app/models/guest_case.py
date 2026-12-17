from uuid import UUID
from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.database.database import Base


class GuestCaseMessage(Base):
    __tablename__ = "guest_case_messages"
    narrative_id: Mapped[UUID] = mapped_column(ForeignKey("narratives.id", ondelete="CASCADE"), primary_key=True)
    sequence: Mapped[int] = mapped_column(primary_key=True)
    narrative_version: Mapped[int]
    kind: Mapped[str] = mapped_column(String(20))
    body: Mapped[str] = mapped_column(Text)
    assignment_id: Mapped[UUID | None] = mapped_column(ForeignKey("narrative_assignments.id"))
    expert_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"))
