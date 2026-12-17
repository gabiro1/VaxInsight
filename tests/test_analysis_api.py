from __future__ import annotations

from datetime import UTC, datetime
from uuid import uuid4

import pytest
from app.api.dependencies import get_current_user
from app.api.routes import analysis as analysis_routes
from app.core.permissions import Permission
from app.database.database import SessionLocal
from app.database.dependencies import get_db
from app.main import app
from app.models.notifications import NotificationPreference
from app.models.user import AccountStatus, User, UserRole
from app.schemas.analysis import AnalysisRequest
from app.services.analysis import AnalysisUnavailableError, get_analysis_service
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import delete, select


def make_user(role: str) -> User:
    now = datetime.now(UTC)
    return User(
        id=uuid4(),
        email=f"analysis-{uuid4()}@example.com",
        hashed_password="argon2-hash",
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=role,
        created_at=now,
        updated_at=now,
    )


class FakeAnalysisService:
    def dataset_summary(self):
        return {
            "dataset_version": "phase2-v1",
            "source_sha256": "source-hash",
            "record_count": 10,
            "split_counts": {"train": 7, "validation": 1, "test": 2},
            "labels": [{"label": "side-effect", "row_count": 4}],
            "limitations": ["test limitation"],
        }

    def model_info(self):
        return {
            "model_version": "phase3-v1",
            "task": "test task",
            "selected_model": "logistic_regression",
            "validation_metrics": {"macro_f1": 0.5},
            "test_metrics": {"macro_f1": 0.4},
            "explanation_method": "shap.LinearExplainer",
            "limitations": ["test limitation"],
            "responsible_use": "Associations only.",
        }

    def prediction(self, text: str):
        return {
            "model_version": "phase3-v1",
            "task": "test task",
            "predictions": [
                {
                    "label": "side-effect",
                    "predicted": True,
                    "model_score_probability": 0.8,
                    "decision_score_log_odds": 1.4,
                    "score_is_not_calibrated_confidence": True,
                }
            ],
            "none_predicted": False,
            "limitations": ["test limitation"],
            "responsible_use": "Associations only.",
        }

    def global_explanation(self, top_k: int):
        return {
            "model_version": "phase3-v1",
            "explanation_method": "shap.LinearExplainer",
            "feature_count": 3,
            "rows_explained": 2,
            "background_rows": 2,
            "labels": [
                {
                    "label": "side-effect",
                    "top_features": [
                        {
                            "label": "side-effect",
                            "rank": 1,
                            "feature": "death",
                            "mean_abs_shap": 0.4,
                            "mean_shap": 0.2,
                            "nonzero_fraction": 0.5,
                        }
                    ][:top_k],
                }
            ],
            "limitations": ["test limitation"],
            "responsible_use": "Associations only.",
        }

    def local_explanation(self, text: str, top_k: int):
        return {
            "model_version": "phase3-v1",
            "explanation_method": "shap.LinearExplainer",
            "predictions": [
                {
                    "label": "side-effect",
                    "predicted": True,
                    "model_score_probability": 0.8,
                    "decision_score_log_odds": 1.4,
                    "score_is_not_calibrated_confidence": True,
                }
            ],
            "explanations": [
                {
                    "label": "side-effect",
                    "predicted": True,
                    "model_score_probability": 0.8,
                    "decision_score_log_odds": 1.4,
                    "base_value_log_odds": 0.2,
                    "shap_sum_log_odds": 1.4,
                    "additivity_error": 0.0,
                    "contributions": [
                        {
                            "rank": 1,
                            "feature": "death",
                            "tfidf_value": 0.4,
                            "shap_value": 1.2,
                            "direction": "increases_model_score",
                            "model_score_probability": 0.8,
                            "score_is_not_calibrated_confidence": True,
                        }
                    ][:top_k],
                }
            ],
            "limitations": ["test limitation"],
            "responsible_use": "Associations only.",
        }


@pytest.fixture
def analysis_api_context(monkeypatch):
    setup_db = SessionLocal()
    user = make_user(UserRole.CHW.value)
    setup_db.add(user)
    setup_db.commit()
    setup_db.refresh(user)

    def override_get_db():
        request_db = SessionLocal()
        try:
            yield request_db
        finally:
            request_db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_analysis_service] = lambda: FakeAnalysisService()
    monkeypatch.setattr(analysis_routes, "enforce_rate_limit", lambda *args, **kwargs: None)

    try:
        yield TestClient(app), setup_db, user
    finally:
        app.dependency_overrides.clear()
        setup_db.rollback()
        setup_db.execute(delete(User).where(User.id == user.id))
        setup_db.commit()
        setup_db.close()


def test_analysis_routes_return_controlled_contracts(analysis_api_context):
    client, _db, _user = analysis_api_context

    summary = client.get("/api/v1/analysis/dataset-summary")
    assert summary.status_code == 200
    assert summary.json()["record_count"] == 10
    assert "path" not in summary.json()

    model = client.get("/api/v1/analysis/model")
    assert model.status_code == 200
    assert model.json()["model_version"] == "phase3-v1"

    prediction = client.post(
        "/api/v1/analysis/predict",
        json={"text": "A vaccine text example"},
    )
    assert prediction.status_code == 200
    assert prediction.json()["predictions"][0]["label"] == "side-effect"
    assert "text" not in prediction.json()
    client_preference = _db.scalar(
        select(NotificationPreference).where(NotificationPreference.user_id == _user.id)
    )
    assert client_preference is not None
    assert client_preference.last_analysis_completed_at is not None

    global_result = client.get("/api/v1/analysis/explanations/global?top_k=1")
    assert global_result.status_code == 200
    assert global_result.json()["labels"][0]["top_features"][0]["rank"] == 1

    local_result = client.post(
        "/api/v1/analysis/explanations/local",
        json={"text": "A vaccine text example", "top_k": 1},
    )
    assert local_result.status_code == 200
    assert local_result.json()["explanations"][0]["contributions"][0]["feature"] == (
        "death"
    )


def test_analysis_input_rejects_extra_fields_and_control_characters():
    with pytest.raises(ValidationError):
        AnalysisRequest(text="valid", unexpected="secret")
    with pytest.raises(ValidationError):
        AnalysisRequest(text="bad\x00text")


def test_analysis_routes_require_permission(analysis_api_context):
    client, _db, _user = analysis_api_context
    denied_user = make_user(UserRole.COMMUNITY_MEMBER.value)
    app.dependency_overrides[get_current_user] = lambda: denied_user

    response = client.post(
        "/api/v1/analysis/predict",
        json={"text": "A vaccine text example"},
    )

    assert response.status_code == 403


def test_analysis_service_unavailability_is_not_leaked(analysis_api_context):
    client, _db, _user = analysis_api_context

    class UnavailableService:
        def model_info(self):
            raise AnalysisUnavailableError

    app.dependency_overrides[get_analysis_service] = lambda: UnavailableService()
    response = client.get("/api/v1/analysis/model")

    assert response.status_code == 503
    assert response.json() == {"detail": "Analysis service is temporarily unavailable"}


def test_permission_catalogue_exposes_analysis_permissions_as_implemented():
    from app.core.permissions import PERMISSION_BY_NAME

    assert PERMISSION_BY_NAME[Permission.ANALYSIS_REQUEST.value].implemented is True
    assert PERMISSION_BY_NAME[Permission.ANALYSIS_READ.value].implemented is True
