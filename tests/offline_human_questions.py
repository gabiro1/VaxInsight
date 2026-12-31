"""Run with .venv/Scripts/python.exe -IB tests/offline_human_questions.py."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class HumanQuestions(unittest.TestCase):
    def test_private_route_lifecycle_and_permissions(self):
        from fastapi import HTTPException
        from app.api.routes import human_questions as human
        from app.schemas.questions import QuestionCreate, PrivateAnswerCreate, PublicQuestionResponse
        from typing import get_args
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from sqlalchemy.pool import StaticPool
        from app.api import dependencies
        from app.api.routes import questions
        from app.core.config import settings
        from app.database.database import Base
        from app.database.dependencies import get_db
        from app.models.user import User
        from app.models.questions import VaccineQuestion

        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        self.addCleanup(engine.dispose)
        tables = ["users", "vaccine_questions", "question_analyses", "question_review_notes", "professional_responses", "audit_events"]
        Base.metadata.create_all(engine, tables=[Base.metadata.tables[t] for t in tables])
        db = Session(engine)
        self.addCleanup(db.close)
        def account(role):
            return User(id=uuid4(), email=f"{uuid4()}@example.invalid", role=role, hashed_password="synthetic")
        owner, other, expert, admin = [account(r) for r in ("community_member", "chw", "reviewer", "administrator")]
        db.add_all([owner, other, expert, admin])
        db.commit()
        def authorized(annotation, actor):
            return get_args(annotation)[1].dependency(dependencies.require_authenticated_user(actor))

        def denied(code, operation, *args):
            with self.assertRaises(HTTPException) as err:
                operation(*args)
            self.assertEqual(err.exception.status_code, code)

        with (patch.object(settings, "RATE_LIMIT_ENABLED", False),
              patch("app.services.questions.get_analysis_provider", side_effect=AssertionError("provider called"))):
            denied(401, authorized, human.Asker, None)
            denied(403, authorized, human.Asker, admin)
            for actor in (owner, other, admin):
                denied(403, authorized, human.Expert, actor)
            actor = authorized(human.Asker, owner)
            expert = authorized(human.Expert, expert)
            qid = human.ask(QuestionCreate(content="Hello", language="en"), None, actor, db)["id"]
            db.expire_all()
            question = db.get(VaccineQuestion, qid)
            self.assertEqual(question.mode, "private_human")
            from pydantic import ValidationError
            with self.assertRaises(ValidationError):
                PublicQuestionResponse.model_validate(question)
            self.assertIsNone(questions.get_question(qid, owner, db).latest_analysis)
            denied(404, questions.request_analysis, qid, None, owner, db)
            self.assertEqual(human.queue(expert, db), [{"id":qid,"content":"Hello","language":"en","routing_category":"unclassified","routing_rule_version":1}])
            self.assertEqual(questions.list_questions_for_review(expert, db), [])
            denied(404, questions.get_question_for_review, qid, expert, db)
            answer = PrivateAnswerCreate(response="Synthetic human reply", routing_category="records", citations=[dict(title="Lab", publisher="Synthetic publisher",url="https://example.invalid/record")])
            denied(404, questions.publish_response, qid, answer, expert, db)
            self.assertEqual(human.answer(qid, answer, expert, db), {"status":"responded"})
            denied(409, human.answer, qid, PrivateAnswerCreate(response="stale"), expert, db)
            self.assertEqual(human.queue(expert,db), [])
            denied(404, questions.get_question, qid, other, db)
            self.assertEqual(questions.list_questions(other, db), [])
            self.assertEqual(questions.list_questions(owner,db)[0].id, qid)
            detail = questions.get_question(qid,owner,db)
            self.assertEqual(detail.private_answer, answer.response)
            self.assertEqual(detail.expert_supplied_citations, answer.citations)
            self.assertNotIn("routing_category", detail.question.model_dump())
            self.assertEqual(db.get(VaccineQuestion,qid).routing_category,"records")
            denied(404, questions.get_public_question, qid, db)

    def test_routing_and_citation_bounds(self):
        from app.services.question_routing import classify
        from app.schemas.questions import PrivateAnswerCreate, PublicQuestionResponse
        from pydantic import ValidationError

        for text, category in [("Opening hours?", "scheduling_access"), ("Ikarita y’inkingo", "records"),
                               ("Amakuru rusange", "general_information"), ("Anything else", "unclassified"),
                               ("Appointment and vaccination card", "unclassified"),
                               ("disappointment", "unclassified")]:
            self.assertEqual(classify(text), category)
        source = dict(title="Example", publisher="Synthetic organization", url="https://example.invalid")
        for rows in [[dict(source, url="http://example.invalid")], [dict(source, publisher=" ")],
                     [dict(source, url="https://name@example.invalid")], [dict(source,title="x"*256)],
                     [source, dict(source,url="https://example.invalid/")], [source]*6]:
            with self.assertRaises(ValidationError):
                PrivateAnswerCreate(response="Synthetic", citations=rows)
        self.assertEqual(PrivateAnswerCreate(response="Synthetic").citations, [])
        self.assertNotIn("expert_supplied_citations", PublicQuestionResponse.model_fields)
        self.assertNotIn("routing_category", PublicQuestionResponse.model_fields)

    def test_citations_migration_guards_downgrade(self):
        from alembic.migration import MigrationContext
        from alembic.operations import Operations
        from importlib.util import module_from_spec, spec_from_file_location
        from sqlalchemy import create_engine, inspect
        path = Path(__file__).resolve().parents[1] / "backend/migrations/versions/j3l4m5n6o7p8_question_routing_citations.py"
        spec = spec_from_file_location("citation_revision", path)
        migration = module_from_spec(spec)
        spec.loader.exec_module(migration)
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        with engine.begin() as conn, Operations.context(MigrationContext.configure(conn)):
            conn.exec_driver_sql("CREATE TABLE vaccine_questions (id INTEGER PRIMARY KEY)")
            conn.exec_driver_sql("INSERT INTO vaccine_questions VALUES (1)")
            migration.upgrade()
            self.assertEqual(tuple(conn.exec_driver_sql(
                "SELECT routing_category,routing_rule_version,private_citations FROM vaccine_questions").one()), (None,None,None))
            for column, value in [("routing_category","records"),("routing_rule_version",1),("private_citations","[]")]:
                conn.exec_driver_sql(f"UPDATE vaccine_questions SET {column}=?", (value,))
                with self.assertRaises(RuntimeError):
                    migration.downgrade()
                conn.exec_driver_sql(f"UPDATE vaccine_questions SET {column}=NULL")
            migration.downgrade()
            self.assertEqual([c["name"] for c in inspect(conn).get_columns("vaccine_questions")],["id"])

    def test_schema_round_trip_protects_existing_private_rows(self):
        from alembic.migration import MigrationContext
        from alembic.operations import Operations
        from importlib.util import module_from_spec, spec_from_file_location
        from sqlalchemy import create_engine, inspect
        filename = Path(__file__).resolve().parents[1] / "backend/migrations/versions/i2k3l4m5n6o7_private_questions.py"
        spec = spec_from_file_location("private_questions_migration", filename)
        migration = module_from_spec(spec)
        spec.loader.exec_module(migration)
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        with engine.begin() as conn, Operations.context(MigrationContext.configure(conn)):
            conn.exec_driver_sql("CREATE TABLE vaccine_questions (id integer primary key)")
            conn.exec_driver_sql("INSERT INTO vaccine_questions VALUES (1)")
            migration.upgrade()
            self.assertEqual(conn.exec_driver_sql("SELECT mode FROM vaccine_questions").scalar(), "legacy")
            conn.exec_driver_sql("INSERT INTO vaccine_questions (id, mode) VALUES (2,'private_human')")
            with self.assertRaises(RuntimeError):
                migration.downgrade()
            conn.exec_driver_sql("DELETE FROM vaccine_questions WHERE id=2")
            migration.downgrade()
            self.assertEqual([c["name"] for c in inspect(conn).get_columns("vaccine_questions")], ["id"])


if __name__ == "__main__":
    isolated_main()
