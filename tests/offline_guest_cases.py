"""Synthetic endpoint-handler tests under the shared network and dotenv guards."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parent))
from offline_fact_checks import isolated_main


class GuestCaseTests(unittest.TestCase):
    def setUp(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from fastapi import Response
        from starlette.requests import Request
        from app.api.routes import guest_cases as routes
        from app.database.database import Base
        from app.models.narrative import Narrative
        from app.models.review import NarrativeAssignment
        from app.models.user import User
        from app.services.narratives import _hash_tracking_code
        self.r = routes
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        self.db = Session(engine)
        self.addCleanup(self.db.close)
        names = ["users","narratives","narrative_assignments","narrative_reviews","review_evidence_references","fact_check_revisions","fact_check_resolutions","guest_case_messages"]
        Base.metadata.create_all(engine, tables=[Base.metadata.tables[n] for n in names])
        self.expert, self.peer, self.admin = [User(email=f"{uuid4()}@example.invalid", hashed_password="fixture", role=role)
            for role in ("reviewer","reviewer","administrator")]
        self.case = Narrative(content="Fixture", is_guest=True, tracking_secret_hash=_hash_tracking_code("a"*40))
        self.other = Narrative(content="Fixture", is_guest=True, tracking_secret_hash=_hash_tracking_code("b"*40))
        self.db.add_all([self.expert,self.peer,self.admin,self.case,self.other])
        self.db.flush()
        self.assignment = NarrativeAssignment(narrative_id=self.case.id, reviewer_id=self.expert.id, assigned_by_user_id=self.admin.id)
        self.db.add(self.assignment)
        self.db.commit()
        self.keys = dict(reference=self.case.reference, tracking_code="a"*40)
        self.req = Request({"type":"http","client":("127.0.0.1",1234),"headers":[]})
        self.res = Response()
        self.enterContext(patch.object(routes.settings, "GUEST_CASE_FOLLOWUP_ENABLED", True))
        self.limit = self.enterContext(patch.object(routes, "enforce_rate_limit"))

    def test_completed_review_can_be_reopened_but_not_submitted_twice(self):
        from app.api.routes import reviews
        from app.models.auth import AuditEvent
        from app.models.review import NarrativeAssignment, NarrativeReview
        from fastapi import HTTPException

        AuditEvent.__table__.create(self.db.get_bind(), checkfirst=True)
        other = NarrativeAssignment(narrative_id=self.case.id, reviewer_id=self.peer.id)
        self.db.add(other)
        self.db.commit()
        data = reviews.ReviewCreate(outcome="insufficient_evidence", notes="Fixture")
        reviews.submit_narrative_review(self.assignment.id, data, self.expert, self.db)
        for read in (reviews.get_review_assignment, reviews.get_review_status):
            result = read(self.assignment.id, self.expert, self.db)
            self.assertEqual(result.review_status.value, "reviewed")
            with self.assertRaises(HTTPException) as denied:
                read(self.assignment.id, self.peer, self.db)
            self.assertEqual(denied.exception.status_code, 404)
        for assignment, actor in [(self.assignment, self.expert), (other, self.peer)]:
            with self.assertRaises(HTTPException) as conflict:
                reviews.submit_narrative_review(assignment.id, data, actor, self.db)
            self.assertEqual(conflict.exception.status_code, 409)
        self.assertEqual(self.db.query(NarrativeReview).count(), 1)
        detail = reviews.get_review_assignment(self.assignment.id, self.expert, self.db)
        first = detail.latest_review
        self.assertEqual(first.notes, "Fixture")
        page = reviews.list_review_assignments(reviews.ReviewPageQuery(), self.expert, self.db, include_reviewed=True)
        self.assertIn(self.assignment.id, [row.id for row in page.items])
        revision = reviews.ReviewCreate(outcome="evidence_supports_claim", public_message="Correction",
                                        previous_review_id=first.id)
        second = reviews.submit_narrative_review(self.assignment.id, revision, self.expert, self.db)
        self.assertEqual(second.public_message, "Correction")
        with self.assertRaises(HTTPException) as stale:
            reviews.submit_narrative_review(self.assignment.id, revision, self.expert, self.db)
        self.assertEqual(stale.exception.status_code, 409)
        with self.assertRaises(HTTPException) as denied:
            reviews.submit_narrative_review(other.id, revision, self.peer, self.db)
        self.assertEqual(denied.exception.status_code, 409)
        third = reviews.submit_narrative_review(self.assignment.id, reviews.ReviewCreate(
            outcome="evidence_supports_claim", public_message="New reply", previous_review_id=second.id
        ), self.expert, self.db)
        self.assertEqual(reviews.get_review_assignment(self.assignment.id, self.expert, self.db).latest_review.id, third.id)
        self.assertEqual(self.db.query(NarrativeReview).count(), 3)
        self.assertEqual(self.db.get(NarrativeReview, first.id).notes, "Fixture")
        self.assertEqual(self.case.published_content, "New reply")

    def test_tracking_existing_receipts(self):
        from app.api.routes import narratives
        from app.schemas.narrative import GuestTrackingLookup
        from fastapi import HTTPException
        from pydantic import ValidationError

        def track(**fields):
            with patch.object(narratives, "enforce_rate_limit"):
                return narratives.track_guest_narrative(
                    self.req, GuestTrackingLookup(**fields), self.db
                )

        original_hash = self.case.tracking_secret_hash
        self.assertEqual(track(tracking_code=" a" + "a"*39 + " ").reference, self.case.reference)
        self.assertEqual(track(**self.keys).reference, self.case.reference)
        self.assertEqual(track(tracking_code="b"*40).reference, self.other.reference)
        self.assertEqual(self.case.tracking_secret_hash, original_hash)
        with self.assertRaises(ValidationError):
            track(reference=self.case.reference)
        for fields in [dict(tracking_code="x"*40),
                       dict(tracking_code="a"*40, reference=self.other.reference)]:
            with self.assertRaises(HTTPException) as error:
                track(**fields)
            self.assertEqual(error.exception.status_code, 404)

    def read(self, **keys):
        return self.r.guest_read(self.r.NarrativeTrackingRequest(**(self.keys | keys)), self.req,self.res,self.db)

    def send(self, seq=0, body="Synthetic detail"):
        data = self.r.GuestAddition(**self.keys,expected_sequence=seq,narrative_version=1,message=body)
        return self.r.guest_append(data,self.req,self.res,self.db)

    def answer(self, actor, seq=1):
        data = self.r.Addition(expected_sequence=seq,narrative_version=1,message="Fixture private answer")
        return self.r.expert_approve(self.assignment.id,data,self.req,self.res,self.db,actor)

    def test_delivery_and_isolation(self):
        from fastapi import HTTPException
        self.assertEqual(self.read().sequence,0)
        self.send()
        self.assertTrue(self.send().duplicate)
        with self.assertRaises(HTTPException) as stale:
            self.send(body="Different")
        self.assertEqual(stale.exception.status_code,409)
        for actor in (self.peer,self.admin):
            with self.assertRaises(HTTPException):
                self.answer(actor)
        self.answer(self.expert)
        self.assertTrue(self.answer(self.expert).duplicate)
        self.assertEqual([m.kind for m in self.read().messages],["guest","expert_approved"])
        self.assertEqual(set(self.read().messages[1].model_dump()),{"sequence","kind","message"})
        self.assertEqual(self.read(reference=self.other.reference,tracking_code="b"*40).messages,[])
        with self.assertRaises(HTTPException):
            self.read(reference=self.other.reference)
        self.assignment.status = "revoked"
        self.db.commit()
        with self.assertRaises(HTTPException):
            self.answer(self.expert)
        self.case.version += 1
        self.db.commit()
        self.assertEqual([m.kind for m in self.read().messages],["guest"])
        from app.services.narratives import get_guest_narrative_tracking, list_published_narratives
        self.assertEqual(list_published_narratives(self.db,page=1,page_size=20).total,0)
        with patch.object(self.r.settings,"GUEST_CASE_FOLLOWUP_ENABLED",False):
            legacy = get_guest_narrative_tracking(self.db, **self.keys)
            self.assertIsNotNone(legacy)
            self.assertIsNone(legacy.reviewer_response)
        self.assertTrue(self.limit.called)

    def test_closed_and_disabled(self):
        from fastapi import HTTPException
        from app.models.fact_check import FactCheckResolution, FactCheckRevision
        self.send()
        self.db.add(FactCheckRevision(narrative_id=self.case.id,version=1,narrative_version=1,state="approved",response="fixture",sources=[]))
        self.db.flush()
        self.db.add(FactCheckResolution(narrative_id=self.case.id,approval_version=1,actor_id=self.expert.id))
        self.db.commit()
        self.assertTrue(self.read().closed)
        with self.assertRaises(HTTPException) as err:
            self.send(1)
        self.assertEqual(err.exception.status_code,409)
        with patch.object(self.r.settings,"GUEST_CASE_FOLLOWUP_ENABLED",False), self.assertRaises(HTTPException):
            self.read()

    def test_missing_credentials_and_other_accounts(self):
        from fastapi import HTTPException
        from pydantic import ValidationError
        with self.assertRaises(ValidationError):
            self.r.NarrativeTrackingRequest(reference=self.case.reference)
        with self.assertRaises(HTTPException):
            self.read(tracking_code="x"*40)
        owner_id = self.admin.id
        self.case.submitted_by_id = owner_id
        self.case.is_guest = False
        self.case.tracking_secret_hash = None
        self.db.commit()
        with self.assertRaises(HTTPException):
            self.read()
        with self.assertRaises(HTTPException):
            self.r.expert_read(self.assignment.id,self.res,self.db,self.expert)
        with patch.object(self.r.settings,"RATE_LIMIT_ENABLED",False), self.assertRaises(HTTPException):
            self.read()

    def test_migration(self):
        from alembic.operations import Operations
        from alembic.migration import MigrationContext
        from importlib.util import module_from_spec, spec_from_file_location
        from sqlalchemy import inspect
        from app.models.guest_case import GuestCaseMessage
        p = Path(__file__).resolve().parents[1]/"backend/migrations/versions/l5n6o7p8q9r0_guest_case_messages.py"
        spec = spec_from_file_location("guest_migration",p)
        migration = module_from_spec(spec)
        spec.loader.exec_module(migration)
        with self.db.get_bind().begin() as c, Operations.context(MigrationContext.configure(c)):
            GuestCaseMessage.__table__.drop(c)
            migration.upgrade()
            migration.downgrade()
            self.assertFalse(inspect(c).has_table("guest_case_messages"))
            migration.upgrade()
        self.send()
        with self.db.get_bind().begin() as c, Operations.context(MigrationContext.configure(c)), self.assertRaises(RuntimeError):
            migration.downgrade()


if __name__ == "__main__":
    isolated_main()
