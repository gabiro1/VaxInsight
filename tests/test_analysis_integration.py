from __future__ import annotations

from datetime import UTC, datetime
from time import perf_counter
from uuid import uuid4

import pytest
from app.api.dependencies import get_current_user
from app.api.routes import analysis as analysis_routes
from app.database.database import SessionLocal
from app.database.dependencies import get_db
from app.main import app
from app.models.user import AccountStatus, User, UserRole
from app.services.analysis import AnalysisService, get_analysis_service
from fastapi.testclient import TestClient
from sqlalchemy import delete

INTEGRATION_TEXT = (
    "The vaccine claim should be reviewed against reliable evidence before it is "
    "shared with the community."
)


def make_analysis_user(role: str = UserRole.CHW.value) -> User:
    now = datetime.now(UTC)
    return User(
        id=uuid4(),
        email=f"analysis-integration-{uuid4()}@example.com",
        hashed_password="argon2-hash",
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=role,
        created_at=now,
        updated_at=now,
    )


@pytest.fixture(scope="module")
def real_analysis_service() -> AnalysisService:
    service = AnalysisService()
    if not service.load():
        pytest.skip("Phase 2-4 analysis artifacts are not available")
    return service


@pytest.fixture
def real_analysis_api(monkeypatch, real_analysis_service):
    user = make_analysis_user()
    setup_db = SessionLocal()
    setup_db.add(user)
    setup_db.commit()

    def override_get_db():
        request_db = SessionLocal()
        try:
            yield request_db
        finally:
            request_db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_analysis_service] = lambda: real_analysis_service
    monkeypatch.setattr(analysis_routes, "enforce_rate_limit", lambda *args, **kwargs: None)

    try:
        with TestClient(app) as client:
            yield client, user
    finally:
        app.dependency_overrides.clear()
        setup_db.execute(delete(User).where(User.id == user.id))
        setup_db.commit()
        setup_db.close()


def test_real_prediction_route_matches_the_loaded_model(real_analysis_api, real_analysis_service):
    client, _user = real_analysis_api
    started = perf_counter()

    response = client.post(
        "/api/v1/analysis/predict",
        json={"text": INTEGRATION_TEXT},
    )

    elapsed = perf_counter() - started
    assert response.status_code == 200
    assert elapsed < 60
    assert response.json() == real_analysis_service.prediction(INTEGRATION_TEXT)
    assert "text" not in response.json()
    assert "source_path" not in response.json()


def test_real_local_route_matches_shap_output(real_analysis_api, real_analysis_service):
    client, _user = real_analysis_api
    started = perf_counter()

    response = client.post(
        "/api/v1/analysis/explanations/local",
        json={"text": INTEGRATION_TEXT, "top_k": 3},
    )

    elapsed = perf_counter() - started
    assert response.status_code == 200
    assert elapsed < 60
    payload = response.json()
    expected = real_analysis_service.local_explanation(INTEGRATION_TEXT, 3)
    assert payload == expected
    assert len(payload["explanations"]) == 11
    assert all(
        explanation["additivity_error"] < 1e-8
        for explanation in payload["explanations"]
    )
    assert "text" not in payload


def test_real_read_routes_return_mobile_safe_metadata(real_analysis_api):
    client, _user = real_analysis_api

    summary = client.get("/api/v1/analysis/dataset-summary")
    model = client.get("/api/v1/analysis/model")
    global_explanation = client.get("/api/v1/analysis/explanations/global?top_k=3")

    assert summary.status_code == 200
    assert summary.json()["record_count"] == 9921
    assert all(
        field not in summary.json()
        for field in ("text", "id", "source_path", "raw_records")
    )
    assert model.status_code == 200
    assert model.json()["model_version"] == "phase3-v1"
    assert "path" not in model.json()
    assert global_explanation.status_code == 200
    assert global_explanation.json()["model_version"] == "phase3-v1"
    assert all(
        "source_path" not in feature
        for label in global_explanation.json()["labels"]
        for feature in label["top_features"]
    )


def test_real_routes_reject_invalid_input_without_model_execution(real_analysis_api):
    client, _user = real_analysis_api

    empty = client.post("/api/v1/analysis/predict", json={"text": "   "})
    control_character = client.post(
        "/api/v1/analysis/predict",
        json={"text": "invalid\u0000text"},
    )
    extra_field = client.post(
        "/api/v1/analysis/predict",
        json={"text": "valid", "internal_path": "secret"},
    )
    invalid_top_k = client.get("/api/v1/analysis/explanations/global?top_k=21")

    assert empty.status_code == 422
    assert control_character.status_code == 422
    assert extra_field.status_code == 422
    assert invalid_top_k.status_code == 422
    assert "secret" not in extra_field.text


def test_analysis_permission_denial_is_enforced_before_model_access(
    real_analysis_api,
):
    client, _user = real_analysis_api
    denied_user = make_analysis_user(UserRole.COMMUNITY_MEMBER.value)
    app.dependency_overrides[get_current_user] = lambda: denied_user

    response = client.post(
        "/api/v1/analysis/predict",
        json={"text": INTEGRATION_TEXT},
    )

    assert response.status_code == 403


def test_analysis_route_requires_a_bearer_token(real_analysis_api):
    client, _user = real_analysis_api
    current_user_override = app.dependency_overrides.pop(get_current_user)
    try:
        response = client.get("/api/v1/analysis/model")
    finally:
        app.dependency_overrides[get_current_user] = current_user_override

    assert response.status_code == 401


def test_missing_artifacts_return_the_controlled_unavailable_state(real_analysis_api):
    client, _user = real_analysis_api
    unavailable_service = AnalysisService(
        model_path="models/missing/model.joblib",
        dataset_path="data/missing/dataset.csv",
        phase2_summary_path="data/missing/summary.json",
        phase3_summary_path="models/missing/phase3.json",
        phase4_global_path="models/missing/global.json",
        phase4_summary_path="models/missing/summary.json",
    )
    app.dependency_overrides[get_analysis_service] = lambda: unavailable_service

    response = client.get("/api/v1/analysis/model")

    assert response.status_code == 503
    assert response.json() == {"detail": "Analysis service is temporarily unavailable"}
