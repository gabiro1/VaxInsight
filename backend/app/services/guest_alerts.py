"""Transactional guest alert queue. Run the module periodically for a bounded dispatch batch."""
import logging
from time import time
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import delete, select
from app.core.config import settings
from app.models.guest_alert import GuestAlertEvent, GuestSubscription
from app.models.guest_case import GuestCaseMessage
from app.models.narrative import Narrative
from app.models.questions import VaccineQuestion
from app.services.email import send_guest_message, EmailDeliveryError

COPY = {
    "en": ("Email verification", "Enter this verification code in the app:", "Update available", "A response is available. Open the app and use your saved tracking details."),
    "rw": ("Kwemeza imeli", "Injiza iyi kode yo kwemeza muri porogaramu:", "Hari amakuru mashya", "Igisubizo kirabonetse. Fungura porogaramu ukoreshe amakuru wabitse yo gukurikirana."),
    "fr": ("VÃ©rification de votre adresse", "Saisissez ce code de vÃ©rification dans lâ€™application :", "Mise Ã  jour disponible", "Une rÃ©ponse est disponible. Ouvrez lâ€™application et utilisez vos informations de suivi enregistrÃ©es.")
}


def enabled(kind):
    flow = settings.GUEST_EXPERT_QUESTIONS_ENABLED if kind == "question" else settings.GUEST_CASE_FOLLOWUP_ENABLED
    return settings.GUEST_EMAIL_ALERTS_ENABLED and settings.RATE_LIMIT_ENABLED and flow


def subscription_query(kind, case_id):
    column = GuestSubscription.question_id if kind == "question" else GuestSubscription.narrative_id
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


def dispatch(db, limit=30):
    now = int(time())
    # Erase unverified addresses even when outgoing email is disabled.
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
        visible = bool(case and case.is_guest and sub and sub.verified and enabled(kind))
        if visible and kind == "question":
            visible = case.mode == "private_guest" and case.asked_by_user_id is None and bool(case.guest_tracking_hash and case.private_answer) and case.status == "responded" and version == 1
        elif visible:
            msg = db.get(GuestCaseMessage,(case_id,version))
            visible = bool(case.tracking_secret_hash and msg and msg.kind == "expert_approved" and msg.narrative_version == case.version)
        if visible:
            try:
                send_guest_message(sub.address,*COPY[sub.language][2:])
            except EmailDeliveryError:
                event.attempts += 1
                if event.attempts < 5:
                    event.due = int(time()) + 60 * 2 ** event.attempts
                    db.commit()
                    continue
        db.delete(event)
        db.commit()


if __name__ == "__main__":
    from app.database.database import SessionLocal
    with SessionLocal() as session:
        dispatch(session)
