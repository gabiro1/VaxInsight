from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from app.core.config import settings
from app.core.security import hash_password
from app.database.database import SessionLocal
from app.main import app
from app.models.auth import AuditEvent, LoginCodeToken, RefreshSession
from app.models.user import AccountStatus, User, UserRole
from app.services.email import EmailDeliveryError
from app.services.sessions import revoke_all_sessions
from fastapi.testclient import TestClient
from sqlalchemy import delete, or_, update

client = TestClient(app)


def _create_user(db, *, status=AccountStatus.ACTIVE.value, is_active=True):
    user_id = uuid4()
    user = User(
        id=user_id,
        email=f"login-code-{user_id}@example.com",
        full_name="Login Code Tester",
        hashed_password=hash_password("StrongPassword123!"),
        is_active=is_active,
        status=status,
        role=UserRole.COMMUNITY_MEMBER.value,
        email_verified_at=datetime.now(UTC) if is_active else None,
        password_changed_at=datetime.now(UTC),
    )
    db.add(user)
    db.commit()
    return user


def _capture_emails(monkeypatch):
    sent = []

    def fake_send(recipient, code, expires_at, expires_minutes):
        sent.append(
            {
                "recipient": recipient,
                "code": code,
                "expires_at": expires_at,
                "expires_minutes": expires_minutes,
            }
        )

    monkeypatch.setattr("app.services.auth.send_login_code_email", fake_send)
    return sent


def _cleanup(db, user_id):
    db.rollback()
    db.execute(
        delete(AuditEvent).where(
            or_(AuditEvent.actor_user_id == user_id, AuditEvent.target_user_id == user_id)
        )
    )
    db.execute(delete(LoginCodeToken).where(LoginCodeToken.user_id == user_id))
    db.execute(delete(RefreshSession).where(RefreshSession.user_id == user_id))
    db.execute(delete(User).where(User.id == user_id))
    db.commit()


@pytest.mark.integration
def test_login_code_request_and_verify_establishes_session_once(monkeypatch):
    db = SessionLocal()
    user = _create_user(db)
    sent = _capture_emails(monkeypatch)

    try:
        request_response = client.post(
            "/api/v1/auth/login-code/request",
            json={"email": f"  {user.email.upper()} "},
        )
        assert request_response.status_code == 202
        assert len(sent) == 1
        code = sent[0]["code"]
        assert len(code) == 6 and code.isdigit()

        token_row = db.query(LoginCodeToken).filter_by(user_id=user.id).one()
        assert token_row.code_hash != code
        assert len(token_row.code_hash) == 64

        verify_response = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": code},
        )
        assert verify_response.status_code == 200
        tokens = verify_response.json()
        assert tokens["access_token"] and tokens["refresh_token"]

        me = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        assert me.status_code == 200
        assert me.json()["email"] == user.email

        # One-time use: the same code cannot be replayed.
        replay = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": code},
        )
        assert replay.status_code == 400
        assert replay.json()["detail"] == "The sign-in code is invalid or has expired"
    finally:
        _cleanup(db, user.id)
        db.close()


@pytest.mark.integration
def test_login_code_request_is_generic_and_never_enumerates_accounts(monkeypatch):
    db = SessionLocal()
    sent = _capture_emails(monkeypatch)
    unknown_email = f"nobody-{uuid4()}@example.com"

    try:
        known = _create_user(db)
        try:
            unknown_response = client.post(
                "/api/v1/auth/login-code/request",
                json={"email": unknown_email},
            )
            known_response = client.post(
                "/api/v1/auth/login-code/request",
                json={"email": known.email},
            )
            assert unknown_response.status_code == 202
            assert known_response.status_code == 202
            assert unknown_response.json() == known_response.json()
            assert [item["recipient"] for item in sent] == [known.email]

            # Suspended accounts also receive only the generic response and no code.
            known.is_active = False
            known.status = AccountStatus.SUSPENDED.value
            db.commit()
            suspended_response = client.post(
                "/api/v1/auth/login-code/request",
                json={"email": known.email},
            )
            assert suspended_response.status_code == 202
            assert suspended_response.json() == unknown_response.json()
            assert len(sent) == 1
        finally:
            _cleanup(db, known.id)
    finally:
        db.close()


@pytest.mark.integration
def test_new_login_code_replaces_older_unused_codes(monkeypatch):
    db = SessionLocal()
    user = _create_user(db)
    sent = _capture_emails(monkeypatch)

    try:
        first = client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        assert first.status_code == 202
        second = client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        assert second.status_code == 202
        assert len(sent) == 2

        old_code = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": sent[0]["code"]},
        )
        assert old_code.status_code == 400

        new_code = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": sent[1]["code"]},
        )
        assert new_code.status_code == 200
    finally:
        _cleanup(db, user.id)
        db.close()


@pytest.mark.integration
def test_login_code_locks_out_after_max_attempts(monkeypatch):
    db = SessionLocal()
    user = _create_user(db)
    sent = _capture_emails(monkeypatch)

    try:
        response = client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        assert response.status_code == 202
        right_code = sent[0]["code"]
        wrong_code = "000000" if right_code != "000000" else "000001"

        for attempt in range(1, settings.LOGIN_CODE_MAX_ATTEMPTS + 1):
            wrong = client.post(
                "/api/v1/auth/login-code/verify",
                json={"email": user.email, "code": wrong_code},
            )
            assert wrong.status_code == 400
            if attempt < settings.LOGIN_CODE_MAX_ATTEMPTS:
                assert wrong.json()["detail"] == "The sign-in code is invalid or has expired"
            else:
                assert wrong.json()["detail"] == (
                    "Too many incorrect codes. Please request a new sign-in code"
                )

        # Even the right code no longer works once locked out.
        locked = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": right_code},
        )
        assert locked.status_code == 400
        assert locked.json()["detail"] == "Too many incorrect codes. Please request a new sign-in code"

        # Requesting a fresh code restores access.
        resent = client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        assert resent.status_code == 202
        unlocked = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": sent[-1]["code"]},
        )
        assert unlocked.status_code == 200
    finally:
        _cleanup(db, user.id)
        db.close()


@pytest.mark.integration
def test_expired_login_code_is_rejected(monkeypatch):
    db = SessionLocal()
    user = _create_user(db)
    sent = _capture_emails(monkeypatch)

    try:
        client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        db.execute(
            update(LoginCodeToken)
            .where(LoginCodeToken.user_id == user.id)
            .values(expires_at=datetime.now(UTC) - timedelta(minutes=1))
        )
        db.commit()

        response = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": sent[0]["code"]},
        )
        assert response.status_code == 400
        assert response.json()["detail"] == "The sign-in code is invalid or has expired"
    finally:
        _cleanup(db, user.id)
        db.close()


@pytest.mark.integration
def test_revoke_all_sessions_invalidates_pending_login_codes(monkeypatch):
    db = SessionLocal()
    user = _create_user(db)
    sent = _capture_emails(monkeypatch)

    try:
        client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        revoke_all_sessions(db, user.id)
        db.commit()

        response = client.post(
            "/api/v1/auth/login-code/verify",
            json={"email": user.email, "code": sent[0]["code"]},
        )
        assert response.status_code == 400
    finally:
        _cleanup(db, user.id)
        db.close()


@pytest.mark.integration
def test_login_code_delivery_failure_still_returns_generic_202(monkeypatch):
    db = SessionLocal()
    user = _create_user(db)

    def failing_send(*args, **kwargs):
        raise EmailDeliveryError("SMTP unavailable")

    monkeypatch.setattr("app.services.auth.send_login_code_email", failing_send)

    try:
        response = client.post("/api/v1/auth/login-code/request", json={"email": user.email})
        assert response.status_code == 202
        assert response.json() == {
            "message": "If an account exists, a sign-in code will be sent to its email"
        }
        # The un-sent code must never stay valid in the database.
        assert db.query(LoginCodeToken).filter_by(user_id=user.id).count() == 0
    finally:
        _cleanup(db, user.id)
        db.close()


def test_login_code_schemas_reject_malformed_or_extra_fields():
    bad_code = client.post(
        "/api/v1/auth/login-code/verify",
        json={"email": "person@example.com", "code": "12ab"},
    )
    assert bad_code.status_code == 422

    extra_field = client.post(
        "/api/v1/auth/login-code/verify",
        json={"email": "person@example.com", "code": "123456", "role": "administrator"},
    )
    assert extra_field.status_code == 422
