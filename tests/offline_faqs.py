"""Synthetic route and migration tests under the project's offline guards."""
import sys
import unittest
from pathlib import Path
from typing import get_args

sys.path.insert(0,str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class FAQs(unittest.TestCase):
    def setUp(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.api.routes import faqs
        from app.database.database import Base
        from app.models.user import User
        self.r=faqs
        self.engine=create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine,tables=[Base.metadata.tables[n] for n in ("users","audit_events","faqs")])
        self.db=Session(self.engine)
        self.addCleanup(self.db.close)
        self.admin,self.expert,self.reader=[User(email=role+"@example.invalid",hashed_password="fixture",role=role)
                                         for role in ("administrator","reviewer","community_member")]
        self.db.add_all([self.admin,self.expert,self.reader])
        self.db.commit()
        self.fields=dict(locale="rw",kind="health",question="Fixture question",answer="Fixture text",
            citations=[dict(title="Fixture",publisher="Fixture org",url="https://example.invalid/reference")])

    def test_permissions_and_validation(self):
        from fastapi import HTTPException
        from pydantic import ValidationError
        for dep,allowed,denied in [(self.r.Editor,self.admin,self.expert),(self.r.Reviewer,self.expert,self.admin)]:
            guard=get_args(dep)[1].dependency
            self.assertIs(guard(allowed),allowed)
            for person in (self.reader,denied):
                with self.assertRaises(HTTPException):
                    guard(person)
        for change in [dict(locale="de"),dict(citations=[]),dict(citations=self.fields["citations"]*6),
                       dict(citations=[self.fields["citations"][0]|{"url":"http://example.invalid"}])]:
            with self.assertRaises(ValidationError):
                self.r.Draft(**(self.fields|change))
        from fastapi import FastAPI
        app=FastAPI()
        app.include_router(self.r.router)
        self.assertIn("get",app.openapi()["paths"]["/faqs"])
        self.assertTrue(app.openapi()["paths"]["/faqs"]["get"]["parameters"][0]["required"])

    def test_versioned_health_lifecycle(self):
        from fastapi import HTTPException
        from app.models.auth import AuditEvent
        r=self.r
        row=r.create(r.Draft(**self.fields),self.admin,self.db)
        key=row["id"]
        first=r.Version(version=1)
        self.assertFalse(r.public("rw",self.db))
        with self.assertRaises(HTTPException):
            r.decide(key,"publish",first,self.admin,self.db)
        self.assertEqual(len(r.reviews("rw",self.expert,self.db)),1)
        r.approve(key,first,self.expert,self.db)
        r.decide(key,"publish",first,self.admin,self.db)
        r.edit(key,r.Edit(**(self.fields|dict(version=1,answer="Second fixture"))),self.admin,self.db)
        self.assertEqual(r.public("rw",self.db)[0]["answer"],"Fixture text")
        self.assertFalse(r.public("fr",self.db))
        with self.assertRaises(HTTPException):
            r.decide(key,"archive",first,self.admin,self.db)
        second=r.Version(version=2)
        with self.assertRaises(HTTPException):
            r.decide(key,"publish",second,self.admin,self.db)
        r.approve(key,second,self.expert,self.db)
        r.decide(key,"publish",second,self.admin,self.db)
        result=r.public("rw",self.db)[0]
        self.assertEqual((result["answer"],result["version"]),("Second fixture",2))
        self.assertNotIn("state",result)
        r.decide(key,"archive",second,self.admin,self.db)
        self.assertFalse(r.public("rw",self.db))
        with self.assertRaises(HTTPException):
            r.decide(key,"publish",second,self.admin,self.db)
        self.assertEqual(self.db.query(AuditEvent).count(),7)
        approved=self.db.query(AuditEvent).filter_by(action="faq_health_approved").all()
        self.assertEqual({a.details["version"] for a in approved},{1,2})
        self.assertTrue(all(a.actor_user_id==self.expert.id for a in approved))

    def test_support_locales(self):
        for locale in ("en","rw","fr"):
            row=self.r.create(self.r.Draft(**(self.fields|dict(locale=locale,kind="support",citations=[]))),self.admin,self.db)
            self.r.decide(row["id"],"publish",self.r.Version(version=1),self.admin,self.db)
            self.assertEqual([v["locale"] for v in self.r.public(locale,self.db)],[locale])

    def test_migration(self):
        from alembic.operations import Operations
        from alembic.migration import MigrationContext
        from importlib.util import module_from_spec,spec_from_file_location
        from sqlalchemy import inspect
        from app.models.faq import FAQ
        path=Path(__file__).resolve().parents[1]/"backend/migrations/versions/p9r0s1t2u3v4_faqs.py"
        spec=spec_from_file_location("migration",path)
        mod=module_from_spec(spec)
        spec.loader.exec_module(mod)
        with self.engine.begin() as conn, Operations.context(MigrationContext.configure(conn)):
            FAQ.__table__.drop(conn)
            mod.upgrade()
            mod.downgrade()
            self.assertFalse(inspect(conn).has_table("faqs"))
            mod.upgrade()
        self.r.create(self.r.Draft(**self.fields),self.admin,self.db)
        with self.engine.begin() as conn, Operations.context(MigrationContext.configure(conn)),self.assertRaises(RuntimeError):
            mod.downgrade()


if __name__=="__main__":
    isolated_main()
