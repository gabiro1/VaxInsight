import sys
import unittest
from pathlib import Path
from uuid import uuid4
import json
import os
import shutil
import subprocess

NODE = shutil.which("node")
NODE_ENV = {key: os.environ[key] for key in ("SystemRoot", "WINDIR") if key in os.environ}

sys.path.insert(0, str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class AssistantWorkflow(unittest.TestCase):
    def setUp(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.api.routes import questions
        from app.database.database import Base
        from app.models.faq import FAQ
        from app.schemas.questions import AssistantQuestionCreate
        from starlette.requests import Request
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        tables = ("users", "audit_events", "rate_limit_buckets", "faqs", "vaccine_questions", "question_analyses", "question_review_notes", "professional_responses")
        Base.metadata.create_all(self.engine, tables=[Base.metadata.tables[n] for n in tables])
        self.db = Session(self.engine)
        self.addCleanup(self.db.close)
        from unittest.mock import patch
        # This fixture exercises the question workflow on SQLite. Production throttling uses PostgreSQL intervals.
        self.enterContext(patch.object(questions, "enforce_rate_limit", autospec=True))
        self.FAQ = FAQ
        self.ask = lambda text, locale: questions.ask_question(
            Request({"type":"http","method":"POST","path":"/questions","headers":[],"client":("127.0.0.1",1)}),
            AssistantQuestionCreate(content=text, language=locale), None, self.db).model_dump(mode="json")

    def insert(self, locale, state="published", kind="health", version=1):
        id = uuid4()
        snapshot = dict(id=str(id), version=1, locale=locale, kind=kind, question="Fixture?",
                        answer="Synthetic response.", citations=[dict(publisher="Fixture org", title="Fixture title", url="https://example.invalid/item")])
        self.db.add(self.FAQ(id=id,locale=locale,kind=kind,version=version,state=state,draft={},published=snapshot))
        self.db.commit()

    def test_current_locale_to_guest_response(self):
        for locale in ("en", "rw", "fr"):
            self.insert(locale)
            response = self.ask("Fixture?", locale)
            self.assertEqual(response["question"]["language"],locale)
            self.assertIn("Fixture org, Fixture title, https://example.invalid/item",response["latest_analysis"]["answer"])

    def test_guest_response_renders_in_clients(self):
        self.insert("fr")
        response = self.ask("Fixture?", "fr")
        self.assertIsNotNone(NODE)
        subprocess.run([NODE, "tests/assistant-client-render.cjs"], input=json.dumps(response), text=True, check=True, env=NODE_ENV)

    def test_language_migration_preserves_records(self):
        import importlib.util
        from alembic.migration import MigrationContext
        from alembic.operations import Operations
        from sqlalchemy import create_engine
        from sqlalchemy.exc import IntegrityError
        from unittest.mock import patch
        migration_path = Path("backend/migrations/versions/q0s1t2u3v4w5_assistant_french.py")
        spec = importlib.util.spec_from_file_location("french_migration", migration_path)
        migration = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(migration)
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        with engine.begin() as connection, patch.object(migration, "op", Operations(MigrationContext.configure(connection))):
            connection.exec_driver_sql("CREATE TABLE vaccine_questions (language VARCHAR(8), CONSTRAINT ck_vaccine_questions_language CHECK(language IN ('rw','en')))")
            connection.exec_driver_sql("INSERT INTO vaccine_questions VALUES ('rw')")
            migration.upgrade()
            connection.exec_driver_sql("INSERT INTO vaccine_questions VALUES ('fr')")
            with self.assertRaises(RuntimeError):
                migration.downgrade()
            connection.exec_driver_sql("DELETE FROM vaccine_questions WHERE language='fr'")
            migration.downgrade()
            self.assertEqual(connection.exec_driver_sql("SELECT language FROM vaccine_questions").scalar(), "rw")
            with self.assertRaises(IntegrityError):
                connection.exec_driver_sql("INSERT INTO vaccine_questions VALUES ('fr')")

    def test_noncurrent_sources_excluded(self):
        for state, kind, version in [("archived","health",1),("draft","health",2),("published","support",1),("published","health",2)]:
            self.insert("fr",state,kind,version)
        self.assertIn("No verified source used", self.ask("Fixture?", "fr")["latest_analysis"]["answer"])

    def test_missing_information_and_urgent(self):
        for locale, cue in [("en","dose"), ("fr","rattrapage"), ("rw","gahunda")]:
            answer = self.ask(cue,locale)["latest_analysis"]["answer"]
            self.assertEqual(answer.count("?"),1)
            self.assertIn("No verified source used",answer)
            urgent = self.ask({"en":"emergency","fr":"urgence","rw":"byihutirwa"}[locale],locale)["latest_analysis"]["answer"]
            self.assertNotIn("?",urgent)

if __name__ == "__main__":
    isolated_main()
