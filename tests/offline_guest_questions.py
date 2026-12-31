"""Use the network- and dotenv-blocked runner with synthetic in-memory SQLite."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class GuestQuestions(unittest.TestCase):
    def setUp(self):
        from fastapi import Response
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.api.routes import human_questions as human
        from app.database.database import Base
        from app.models.user import User
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        tables = ["users","vaccine_questions","professional_responses","question_analyses","audit_events"]
        Base.metadata.create_all(engine, tables=[Base.metadata.tables[n] for n in tables])
        self.db = Session(engine)
        self.addCleanup(self.db.close)
        self.h = human
        self.res = Response()
        self.expert,self.owner = [User(id=uuid4(),email=f"{uuid4()}@example.invalid",role=r,hashed_password="fixture")
                                for r in ("reviewer","community_member")]
        self.db.add_all([self.owner,self.expert])
        self.db.commit()
        self.enterContext(patch.object(human.settings,"GUEST_EXPERT_QUESTIONS_ENABLED",True))
        self.limit = self.enterContext(patch.object(human,"enforce_rate_limit"))
        self.enterContext(patch("app.services.questions.get_analysis_provider",side_effect=AssertionError("provider called")))

    def ask(self):
        return self.h.guest_ask(self.h.QuestionCreate(content="Hello",language="en"),None,self.res,self.db)

    def track(self, receipt):
        return self.h.guest_track(self.h.GuestLookup(**receipt.model_dump()),None,self.res,self.db)

    def test_delivery_isolation(self):
        from fastapi import HTTPException
        from app.api.routes import questions
        from app.models.questions import VaccineQuestion
        from app.schemas.questions import PrivateAnswerCreate
        first,other = self.ask(),self.ask()
        self.assertEqual(self.res.headers["cache-control"],"no-store")
        self.assertNotEqual(first.tracking_code,other.tracking_code)
        self.assertGreaterEqual(len(first.tracking_code),43)
        row = self.db.get(VaccineQuestion,first.reference)
        self.assertEqual(row.guest_tracking_hash,self.h._hash_tracking_code(first.tracking_code))
        self.assertEqual(row.mode,"private_guest")
        self.assertIsNone(row.asked_by_user_id)
        self.assertEqual(self.track(first).status,"awaiting_review")
        with self.assertRaises(HTTPException) as invalid:
            self.track(first.model_copy(update={"tracking_code":other.tracking_code}))
        self.assertEqual(invalid.exception.status_code,404)
        queue = self.h.queue(self.expert,self.db)
        self.assertEqual(len(queue),2)
        self.assertTrue(queue[0]["guest_code_delivery"])
        self.assertNotIn("guest_tracking_hash",queue[0])
        self.assertEqual(self.h.queue(self.owner,self.db),[])
        answer = PrivateAnswerCreate(response="Synthetic reply",citations=[dict(title="Fixture",publisher="Fixture publisher",url="https://example.invalid/source")])
        with self.assertRaises(HTTPException):
            self.h.answer(first.reference,answer,self.owner,self.db)
        self.h.answer(first.reference,answer,self.expert,self.db)
        with self.assertRaises(HTTPException) as duplicate:
            self.h.answer(first.reference,answer,self.expert,self.db)
        self.assertEqual(duplicate.exception.status_code,409)
        result = self.track(first)
        self.assertEqual(result.answer,answer.response)
        self.assertEqual(result.expert_supplied_citations,answer.citations)
        self.assertEqual(set(result.model_dump()),{"status","answer","expert_supplied_citations"})
        self.assertIsNone(self.track(other).answer)
        self.assertEqual(questions.list_questions(self.expert,self.db),[])
        with self.assertRaises(HTTPException):
            questions.get_public_question(first.reference,self.db)
        self.assertEqual({call.kwargs["scope"] for call in self.limit.call_args_list},{"guest_question_write","guest_question_track"})

    def test_existing_guest_code_without_reference(self):
        from fastapi import HTTPException
        from app.schemas.questions import PrivateAnswerCreate
        from app.models.questions import VaccineQuestion

        first, other = self.ask(), self.ask()
        row = self.db.get(VaccineQuestion, first.reference)
        stored = row.guest_tracking_hash
        def lookup(code):
            body = self.h.GuestLookup(tracking_code=code)
            return self.h.guest_track(body, None, self.res, self.db)

        self.assertEqual(lookup(first.tracking_code), self.track(first))
        self.h.answer(first.reference, PrivateAnswerCreate(response="Existing reply", citations=[
            dict(title="Fixture", publisher="Fixture", url="https://example.invalid/source")
        ]), self.expert, self.db)
        self.assertEqual(lookup(first.tracking_code).answer, "Existing reply")
        self.assertIsNone(lookup(other.tracking_code).answer)
        self.assertEqual(row.guest_tracking_hash, stored)
        with self.assertRaises(HTTPException) as invalid:
            lookup("x"*43)
        self.assertEqual(invalid.exception.status_code, 404)
        with patch.object(self.h.settings, "GUEST_EXPERT_QUESTIONS_ENABLED", False), patch.object(
            self.h.settings, "GUEST_QUESTION_TRACKING_ENABLED", True
        ):
            self.assertEqual(lookup(first.tracking_code).answer, "Existing reply")
            with self.assertRaises(HTTPException):
                self.ask()
            with patch.object(self.h.settings, "RATE_LIMIT_ENABLED", False), self.assertRaises(HTTPException):
                lookup(first.tracking_code)

    def test_switch_and_abuse_failure(self):
        from fastapi import HTTPException
        from app.models.questions import VaccineQuestion
        for name,value in [("GUEST_EXPERT_QUESTIONS_ENABLED",False),("RATE_LIMIT_ENABLED",False)]:
            with patch.object(self.h.settings,name,value),self.assertRaises(HTTPException):
                self.ask()
        self.limit.side_effect = HTTPException(429,"Fixture")
        with self.assertRaises(HTTPException):
            self.ask()
        self.assertEqual(self.db.query(VaccineQuestion).count(),0)

    def test_migration(self):
        from alembic.operations import Operations
        from alembic.migration import MigrationContext
        from importlib.util import module_from_spec,spec_from_file_location
        from sqlalchemy import create_engine,inspect
        file = Path(__file__).resolve().parents[1]/"backend/migrations/versions/m6o7p8q9r0s1_guest_expert_questions.py"
        spec = spec_from_file_location("guest_migration",file)
        m = module_from_spec(spec)
        spec.loader.exec_module(m)
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        with engine.begin() as c, Operations.context(MigrationContext.configure(c)):
            c.exec_driver_sql("CREATE TABLE vaccine_questions (mode VARCHAR(24))")
            c.exec_driver_sql("INSERT INTO vaccine_questions VALUES ('legacy')")
            m.upgrade()
            self.assertIsNone(c.exec_driver_sql("SELECT guest_tracking_hash FROM vaccine_questions").scalar())
            m.downgrade()
            self.assertEqual([v["name"] for v in inspect(c).get_columns("vaccine_questions")],["mode"])
            m.upgrade()
            c.exec_driver_sql("INSERT INTO vaccine_questions(mode) VALUES ('private_guest')")
            with self.assertRaises(RuntimeError):
                m.downgrade()


if __name__ == "__main__":
    isolated_main()
