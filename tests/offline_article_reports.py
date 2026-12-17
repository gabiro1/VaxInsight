"""Synthetic article reports through route handlers and actual permission dependencies."""
import sys
import unittest
from pathlib import Path
from typing import get_args
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0,str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class Reports(unittest.TestCase):
    def setUp(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.database.database import Base
        from app.api.routes import article_reports as routes
        from app.models.user import User
        from app.models.vaccine_content import VaccineContent,VaccineSource
        self.r = routes
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        tables = ["users","vaccine_contents","vaccine_sources","audit_events","article_reports"]
        Base.metadata.create_all(self.engine,tables=[Base.metadata.tables[n] for n in tables])
        self.db = Session(self.engine)
        self.addCleanup(self.db.close)
        self.reader,self.admin = [User(email=f"{uuid4()}@example.invalid",hashed_password="fixture",role=r) for r in ("community_member","administrator")]
        source = VaccineSource(authority="Fixture",name="Fixture",url="https://example.invalid",jurisdiction="Fixture")
        self.db.add_all([source,self.reader,self.admin])
        self.db.flush()
        self.article = VaccineContent(source_id=source.id,language="en",category="fixture",version=2,status="published",
                                      title="Fixture article",summary="Fixture summary",body="Fixture body")
        self.db.add(self.article)
        self.db.commit()
        self.limit = self.enterContext(patch.object(routes,"enforce_rate_limit"))

    def submit(self, version=2):
        data = self.r.ReportInput(article_version=version,category="misleading",note="Fixture note")
        return self.r.report(self.article.id,data,None,self.reader,self.db)

    def test_permissions_target_and_abuse(self):
        from app.api.dependencies import require_authenticated_user
        from fastapi import HTTPException
        from pydantic import ValidationError
        with self.assertRaises(HTTPException):
            require_authenticated_user(None)
        self.assertIs(get_args(self.r.Reader)[1].dependency(self.reader),self.reader)
        with self.assertRaises(HTTPException):
            get_args(self.r.Moderator)[1].dependency(self.reader)
        self.assertIs(get_args(self.r.Moderator)[1].dependency(self.admin),self.admin)
        for extra in [{"target_type":"narrative"},{"category":"unknown"},{"note":"x"*501}]:
            with self.assertRaises(ValidationError):
                self.r.ReportInput(**({"article_version":2,"category":"inappropriate"} | extra))
        with self.assertRaises(HTTPException) as stale:
            self.submit(1)
        self.assertEqual(stale.exception.status_code,409)
        self.article.status="draft"
        self.db.commit()
        with self.assertRaises(HTTPException) as hidden:
            self.submit()
        self.assertEqual(hidden.exception.status_code,404)
        self.limit.side_effect=HTTPException(429,"fixture")
        with self.assertRaises(HTTPException) as limited:
            self.submit()
        self.assertEqual(limited.exception.status_code,429)
        self.assertEqual(self.r.queue(self.admin,self.db).items,[])

    def test_private_moderation_and_public_article(self):
        from app.models.auth import AuditEvent
        from app.schemas.vaccine_content import VaccineContentResponse
        from app.services.vaccine_content import get_published_content
        from fastapi import HTTPException
        def public():
            return VaccineContentResponse.model_validate(get_published_content(self.db,content_id=self.article.id)).model_dump()
        original=public()
        self.assertEqual(self.submit(),self.submit())
        [row]=self.r.queue(self.admin,self.db).items
        self.assertEqual(row.note,"Fixture note")
        self.assertNotIn("reporter_id",row.model_dump())
        self.assertTrue(row.current_public_revision)
        decision=self.r.DecisionInput(article_version=2,decision="resolved")
        self.r.decide(row.id,decision,self.admin,self.db)
        with self.assertRaises(HTTPException):
            self.r.decide(row.id,decision,self.admin,self.db)
        self.assertEqual(self.r.queue(self.admin,self.db).items,[])
        self.assertEqual(original,public())
        events=self.db.query(AuditEvent).all()
        self.assertEqual(len(events),2)
        for event in events:
            self.assertEqual(event.details["version"],2)
            self.assertNotIn("Fixture",str(event.details))
        self.assertEqual(self.submit(),{"status":"received"})
        self.assertEqual(self.db.query(AuditEvent).count(),2)

    def test_queue_cursor_and_historical_revision(self):
        from app.models.article_report import ArticleReport
        for _ in range(23):
            self.db.add(ArticleReport(article_id=self.article.id,article_version=1,reporter_id=None,category="inappropriate"))
        self.db.commit()
        page=self.r.queue(self.admin,self.db)
        self.assertEqual(len(page.items),20)
        self.assertFalse(page.items[0].current_public_revision)
        last=self.r.queue(self.admin,self.db,page.next_before)
        self.assertEqual(len(last.items),3)
        self.assertIsNone(last.next_before)
        self.assertTrue({r.id for r in last.items}.isdisjoint(r.id for r in page.items))

    def test_migration(self):
        from alembic.operations import Operations
        from alembic.migration import MigrationContext
        from importlib.util import module_from_spec,spec_from_file_location
        from sqlalchemy import inspect
        from app.models.article_report import ArticleReport
        p=Path(__file__).resolve().parents[1]/"backend/migrations/versions/n7p8q9r0s1t2_article_reports.py"
        spec=spec_from_file_location("report_migration",p)
        mod=module_from_spec(spec)
        spec.loader.exec_module(mod)
        with self.engine.begin() as conn, Operations.context(MigrationContext.configure(conn)):
            ArticleReport.__table__.drop(conn)
            mod.upgrade()
            mod.downgrade()
            self.assertFalse(inspect(conn).has_table("article_reports"))
            mod.upgrade()
        self.submit()
        with self.engine.begin() as conn, Operations.context(MigrationContext.configure(conn)), self.assertRaises(RuntimeError):
            mod.downgrade()


if __name__ == "__main__":
    isolated_main()
