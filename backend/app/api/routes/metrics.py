"""Opt-in aggregate public visits. No URLs, visitor IDs or question content."""
from datetime import UTC, datetime
from typing import Literal

from app.api.dependencies import require_roles

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.services.rate_limit import enforce_rate_limit

router = APIRouter()


class Visit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    consent: StrictBool


@router.post("/metrics/public-visit", status_code=204, response_class=Response, tags=["Dashboard"])
def public_visit(body: Visit, request: Request, db: Session = Depends(get_db)):
    """Record a public visit without returning visitor information."""
    if body.consent:
        enforce_rate_limit(db, request, scope="public_visit", limit=120)
        db.execute(text("""
            INSERT INTO daily_public_visits (day, visits) VALUES (:day, 1)
            ON CONFLICT (day) DO UPDATE SET visits = daily_public_visits.visits + 1
        """), {"day": datetime.now(UTC).date()})
        db.commit()
    return Response(status_code=204)


class Usage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    consent: StrictBool
    event: Literal[
        "app_opened", "signup_completed", "onboarding_completed", "core_action_started",
        "core_action_completed", "core_action_failed", "feedback_submitted",
        "return_1", "return_7", "return_30", "stop_time", "stop_confusing",
        "stop_slow", "stop_done", "stop_other", "screen_error",
    ]


@router.post("/metrics/events", status_code=204, response_class=Response, tags=["Dashboard"])
def count_event(body: Usage, request: Request, db: Session = Depends(get_db)):
    """Increment a daily counter only for explicit consent and an allowed event."""
    if body.consent:
        enforce_rate_limit(db, request, scope="usage", limit=120)
        db.execute(text("""
            INSERT INTO usage_counts VALUES (:day, :event, 1)
            ON CONFLICT (day, event) DO UPDATE SET total = usage_counts.total + 1
        """), {"day": datetime.now(UTC).date(), "event": body.event})
        db.commit()
    return Response(status_code=204)


@router.get("/metrics/events", tags=["Dashboard"], dependencies=[Depends(require_roles("administrator"))])
def usage_summary(db: Session = Depends(get_db)):
    """Return thirty days of anonymous aggregate event counts for admins."""
    return dict(db.execute(text("""
        SELECT event, sum(total)::bigint FROM usage_counts
        WHERE day >= CURRENT_DATE - 29 GROUP BY event
    """)).all())
