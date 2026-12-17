"""Run from the project root with .venv/Scripts/python.exe -IB tests/offline_owner_dashboard.py."""
import unittest
from uuid import uuid4

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class OwnerDashboard(unittest.TestCase):
    def test_owner_counts_through_dashboard_route(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.api.routes.dashboard import get_personal_dashboard
        from app.database.database import Base
        from app.models.user import User
        from app.models.narrative import Narrative
        from app.models.questions import VaccineQuestion
        from app.models.fact_check import FactCheckRevision
        from app.schemas.dashboard import PersonalDashboardSummaryResponse
        from app.api.routes.human_questions import answer
        from app.schemas.questions import PrivateAnswerCreate

        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        names = ["users", "narratives", "narrative_assignments", "vaccine_questions",
                 "fact_check_revisions", "fact_check_resolutions", "audit_events"]
        Base.metadata.create_all(engine, tables=[Base.metadata.tables[n] for n in names])
        with Session(engine) as db:
            def actor(role):
                return User(id=uuid4(), email=f"{uuid4()}@example.invalid", role=role, hashed_password="synthetic")
            owner, peer, expert = actor("community_member"), actor("chw"), actor("reviewer")
            db.add_all([owner, peer, expert])
            db.commit()

            def counts(actor):
                data = PersonalDashboardSummaryResponse.model_validate(get_personal_dashboard(actor, db)).activity
                return (data.submitted, data.approved_private_replies, data.pending_human_questions,
                        data.answered_human_questions)
            self.assertEqual(counts(owner), (0, 0, 0, 0))
            def question(asker, mode):
                return VaccineQuestion(asked_by_user_id=asker.id if asker else None, is_guest=asker is None,
                    mode=mode, status="awaiting_review", content="Synthetic question", language="en")
            pending = question(owner, "private_human")
            n = Narrative(submitted_by_id=owner.id, content="Synthetic claim")
            db.add_all([pending, question(peer,"private_human"), question(owner,"legacy"), question(None,"legacy"),
                        n, Narrative(is_guest=True, content="Synthetic guest claim")])
            db.commit()
            def revision(version, state):
                db.add(FactCheckRevision(narrative_id=n.id, narrative_version=n.version, version=version,
                       state=state, response="Synthetic response", sources=[]))
                db.commit()
            revision(1,"returned")
            self.assertEqual(counts(owner), (1, 0, 1, 0))
            answer(pending.id, PrivateAnswerCreate(response="Synthetic expert reply"), expert, db)
            revision(2,"approved")
            self.assertEqual(counts(owner), (1, 1, 0, 1))
            self.assertEqual(counts(peer), (0, 0, 1, 0))
            from app.api.routes.dashboard import personal_question_counts, question_counts_dependency, personal_dashboard_dependency
            from fastapi import HTTPException
            self.assertIs(question_counts_dependency(expert), expert)
            with self.assertRaises(HTTPException) as denied:
                personal_dashboard_dependency(expert)
            self.assertEqual(denied.exception.status_code, 403)
            self.assertEqual(personal_question_counts(expert,db),
                             {"pending_human_questions": 0, "answered_human_questions": 0})
            from app.models.fact_check import FactCheckResolution
            def resolved(actor):
                return get_personal_dashboard(actor, db)["activity"]["resolved_private_narratives"]
            self.assertEqual(resolved(owner), 0)
            db.add(FactCheckResolution(narrative_id=n.id, approval_version=2, actor_id=expert.id))
            db.commit()
            self.assertEqual(resolved(owner), 1)
            self.assertEqual(resolved(peer), 0)
            n.version += 1
            db.commit()
            self.assertEqual(counts(owner), (1, 0, 0, 1))
            self.assertEqual(resolved(owner), 0)


if __name__ == "__main__":
    isolated_main()
