from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, text, update
from sqlalchemy.orm import Session

from app.core.account import is_active_account
from app.core.permissions import (
    Permission,
    has_permissions,
    validate_implemented_permission,
)
from app.core.tokens import verify_access_token
from app.database.dependencies import get_db
from app.models.auth import RefreshSession
from app.models.user import User

bearer_scheme = HTTPBearer(
    scheme_name="BearerAuth",
    bearerFormat="JWT",
    auto_error=False,
    description=(
        "JWT access token. Send the token in the Authorization header as "
        "`Bearer <access_token>`."
    ),
)


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Validate a supplied JWT and return no user when the request is anonymous."""

    if credentials is None:
        return None

    payload = verify_access_token(credentials.credentials)

    if payload is None or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        user_id = UUID(payload["sub"])
        sid = UUID(str(payload.get("sid")))
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    now = datetime.now(UTC)
    active = (
        RefreshSession.user_id == user_id,
        RefreshSession.family_id == sid,
        RefreshSession.revoked_at.is_(None),
        RefreshSession.expires_at > now,
    )
    user = db.scalar(
        select(User).where(
            User.id == user_id, select(RefreshSession.id).where(*active).exists()
        )
    )

    if user is None or not is_active_account(user):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )

    password_changed_at = getattr(user, "password_changed_at", None)
    issued_at = payload.get("iat")
    if password_changed_at is not None and issued_at is not None:
        try:
            issued_at_datetime = datetime.fromtimestamp(issued_at, UTC)
        except (TypeError, ValueError, OverflowError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token",
                headers={"WWW-Authenticate": "Bearer"},
            ) from None
        if issued_at_datetime < password_changed_at:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication token is no longer valid",
                headers={"WWW-Authenticate": "Bearer"},
            )

    request.state.session_id = sid
    # Record activity on read-only requests too. Release the row lock before
    # handlers acquire the per-user lock for rotation or revocation.
    touched = db.execute(
        update(RefreshSession)
        .where(
            *active,
            (
                RefreshSession.last_used_at.is_(None)
                | (RefreshSession.last_used_at < now - timedelta(minutes=1))
            ),
        )
        .values(last_used_at=now)
    )
    if touched.rowcount == 1:
        db.execute(text("""
            UPDATE lifecycle SET last_active=now(), reminded=false
            WHERE user_id=:id AND enabled
        """), {"id": user.id})
        db.commit()
    return user


def require_authenticated_user(
    current_user: User | None = Depends(get_current_user),
) -> User:
    """Require an active authenticated user for a protected endpoint."""

    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication is required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


def require_roles(*allowed_roles: str):
    """Build a dependency that enforces server-side role authorization."""

    def role_dependency(
        current_user: User = Depends(require_authenticated_user),
    ) -> User:
        if getattr(current_user, "role", None) not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return role_dependency


def require_permissions(*required_permissions: Permission | str):
    """Build a dependency that enforces all required permissions."""

    if not required_permissions:
        raise ValueError("At least one permission is required")

    validated_permissions = tuple(
        validate_implemented_permission(permission)
        for permission in required_permissions
    )

    def permission_dependency(
        current_user: User = Depends(require_authenticated_user),
    ) -> User:
        if not is_active_account(current_user):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account not found or inactive",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not has_permissions(current_user, *validated_permissions):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return permission_dependency


def require_any_permissions(*required_permissions: Permission | str):
    """Build a dependency that accepts any one of the required permissions."""

    if not required_permissions:
        raise ValueError("At least one permission is required")

    validated_permissions = tuple(
        validate_implemented_permission(permission)
        for permission in required_permissions
    )

    def permission_dependency(
        current_user: User = Depends(require_authenticated_user),
    ) -> User:
        if not is_active_account(current_user):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account not found or inactive",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not has_permissions(
            current_user,
            *validated_permissions,
            require_all=False,
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return permission_dependency


def allow_guest_or_permission(*required_permissions: Permission | str):
    """Allow anonymous submission while enforcing permissions for signed-in users."""

    if not required_permissions:
        raise ValueError("At least one permission is required")

    validated_permissions = tuple(
        validate_implemented_permission(permission)
        for permission in required_permissions
    )

    def permission_dependency(
        current_user: User | None = Depends(get_current_user),
    ) -> User | None:
        if current_user is None:
            return None
        if not is_active_account(current_user):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account not found or inactive",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not has_permissions(current_user, *validated_permissions):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return permission_dependency
