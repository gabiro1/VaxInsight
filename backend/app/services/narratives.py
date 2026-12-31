from dataclasses import dataclass
from datetime import UTC, datetime
import hashlib
import secrets
from uuid import UUID

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.services.guest_alerts import attach_profile
from app.models.narrative import (
    Narrative,
    NarrativeLanguage,
    NarrativePublicationStatus,
    NarrativeRevision,
    NarrativeRevisionAction,
    NarrativeStatus,
)
from app.models.fact_check import FactCheckRevision
from app.models.review import (
    AssignmentStatus,
    NarrativeAssignment,
    NarrativeReview,
    ReviewEvidenceReference,
    ReviewStatus,
)
from app.models.user import User
from app.services.audit import add_audit_event


class NarrativeNotEditable(Exception):
    """Raised when a future lifecycle state does not allow owner updates."""


class NarrativePersistenceError(Exception):
    """Raised when narrative storage cannot complete safely."""


@dataclass(frozen=True)
class NarrativePage:
    narratives: list[Narrative]
    total: int


@dataclass(frozen=True)
class NarrativeRevisionPage:
    revisions: list[NarrativeRevision]
    total: int


@dataclass(frozen=True)
class NarrativeSubmission:
    narrative: Narrative
    tracking_code: str | None


@dataclass(frozen=True)
class NarrativeTracking:
    narrative: Narrative
    current_status: str
    events: list[tuple[str, datetime]]
    reviewer_response: NarrativeReview | None
    fact_check_response: str | None
    fact_check_response_date: datetime | None
    evidence: list[ReviewEvidenceReference]


def _hash_tracking_code(tracking_code: str) -> str:
    return hashlib.sha256(tracking_code.encode("utf-8")).hexdigest()


def _generate_reference(db: Session) -> str:
    year = datetime.now(UTC).year
    for _ in range(10):
        reference = f"VAX-{year:04d}-{secrets.randbelow(1_000_000):06d}"
        if db.scalar(select(Narrative.id).where(Narrative.reference == reference)) is None:
            return reference
    raise NarrativePersistenceError


def _create_narrative_submission(
    db: Session,
    *,
    actor: User | None,
    content: str,
    language: NarrativeLanguage = NarrativeLanguage.RW,
    topic: str | None = None,
    source_context: str | None = None,
    request: Request | None = None,
) -> NarrativeSubmission:
    tracking_code = secrets.token_urlsafe(32) if actor is None else None
    try:
        narrative = Narrative(
            reference=_generate_reference(db),
            tracking_secret_hash=(
                _hash_tracking_code(tracking_code) if tracking_code else None
            ),
            submitted_by_id=actor.id if actor is not None else None,
            is_guest=actor is None,
            content=content,
            language=language.value if hasattr(language, "value") else language,
            topic=topic,
            source_context=source_context,
            status=NarrativeStatus.SUBMITTED.value,
            version=1,
        )
        db.add(narrative)
        db.flush()
        if actor is None:
            attach_profile(db, request, "narrative", narrative.id)

        db.add(
            NarrativeRevision(
                narrative_id=narrative.id,
                changed_by_user_id=actor.id if actor is not None else None,
                version=narrative.version,
                action=NarrativeRevisionAction.CREATED.value,
                content=content,
            )
        )
        add_audit_event(
            db,
            action="narrative_created",
            outcome="success",
            actor_user_id=actor.id if actor is not None else None,
            target_user_id=actor.id if actor is not None else None,
            request=request,
            details={"submission_type": "guest"} if actor is None else None,
        )
        db.commit()
        db.refresh(narrative)
        return NarrativeSubmission(narrative=narrative, tracking_code=tracking_code)
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def create_narrative(
    db: Session,
    *,
    actor: User | None,
    content: str,
    language: NarrativeLanguage = NarrativeLanguage.RW,
    topic: str | None = None,
    source_context: str | None = None,
    request: Request | None = None,
) -> Narrative:
    """Create an authenticated or guest narrative and its first revision."""
    return _create_narrative_submission(
        db,
        actor=actor,
        content=content,
        language=language,
        topic=topic,
        source_context=source_context,
        request=request,
    ).narrative


def create_narrative_submission(
    db: Session,
    *,
    actor: User | None,
    content: str,
    language: NarrativeLanguage = NarrativeLanguage.RW,
    topic: str | None = None,
    source_context: str | None = None,
    request: Request | None = None,
) -> NarrativeSubmission:
    """Create a narrative and return the raw guest credential exactly once."""

    return _create_narrative_submission(
        db,
        actor=actor,
        content=content,
        language=language,
        topic=topic,
        source_context=source_context,
        request=request,
    )


def get_owned_narrative(
    db: Session,
    *,
    narrative_id: UUID,
    owner_id: UUID,
) -> Narrative | None:
    """Return a narrative only when the caller is its submitter."""

    try:
        narrative = db.scalar(
            select(Narrative).where(
                Narrative.id == narrative_id,
                Narrative.submitted_by_id == owner_id,
            )
        )
        if narrative is not None:
            _attach_active_review_status(db, [narrative])
        return narrative
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def list_owned_narratives(
    db: Session,
    *,
    owner_id: UUID,
    page: int,
    page_size: int,
    status: str | None = None,
    submitted_after: datetime | None = None,
    submitted_before: datetime | None = None,
) -> NarrativePage:
    """List only the caller's narratives with database-side filtering and paging."""

    filters = [Narrative.submitted_by_id == owner_id]
    if status is not None:
        filters.append(Narrative.status == status)
    if submitted_after is not None:
        filters.append(Narrative.submitted_at >= submitted_after)
    if submitted_before is not None:
        filters.append(Narrative.submitted_at <= submitted_before)

    try:
        total = db.scalar(select(func.count(Narrative.id)).where(*filters)) or 0
        narratives = list(
            db.scalars(
                select(Narrative)
                .where(*filters)
                .order_by(Narrative.submitted_at.desc(), Narrative.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        )
        _attach_active_review_status(db, narratives)
        return NarrativePage(narratives=narratives, total=total)
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def list_published_narratives(
    db: Session,
    *,
    page: int,
    page_size: int,
    language: NarrativeLanguage | None = None,
    topic: str | None = None,
) -> NarrativePage:
    """Return only Health Expert-approved communication records."""

    filters = [
        Narrative.publication_status == NarrativePublicationStatus.PUBLISHED.value,
    ]
    if language is not None:
        filters.append(
            Narrative.language == (
                language.value if hasattr(language, "value") else language
            )
        )
    if topic is not None:
        filters.append(Narrative.topic == topic)

    try:
        total = db.scalar(select(func.count(Narrative.id)).where(*filters)) or 0
        narratives = list(
            db.scalars(
                select(Narrative)
                .where(*filters)
                .order_by(Narrative.published_at.desc(), Narrative.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        )
        return NarrativePage(narratives=narratives, total=total)
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def _attach_active_review_status(
    db: Session,
    narratives: list[Narrative],
) -> None:
    """Attach only status metadata for active owner review assignments."""

    narrative_ids = [narrative.id for narrative in narratives]
    if not narrative_ids:
        return

    statuses = dict(
        db.execute(
            select(
                NarrativeAssignment.narrative_id,
                NarrativeAssignment.review_status,
            ).where(
                NarrativeAssignment.narrative_id.in_(narrative_ids),
                NarrativeAssignment.status == AssignmentStatus.ACTIVE.value,
            )
        ).all()
    )
    for narrative in narratives:
        narrative.review_status = statuses.get(narrative.id)


def _tracking_status(
    narrative: Narrative,
    assignment: NarrativeAssignment | None,
    review: NarrativeReview | None,
    fact_check_response: str | None,
) -> str:
    if (narrative.publication_status == NarrativePublicationStatus.PUBLISHED.value
            or fact_check_response):
        return "response_available"
    if assignment is not None:
        return assignment.review_status
    if review is not None:
        return ReviewStatus.REVIEWED.value
    return NarrativeStatus.SUBMITTED.value


def _tracking_events(
    narrative: Narrative,
    assignment: NarrativeAssignment | None,
    review: NarrativeReview | None,
    fact_check_response: str | None,
    current_status: str,
) -> list[tuple[str, datetime]]:
    events: list[tuple[str, datetime]] = [("submitted", narrative.submitted_at)]
    if assignment is not None:
        events.append(("pending_review", assignment.assigned_at))
        if assignment.review_status in {
            ReviewStatus.IN_REVIEW.value,
            ReviewStatus.REQUIRES_ESCALATION.value,
            ReviewStatus.REVIEWED.value,
        }:
            events.append((assignment.review_status, assignment.updated_at))
    if review is not None:
        events.append(("response_available" if current_status == "response_available" else "reviewed", review.reviewed_at))
    elif fact_check_response:
        events.append(("response_available", narrative.updated_at))
    return sorted(events, key=lambda item: item[1])


def _build_tracking(db: Session, narrative: Narrative) -> NarrativeTracking:
    assignment = db.scalar(
        select(NarrativeAssignment)
        .where(
            NarrativeAssignment.narrative_id == narrative.id,
            NarrativeAssignment.status == AssignmentStatus.ACTIVE.value,
        )
        .order_by(NarrativeAssignment.updated_at.desc())
    )
    review = db.scalar(
        select(NarrativeReview)
        .where(
            NarrativeReview.narrative_id == narrative.id,
            NarrativeReview.public_message.is_not(None),
        )
        .order_by(NarrativeReview.reviewed_at.desc(), NarrativeReview.id.desc())
    )
    fact_check = db.scalar(
        select(FactCheckRevision)
        .where(
            FactCheckRevision.narrative_id == narrative.id,
            FactCheckRevision.narrative_version == narrative.version,
            FactCheckRevision.state == "approved",
        )
        .order_by(FactCheckRevision.version.desc())
    )
    if narrative.publication_status != NarrativePublicationStatus.PUBLISHED.value:
        review = None
    evidence = []
    if review is not None:
        evidence = list(
            db.scalars(
                select(ReviewEvidenceReference)
                .where(ReviewEvidenceReference.review_id == review.id)
                .order_by(ReviewEvidenceReference.created_at.asc(), ReviewEvidenceReference.id.asc())
            )
        )
    fact_check_response = fact_check.response if fact_check is not None else None
    current_status = _tracking_status(narrative, assignment, review, fact_check_response)
    return NarrativeTracking(
        narrative=narrative,
        current_status=current_status,
        events=_tracking_events(
            narrative,
            assignment,
            review,
            fact_check_response,
            current_status,
        ),
        reviewer_response=review,
        fact_check_response=fact_check_response,
        fact_check_response_date=narrative.updated_at if fact_check_response else None,
        evidence=evidence,
    )


def matches_guest_credentials(narrative, tracking_code):
    return bool(narrative and narrative.is_guest and narrative.tracking_secret_hash
                and secrets.compare_digest(narrative.tracking_secret_hash, _hash_tracking_code(tracking_code)))


def get_guest_narrative_tracking(
    db: Session,
    *,
    tracking_code: str,
    reference: str | None = None,
) -> NarrativeTracking | None:
    """Match existing guest receipts without changing their stored hashes."""

    try:
        query = select(Narrative).where(
            Narrative.is_guest.is_(True),
            Narrative.tracking_secret_hash == _hash_tracking_code(tracking_code),
        )
        if reference is not None:
            query = query.where(Narrative.reference == reference)
        matches = db.scalars(query.limit(2)).all()
        if len(matches) != 1:
            return None
        narrative = matches[0]
        if not matches_guest_credentials(narrative, tracking_code):
            return None
        return _build_tracking(db, narrative)
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def get_owned_narrative_tracking(
    db: Session,
    *,
    narrative_id: UUID,
    owner_id: UUID,
) -> NarrativeTracking | None:
    """Return a full tracking view only for the authenticated owner."""

    try:
        narrative = db.scalar(
            select(Narrative).where(
                Narrative.id == narrative_id,
                Narrative.submitted_by_id == owner_id,
            )
        )
        return _build_tracking(db, narrative) if narrative is not None else None
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def update_owned_narrative(
    db: Session,
    *,
    actor: User,
    narrative_id: UUID,
    content: str,
    language: NarrativeLanguage = NarrativeLanguage.RW,
    topic: str | None = None,
    source_context: str | None = None,
) -> Narrative | None:
    """Update owner content and append a revision without changing lifecycle state."""

    try:
        narrative = db.scalar(
            select(Narrative)
            .where(
                Narrative.id == narrative_id,
                Narrative.submitted_by_id == actor.id,
            )
            .with_for_update()
        )
        if narrative is None:
            return None
        if narrative.status != NarrativeStatus.SUBMITTED.value:
            db.rollback()
            raise NarrativeNotEditable
        active_assignment = db.scalar(
            select(NarrativeAssignment.id).where(
                NarrativeAssignment.narrative_id == narrative.id,
                NarrativeAssignment.status == AssignmentStatus.ACTIVE.value,
            )
        )
        if active_assignment is not None:
            db.rollback()
            raise NarrativeNotEditable
        normalized_language = (
            language.value if hasattr(language, "value") else language
        )
        if (
            narrative.content == content
            and narrative.language == normalized_language
            and narrative.topic == topic
            and narrative.source_context == source_context
        ):
            db.rollback()
            return narrative

        narrative.version += 1
        narrative.content = content
        narrative.language = normalized_language
        narrative.topic = topic
        narrative.source_context = source_context
        db.add(
            NarrativeRevision(
                narrative_id=narrative.id,
                changed_by_user_id=actor.id,
                version=narrative.version,
                action=NarrativeRevisionAction.UPDATED.value,
                content=content,
            )
        )
        add_audit_event(
            db,
            action="narrative_updated",
            outcome="success",
            actor_user_id=actor.id,
            target_user_id=actor.id,
        )
        db.commit()
        db.refresh(narrative)
        return narrative
    except NarrativeNotEditable:
        raise
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error


def list_owned_narrative_revisions(
    db: Session,
    *,
    owner_id: UUID,
    narrative_id: UUID,
    page: int,
    page_size: int,
) -> NarrativeRevisionPage | None:
    """List revisions only after confirming owner access to the narrative."""

    try:
        if (
            get_owned_narrative(db, narrative_id=narrative_id, owner_id=owner_id)
            is None
        ):
            return None

        filters = [NarrativeRevision.narrative_id == narrative_id]
        total = db.scalar(select(func.count(NarrativeRevision.id)).where(*filters)) or 0
        revisions = list(
            db.scalars(
                select(NarrativeRevision)
                .where(*filters)
                .order_by(NarrativeRevision.version.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        )
        return NarrativeRevisionPage(revisions=revisions, total=total)
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error
