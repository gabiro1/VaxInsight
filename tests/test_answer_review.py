from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.api.dependencies import get_current_user
from app.api.routes.questions import question_create_dependency
from app.database.database import SessionLocal
from app.models.user import User
from app.services import questions
from app.services.llm import LLMAnalysisResult


@pytest.mark.parametrize("guest", [False, True])
def test_answer_review(guest, monkeypatch):
    class Provider:
        def analyze(self, *args):
            return LLMAnalysisResult(
                "fixture",
                "example",
                "general",
                "Original answer",
                "Example",
                None,
                None,
            )

    monkeypatch.setattr(questions, "get_analysis_provider", lambda: Provider())
    db = SessionLocal()
    owner, expert = [
        User(
            id=uuid4(),
            email=f"{uuid4()}@example.org",
            role=r,
            full_name="Test User",
            hashed_password="unused",
            is_active=True,
            status="active",
        )
        for r in ["community_member", "reviewer"]
    ]
    db.add_all([owner, expert])
    db.commit()
    client = TestClient(app)
    try:
        app.dependency_overrides[question_create_dependency] = lambda: (
            None if guest else owner
        )
        app.dependency_overrides[get_current_user] = lambda: owner
        created = client.post(
            "/api/v1/questions",
            json={"content": "What is a vaccine?", "language": "en"},
        )
        assert created.status_code in (200, 201), created.text
        detail = created.json()
        q = detail["question"]["id"]
        url = f"/api/v1/review/questions/{q}"
        assert client.get(url).status_code == 403
        app.dependency_overrides[get_current_user] = lambda: expert
        get = client.get(url)
        assert get.status_code == 200, get.text
        a = get.json()["latest_analysis"]["id"]
        assert "guest_receipt" not in get.text
        path = f"{url}/analyses/{a}/notes"
        assert client.post(path, json={"note": "  "}).status_code == 422
        assert (
            client.post(
                path.replace(a, str(uuid4())), json={"note": "wrong"}
            ).status_code
            == 409
        )
        for note in ["Check the schedule", "Additional context"]:
            saved = client.post(path, json={"note": note})
            assert saved.status_code == 201, saved.text
        after = client.get(url).json()
        assert (
            after["reviewed_at"]
            and after["latest_analysis"]["answer"] == "Original answer"
        )
        assert after["latest_professional_response"] is None
        assert len(after["answer_notes"]) == 2
        assert client.get(f"/api/v1/questions/{q}/public").status_code == 404
        if guest:
            check = "/api/v1/questions/guest/review-status"
            assert client.post(check, json={"receipt": str(uuid4())}).status_code == 404
            data = client.post(check, json={"receipt": detail["review_receipt"]}).json()
            assert data["reviewed_at"] and len(data["answer_notes"]) == 2
            assert "analysis_id" not in data["answer_notes"][0]
        else:
            app.dependency_overrides[get_current_user] = lambda: owner
            assert client.post(path, json={"note": "not an expert"}).status_code == 403
            endpoint = f"/api/v1/questions/{q}"
            assert client.get(endpoint).json()["answer_notes"] == after["answer_notes"]
            assert client.post(endpoint + "/analysis").status_code in (200, 201)
            fresh = client.get(endpoint).json()
            assert fresh["reviewed_at"] is None and not fresh["answer_notes"]
            app.dependency_overrides[get_current_user] = lambda: expert
            assert client.post(path, json={"note": "stale"}).status_code == 409
    finally:
        app.dependency_overrides.pop(get_current_user, None)
        app.dependency_overrides.pop(question_create_dependency, None)
        db.close()
