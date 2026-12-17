from uuid import UUID, uuid4

import pytest
from app.api.dependencies import get_current_user
from app.core.security import hash_password
from app.database.database import SessionLocal
from app.database.dependencies import get_db
from app.main import app
from app.models.auth import AuditEvent, RateLimitBucket
from app.models.narrative import Narrative, NarrativeRevision
from app.models.questions import ProfessionalResponse, QuestionAnalysis, VaccineQuestion
from app.models.user import AccountStatus, User, UserRole
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

pytestmark = pytest.mark.integration


@pytest.fixture
def guest_api_context():
    setup_db = SessionLocal()
    user_ids: list[UUID] = []

    def create_user(role: str) -> User:
        user = User(
            id=uuid4(),
            email=f"guest-access-{uuid4()}@example.com",
            hashed_password=hash_password("StrongPassword123!"),
            is_active=True,
            status=AccountStatus.ACTIVE.value,
            role=role,
        )
        setup_db.add(user)
        setup_db.commit()
        setup_db.refresh(user)
        user_ids.append(user.id)
        return user

    reviewer = create_user(UserRole.REVIEWER.value)

    def override_get_db():
        request_db = SessionLocal()
        try:
            yield request_db
        finally:
            request_db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides.pop(get_current_user, None)
    client = TestClient(app)

    try:
        yield client, reviewer
    finally:
        app.dependency_overrides.clear()
        setup_db.rollback()

        question_ids = list(
            setup_db.scalars(
                select(VaccineQuestion.id).where(VaccineQuestion.is_guest.is_(True))
            )
        )
        if question_ids:
            setup_db.execute(
                delete(ProfessionalResponse).where(
                    ProfessionalResponse.question_id.in_(question_ids)
                )
            )
            setup_db.execute(
                delete(QuestionAnalysis).where(
                    QuestionAnalysis.question_id.in_(question_ids)
                )
            )
            setup_db.execute(
                delete(VaccineQuestion).where(VaccineQuestion.id.in_(question_ids))
            )

        narrative_ids = list(
            setup_db.scalars(
                select(Narrative.id).where(Narrative.is_guest.is_(True))
            )
        )
        if narrative_ids:
            setup_db.execute(
                delete(NarrativeRevision).where(
                    NarrativeRevision.narrative_id.in_(narrative_ids)
                )
            )
            setup_db.execute(delete(Narrative).where(Narrative.id.in_(narrative_ids)))

        setup_db.execute(
            delete(AuditEvent).where(
                AuditEvent.action.in_(("narrative_created", "question_created"))
            )
        )
        setup_db.execute(
            delete(AuditEvent).where(
                AuditEvent.actor_user_id.in_(user_ids)
                | AuditEvent.target_user_id.in_(user_ids)
            )
        )
        setup_db.execute(
            delete(RateLimitBucket).where(
                RateLimitBucket.bucket_key.like("auth:%")
            )
        )
        setup_db.execute(delete(User).where(User.id.in_(user_ids)))
        setup_db.commit()
        setup_db.close()


def test_guest_can_submit_narrative_without_owner_history(guest_api_context):
    client, _reviewer = guest_api_context

    response = client.post(
        "/api/v1/narratives",
        json={
            "content": "A guest shared a vaccine concern.",
            "language": "en",
            "topic": "safety",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["submitted_by_id"] is None
    assert body["is_guest"] is True
    assert body["reference"].startswith("VAX-")
    assert len(body["tracking_code"]) >= 32
    tracking = client.post(
        "/api/v1/narratives/track",
        json={
            "reference": body["reference"],
            "tracking_code": body["tracking_code"],
        },
    )
    assert tracking.status_code == 200
    assert tracking.json()["current_status"] == "submitted"
    assert "notes" not in tracking.json()
    invalid_tracking = client.post(
        "/api/v1/narratives/track",
        json={
            "reference": body["reference"],
            "tracking_code": "x" * 32,
        },
    )
    assert invalid_tracking.status_code == 404
    assert client.get("/api/v1/narratives").status_code == 401
    assert client.get(f"/api/v1/narratives/{body['id']}").status_code == 401

    db = SessionLocal()
    try:
        audit = db.scalar(
            select(AuditEvent).where(
                AuditEvent.action == "narrative_created",
                AuditEvent.actor_user_id.is_(None),
            )
        )
        revision = db.scalar(
            select(NarrativeRevision).where(
                NarrativeRevision.narrative_id == UUID(body["id"])
            )
        )
        stored_narrative = db.get(Narrative, UUID(body["id"]))
    finally:
        db.close()

    assert audit is not None
    assert audit.details == {"submission_type": "guest"}
    assert revision is not None
    assert revision.changed_by_user_id is None
    assert stored_narrative.tracking_secret_hash != body["tracking_code"]
    assert len(stored_narrative.tracking_secret_hash) == 64


def test_guest_question_submission_returns_public_safe_ai_analysis(
    guest_api_context,
):
    client, reviewer = guest_api_context

    created = client.post(
        "/api/v1/questions",
        json={"content": "Can a guest ask about vaccine safety?", "language": "en"},
    )

    assert created.status_code == 201
    payload = created.json()
    question_id = UUID(payload["question"]["id"])
    assert "asked_by_user_id" not in payload["question"]
    assert "is_guest" not in payload["question"]
    assert payload["latest_analysis"]["status"] == "ready"
    assert payload["latest_analysis"]["answer"]
    assert payload["latest_analysis"]["explanation"]
    assert "provider" not in payload["latest_analysis"]
    assert "model" not in payload["latest_analysis"]
    assert "question_id" not in payload["latest_analysis"]
    assert payload["latest_professional_response"] is None
    db = SessionLocal()
    try:
        guest_question = db.get(VaccineQuestion, question_id)
    finally:
        db.close()
    assert guest_question is not None
    assert guest_question.asked_by_user_id is None
    assert guest_question.is_guest is True
    assert client.get("/api/v1/questions").status_code == 401
    assert client.get(f"/api/v1/questions/{question_id}").status_code == 401
    assert client.get(f"/api/v1/questions/{question_id}/public").status_code == 404

    app.dependency_overrides[get_current_user] = lambda: reviewer
    response = client.post(
        f"/api/v1/review/questions/{question_id}/response",
        json={"response": "A published professional answer for the guest question."},
    )
    assert response.status_code == 201

    app.dependency_overrides.pop(get_current_user)
    public_response = client.get(f"/api/v1/questions/{question_id}/public")

    assert public_response.status_code == 200
    public_body = public_response.json()
    assert public_body["question"]["content"] == (
        "Can a guest ask about vaccine safety?"
    )
    assert public_body["latest_professional_response"]["response"].startswith(
        "A published professional answer"
    )
    assert "asked_by_user_id" not in public_body["question"]
    assert "professional_user_id" not in public_body["latest_professional_response"]


def test_authenticated_actor_permissions_still_apply_to_guest_capable_writes(
    guest_api_context,
):
    client, reviewer = guest_api_context
    app.dependency_overrides[get_current_user] = lambda: reviewer

    assert (
        client.post(
            "/api/v1/narratives",
            json={"content": "A reviewer cannot create an owner narrative."},
        ).status_code
        == 403
    )

    app.dependency_overrides.pop(get_current_user)
