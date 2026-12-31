import secrets
from time import time
from typing import Annotated, Literal
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, StrictBool
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.dependencies import get_db
from app.models.guest_alert import GuestSubscription, GuestAlertProfile
from app.models.narrative import Narrative
from app.services.guest_question_tracking import find_guest_question
from app.services import guest_alerts
from app.services.email import EmailDeliveryError
from app.services.narratives import _hash_tracking_code, matches_guest_credentials
from app.services.rate_limit import enforce_rate_limit

router = APIRouter(prefix="/guest-alerts",tags=["Guest alert settings"])
Database = Annotated[Session, Depends(get_db)]


class Keys(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["question","narrative"]
    reference: str | None = Field(default=None,min_length=10,max_length=64)
    tracking_code: SecretStr = Field(min_length=32,max_length=128)


class Subscribe(Keys):
    address: EmailStr = Field(max_length=254)
    consent: StrictBool
    language: Literal["en","rw","fr"]


class Verify(Keys):
    verification: SecretStr = Field(min_length=12,max_length=64)


def authorized(db, data, request, response, operation):
    response.headers["Cache-Control"] = "no-store"
    if not settings.RATE_LIMIT_ENABLED:
        raise HTTPException(503,"Settings unavailable")
    enforce_rate_limit(db,request,scope="guest_alert_lookup",limit=settings.NARRATIVE_TRACK_RATE_LIMIT)
    row = lookup_case(db,data,lock=False)
    if operation in ("subscribe","verify") and not guest_alerts.enabled(data.kind):
        raise HTTPException(503,"Settings unavailable")
    if operation in ("subscribe","verify"):
        enforce_rate_limit(db,request,scope="guest_alert_"+operation,limit=5,identity=data.kind+"|"+(str(row.id) if data.kind == "question" else row.reference.lower()))
    if operation == "subscribe":
        enforce_rate_limit(db,request,scope="guest_alert_address",limit=3,identity=str(data.address).casefold())
    # Throttling commits its own transaction. Revalidate under the case lock.
    row = lookup_case(db,data,lock=True)
    sub = db.scalar(guest_alerts.subscription_query(data.kind,row.id).with_for_update())
    return row.id,sub


def lookup_case(db,data,lock):
    code = data.tracking_code.get_secret_value()
    if data.kind == "question":
        try:
            qid = UUID(data.reference) if data.reference else None
        except ValueError:
            raise HTTPException(404,"Unavailable") from None
        row = find_guest_question(db, code, qid, lock=lock)
        valid = row is not None
    else:
        query = select(Narrative).where(Narrative.reference == data.reference,Narrative.is_guest.is_(True))
        row = db.scalar(query.with_for_update() if lock else query)
        valid = matches_guest_credentials(row,code)
    if not valid:
        raise HTTPException(404,"Unavailable")
    return row


@router.post("/status")
def status(data: Keys, request: Request, response: Response, db: Database):
    """Check alert preferences using guest credentials."""
    _,sub = authorized(db,data,request,response,"status")
    return {
        "available": guest_alerts.enabled(data.kind),
        "verified": bool(sub and sub.verified),
        "pending": bool(sub and not sub.verified and sub.expires > int(time())),
    }


@router.post("/subscribe")
def subscribe(data: Subscribe, request: Request, response: Response, db: Database):
    """Request email verification for guest alerts."""
    if not data.consent:
        raise HTTPException(422,"Consent required")
    case_id,old = authorized(db,data,request,response,"subscribe")
    if old:
        db.delete(old)
        db.flush()
    code = secrets.token_urlsafe(12)
    sub = GuestSubscription(id=uuid4(),question_id=case_id if data.kind=="question" else None,
        narrative_id=case_id if data.kind=="narrative" else None,address=str(data.address),language=data.language,
        verified=False,challenge_hash=_hash_tracking_code(code),expires=int(time())+600)
    db.add(sub)
    db.commit()
    subject,prompt = guest_alerts.COPY[data.language][:2]
    try:
        guest_alerts.send_guest_message(str(data.address),subject,prompt+" "+code)
    except EmailDeliveryError:
        pass
    return {"status":"requested"}


@router.post("/verify")
def verify(data: Verify, request: Request, response: Response, db: Database):
    """Verify the guest alert subscription code."""
    _,sub = authorized(db,data,request,response,"verify")
    if not sub or not sub.challenge_hash or sub.expires <= int(time()) or not secrets.compare_digest(
            sub.challenge_hash,_hash_tracking_code(data.verification.get_secret_value())):
        raise HTTPException(422,"Invalid verification")
    sub.verified=True
    sub.challenge_hash=None
    sub.expires=0
    db.commit()
    return {"status":"verified"}


@router.post("/unsubscribe")
def unsubscribe(data: Keys, request: Request, response: Response, db: Database):
    """Stop alerts for the specified guest subscription."""
    _,sub = authorized(db,data,request,response,"unsubscribe")
    if sub:
        db.delete(sub)
        db.commit()
    return {"status":"off"}

class ProfileStart(BaseModel):
    model_config = ConfigDict(extra="forbid")
    address: EmailStr = Field(max_length=254)
    language: Literal["en", "rw", "fr"]
    consent: StrictBool


class ProfileKey(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: SecretStr = Field(min_length=43, max_length=43)


class ProfileVerify(ProfileKey):
    verification: SecretStr = Field(min_length=6, max_length=6)


def profile_limit(db, request, response):
    response.headers["Cache-Control"] = "no-store"
    if not settings.RATE_LIMIT_ENABLED:
        raise HTTPException(503, "Settings unavailable")
    enforce_rate_limit(db, request, scope="guest_profile", limit=30)


@router.post("/profile/start")
def start_profile(data: ProfileStart, request: Request, response: Response, db: Database):
    """Start verification of guest profile alerts."""
    profile_limit(db, request, response)
    if not data.consent:
        raise HTTPException(422, "Consent required")
    if not settings.GUEST_EMAIL_ALERTS_ENABLED:
        raise HTTPException(503, "Email alerts unavailable")
    enforce_rate_limit(db, request, scope="guest_profile_send", limit=5)
    enforce_rate_limit(db, request, scope="guest_alert_address", limit=3, identity=str(data.address).casefold())
    token = secrets.token_urlsafe(32)
    code = f"{secrets.randbelow(1000000):06d}"
    profile = GuestAlertProfile(
        id=uuid4(), token_hash=guest_alerts.profile_digest(token),
        address=str(data.address), language=data.language,
        challenge_hash=guest_alerts.profile_digest(token + code), expires=int(time()) + 600,
    )
    db.add(profile)
    db.flush()
    subject, prompt = guest_alerts.COPY[data.language][:2]
    try:
        guest_alerts.send_guest_message(str(data.address), subject, prompt + " " + code)
    except EmailDeliveryError:
        db.rollback()
        raise HTTPException(503, "Unable to send verification email") from None
    db.commit()
    return {"token": token}


def load_profile(db, data):
    return db.scalar(select(GuestAlertProfile).where(
        GuestAlertProfile.token_hash == guest_alerts.profile_digest(data.token.get_secret_value())
    ).with_for_update())


@router.post("/profile/verify")
def verify_profile(data: ProfileVerify, request: Request, response: Response, db: Database):
    """Confirm the code for guest profile alerts."""
    profile_limit(db, request, response)
    token = data.token.get_secret_value()
    enforce_rate_limit(db, request, scope="guest_profile_verify", limit=5,
                       identity=guest_alerts.profile_digest(token))
    profile = load_profile(db, data)
    digest = guest_alerts.profile_digest(token + data.verification.get_secret_value())
    if not profile or profile.expires <= int(time()) or not profile.challenge_hash or not secrets.compare_digest(
        profile.challenge_hash, digest
    ):
        raise HTTPException(422, "Invalid or expired verification code")
    profile.challenge_hash = None
    profile.expires = 0
    db.commit()
    return {"verified": True}


@router.post("/profile/status")
def profile_status(data: ProfileKey, request: Request, response: Response, db: Database):
    """Read alert status for this guest profile."""
    profile_limit(db, request, response)
    profile = load_profile(db, data)
    return {"verified": bool(profile and not profile.challenge_hash),
            "pending": bool(profile and profile.expires > int(time()))}


@router.post("/profile/off")
def remove_profile(data: ProfileKey, request: Request, response: Response, db: Database):
    """Disable alerts for this guest profile."""
    profile_limit(db, request, response)
    profile = load_profile(db, data)
    if profile:
        db.delete(profile)
        db.commit()
    return {"verified": False}
