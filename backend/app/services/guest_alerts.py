"""Transactional guest alert queue. Run the module periodically for a bounded dispatch batch."""
import asyncio
from hashlib import sha256
from uuid import uuid4
import logging
from time import time
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import delete, select
from app.core.config import settings
from app.models.guest_alert import GuestAlertEvent, GuestSubscription, GuestAlertProfile
from app.models.guest_case import GuestCaseMessage
from app.models.narrative import Narrative, NarrativePublicationStatus
from app.models.fact_check import FactCheckRevision
from app.models.review import NarrativeReview
from app.models.questions import VaccineQuestion, QuestionAnalysis, QuestionReviewNote
from app.services.guest_email_template import render_update
from app.services.email import send_guest_message, EmailDeliveryError

COPY = {
    "en": ("Email verification", "Enter this verification code in the app:"),
    "rw": ("Kwemeza imeli", "Injiza iyi kode yo kwemeza muri porogaramu:"),
    "fr": ("Vérification de votre adresse", "Saisissez ce code de vérification dans l’application :")
}


def enabled(kind):
    flow = kind in {"narrative", "ai"} or (
        kind == "question" and (settings.GUEST_EXPERT_QUESTIONS_ENABLED or settings.GUEST_QUESTION_TRACKING_ENABLED)
    )
    return settings.GUEST_EMAIL_ALERTS_ENABLED and settings.RATE_LIMIT_ENABLED and flow


def profile_digest(token):
    return sha256(token.encode()).hexdigest()


def attach_profile(db, request, kind, case_id):
    """Only link new guest submissions, never existing records by email."""
    token = getattr(request, "headers", {}).get("x-guest-alert-token")
    if not token or not enabled(kind):
        return
    try:
        with db.begin_nested():
            profile = db.scalar(select(GuestAlertProfile).where(
                GuestAlertProfile.token_hash == profile_digest(token),
                GuestAlertProfile.challenge_hash.is_(None),
            ).with_for_update())
            if profile:
                db.add(GuestSubscription(
                    id=uuid4(), profile_id=profile.id, address=profile.address,
                    language=profile.language, verified=True, expires=0,
                    question_id=case_id if kind in {"ai", "question"} else None,
                    narrative_id=case_id if kind == "narrative" else None,
                ))
                db.flush()
    except SQLAlchemyError:
        logging.getLogger(__name__).warning("Guest alert profile unavailable")


def subscription_query(kind, case_id):
    column = GuestSubscription.question_id if kind in {"ai", "question"} else GuestSubscription.narrative_id
    return select(GuestSubscription).where(column == case_id)


def enqueue(db, kind, case_id, version):
    if not enabled(kind):
        return
    # Commit the event with the answer, but isolate optional notification storage failures.
    try:
        with db.begin_nested():
            sub = db.scalar(subscription_query(kind, case_id).where(GuestSubscription.verified.is_(True)))
            if sub:
                db.add(GuestAlertEvent(subscription_id=sub.id, version=version, attempts=0, due=int(time())))
                db.flush()
    except SQLAlchemyError:
        logging.getLogger(__name__).warning("Guest alert could not be queued")


def enqueue_review(db, narrative):
    # Positive versions identify follow-up messages. Negative versions identify
    # review updates for a specific version of the original narrative.
    if narrative.is_guest and narrative.tracking_secret_hash:
        enqueue(db, "narrative", narrative.id, -narrative.version)


def dispatch(db, limit=30):
    now = int(time())
    # Erase unverified addresses even when outgoing email is disabled.
    db.execute(delete(GuestAlertProfile).where(
        GuestAlertProfile.challenge_hash.is_not(None), GuestAlertProfile.expires <= now
    ))
    db.execute(delete(GuestSubscription).where(GuestSubscription.verified.is_(False), GuestSubscription.expires <= now))
    db.commit()
    keys = db.execute(select(GuestAlertEvent.subscription_id,GuestAlertEvent.version)
        .where(GuestAlertEvent.due <= now).order_by(GuestAlertEvent.due,GuestAlertEvent.subscription_id,
        GuestAlertEvent.version).limit(limit)).all()
    for sid, version in keys:
        original = db.get(GuestSubscription,sid)
        if not original:
            db.rollback()
            continue
        kind = "question" if original.question_id else "narrative"
        model = VaccineQuestion if original.question_id else Narrative
        case_id = original.question_id or original.narrative_id
        # Same lock order as subscription changes and answer writers.
        case = db.scalar(select(model).where(model.id == case_id).with_for_update().execution_options(populate_existing=True))
        sub = db.scalar(select(GuestSubscription).where(GuestSubscription.id == sid).with_for_update().execution_options(populate_existing=True))
        event = db.get(GuestAlertEvent,(sid,version),populate_existing=True)
        if not event or event.due > int(time()):
            db.rollback()
            continue
        alert_kind = "ai" if kind == "question" and case and case.mode == "legacy" else kind
        visible = bool(case and case.is_guest and sub and sub.verified and enabled(alert_kind))
        status_only = False
        if visible and kind == "question" and case.mode == "legacy":
            visible = bool(sub.profile_id and case.asked_by_user_id is None and db.scalar(
                select(QuestionReviewNote.id).join(
                    QuestionAnalysis, QuestionReviewNote.analysis_id == QuestionAnalysis.id
                ).where(QuestionAnalysis.question_id == case.id,
                        QuestionAnalysis.guest_receipt.is_not(None),
                        QuestionReviewNote.question_id == case.id).limit(1)
            ))
        elif visible and kind == "question":
            visible = case.mode == "private_guest" and case.asked_by_user_id is None and bool(case.guest_tracking_hash and case.private_answer) and case.status == "responded" and version == 1
        elif visible and version < 0:
            current = bool(case.tracking_secret_hash and case.version == -version)
            has_reply = current and bool(
                (case.publication_status == NarrativePublicationStatus.PUBLISHED.value and case.published_content)
                or db.scalar(select(FactCheckRevision.version).where(
                    FactCheckRevision.narrative_id == case.id,
                    FactCheckRevision.narrative_version == case.version,
                    FactCheckRevision.state == "approved",
                ).limit(1))
            )
            # Per-case subscribers opted into replies only. Profile subscribers
            # also receive a generic status update without any private text.
            status_only = bool(
                current and not has_reply and sub.profile_id
                and case.publication_status == NarrativePublicationStatus.WITHHELD.value
                and db.scalar(select(NarrativeReview.id).where(
                    NarrativeReview.narrative_id == case.id
                ).limit(1))
            )
            visible = has_reply or status_only
        elif visible:
            msg = db.get(GuestCaseMessage,(case_id,version))
            visible = bool(settings.GUEST_CASE_FOLLOWUP_ENABLED and case.tracking_secret_hash and msg and msg.kind == "expert_approved" and msg.narrative_version == case.version)
        if visible:
            try:
                template = "status" if status_only else alert_kind
                subject, message, html = render_update(sub.language, template)
                send_guest_message(sub.address, subject, message, html_body=html)
            except EmailDeliveryError:
                event.attempts += 1
                if event.attempts < 5:
                    event.due = int(time()) + 60 * 2 ** event.attempts
                    db.commit()
                    continue
        db.delete(event)
        db.commit()


def run_batch():
    from app.database.database import SessionLocal
    with SessionLocal() as session:
        dispatch(session)


async def process_alerts():
    while True:
        try:
            await asyncio.to_thread(run_batch)
        except SQLAlchemyError:
            logging.getLogger(__name__).warning("Guest alert batch unavailable")
        await asyncio.sleep(30)


if __name__ == "__main__":
    run_batch()
