from uuid import UUID, uuid4
from sqlalchemy import JSON, String
from sqlalchemy.orm import Mapped, mapped_column
from app.database.database import Base


class FAQ(Base):
    __tablename__ = "faqs"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    locale: Mapped[str] = mapped_column(String(2))
    kind: Mapped[str] = mapped_column(String(8))
    version: Mapped[int]
    state: Mapped[str] = mapped_column(String(12))
    draft: Mapped[dict] = mapped_column(JSON)
    published: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
