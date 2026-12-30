from uuid import UUID, uuid4

import logging
import pytest
from app.api.dependencies import get_current_user
from app.api.routes import vaccine_content as vaccine_content_route
from app.core.security import hash_password
from app.database.database import SessionLocal
from app.main import app
from app.models.auth import AuditEvent
from app.models.user import AccountStatus, User, UserRole
from app.models.vaccine_content import VaccineContent, VaccineSource
from app.services.vaccine_content import VaccineContentPersistenceError
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

pytestmark = pytest.mark.integration


@pytest.fixture
def vaccine_content_api():
    setup_db = SessionLocal()
    user_ids: list[UUID] = []

    def create_user(role: str) -> User:
        user_id = uuid4()
        user = User(
            id=user_id,
            email=f"vaccine-content-test-{user_id}@example.com",
            full_name="Vaccine Content Test User"
            if role == UserRole.COMMUNITY_MEMBER.value
            else None,
            hashed_password=hash_password("StrongPassword123!"),
            is_active=True,
            status=AccountStatus.ACTIVE.value,
            role=role,
        )
        setup_db.add(user)
        setup_db.commit()
        setup_db.refresh(user)
        user_ids.append(user_id)
        return user

    administrator = create_user(UserRole.ADMINISTRATOR.value)
    chw = create_user(UserRole.CHW.value)

    app.dependency_overrides[get_current_user] = lambda: None
    client = TestClient(app)

    def act_as(user: User | None) -> None:
        app.dependency_overrides[get_current_user] = lambda: user

    try:
        yield client, act_as, administrator, chw
    finally:
        app.dependency_overrides.clear()
        content_ids = list(
            setup_db.scalars(
                select(VaccineContent.id).where(
                    VaccineContent.created_by_user_id.in_(user_ids)
                )
            )
        )
        source_ids = list(
            setup_db.scalars(
                select(VaccineContent.source_id).where(
                    VaccineContent.id.in_(content_ids)
                )
            )
        )
        if content_ids:
            setup_db.execute(
                delete(VaccineContent).where(VaccineContent.id.in_(content_ids))
            )
        if source_ids:
            setup_db.execute(
                delete(VaccineSource).where(VaccineSource.id.in_(source_ids))
            )
        setup_db.execute(
            delete(AuditEvent).where(AuditEvent.actor_user_id.in_(user_ids))
        )
        setup_db.execute(delete(User).where(User.id.in_(user_ids)))
        setup_db.commit()
        setup_db.close()


def _payload(language: str, title: str, status: str, version: int) -> dict:
    return {
        "source": {
            "authority": "Ministry of Health",
            "name": "Official immunization guidance",
            "url": "https://health.example.gov/immunization",
            "jurisdiction": "national",
        },
        "language": language,
        "category": "vaccine-safety",
        "title": title,
        "summary": f"{title} summary",
        "body": f"{title} evidence-based body",
        "version": version,
        "status": status,
    }


def test_public_vaccine_content_returns_empty_list_and_404_for_missing_detail(
    vaccine_content_api,
):
    client, _act_as, _administrator, _chw = vaccine_content_api

    for params in ({}, {"language": "en"}, {"language": "rw"}, {"category": "vaccine-safety"}):
        response = client.get("/api/v1/vaccine-content", params=params)
        assert response.status_code == 200
        assert response.json() == []

    missing = client.get(f"/api/v1/vaccine-content/{uuid4()}")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Vaccine content not found"}

    invalid_language = client.get("/api/v1/vaccine-content", params={"language": "es"})
    assert invalid_language.status_code == 422


def test_published_content_serialization_language_filtering_and_draft_hidden(
    vaccine_content_api,
):
    client, act_as, administrator, _chw = vaccine_content_api
    act_as(administrator)

    draft = client.post(
        "/api/v1/admin/vaccine-content",
        json=_payload("en", "Unpublished guidance", "draft", 1),
    )
    assert draft.status_code == 201
    published_en = client.post(
        "/api/v1/admin/vaccine-content",
        json=_payload("en", "English guidance", "published", 2),
    )
    assert published_en.status_code == 201
    published_rw = client.post(
        "/api/v1/admin/vaccine-content",
        json=_payload("rw", "Inyigisho z'ikingira", "published", 1),
    )
    assert published_rw.status_code == 201

    act_as(None)
    english = client.get("/api/v1/vaccine-content", params={"language": "en"})
    assert english.status_code == 200
    english_items = english.json()
    assert [item["title"] for item in english_items] == ["English guidance"]
    item = english_items[0]
    assert item["language"] == "en"
    assert item["status"] == "published"
    assert item["category"] == "vaccine-safety"
    assert item["version"] == 2
    assert item["published_at"] is not None
    assert item["approved_by_user_id"] == str(administrator.id)
    assert item["approved_at"] is not None
    assert item["created_at"] and item["updated_at"]
    assert item["source"]["authority"] == "Ministry of Health"
    assert item["source"]["name"] == "Official immunization guidance"
    assert item["source"]["url"] == "https://health.example.gov/immunization"
    assert item["source"]["jurisdiction"] == "national"
    assert UUID(item["source"]["id"])

    kinyarwanda = client.get("/api/v1/vaccine-content", params={"language": "rw"})
    assert kinyarwanda.status_code == 200
    assert [row["title"] for row in kinyarwanda.json()] == ["Inyigisho z'ikingira"]

    all_public = client.get("/api/v1/vaccine-content")
    assert all_public.status_code == 200
    assert len(all_public.json()) == 2
    assert draft.json()["id"] not in {row["id"] for row in all_public.json()}

    detail = client.get(f"/api/v1/vaccine-content/{published_en.json()['id']}")
    assert detail.status_code == 200
    assert detail.json()["title"] == "English guidance"
    assert detail.json()["source"]["id"] == item["source"]["id"]
    assert client.get(f"/api/v1/vaccine-content/{draft.json()['id']}").status_code == 404

    act_as(administrator)
    managed = client.get("/api/v1/admin/vaccine-content", params={"language": "en"})
    assert managed.status_code == 200
    assert {row["title"] for row in managed.json()} == {
        "Unpublished guidance",
        "English guidance",
    }


def test_admin_content_authorization_is_unchanged(vaccine_content_api):
    client, act_as, administrator, chw = vaccine_content_api

    assert (
        client.post(
            "/api/v1/admin/vaccine-content",
            json=_payload("en", "Anonymous attempt", "draft", 1),
        ).status_code
        == 401
    )
    act_as(chw)
    assert (
        client.post(
            "/api/v1/admin/vaccine-content",
            json=_payload("en", "CHW attempt", "draft", 1),
        ).status_code
        == 403
    )
    act_as(administrator)
    assert (
        client.post(
            "/api/v1/admin/vaccine-content",
            json=_payload("en", "Administrator attempt", "draft", 1),
        ).status_code
        == 201
    )


def test_persistence_failure_returns_generic_503_without_logging_payload(
    vaccine_content_api, monkeypatch, caplog
):
    client, _act_as, _administrator, _chw = vaccine_content_api
    secret = "internal-driver-detail-DO-NOT-EXPOSE"

    def unavailable(*_args, **_kwargs):
        raise VaccineContentPersistenceError(secret) from RuntimeError(secret)

    monkeypatch.setattr(vaccine_content_route, "list_published_content", unavailable)
    monkeypatch.setattr(vaccine_content_route, "get_published_content", unavailable)

    with caplog.at_level(logging.ERROR, logger="app.main"):
        response = client.get("/api/v1/vaccine-content", params={"language": "en"})
        detail = client.get(f"/api/v1/vaccine-content/{uuid4()}")

    assert response.status_code == 503
    assert response.json() == {
        "detail": "Vaccine content storage is temporarily unavailable"
    }
    assert detail.status_code == 503
    assert detail.json() == response.json()
    assert secret not in response.text
    assert secret not in detail.text
    assert "Vaccine content persistence failure" in caplog.text
    assert secret not in caplog.text
    assert "Traceback" not in caplog.text
