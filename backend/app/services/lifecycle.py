"""Opt-in Loops outbox. Invoked explicitly by a scheduler, never at API startup."""
import os
from hashlib import sha256

import httpx
from sqlalchemy import text


def deliver(email, event, key):
    if os.getenv("LOOPS_ENABLED") != "true" or not os.getenv("LOOPS_API_KEY"):
        raise RuntimeError("Loops delivery disabled")
    response = httpx.post(
        "https://app.loops.so/api/v1/events/send",
        headers={"Authorization": "Bearer " + os.environ["LOOPS_API_KEY"], "Idempotency-Key": key},
        json={"email": email, "eventName": event},
        timeout=8,
    )
    if response.status_code != 409:
        response.raise_for_status()
        if response.json().get("success") is not True:
            raise RuntimeError("Event not accepted")


def dispatch(db, send=deliver, limit=100):
    """Lock one eligible row per transaction. A return starts a new inactivity period."""
    accepted = 0
    for _ in range(limit):
        row = db.execute(text("""
            SELECT l.*, u.email FROM lifecycle l JOIN users u ON u.id=l.user_id
            WHERE enabled AND u.is_active AND u.status='active' AND u.email_verified_at IS NOT NULL
            AND (welcome_pending OR (NOT reminded AND last_active <= now() - interval '168 hours'))
            ORDER BY last_active, user_id LIMIT 1 FOR UPDATE OF l SKIP LOCKED
        """)).mappings().first()
        if not row:
            db.rollback()
            break
        welcome = row["welcome_pending"]
        event = "signup" if welcome else "inactive_7d"
        period = "" if welcome else str(row["last_active"].timestamp())
        key = sha256(f"{row['user_id']}:{event}:{period}".encode()).hexdigest()
        try:
            send(row["email"], event, key)
            # Do not send two messages together if a welcome was delayed.
            db.execute(text("""
                UPDATE lifecycle SET welcome_pending=false,
                    reminded=CASE WHEN :welcome THEN last_active <= now()-interval '168 hours'
                                  ELSE true END
                WHERE user_id=:uid
            """), {"uid": row["user_id"], "welcome": welcome})
            db.commit()
            accepted += 1
        except Exception:
            db.rollback()
            raise RuntimeError("Lifecycle delivery failed. Retry with the same event key.") from None
    return accepted


if __name__ == "__main__":
    from app.database.database import SessionLocal

    with SessionLocal() as session:
        print("Accepted events", dispatch(session))
