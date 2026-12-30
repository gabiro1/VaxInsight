"""Account-level email preferences, independent of analytics consent."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.dependencies import require_authenticated_user
from app.database.dependencies import get_db

router = APIRouter(tags=["Dashboard"])


class Preference(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: StrictBool


@router.get("/lifecycle")
def preference(user=Depends(require_authenticated_user), db: Session = Depends(get_db)):
    """Read this account's product email choice."""
    return {"enabled": bool(db.scalar(text("SELECT enabled FROM lifecycle WHERE user_id=:id"),
                                      {"id": user.id}))}


@router.put("/lifecycle")
def save(body: Preference, user=Depends(require_authenticated_user), db: Session = Depends(get_db)):
    """Opt into reminders or cancel all pending product messages."""
    if body.enabled:
        db.execute(text("""
            INSERT INTO lifecycle(user_id,enabled) VALUES (:id,true)
            ON CONFLICT (user_id) DO UPDATE SET enabled=true,last_active=now(),reminded=false
        """), {"id": user.id})
    else:
        db.execute(text("DELETE FROM lifecycle WHERE user_id=:id"), {"id": user.id})
    db.commit()
    return body
