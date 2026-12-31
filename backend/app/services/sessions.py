from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.account import is_active_account
from app.core.config import settings
from app.core.opaque_tokens import generate_opaque_token, hash_opaque_token
from app.core.tokens import create_access_token
from app.models.auth import LoginCodeToken, RefreshSession
from app.models.notifications import NotificationDevice
from app.models.user import User
from app.schemas.auth import TokenResponse
from app.services.audit import add_audit_event


class InvalidRefreshToken(Exception):
    """Raised when a refresh token cannot be used."""


def lock_user_session_state(db: Session, user_id: UUID) -> User | None:
    """Serialize refresh-session issuance and revocation for one user."""

    return db.scalar(select(User).where(User.id == user_id).with_for_update())


def _create_session(
    db: Session,
    user: User,
    *,
    family_id: UUID | None = None,
    device: tuple | None = None,
) -> tuple[str, RefreshSession]:
    raw_token = generate_opaque_token()
    now = datetime.now(UTC)
    kind, system, client = device or (None, None, None)
    session = RefreshSession(
        device_type=kind,
        operating_system=system,
        client_name=client,
        last_used_at=now,
        user_id=user.id,
        family_id=family_id or uuid4(),
        token_hash=hash_opaque_token(raw_token),
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    return raw_token, session


def issue_tokens(
    db: Session,
    user: User,
    *,
    device: tuple | None = None,
    audit_action: str = "login",
) -> TokenResponse:
    """Issue an access token and a persisted rotating refresh token."""

    locked_user = lock_user_session_state(db, user.id)
    if locked_user is None or not is_active_account(locked_user):
        raise InvalidRefreshToken
    user = locked_user

    raw_refresh_token, active = _create_session(db, user, device=device)
    user.last_login_at = datetime.now(UTC)
    add_audit_event(
        db,
        action=audit_action,
        outcome="success",
        actor_user_id=user.id,
        target_user_id=user.id,
    )
    sid = str(active.family_id)
    db.commit()

    return TokenResponse(
        access_token=create_access_token(subject=str(user.id), session_id=sid),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        refresh_token=raw_refresh_token,
        refresh_token_expires_in=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
    )


def rotate_refresh_token(db: Session, raw_token: str) -> TokenResponse:
    token_hash = hash_opaque_token(raw_token)
    session = db.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == token_hash)
    )

    if session is None:
        raise InvalidRefreshToken

    user = lock_user_session_state(db, session.user_id)
    if user is None:
        raise InvalidRefreshToken

    session = db.scalar(
        select(RefreshSession)
        .where(RefreshSession.token_hash == token_hash)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    now = datetime.now(UTC)

    if session is None:
        raise InvalidRefreshToken

    if session.revoked_at is not None:
        sessions = db.scalars(
            select(RefreshSession).where(
                RefreshSession.user_id == user.id,
                RefreshSession.family_id == session.family_id,
                RefreshSession.revoked_at.is_(None),
            )
        )
        for active_session in sessions:
            active_session.revoked_at = now
        db.commit()
        raise InvalidRefreshToken

    if session.expires_at <= now:
        session.revoked_at = now
        db.commit()
        raise InvalidRefreshToken

    if not is_active_account(user):
        session.revoked_at = now
        db.commit()
        raise InvalidRefreshToken

    session.revoked_at = now
    session.last_used_at = now
    raw_refresh_token, active = _create_session(
        db,
        user,
        family_id=session.family_id,
        device=(session.device_type, session.operating_system, session.client_name),
    )
    add_audit_event(
        db,
        action="refresh_token_rotated",
        outcome="success",
        actor_user_id=user.id,
        target_user_id=user.id,
    )
    sid = str(active.family_id)
    db.commit()

    return TokenResponse(
        access_token=create_access_token(subject=str(user.id), session_id=sid),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        refresh_token=raw_refresh_token,
        refresh_token_expires_in=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
    )


def _remove_push_devices(db: Session, user_id: UUID, sid: UUID | None = None):
    statement = delete(NotificationDevice).where(NotificationDevice.user_id == user_id)
    if sid is not None:
        statement = statement.where(NotificationDevice.session_family_id == sid)
    db.execute(statement)


def revoke_refresh_token(db: Session, raw_token: str, user: User) -> None:
    locked_user = lock_user_session_state(db, user.id)
    if locked_user is None:
        return

    session = db.scalar(
        select(RefreshSession)
        .where(
            RefreshSession.token_hash == hash_opaque_token(raw_token),
            RefreshSession.user_id == locked_user.id,
        )
        .with_for_update()
    )
    if session is not None and session.revoked_at is None:
        session.revoked_at = datetime.now(UTC)
        _remove_push_devices(db, user.id, session.family_id)

    add_audit_event(
        db,
        action="logout",
        outcome="success",
        actor_user_id=locked_user.id,
        target_user_id=locked_user.id,
    )
    db.commit()


def revoke_all_sessions(db: Session, user_id: UUID) -> None:
    if lock_user_session_state(db, user_id) is None:
        return

    now = datetime.now(UTC)
    sessions = db.scalars(
        select(RefreshSession).where(
            RefreshSession.user_id == user_id,
            RefreshSession.revoked_at.is_(None),
        )
    )
    for session in sessions:
        session.revoked_at = now
    db.execute(
        update(RefreshSession)
        .where(RefreshSession.user_id == user_id, RefreshSession.biometric_grant_hash.is_not(None))
        .values(biometric_grant_hash=None)
    )
    db.execute(
        update(LoginCodeToken)
        .where(
            LoginCodeToken.user_id == user_id,
            LoginCodeToken.used_at.is_(None),
        )
        .values(used_at=now)
    )
    _remove_push_devices(db, user_id)


def device_metadata(headers):
    """Coarse display hints only. Never use these for authentication."""
    native = headers.get("x-vaxinfo-platform")
    if native in ("android", "ios"):
        return "mobile", {"android": "Android", "ios": "iOS"}[native], "VaxInfo"
    ua = headers.get("user-agent", "")[:1024].lower()
    system = next(
        (
            name
            for marker, name in (
                ("iphone", "iOS"),
                ("ipad", "iPadOS"),
                ("android", "Android"),
                ("windows", "Windows"),
                ("cros", "ChromeOS"),
                ("macintosh", "macOS"),
                ("linux", "Linux"),
            )
            if marker in ua
        ),
        None,
    )
    client = next(
        (
            name
            for marker, name in (
                ("edg/", "Edge"),
                ("edga/", "Edge"),
                ("edgios/", "Edge"),
                ("opr/", "Opera"),
                ("samsungbrowser/", "Samsung Internet"),
                ("firefox/", "Firefox"),
                ("fxios/", "Firefox"),
                ("crios/", "Chrome"),
                ("chrome/", "Chrome"),
                ("safari/", "Safari"),
            )
            if marker in ua
        ),
        None,
    )
    kind = None
    if system == "iPadOS":
        kind = "tablet"
    elif system in ("Android", "iOS") or "mobile" in ua:
        kind = "mobile"
    elif system:
        kind = "computer"
    return kind, system, client


def active_sessions(user_id: UUID):
    return select(RefreshSession).where(
        RefreshSession.user_id == user_id,
        RefreshSession.revoked_at.is_(None),
        RefreshSession.expires_at > datetime.now(UTC),
    )


def biometric_logout(db: Session, user_id: UUID, sid: UUID, refresh_token: str) -> str:
    """Exchange only the caller's live token pair for a single-use return grant."""
    user = lock_user_session_state(db, user_id)
    if not user or not is_active_account(user):
        raise InvalidRefreshToken
    row = db.scalar(active_sessions(user_id).where(
        RefreshSession.family_id == sid,
        RefreshSession.token_hash == hash_opaque_token(refresh_token),
    ).with_for_update())
    if not row:
        raise InvalidRefreshToken
    grant = generate_opaque_token()
    row.biometric_grant_hash = hash_opaque_token(grant)
    row.revoked_at = datetime.now(UTC)
    _remove_push_devices(db, user_id, sid)
    add_audit_event(db, action="logout", outcome="success", actor_user_id=user_id, target_user_id=user_id)
    db.commit()
    return grant


def biometric_login(db: Session, grant: str, device: tuple) -> TokenResponse:
    """Consume the grant and issue a new family under the same lock as global logout."""
    lookup = RefreshSession.biometric_grant_hash == hash_opaque_token(grant)
    owner = db.scalar(select(RefreshSession.user_id).where(lookup))
    if not owner:
        raise InvalidRefreshToken
    user = lock_user_session_state(db, owner)
    row = db.scalar(select(RefreshSession).where(
        lookup, RefreshSession.user_id == owner, RefreshSession.revoked_at.is_not(None),
        RefreshSession.expires_at > datetime.now(UTC),
    ).with_for_update())
    if not row or not user or not is_active_account(user):
        raise InvalidRefreshToken
    row.biometric_grant_hash = None
    return issue_tokens(db, user, device=device, audit_action="biometric_login")


def revoke_device(db: Session, user_id: UUID, sid: UUID) -> bool:
    if lock_user_session_state(db, user_id) is None:
        return False
    rows = db.scalars(
        select(RefreshSession).where(
            RefreshSession.user_id == user_id,
            RefreshSession.family_id == sid,
            RefreshSession.expires_at > datetime.now(UTC),
            RefreshSession.revoked_at.is_(None) | RefreshSession.biometric_grant_hash.is_not(None),
        )
        .with_for_update()
    ).all()
    if not rows:
        return False
    for row in rows:
        row.biometric_grant_hash = None
        row.revoked_at = row.revoked_at or datetime.now(UTC)
    _remove_push_devices(db, user_id, sid)
    add_audit_event(
        db,
        action="logout_device",
        outcome="success",
        actor_user_id=user_id,
        target_user_id=user_id,
    )
    db.commit()
    return True
