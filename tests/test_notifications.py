from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
from app.api.dependencies import get_current_user
from app.api.routes.vaccine_content import create_content
from app.core.config import settings
from app.core.security import hash_password
from app.database.database import SessionLocal
from app.database.dependencies import get_db
from app.main import app
from app.models.notifications import (
    NotificationDevice,
    NotificationFrequency,
    NotificationPreference,
)
from app.models.user import AccountStatus, User, UserRole
from app.schemas.notifications import NotificationDeviceRegistration
from app.schemas.vaccine_content import VaccineContentCreate
from app.services.notifications import (
    ExpoPushMessage,
    ExpoPushResult,
    ExpoPushSender,
    dispatch_daily_analysis_reminders,
    dispatch_new_vaccine_content_notification,
    is_notification_due,
    record_analysis_completion,
    register_notification_device,
)
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import delete, select


@pytest.fixture
def notification_api_context():
    setup_db = SessionLocal()
    user = User(
        id=uuid4(),
        email=f"notification-{uuid4()}@example.com",
        hashed_password=hash_password("StrongPassword123!"),
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=UserRole.CHW.value,
        email_verified_at=datetime.now(UTC),
    )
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

    try:
        yield TestClient(app), setup_db, user
    finally:
        app.dependency_overrides.clear()
        setup_db.rollback()
        setup_db.execute(
            delete(NotificationDevice).where(NotificationDevice.user_id == user.id)
        )
        setup_db.execute(
            delete(NotificationPreference).where(
                NotificationPreference.user_id == user.id
            )
        )
        setup_db.execute(delete(User).where(User.id == user.id))
        setup_db.commit()
        setup_db.close()


@pytest.mark.parametrize(
    ("frequency", "cooldown"),
    [
        (NotificationFrequency.HOURLY.value, timedelta(hours=1)),
        (NotificationFrequency.DAILY.value, timedelta(days=1)),
        (NotificationFrequency.TWO_DAYS.value, timedelta(days=2)),
        (NotificationFrequency.MONTHLY.value, timedelta(days=30)),
    ],
)
def test_notification_cooldowns_use_exact_frequency_boundaries(frequency, cooldown):
    now = datetime(2026, 11, 16, 12, 0, tzinfo=UTC)
    last_notified_at = now - cooldown

    assert is_notification_due(None, frequency, now=now) is True
    assert is_notification_due(
        last_notified_at - timedelta(seconds=1), frequency, now=now
    ) is True
    assert is_notification_due(last_notified_at, frequency, now=now) is True
    assert is_notification_due(
        last_notified_at + timedelta(seconds=1), frequency, now=now
    ) is False


def test_notification_device_schema_accepts_supported_tokens_and_rejects_invalid():
    exponent = NotificationDeviceRegistration(
        token=" ExponentPushToken[abc-123] ",
        platform=" Android ",
    )
    expo = NotificationDeviceRegistration(token="ExpoPushToken[abc-123]")

    assert exponent.token == "ExponentPushToken[abc-123]"
    assert exponent.platform == "android"
    assert expo.token == "ExpoPushToken[abc-123]"

    for token in ("", "   ", "push-token", "ExpoPushToken[]", "X" * 256):
        with pytest.raises(ValidationError):
            NotificationDeviceRegistration(token=token)


def test_expo_sender_parses_tickets_without_network():
    class FakeResponse:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self):
            return (
                b'{"data": [{"status": "ok"}, '
                b'{"status": "error", "details": '
                b'{"error": "DeviceNotRegistered"}}]}'
            )

    messages = [
        ExpoPushMessage("ExpoPushToken[first]", "Title", "Body"),
        ExpoPushMessage("ExpoPushToken[second]", "Title", "Body"),
    ]
    with patch(
        "app.services.notifications.urllib.request.urlopen",
        return_value=FakeResponse(),
    ) as urlopen:
        result = ExpoPushSender(url="https://push.example/send").send(messages)

    assert result.accepted_tokens == frozenset({"ExpoPushToken[first]"})
    assert result.invalid_tokens == frozenset({"ExpoPushToken[second]"})
    request = urlopen.call_args.args[0]
    assert request.full_url == "https://push.example/send"
    assert request.get_method() == "POST"


def test_notification_routes_manage_preferences_and_owned_devices(
    notification_api_context,
):
    client, setup_db, user = notification_api_context

    preferences = client.get("/api/v1/notifications/preferences")
    assert preferences.status_code == 200
    assert preferences.json()["frequency"] == "daily"
    assert "token" not in preferences.json()

    updated = client.patch(
        "/api/v1/notifications/preferences",
        json={"frequency": "two_days"},
    )
    assert updated.status_code == 200
    assert updated.json()["frequency"] == "two_days"

    invalid_frequency = client.patch(
        "/api/v1/notifications/preferences",
        json={"frequency": "weekly"},
    )
    assert invalid_frequency.status_code == 422

    registration = client.post(
        "/api/v1/notifications/devices",
        json={"token": "ExpoPushToken[route-test]", "platform": "android"},
    )
    assert registration.status_code == 201
    registered = registration.json()
    assert registered["token"] == "ExpoPushToken[route-test]"
    assert registered["platform"] == "android"

    repeat_registration = client.post(
        "/api/v1/notifications/devices",
        json={"token": "ExpoPushToken[route-test]"},
    )
    assert repeat_registration.status_code == 201
    assert repeat_registration.json()["id"] == registered["id"]

    device_count = setup_db.scalar(
        select(NotificationDevice).where(NotificationDevice.user_id == user.id)
    )
    assert device_count is not None

    removed = client.delete(
        f"/api/v1/notifications/devices/{registered['id']}"
    )
    assert removed.status_code == 200
    assert removed.json() == {"message": "Notification device removed"}
    assert client.delete(
        f"/api/v1/notifications/devices/{registered['id']}"
    ).status_code == 404

    invalid_token = client.post(
        "/api/v1/notifications/devices",
        json={"token": "not-an-expo-token"},
    )
    assert invalid_token.status_code == 422


def test_notification_routes_require_authentication(notification_api_context):
    client, _setup_db, _user = notification_api_context
    app.dependency_overrides.pop(get_current_user)

    response = client.get("/api/v1/notifications/preferences")

    assert response.status_code == 401


def test_dispatch_respects_cooldown_and_only_marks_accepted_pushes(
    notification_api_context,
    monkeypatch,
):
    _client, db, user = notification_api_context
    token = "ExpoPushToken[dispatch-test]"
    register_notification_device(db, user_id=user.id, token=token)

    class FakeSender:
        def __init__(self):
            self.calls = []

        def send(self, messages):
            self.calls.append(messages)
            return ExpoPushResult(
                accepted_tokens=frozenset(message.token for message in messages),
                invalid_tokens=frozenset(),
            )

    sender = FakeSender()
    base_time = datetime(2026, 11, 16, 12, 0, tzinfo=UTC)
    content = SimpleNamespace(
        id=uuid4(),
        status="published",
        title="New title",
        summary="New summary",
    )
    monkeypatch.setattr(settings, "EXPO_PUSH_ENABLED", True)
    monkeypatch.setattr(settings, "EXPO_PUSH_URL", "https://push.example/send")

    first = dispatch_new_vaccine_content_notification(
        db,
        content=content,
        sender=sender,
        now=base_time,
    )
    assert first.users_notified == 1
    assert len(sender.calls) == 1

    second = dispatch_new_vaccine_content_notification(
        db,
        content=content,
        sender=sender,
        now=base_time + timedelta(hours=23),
    )
    assert second.users_notified == 0
    assert len(sender.calls) == 1

    third = dispatch_new_vaccine_content_notification(
        db,
        content=content,
        sender=sender,
        now=base_time + timedelta(days=1),
    )
    assert third.users_notified == 1
    assert len(sender.calls) == 2


def test_daily_analysis_reminder_waits_until_the_selected_cadence(
    notification_api_context,
    monkeypatch,
):
    _client, db, user = notification_api_context
    token = "ExpoPushToken[analysis-reminder-test]"
    register_notification_device(db, user_id=user.id, token=token)

    class FakeSender:
        def __init__(self):
            self.calls = []

        def send(self, messages):
            self.calls.append(messages)
            return ExpoPushResult(
                accepted_tokens=frozenset(message.token for message in messages),
                invalid_tokens=frozenset(),
            )

    sender = FakeSender()
    base_time = datetime(2026, 11, 16, 12, 0, tzinfo=UTC)
    record_analysis_completion(db, user_id=user.id, completed_at=base_time)
    monkeypatch.setattr(settings, "EXPO_PUSH_ENABLED", True)
    monkeypatch.setattr(settings, "EXPO_PUSH_URL", "https://push.example/send")

    before_due = dispatch_daily_analysis_reminders(
        db,
        sender=sender,
        now=base_time + timedelta(hours=23),
    )
    assert before_due.users_notified == 0
    assert sender.calls == []

    due = dispatch_daily_analysis_reminders(
        db,
        sender=sender,
        now=base_time + timedelta(days=1),
    )
    assert due.users_notified == 1
    assert len(sender.calls) == 1
    assert sender.calls[0][0].title == "Your VaxInfo daily reminder"
    assert sender.calls[0][0].data == {"type": "analysis_reminder"}

    still_in_cooldown = dispatch_daily_analysis_reminders(
        db,
        sender=sender,
        now=base_time + timedelta(days=1, hours=23),
    )
    assert still_in_cooldown.users_notified == 0
    assert len(sender.calls) == 1

    next_due = dispatch_daily_analysis_reminders(
        db,
        sender=sender,
        now=base_time + timedelta(days=2),
    )
    assert next_due.users_notified == 1
    assert len(sender.calls) == 2


def test_published_content_hook_notifies_but_drafts_do_not():
    actor = User(
        id=uuid4(),
        email="publisher@example.com",
        hashed_password="hash",
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=UserRole.ADMINISTRATOR.value,
    )
    db = MagicMock()
    source = {
        "authority": "Approved Authority",
        "name": "Official source",
        "url": "https://authority.example/source",
        "jurisdiction": "global",
    }

    for content_status, should_notify in (("draft", False), ("published", True)):
        content_data = VaccineContentCreate(
            source=source,
            language="en",
            category="general",
            title="Title",
            summary="Summary",
            body="Body",
            status=content_status,
        )
        content = SimpleNamespace(status=content_status)
        with (
            patch(
                "app.api.routes.vaccine_content.create_vaccine_content",
                return_value=content,
            ),
            patch(
                "app.api.routes.vaccine_content.dispatch_new_vaccine_content_notification"
            ) as dispatch,
        ):
            assert create_content(content_data, current_user=actor, db=db) is content

        assert dispatch.called is should_notify


def test_published_content_hook_ignores_provider_failure():
    actor = User(
        id=uuid4(),
        email="publisher-failure@example.com",
        hashed_password="hash",
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=UserRole.ADMINISTRATOR.value,
    )
    db = MagicMock()
    content_data = VaccineContentCreate(
        source={
            "authority": "Approved Authority",
            "name": "Official source",
            "url": "https://authority.example/source",
            "jurisdiction": "global",
        },
        language="en",
        category="general",
        title="Title",
        summary="Summary",
        body="Body",
        status="published",
    )
    content = SimpleNamespace(status="published")

    with (
        patch(
            "app.api.routes.vaccine_content.create_vaccine_content",
            return_value=content,
        ),
        patch(
            "app.api.routes.vaccine_content.dispatch_new_vaccine_content_notification",
            side_effect=RuntimeError("provider unavailable"),
        ),
    ):
        assert create_content(content_data, current_user=actor, db=db) is content

    db.rollback.assert_called_once()
