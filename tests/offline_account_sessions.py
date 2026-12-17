"""Synthetic account-session route test with networking, PostgreSQL and dotenv disabled."""
from datetime import UTC, datetime, timedelta
from pathlib import Path
import sys
import unittest
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class SessionRevocation(unittest.TestCase):
    def test_logout_all_only_revokes_actor_sessions(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.api.routes.auth import logout_all
        from app.models.user import User
        from app.models.auth import RefreshSession, AuditEvent

        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        for model in (User, RefreshSession, AuditEvent):
            model.__table__.create(engine)
        with Session(engine) as db:
            users = [User(id=uuid4(), email=f"{uuid4()}@example.invalid", hashed_password="synthetic") for _ in range(2)]
            db.add_all(users)
            rows = [RefreshSession(user_id=u.id, token_hash=uuid4().hex,
                                   expires_at=datetime.now(UTC) + timedelta(days=1))
                    for u in (users[0],users[0],users[1])]
            db.add_all(rows)
            db.commit()
            logout_all(users[0], db)
            db.expire_all()
            self.assertEqual([s.revoked_at is not None for s in rows], [True, True, False])


if __name__ == "__main__":
    isolated_main()
