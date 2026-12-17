"""Run with .venv/Scripts/python.exe -IB tests/offline_initial_assignment.py."""
import inspect
import sys
import unittest
from pathlib import Path
from typing import get_args

sys.path.insert(0, str(Path(__file__).resolve().parent))
import offline_fact_checks as fixtures


class InitialAssignments(unittest.TestCase):
    def setUp(self):
        fixtures.PrivateWorkflowTests.setUp(self)
        from app.models.auth import AuditEvent
        AuditEvent.__table__.create(self.db.get_bind())

    def test_read_and_write_permission_dependencies(self):
        from fastapi import HTTPException
        from app.api.routes import assignment_options as options, reviews
        reader = get_args(inspect.signature(options.list_options).parameters["actor"].annotation)[1].dependency
        writer = inspect.signature(reviews.assign_narrative).parameters["current_user"].default.dependency
        for dependency in (reader, writer):
            self.assertEqual(dependency(self.admin), self.admin)
            for actor in (self.expert, self.chw, self.owner):
                with self.assertRaises(HTTPException) as error:
                    dependency(actor)
                self.assertEqual(error.exception.status_code, 403)

    def test_options_create_and_stale_retry(self):
        from fastapi import HTTPException
        from app.api.routes import assignment_options as options, reviews
        from app.schemas.review import NarrativeAssignmentCreate
        self.peer.is_active = False
        self.db.commit()
        experts = options.list_options("experts",self.db,self.admin).items
        self.assertEqual([r.id for r in experts],[self.expert.id])
        narratives = options.list_options("narratives",self.db,self.admin).items
        self.assertEqual([r.model_dump() for r in narratives],[{"id":self.n.id,"label":self.n.reference}])
        with self.assertRaises(HTTPException) as e:
            reviews.assign_narrative(self.n.id,NarrativeAssignmentCreate(reviewer_id=self.peer.id),self.admin,self.db)
        self.assertEqual(e.exception.status_code,422)
        data = NarrativeAssignmentCreate(reviewer_id=self.expert.id)
        receipt = reviews.assign_narrative(self.n.id,data,self.admin,self.db)
        self.assertIsNone(receipt.narrative)
        self.assertEqual(options.list_options("narratives",self.db,self.admin).items,[])
        with self.assertRaises(HTTPException) as e:
            reviews.assign_narrative(self.n.id,data,self.admin,self.db)
        self.assertEqual(e.exception.status_code,409)

    def test_device_lab_accounts_are_verified_and_distinct(self):
        import offline_backend as runner
        from app.models.user import User
        from app.core.security import verify_password
        from sqlalchemy import select

        runner.seed_lab_accounts(self.db)
        users = list(self.db.scalars(select(User).where(User.email.like("%@example.org"))))
        self.assertEqual({u.email: u.role for u in users},
                         {f"{name}@example.org": role for name,role in runner.LAB_ROLES.items()})
        self.assertTrue(all(u.is_active and u.email_verified_at for u in users))
        self.assertTrue(verify_password("Synthetic-Lab42!", users[0].hashed_password))

    def test_pagination(self):
        from app.api.routes.assignment_options import list_options
        from app.models.narrative import Narrative
        self.db.add_all([Narrative(submitted_by_id=self.owner.id, content="synthetic", reference=f"SYN-{i}")
                         for i in range(20)])
        self.db.commit()
        first = list_options("narratives",self.db,self.admin)
        self.assertEqual(first.next_offset,20)
        last = list_options("narratives",self.db,self.admin,first.next_offset)
        self.assertIsNone(last.next_offset)
        self.assertEqual(len({r.id for r in first.items+last.items}),21)


if __name__ == "__main__":
    fixtures.isolated_main()
