"""Exercise row locks using two independent sessions in the disposable test cluster."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import func, select

from app.database.database import SessionLocal
import pytest
from app.models.fact_check import FactCheckRevision, FactCheckResolution
from app.models.narrative import Narrative
from app.models.user import User
from app.schemas.fact_check import Assignment, Decision, Draft, Versioned
from app.services import fact_checks


@pytest.mark.parametrize("race_resolution", [False, True])
def test_concurrent_decisions_or_resolution(race_resolution):
    with SessionLocal() as db:
        users = [User(full_name="Test User", email=f"{uuid4()}@example.invalid", hashed_password="fixture", role=role)
                 for role in ("community_member", "administrator", "chw", "reviewer")]
        owner, admin, chw, expert = users
        db.add_all(users)
        db.flush()
        narrative = Narrative(submitted_by_id=owner.id, content="Synthetic concurrency fixture")
        db.add(narrative)
        db.commit()
        narrative_id, expert_id = narrative.id, expert.id
        fact_checks.assign(db, admin, narrative_id, Assignment(expected_version=0, chw_id=chw.id, expert_id=expert_id))
        fact_checks.edit(db, chw, narrative_id, Draft(expected_version=1, response="Synthetic reply", sources=[]), submit=True)

        if race_resolution:
            fact_checks.decide(db, expert, narrative_id, Decision(expected_version=2, state="approved"))

    barrier = Barrier(2, timeout=10)

    def decide(state):
        with SessionLocal() as session:
            actor = session.get(User, expert_id)
            barrier.wait()
            try:
                if race_resolution:
                    fact_checks.resolve(session, actor, narrative_id, Versioned(expected_version=3))
                else:
                    fact_checks.decide(session, actor, narrative_id, Decision(expected_version=2, state=state))
            except HTTPException as error:
                return error.status_code
            return 200

    with ThreadPoolExecutor(max_workers=2) as workers:
        assert sorted(workers.map(decide, ("approved", "rejected"))) == ([200, 200] if race_resolution else [200, 409])
    with SessionLocal() as db:
        count = db.scalar(select(func.count()).select_from(FactCheckRevision).where(
            FactCheckRevision.narrative_id == narrative_id, FactCheckRevision.state.in_(("approved", "rejected"))
        ))
        assert count == 1
        if race_resolution:
            assert db.scalar(select(func.count()).select_from(FactCheckResolution).where(
                FactCheckResolution.narrative_id == narrative_id)) == 1
