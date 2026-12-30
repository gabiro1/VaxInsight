from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

from app.core.security import (
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    validate_password_strength,
)

UserRoleValue = Literal["community_member", "chw", "reviewer", "administrator"]
StaffRoleValue = Literal["chw", "reviewer", "administrator"]


class UserRegister(BaseModel):
    """Validate public community registration data."""

    product_emails: bool = Field(default=False, strict=True)

    full_name: str = Field(
        min_length=1,
        max_length=255,
        description="The community member's full name.",
        examples=["Amina Uwase"],
    )

    email: EmailStr = Field(
        description="Account email address.",
        examples=["nshutijohn@gmail.com"],
    )
    password: str = Field(
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description=(
            "Account password; must contain 8 to 128 characters, including "
            "uppercase, lowercase, number, and special characters."
        ),
    )
    confirm_password: str = Field(
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The password repeated for confirmation.",
    )

    model_config = ConfigDict(extra="forbid")

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        if isinstance(value, str):
            value = " ".join(value.strip().split())
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class UserLogin(BaseModel):
    """Validate user login credentials."""

    email: EmailStr = Field(
        description="Account email address.",
        examples=["nshutijohn@gmail.com"],
    )
    password: str = Field(
        min_length=1,
        max_length=128,
        description="Account password.",
    )

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class UserResponse(BaseModel):
    """Define the public user information returned by the API."""

    id: UUID = Field(description="Unique account identifier.")
    email: EmailStr = Field(description="Current account email address.")
    full_name: str | None = Field(
        default=None,
        description="The account holder's full name, when provided.",
    )
    is_active: bool = Field(description="Whether the account can authenticate.")
    status: str | None = Field(
        default="active",
        description="Account lifecycle status.",
    )
    role: UserRoleValue | None = Field(
        default=None,
        description="Assigned application role, when one is present.",
    )
    email_verified_at: datetime | None = Field(
        default=None,
        description="UTC timestamp when the email address was verified.",
    )
    created_at: datetime = Field(description="UTC account creation timestamp.")
    updated_at: datetime = Field(
        description="UTC timestamp of the last account update."
    )

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    """Return the tokens required to authenticate subsequent requests."""

    access_token: str = Field(
        description="JWT access token; send it as a Bearer token.",
    )
    token_type: str = Field(
        default="bearer",
        description="Authentication scheme for the access token.",
    )
    expires_in: int | None = Field(
        default=None,
        description="Access-token lifetime in seconds, when provided.",
    )
    refresh_token: str | None = Field(
        default=None,
        description="Opaque refresh token for obtaining a new access token.",
    )
    refresh_token_expires_in: int | None = Field(
        default=None,
        description="Refresh-token lifetime in seconds, when provided.",
    )


class InvitationCreate(BaseModel):
    email: EmailStr = Field(
        description="Email address that will receive the invitation.",
        examples=["colleague@example.com"],
    )
    role: StaffRoleValue = Field(
        description="Role granted when the invitation is accepted."
    )

    model_config = ConfigDict(extra="forbid")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class InvitationAccept(BaseModel):
    token: str = Field(
        min_length=32,
        max_length=512,
        description="Single-use invitation token received through email.",
    )
    password: str = Field(
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="Password for the newly created account.",
    )

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return validate_password_strength(value)


class InvitationResponse(BaseModel):
    message: str = Field(description="Invitation delivery status.")
    expires_at: datetime = Field(
        description="UTC timestamp when the invitation expires."
    )


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(
        min_length=32,
        max_length=512,
        description="Opaque refresh token issued by login or token refresh.",
    )


class BiometricGrant(BaseModel):
    grant: str = Field(min_length=64, max_length=64, repr=False)


class LogoutRequest(BaseModel):
    refresh_token: str = Field(
        min_length=32,
        max_length=512,
        description="Refresh token for the session to revoke.",
    )


class AccountDeleteRequest(BaseModel):
    current_password: str = Field(
        min_length=1,
        max_length=PASSWORD_MAX_LENGTH,
        description="Current account password, required to confirm permanent deletion.",
    )

    model_config = ConfigDict(extra="forbid")


class PasswordChange(BaseModel):
    current_password: str = Field(
        min_length=1,
        max_length=PASSWORD_MAX_LENGTH,
        description="Current account password.",
    )
    new_password: str = Field(
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description=(
            "Replacement password; must contain 8 to 128 characters, including "
            "uppercase, lowercase, number, and special characters."
        ),
    )

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return validate_password_strength(value)


class PasswordResetRequest(BaseModel):
    email: EmailStr = Field(
        description="Email address associated with the account.",
        examples=["nshutijohn@gmail.com"],
    )

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class EmailVerificationResendRequest(BaseModel):
    """Validate an email address for a verification-message resend."""

    email: EmailStr = Field(
        description="Email address that should receive verification instructions.",
        examples=["nshutijohn@gmail.com"],
    )

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class PasswordResetConfirm(BaseModel):
    token: str = Field(
        min_length=32,
        max_length=512,
        description="Single-use password-reset token received through email.",
    )
    new_password: str = Field(
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description=(
            "Replacement password; must contain 8 to 128 characters, including "
            "uppercase, lowercase, number, and special characters."
        ),
    )

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return validate_password_strength(value)


class EmailVerificationRequest(BaseModel):
    email: EmailStr = Field(
        description="Email address associated with the verification code.",
        examples=["nshutijohn@gmail.com"],
    )
    otp: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
        description="Six-digit, single-use email-verification code.",
    )

    model_config = ConfigDict(extra="forbid")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class LoginCodeRequest(BaseModel):
    """Validate an email address for a sign-in code request."""

    email: EmailStr = Field(
        description="Email address that should receive the sign-in code.",
        examples=["nshutijohn@gmail.com"],
    )

    model_config = ConfigDict(extra="forbid")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class LoginCodeVerify(BaseModel):
    """Validate an email address and six-digit sign-in code."""

    email: EmailStr = Field(
        description="Email address associated with the sign-in code.",
        examples=["nshutijohn@gmail.com"],
    )
    code: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
        description="Six-digit, single-use sign-in code.",
    )

    model_config = ConfigDict(extra="forbid")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("code", mode="before")
    @classmethod
    def strip_code_whitespace(cls, value):
        return value.strip() if isinstance(value, str) else value


class AccountStatusUpdate(BaseModel):
    status: Literal["active", "suspended", "deactivated", "deleted"] = Field(
        description="New lifecycle status for the account."
    )
    current_password: str | None = Field(
        default=None,
        min_length=1,
        max_length=PASSWORD_MAX_LENGTH,
        description=(
            "The acting administrator's current password. Required when permanently "
            "removing an account (status=deleted)."
        ),
    )

    model_config = ConfigDict(extra="forbid")


class RoleUpdate(BaseModel):
    role: UserRoleValue = Field(description="New application role for the account.")

    model_config = ConfigDict(extra="forbid")


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=255,
        description="The account holder's full name.",
        examples=["Amina Uwase"],
    )
    email: EmailStr | None = Field(
        default=None,
        description="New email address; it must be verified before use.",
        examples=["new-address@example.com"],
    )

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            return " ".join(value.strip().split())
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr | None) -> str | None:
        return str(value).strip().lower() if value is not None else None


class DeviceSession(BaseModel):
    id: UUID = Field(description="Stable identifier of this login family.")
    device_type: str | None = Field(description="Coarse device class, when known.")
    operating_system: str | None = Field(description="Reported operating system.")
    client_name: str | None = Field(
        description="Reported browser or native application."
    )
    last_active: datetime = Field(
        description="Last observed activity, rounded in frequency to one minute."
    )
    current: bool = Field(description="Whether the request belongs to this session.")
