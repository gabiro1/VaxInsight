from test_supervisor_workflow import supervisor_api_context  # noqa: F401


def test_count_consent(supervisor_api_context):
    client, act, _, _, _, admin = supervisor_api_context
    url = "/api/v1/metrics/events"
    assert client.get(url).status_code == 403
    act(admin)
    assert client.post(url, json={"consent": True, "event": "app_opened", "content": "test"}).status_code == 422
    assert client.post(url, json={"consent": True, "event": "unknown"}).status_code == 422
    for consent in [False, True]:
        assert client.post(url, json={"consent": consent, "event": "app_opened"}).status_code == 204
    assert client.get(url).json() == {"app_opened": 1}


def test_feedback_board(supervisor_api_context):
    client, act, owner, other, _, admin = supervisor_api_context
    url = "/api/v1/feedback"
    payload = {"title": "Bigger buttons", "description": "More space please", "category": "Accessibility"}
    created = client.post(url, json=payload)
    assert created.status_code == 201
    path = url + "/" + created.json()["id"]
    assert client.get(url).json() == []
    act(other)
    assert client.patch(path, json={"status": "new"}).status_code == 403
    assert client.post(path + "/vote").status_code == 409
    act(admin)
    assert client.get(url).json()[0]["status"] == "pending"
    assert client.patch(path, json={"status": "new"}).status_code == 200
    act(other)
    assert client.post(path + "/vote").status_code == 200
    assert client.post(path + "/vote").status_code == 409
    row = client.get(url).json()[0]
    assert row["votes"] == 1 and row["voted"] and "author" not in row
    act(admin)
    assert client.patch(path, json={"status": "rejected"}).status_code == 200
    assert client.get(url).json() == []


def test_lifecycle(supervisor_api_context):
    from sqlalchemy import text

    from app.database.database import SessionLocal
    from app.services.lifecycle import dispatch

    client, _, owner, *_ = supervisor_api_context
    sent = []
    def fake(email, event, key):
        assert email == owner.email and len(key) == 64
        sent.append(event)

    uid = {"id": owner.id}
    assert client.get("/api/v1/lifecycle").json() == {"enabled": False}
    assert client.put("/api/v1/lifecycle", json={"enabled": True}).status_code == 200
    with SessionLocal() as db:
        db.execute(text("UPDATE lifecycle SET welcome_pending=true WHERE user_id=:id"), uid)
        db.commit()
        assert dispatch(db, fake) == 0
        db.execute(text("UPDATE users SET email_verified_at=now() WHERE id=:id"), uid)
        db.commit()
        assert dispatch(db, fake) == 1
        assert dispatch(db, fake) == 0
        db.execute(text("UPDATE lifecycle SET last_active=now()-interval '8 days' WHERE user_id=:id"), uid)
        db.commit()
        assert dispatch(db, fake) == 1
        assert dispatch(db, fake) == 0
        assert client.put("/api/v1/lifecycle", json={"enabled": False}).status_code == 200
        assert dispatch(db, fake) == 0
        assert sent == ["signup", "inactive_7d"]
