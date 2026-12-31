from datetime import UTC, datetime
from unittest.mock import MagicMock, patch

import pytest
from app.api.routes.auth import accept_invitation_browser, invitation_landing_page
from app.core.config import settings
from app.services import email as email_service
from app.services.email import EmailRecipientRejectedError


def test_mobile_action_url_uses_the_configured_app_scheme(monkeypatch):
    monkeypatch.setattr(settings, "MOBILE_DEEP_LINK_BASE_URL", "VaxInfo://")

    assert (
        email_service._mobile_action_url("reset-password", "token/with space")
        == "VaxInfo://reset-password/token%2Fwith%20space"
    )


def test_invitation_landing_page_contains_a_clickable_mobile_handoff(monkeypatch):
    monkeypatch.setattr(
        settings,
        "MOBILE_DEEP_LINK_BASE_URL",
        "exp://192.168.1.20:8081/--",
    )

    response = invitation_landing_page("i" * 32)

    assert response.status_code == 200
    body = response.body.decode()
    assert 'href="exp://192.168.1.20:8081/--/invite/' in body
    assert 'name="password"' in body
    assert 'name="confirm_password"' in body
    assert "Cache-Control" in response.headers


def test_browser_invitation_acceptance_activates_the_account_without_tokens(
    monkeypatch,
):
    token = "i" * 32
    password = "StrongPassword123!"
    database = MagicMock()
    request = MagicMock()
    monkeypatch.setattr(
        "app.api.routes.auth.enforce_rate_limit",
        lambda *args, **kwargs: None,
    )

    with patch("app.api.routes.auth.accept_invitation") as accept_mock:
        response = accept_invitation_browser(
            request,
            token=token,
            password=password,
            confirm_password=password,
            db=database,
        )

    assert response.status_code == 200
    body = response.body.decode()
    assert "Account activated" in body
    assert "access_token" not in body
    accept_mock.assert_called_once_with(database, token, password)


def test_browser_invitation_rejects_mismatched_passwords_without_consuming_token(
    monkeypatch,
):
    database = MagicMock()
    monkeypatch.setattr(
        "app.api.routes.auth.enforce_rate_limit",
        lambda *args, **kwargs: None,
    )

    with patch("app.api.routes.auth.accept_invitation") as accept_mock:
        response = accept_invitation_browser(
            MagicMock(),
            token="i" * 32,
            password="StrongPassword123!",
            confirm_password="DifferentPassword123!",
            db=database,
        )

    assert response.status_code == 422
    assert "passwords do not match" in response.body.decode()
    accept_mock.assert_not_called()


def test_account_emails_include_mobile_action_links(monkeypatch):
    monkeypatch.setattr(settings, "ACCOUNT_ACTION_BASE_URL", "https://app.test/account")
    monkeypatch.setattr(settings, "MOBILE_DEEP_LINK_BASE_URL", "VaxInfo://")
    messages = []
    html_messages = []
    monkeypatch.setattr(
        email_service,
        "_send_email",
        lambda recipient, subject, body, **kwargs: (
            messages.append(body),
            html_messages.append(kwargs.get("html_body")),
        ),
    )
    expires_at = datetime.now(UTC)

    email_service.send_invitation_email("nshutijohn@gmail.com", "invite-token", expires_at, "chw")
    email_service.send_password_reset_email("nshutijohn@gmail.com", "reset-token", expires_at)
    email_service.send_email_verification_email("nshutijohn@gmail.com", "123456", expires_at)

    assert "VaxInfo://invite/invite-token" in messages[0]
    assert 'href="VaxInfo://invite/invite-token"' in html_messages[0]
    assert "VaxInfo://reset-password/reset-token" in messages[1]
    assert "123456" in messages[2]
    assert "expires" in messages[2]


def test_invitation_email_accepts_a_callers_browser_base_url(monkeypatch):
    monkeypatch.setattr(settings, "ACCOUNT_ACTION_BASE_URL", None)
    monkeypatch.setattr(settings, "MOBILE_DEEP_LINK_BASE_URL", None)
    messages = []
    monkeypatch.setattr(
        email_service,
        "_send_email",
        lambda recipient, subject, body, **kwargs: messages.append(body),
    )

    email_service.send_invitation_email(
        "nshutijohn@gmail.com",
        "invite-token",
        datetime.now(UTC),
        "reviewer",
        "https://api.example.com/api/v1/auth",
    )

    assert (
        "Complete registration in a browser here: "
        "https://api.example.com/api/v1/auth/accept-invitation?token=invite-token"
        in messages[0]
    )


def test_account_emails_do_not_emit_an_unconfigured_browser_placeholder(monkeypatch):
    monkeypatch.setattr(settings, "ACCOUNT_ACTION_BASE_URL", None)
    monkeypatch.setattr(settings, "MOBILE_DEEP_LINK_BASE_URL", "VaxInfo://")
    messages = []
    html_messages = []
    monkeypatch.setattr(
        email_service,
        "_send_email",
        lambda recipient, subject, body, **kwargs: (
            messages.append(body),
            html_messages.append(kwargs.get("html_body")),
        ),
    )

    email_service.send_invitation_email(
        "nshutijohn@gmail.com",
        "invite-token",
        datetime.now(UTC),
        "reviewer",
    )

    assert "app.example.invalid" not in messages[0]
    assert "Complete registration in a browser here" not in messages[0]
    assert "Open in the VaxInfo mobile app: VaxInfo://invite/invite-token" in messages[0]
    assert 'href="VaxInfo://invite/invite-token"' in html_messages[0]


def test_smtp_recipient_rejection_is_not_treated_as_success(monkeypatch):
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.test")
    monkeypatch.setattr(settings, "SMTP_FROM", "no-reply@test")
    smtp = MagicMock()
    smtp.__enter__.return_value = smtp
    smtp.send_message.return_value = {
        "fake@example.com": (550, b"mailbox unavailable"),
    }

    with (
        patch.object(email_service.smtplib, "SMTP", return_value=smtp),
        pytest.raises(EmailRecipientRejectedError),
    ):
        email_service.send_email_verification_email(
            "fake@example.com",
            "123456",
            datetime.now(UTC),
        )
