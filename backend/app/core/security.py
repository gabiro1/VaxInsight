import re

from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128

# Initialize Argon2 password hashing
password_hash = PasswordHash.recommended()
DUMMY_PASSWORD_HASH = password_hash.hash("VaxInfo-unusable-password")


def password_strength_error(password: str) -> str | None:
    """Return a user-safe validation message for a new password."""

    if len(password) < PASSWORD_MIN_LENGTH:
        return "Password must be at least 8 characters."
    if len(password) > PASSWORD_MAX_LENGTH:
        return "Password must be 128 characters or fewer."
    if not re.search(r"[A-Z]", password):
        return "Password must contain an uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Password must contain a lowercase letter."
    if not re.search(r"\d", password):
        return "Password must contain a number."
    if not re.search(r"[^A-Za-z0-9\s]", password):
        return "Password must contain a special character."
    return None


def validate_password_strength(password: str) -> str:
    """Validate and return a password that meets the account policy."""

    error = password_strength_error(password)
    if error:
        raise ValueError(error)
    return password


def hash_password(password: str) -> str:
    """Hash a password before storing it."""
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its stored hash."""

    try:
        return password_hash.verify(plain_password, hashed_password)
    except (TypeError, ValueError, UnknownHashError):
        return False
