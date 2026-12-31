"""Offline regressions for owner scoping, bounded query counts and voluntary analytics."""
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4
import runpy

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from pydantic import ValidationError
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session

from app.api.routes import metrics
from app.database.database import Base
from app.models.questions import VaccineQuestion, QuestionAnalysis, QuestionReviewNote, ProfessionalResponse
from app.models.user import User
from app.models.notifications import NotificationDevice, NotificationPreference
from app.services import notifications, questions
from app.schemas.questions import AssistantQuestionCreate


@pytest.fixture
def db():
    import app.main  # register all application tables
    engine = create_engine("sqlite://")
    names = {"users", "refresh_sessions", "audit_events", "vaccine_sources", "vaccine_contents", "vaccine_questions", "question_analyses", "professional_responses",
             "question_review_notes", "notification_devices", "notification_preferences"}
    Base.metadata.create_all(engine, tables=[Base.metadata.tables[name] for name in names])
    with Session(engine) as session:
        yield session
    engine.dispose()


def count_reads(db):
    statements = []
    @event.listens_for(db.bind, "before_cursor_execute")
    def count(_connection, _cursor, statement, *_):
        if statement.lstrip().startswith("SELECT"):
            statements.append(statement)
    return statements


def test_one_query_for_threads_and_queue(db):
    owner = uuid4()
    other = uuid4()
    now = datetime.now(UTC)
    for i in range(101):
        key = uuid4()
        db.add(VaccineQuestion(id=key, asked_by_user_id=owner if i else other, is_guest=False,
                               content="What is a vaccine?", language="en", status="awaiting_review"))
        for j in range(2):
            stamp = now + timedelta(seconds=j)
            db.add(QuestionAnalysis(question_id=key, status="ready", answer=str(j), created_at=stamp))
            db.add(ProfessionalResponse(question_id=key, response=str(j), created_at=stamp,
                                         status="superseded" if j else "published"))
            db.add(QuestionReviewNote(question_id=key, note=str(j), created_at=stamp))
    db.commit()
    reads = count_reads(db)
    owned = questions.list_owned_threads(db, owner_id=owner)
    assert len(owned) == 100
    assert all(row.question.asked_by_user_id == owner and row.latest_analysis.answer == "1"
               and row.latest_professional_response.response == "0"
               and [note.note for note in row.review_notes] == ["0", "1"] for row in owned)
    assert len(reads) == 1
    assert len(questions.list_review_questions(db)) == 101
    assert len(reads) == 2
    page = questions.list_owned_threads(db, owner_id=owner, offset=25, limit=25)
    assert page == owned[25:50]
    assert len(questions.list_review_questions(db, offset=100, limit=25)) == 1
    assert len(reads) == 4


def test_preference_lookup_does_not_scale_with_recipients(db, monkeypatch):
    monkeypatch.setattr(notifications.settings, "EXPO_PUSH_ENABLED", True)
    monkeypatch.setattr(notifications.settings, "EXPO_PUSH_URL", "https://example.invalid")
    now = datetime.now(UTC)
    for i in range(25):
        uid = uuid4()
        db.add(User(id=uid, email=f"{i}@example.invalid", hashed_password="synthetic"))
        db.add(NotificationDevice(user_id=uid, token=str(uid), last_seen_at=now))
        db.add(NotificationPreference(user_id=uid, last_analysis_completed_at=now - timedelta(days=2)))
    db.commit()
    reads = count_reads(db)
    sender = Mock()
    sender.send.side_effect = lambda messages: notifications.ExpoPushResult(
        frozenset(m.token for m in messages), frozenset())
    content = SimpleNamespace(id=uuid4(), status="published", title="News", summary="Update")
    result = notifications.dispatch_new_vaccine_content_notification(db, content=content, sender=sender)
    assert result.users_notified == 25
    assert len(reads) == 2
    result = notifications.dispatch_daily_analysis_reminders(db, sender=sender)
    assert result.users_notified == 25
    assert len(reads) == 4


def test_external_ai_is_opt_in(monkeypatch):
    payload = dict(content="What is a vaccine?", language="en")
    assert not AssistantQuestionCreate(**payload).external_ai
    with pytest.raises(ValidationError):
        AssistantQuestionCreate(**payload, external_ai="true")
    provider = Mock(return_value=None)
    monkeypatch.setattr(questions, "get_analysis_provider", provider)
    question = SimpleNamespace(id=uuid4(), topic=None, **payload)
    db = Mock()
    db.scalars.return_value = []
    assert questions._analysis_from_provider(db, question).provider == "vaxinfo-local"
    provider.assert_not_called()
    questions._analysis_from_provider(db, question, external_ai=True)
    provider.assert_called_once()


def test_visit_aggregate_and_reversible_migration(db, monkeypatch):
    file = next((Path(__file__).parents[1] / "backend/migrations/versions").glob("w6x7*.py"))
    migration = runpy.run_path(str(file))
    tables = {table for _, table, _ in migration["indexes"]()}
    Base.metadata.create_all(db.bind, tables=[Base.metadata.tables[name] for name in tables])
    with db.bind.begin() as conn, Operations.context(MigrationContext.configure(conn)):
        migration["upgrade"]()
    limiter = Mock()
    monkeypatch.setattr(metrics, "enforce_rate_limit", limiter)
    metrics.public_visit(metrics.Visit(consent=False), None, db)
    limiter.assert_not_called()
    with pytest.raises(ValidationError):
        metrics.Visit(consent=True, question="private")
    for _ in range(2):
        metrics.public_visit(metrics.Visit(consent=True), None, db)
    assert db.execute(text("select visits from daily_public_visits")).scalars().all() == [2]
    db.rollback()
    with db.bind.begin() as conn, Operations.context(MigrationContext.configure(conn)):
        migration["downgrade"]()


def test_import_groups_reference_checks_and_inserts(db):
    from app.services.narrative_import import import_narratives
    from app.models.narrative import Narrative, NarrativeRevision
    tables = ["narratives", "narrative_revisions", "audit_events"]
    Base.metadata.create_all(db.bind, tables=[Base.metadata.tables[name] for name in tables])
    admin = User(id=uuid4(), role="administrator", email="test@example.invalid", hashed_password="test")
    db.add(admin)
    db.flush()
    reads = count_reads(db)
    payload = "content,language\n" + "".join(f"Example narrative {i},en\n" for i in range(100))
    summary = import_narratives(db, actor=admin, filename="sample.csv", file_data=payload.encode())
    assert summary.narratives_created == 100
    assert len(reads) == 2
    assert db.query(Narrative).join(NarrativeRevision).count() == 100


def test_cache_only_shared_public_library(monkeypatch):
    from app.services import public_cache
    from redis.exceptions import ConnectionError

    client = Mock()
    client.get.return_value = None
    monkeypatch.setattr(public_cache.settings, "REDIS_URL", "redis://unused")
    monkeypatch.setattr(public_cache, "_client", lambda url: client)
    rows = public_cache.cached_knowledge()
    client.get.return_value = client.setex.call_args.args[-1]
    assert public_cache.cached_knowledge() == rows
    public_cache.cached_knowledge(topic="private input")
    assert client.get.call_count == 2
    client.get.side_effect = ConnectionError()
    assert public_cache.cached_knowledge() == rows


def test_trace_uses_route_template(db):
    import asyncio
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import SimpleSpanProcessor
    from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
    from app.services.telemetry import configure, trace_request

    configure(db.bind, None)
    provider = TracerProvider()
    exporter = InMemorySpanExporter()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    request = SimpleNamespace(method="GET", scope={"route": SimpleNamespace(path="/questions/{id}")})

    async def handler(_):
        db.execute(text("SELECT 'private input'"))
        return SimpleNamespace(status_code=200)

    asyncio.run(trace_request(request, handler, provider.get_tracer("test")))
    span, = exporter.get_finished_spans()
    assert span.name == "GET /questions/{id}"
    assert span.attributes["db.calls"] == 1
    assert "private input" not in span.to_json()


def test_publication_queued_and_consumed_once(db, monkeypatch):
    from app.database import database
    from app.services.vaccine_content import create_vaccine_content, ContentLanguage, VaccineContentStatus

    monkeypatch.setattr(notifications.settings, "EXPO_PUSH_ENABLED", True)
    monkeypatch.setattr(notifications.settings, "EXPO_PUSH_URL", "https://example.invalid")
    monkeypatch.setattr(database, "SessionLocal", lambda: Session(db.bind))
    actor = User(id=uuid4(), email="test@example.invalid", hashed_password="test")
    db.add(actor)
    db.commit()
    for status in (VaccineContentStatus.DRAFT, VaccineContentStatus.PUBLISHED):
        content = create_vaccine_content(
            db, actor=actor, source_authority="Test", source_name="Test",
            source_url="https://example.invalid", source_jurisdiction="global",
            language=ContentLanguage.EN, category="general", title="Title", summary="Summary",
            body="Body", version=1 if status.value == "draft" else 2, status=status,
        )
        assert (content.push_pending_at is not None) == (status.value == "published")
    assert notifications.deliver_pending_content()
    assert not notifications.deliver_pending_content()


def test_compressed_library(monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    monkeypatch.setattr(notifications.settings, "REDIS_URL", None)
    response = TestClient(app).get("/api/v1/vaxinfo/knowledge", headers={"Accept-Encoding": "gzip"})
    assert response.status_code == 200
    assert response.headers["content-encoding"] == "gzip"
    assert response.json()
