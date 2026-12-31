from datetime import UTC, datetime
from uuid import uuid4

import pytest
from app.core.security import hash_password
from app.database.database import SessionLocal
from app.main import app
from app.models.auth import AuditEvent, LoginCodeToken, RefreshSession
from app.models.user import AccountStatus, User, UserRole
from app.services.auth import InvalidCredentials, delete_account
from fastapi.testclient import TestClient
from sqlalchemy import delete, or_

pytestmark = pytest.mark.integration

client = TestClient(app)
ADMIN_PASSWORD = "AdminStrongPass123!"
USER_PASSWORD = "UserStrongPass123!"


def _make_user(db, *, role=UserRole.COMMUNITY_MEMBER.value, password=USER_PASSWORD):
    user = User(
        id=uuid4(),
        email=f"removal-pw-{uuid4()}@example.com",
        full_name="Removal Password Tester",
        hashed_password=hash_password(password),
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=role,
        email_verified_at=datetime.now(UTC),
        password_changed_at=datetime.now(UTC),
    )
    db.add(user)
    db.commit()
    return user


def _login_token(email, password):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def _cleanup(db, ids):
    db.rollback()
    if ids:
        db.execute(
            delete(AuditEvent).where(
                or_(
                    AuditEvent.actor_user_id.in_(ids),
                    AuditEvent.target_user_id.in_(ids),
                )
            )
        )
        db.execute(delete(LoginCodeToken).where(LoginCodeToken.user_id.in_(ids)))
        db.execute(delete(RefreshSession).where(RefreshSession.user_id.in_(ids)))
        db.execute(delete(User).where(User.id.in_(ids)))
        db.commit()


def test_self_delete_requires_password_in_body():
    db = SessionLocal()
    user = _make_user(db)
    user_id = user.id
    try:
        token = _login_token(user.email, USER_PASSWORD)
        headers = {"Authorization": f"Bearer {token}"}

        missing_body = client.delete("/api/v1/auth/me", headers=headers)
        assert missing_body.status_code == 422

        missing_password = client.request(
            "DELETE", "/api/v1/auth/me", headers=headers, json={}
        )
        assert missing_password.status_code == 422

        assert db.get(User, user_id) is not None
    finally:
        _cleanup(db, [user_id])
        db.close()


def test_self_delete_rejects_wrong_password_and_keeps_account_and_session():
    db = SessionLocal()
    user = _make_user(db)
    user_id = user.id
    try:
        token = _login_token(user.email, USER_PASSWORD)
        headers = {"Authorization": f"Bearer {token}"}

        wrong = client.request(
            "DELETE",
            "/api/v1/auth/me",
            headers=headers,
            json={"current_password": "WrongPassword123!"},
        )
        assert wrong.status_code == 400
        assert wrong.json()["detail"] == "Current password is incorrect"

        me = client.get("/api/v1/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["id"] == str(user_id)

        right = client.request(
            "DELETE",
            "/api/v1/auth/me",
            headers=headers,
            json={"current_password": USER_PASSWORD},
        )
        assert right.status_code == 200
        db.expire_all()
        assert db.get(User, user_id) is None
    finally:
        _cleanup(db, [user_id])
        db.close()


def test_service_delete_account_verifies_password():
    db = SessionLocal()
    user = _make_user(db)
    user_id = user.id
    try:
        with pytest.raises(InvalidCredentials):
            delete_account(db, user, "NotThePassword1!")
        db.rollback()
        assert db.get(User, user_id) is not None
    finally:
        _cleanup(db, [user_id])
        db.close()


def test_admin_removal_requires_admins_own_password():
    db = SessionLocal()
    admin = _make_user(db, role=UserRole.ADMINISTRATOR.value, password=ADMIN_PASSWORD)
    target = _make_user(db)
    admin_id, target_id = admin.id, target.id
    try:
        token = _login_token(admin.email, ADMIN_PASSWORD)
        headers = {"Authorization": f"Bearer {token}"}
        url = f"/api/v1/auth/admin/users/{target_id}/status"

        no_password = client.patch(url, headers=headers, json={"status": "deleted"})
        assert no_password.status_code == 422

        wrong_password = client.patch(
            url,
            headers=headers,
            json={"status": "deleted", "current_password": "WrongAdminPass123!"},
        )
        assert wrong_password.status_code == 400
        assert wrong_password.json()["detail"] == "Current password is incorrect"

        # Target password (not the admin's own password) must not authorize removal.
        target_password = client.patch(
            url,
            headers=headers,
            json={"status": "deleted", "current_password": USER_PASSWORD},
        )
        assert target_password.status_code == 400

        db.expire_all()
        persisted = db.get(User, target_id)
        assert persisted.status == AccountStatus.ACTIVE.value
        assert persisted.is_active is True

        # Non-destructive status changes do not require a password.
        suspended = client.patch(
            url, headers=headers, json={"status": "suspended"}
        )
        assert suspended.status_code == 200

        removed = client.patch(
            url,
            headers=headers,
            json={"status": "deleted", "current_password": ADMIN_PASSWORD},
        )
        assert removed.status_code == 200
        db.expire_all()
        persisted = db.get(User, target_id)
        assert persisted.status == AccountStatus.DELETED.value
        assert persisted.is_active is False
    finally:
        _cleanup(db, [admin_id, target_id])
        db.close()
