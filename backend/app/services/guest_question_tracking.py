from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.questions import VaccineQuestion
from app.services.narratives import _hash_tracking_code


def find_guest_question(
    db: Session, code: str, reference: UUID | None = None, *, lock: bool = False
) -> VaccineQuestion | None:
    """Use existing receipt hashes and honor references supplied by legacy clients."""
    query = select(VaccineQuestion).where(
        VaccineQuestion.mode == "private_guest",
        VaccineQuestion.is_guest.is_(True),
        VaccineQuestion.asked_by_user_id.is_(None),
        VaccineQuestion.guest_tracking_hash == _hash_tracking_code(code.strip()),
    )
    if reference is not None:
        query = query.where(VaccineQuestion.id == reference)
    if lock:
        query = query.with_for_update()
    matches = db.scalars(query.limit(2)).all()
    return matches[0] if len(matches) == 1 else None
