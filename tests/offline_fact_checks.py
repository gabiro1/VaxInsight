"""Run with .venv/Scripts/python.exe -IB tests/offline_fact_checks.py."""
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4


def isolated_main():
    def guard(event, args):
        if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto"}:
            raise AssertionError("Networking disabled")
        if event == "open" and isinstance(args[0], (str, bytes)):
            if Path(os.fsdecode(args[0])).name.lower() == ".env":
                raise AssertionError("Dotenv disabled")

    sys.addaudithook(guard)
    from pydantic_settings import DotEnvSettingsSource
    import psycopg

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
    with (patch.dict(os.environ, {"APP_ENV": "test", "SECRET_KEY": "synthetic"*8,
                                  "DB_PASSWORD": "synthetic"}, clear=True),
          patch.object(DotEnvSettingsSource, "_read_env_files", return_value={}),
          patch.object(psycopg, "connect", side_effect=AssertionError("Postgres disabled"))):
        unittest.main(verbosity=2)


class OfflineContractTests(unittest.TestCase):
    def test_route_access_and_unassigned_chw_access_without_database(self):
        from app.api.dependencies import require_authenticated_user
        from app.api.routes.fact_checks import router
        from app.models.user import UserRole
        from app.services.fact_checks import require_assignee
        from fastapi import FastAPI, HTTPException
        from types import SimpleNamespace

        app = FastAPI()
        app.include_router(router)
        paths = app.openapi()["paths"]
        self.assertEqual(len(paths), 6)
        with self.assertRaises(HTTPException) as error:
            require_authenticated_user(None)
        self.assertEqual(error.exception.status_code, 401)
        actor = SimpleNamespace(id=uuid4(), role="chw", is_active=True, status="active")
        require_assignee(actor, SimpleNamespace(submitted_by_id=uuid4()), None, UserRole.CHW)

    def test_migration_round_trip_in_memory(self):
        from alembic.migration import MigrationContext
        from alembic.operations import Operations
        from importlib.util import module_from_spec, spec_from_file_location
        from sqlalchemy import create_engine, inspect
        from app.models.narrative import Narrative
        from app.models.user import User

        path = Path(__file__).resolve().parents[1] / "backend/migrations/versions/h1j2k3l4m5n6_private_fact_checks.py"
        spec = spec_from_file_location("private_migration", path)
        migration = module_from_spec(spec)
        spec.loader.exec_module(migration)
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        with engine.begin() as connection, Operations.context(MigrationContext.configure(connection)):
            User.__table__.create(connection)
            Narrative.__table__.create(connection)
            migration.upgrade()
            pk = inspect(connection).get_pk_constraint("fact_check_revisions")
            self.assertEqual(pk["constrained_columns"], ["narrative_id", "version"])
            resolution_path = path.with_name("k4m5n6o7p8q9_private_resolution.py")
            closure_spec = spec_from_file_location("resolution_migration", resolution_path)
            closure = module_from_spec(closure_spec)
            closure_spec.loader.exec_module(closure)
            closure.upgrade()
            closure.downgrade()
            self.assertFalse(inspect(connection).has_table("fact_check_resolutions"))
            closure.upgrade()
            from sqlalchemy import text
            connection.execute(text("INSERT INTO fact_check_resolutions (narrative_id, approval_version) VALUES (:id, 1)"), {"id": uuid4().hex})
            with self.assertRaisesRegex(RuntimeError, "discard resolution history"):
                closure.downgrade()
            self.assertTrue(inspect(connection).has_table("fact_check_resolutions"))
            migration.downgrade()
            self.assertFalse(inspect(connection).has_table("fact_check_revisions"))


class PrivateWorkflowTests(unittest.TestCase):
    def setUp(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session
        from app.database.database import Base
        from app.api.routes import fact_checks as api
        from app.models.narrative import Narrative
        from app.models.user import User
        self.api = api
        from sqlalchemy.pool import StaticPool
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread":False})
        self.addCleanup(engine.dispose)
        tables = ["users", "narratives", "narrative_assignments", "narrative_reviews",
                  "review_evidence_references", "fact_check_revisions", "fact_check_resolutions", "vaccine_questions"]
        Base.metadata.create_all(engine, tables=[Base.metadata.tables[name] for name in tables])
        self.db = Session(engine)
        self.addCleanup(self.db.close)
        def user(role):
            return User(id=uuid4(), email=f"{uuid4()}@example.invalid", hashed_password="synthetic", role=role)
        self.admin, self.owner, self.other, self.chw, self.second, self.expert, self.peer = [
            user(role) for role in ["administrator", "community_member", "community_member",
                                    "chw", "chw", "reviewer", "reviewer"]]
        self.db.add_all([self.admin, self.owner, self.other, self.chw, self.second, self.expert, self.peer])
        self.n = Narrative(id=uuid4(), submitted_by_id=self.owner.id, content="Synthetic concern")
        self.db.add(self.n)
        self.db.commit()

    def assign(self, version=0, chw=None, expert=None, actor=None):
        from app.schemas.fact_check import Assignment
        data = Assignment(expected_version=version, chw_id=(chw or self.chw).id,
                          expert_id=(expert or self.expert).id)
        return self.api.assign(self.n.id, data, self.db, actor or self.admin)

    def write(self, version, message, *, submit=True, actor=None):
        from app.schemas.fact_check import Draft
        data = Draft(expected_version=version, response=message,
                     sources=[{"title":"Synthetic source", "url":"https://example.invalid/reference"}])
        handler = self.api.submit if submit else self.api.save
        return handler(self.n.id, data, self.db, actor or self.chw)

    def decision(self, version, state, actor=None):
        from app.schemas.fact_check import Decision
        return self.api.decide(self.n.id, Decision(expected_version=version, state=state,
                               internal_reason="staff only"), self.db, actor or self.expert)

    def owner_tracking(self):
        from app.api.routes.narratives import get_narrative_tracking
        return get_narrative_tracking(self.n.id, self.owner, self.db).model_dump(mode="json")

    def test_private_return_revision_approval(self):
        from fastapi import HTTPException
        from app.api.routes.narratives import get_narrative_tracking
        from app.services.narratives import list_published_narratives
        from app.models.fact_check import FactCheckRevision
        self.assign()
        self.write(1, "first draft", submit=False)
        self.write(2, "first submitted")
        self.decision(3, "returned")
        self.assertIsNone(self.owner_tracking()["approved_fact_check"])
        self.assertNotIn("staff only", str(self.owner_tracking()))
        self.write(4, "approved wording")
        with self.assertRaises(HTTPException) as err:
            self.decision(3, "approved")
        self.assertEqual(err.exception.status_code, 409)
        self.decision(5, "approved")
        with self.assertRaises(HTTPException):
            self.decision(5, "rejected")
        reply = self.owner_tracking()["approved_fact_check"]
        self.assertEqual(reply, {"resolved":False, "response":"approved wording", "sources":[
            {"title":"Synthetic source","url":"https://example.invalid/reference"}]})
        self.assertEqual(self.db.get(FactCheckRevision,(self.n.id,3)).response, "first submitted")
        with self.assertRaises(HTTPException):
            get_narrative_tracking(self.n.id, self.other, self.db)
        self.assertEqual(list_published_narratives(self.db,page=1,page_size=10).total,0)

    @unittest.skipIf(sys.platform == "win32", "Windows asyncio socketpair conflicts with the offline network guard")
    def test_resolution_http_contract(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from app.api.dependencies import get_current_user
        from app.database.dependencies import get_db
        self.assign()
        self.assign(1, expert=self.peer)
        self.write(2, "Synthetic reply")
        self.decision(3, "approved", actor=self.peer)
        app = FastAPI()
        app.include_router(self.api.router, prefix="/api/v1")
        app.dependency_overrides[get_db] = lambda: self.db
        path = f"/api/v1/narratives/{self.n.id}/private-fact-check"
        with TestClient(app) as client:
            def post():
                return client.post(path + "/resolve", json={"expected_version":4})
            self.assertEqual(post().status_code, 401)
            app.dependency_overrides[get_current_user] = lambda: self.owner
            self.assertEqual(post().status_code, 403)
            app.dependency_overrides[get_current_user] = lambda: self.expert
            self.assertEqual(post().status_code, 404)
            app.dependency_overrides[get_current_user] = lambda: self.peer
            self.assertTrue(client.get(path).json()["can_resolve"])
            for _ in range(2):
                result = post()
                self.assertEqual(result.status_code, 200)
                self.assertEqual(result.json(), {"version":4,"state":"resolved"})
            self.assertFalse(client.get(path).json()["can_resolve"])

    def test_explicit_resolution(self):
        from fastapi import HTTPException
        from app.schemas.fact_check import Versioned
        from app.models.fact_check import FactCheckResolution
        def close(version, actor):
            return self.api.resolve(self.n.id, Versioned(expected_version=version), self.db, actor)
        self.assign()
        self.write(1, "Synthetic answer")
        with self.assertRaises(HTTPException):
            close(2, self.expert)
        self.decision(2, "approved")
        for actor in (self.owner, self.peer, self.admin, self.chw):
            with self.assertRaises(HTTPException):
                close(3, actor)
        with self.assertRaises(HTTPException):
            close(2, self.expert)
        for _ in range(2):
            self.assertEqual(close(3, self.expert).state, "resolved")
        self.assertTrue(self.owner_tracking()["approved_fact_check"]["resolved"])
        self.n.version += 1
        self.db.commit()
        self.assertIsNone(self.owner_tracking()["approved_fact_check"])
        with self.assertRaises(HTTPException):
            close(3, self.expert)
        self.assertEqual(self.db.query(FactCheckResolution).one().actor_id, self.expert.id)

    def test_assignment_separation_and_rejection(self):
        from fastapi import HTTPException
        with self.assertRaises(HTTPException):
            self.assign(actor=self.chw)
        self.owner.role = "reviewer"
        self.db.commit()
        with self.assertRaises(HTTPException):
            self.assign(expert=self.owner)
        self.second.is_active = False
        self.db.commit()
        with self.assertRaises(HTTPException):
            self.assign(chw=self.second)
        self.second.is_active = True
        self.db.commit()
        self.assign()
        self.write(1, "old wording")
        self.assign(2, chw=self.second, expert=self.peer)
        with self.assertRaises(HTTPException):
            self.api.read(self.n.id,self.db,self.chw)
        with self.assertRaises(HTTPException):
            self.write(3,"old assignee")
        self.write(3,"new wording",actor=self.second)
        for actor in [self.expert,self.owner,self.second,self.admin]:
            with self.assertRaises(HTTPException):
                self.decision(4,"approved",actor)
        self.decision(4,"rejected",self.peer)
        self.assertIsNone(self.owner_tracking()["approved_fact_check"])
        with self.assertRaises(HTTPException):
            self.write(5,"resubmit rejected",actor=self.second)

    def test_queue_tracks_current_assignment_and_minimizes_staff_projection(self):
        from app.api.routes.fact_check_queue import queue, eligible
        from fastapi import HTTPException
        from app.models.narrative import Narrative
        guest = Narrative(id=uuid4(), submitted_by_id=None, content="guest", is_guest=True)
        self.db.add(guest)
        self.db.commit()
        self.assertEqual(
            {r["id"] for r in queue(self.db, self.admin)["items"]},
            {self.n.id, guest.id},
        )
        chw_rows = queue(self.db, self.chw)["items"]
        self.assertEqual({r["id"] for r in chw_rows}, {self.n.id, guest.id})
        self.assertTrue(all(set(row) == {"id", "narrative", "version", "state"} for row in chw_rows))
        with self.assertRaises(HTTPException):
            queue(self.db, self.owner)
        with self.assertRaises(HTTPException):
            eligible(self.n.id, self.db, self.chw)
        self.assign()
        self.assertEqual(queue(self.db, self.expert)["items"], [])
        self.write(1, "synthetic")
        self.assertEqual(queue(self.db, self.expert)["items"][0]["version"], 2)
        self.assign(2, self.second, self.peer)
        self.assertEqual(
            {r["id"] for r in queue(self.db, self.chw)["items"]},
            {self.n.id, guest.id},
        )
        self.assertEqual(queue(self.db, self.expert)["items"], [])
        row = next(r for r in queue(self.db, self.second)["items"] if r["id"] == self.n.id)
        self.assertEqual(row["narrative"], self.n.content)
        self.owner.role = "reviewer"
        self.expert.is_active = False
        self.db.commit()
        people = eligible(self.n.id, self.db, self.admin)["items"]
        self.assertEqual({p["id"] for p in people}, {self.chw.id, self.second.id, self.peer.id})
        self.assertTrue(all(set(p) == {"id", "role", "full_name"} for p in people))

    def test_changed_narrative_and_guest_schema(self):
        from fastapi import HTTPException
        from app.schemas.narrative import NarrativeTrackingResponse
        self.assign()
        self.write(1, "old source narrative")
        self.n.version += 1
        self.db.commit()
        with self.assertRaises(HTTPException):
            self.decision(2,"approved")
        self.assertNotIn("approved_fact_check", NarrativeTrackingResponse.model_fields)


if __name__ == "__main__":
    isolated_main()
