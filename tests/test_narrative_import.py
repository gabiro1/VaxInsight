from io import BytesIO
from uuid import uuid4

import pytest
from app.api.dependencies import get_current_user
from app.database.database import SessionLocal
from app.database.dependencies import get_db
from app.main import app
from app.models.auth import AuditEvent
from app.models.narrative import Narrative, NarrativeRevision
from app.models.user import AccountStatus, User, UserRole
from app.services.narrative_import import (
    NarrativeImportValidationError,
    import_narratives,
)
from fastapi.testclient import TestClient
from openpyxl import Workbook
from sqlalchemy import delete, select

pytestmark = pytest.mark.integration


@pytest.fixture
def import_context():
    db = SessionLocal()
    admin = User(
        id=uuid4(),
        email=f"narrative-import-{uuid4()}@example.com",
        hashed_password="hash",
        is_active=True,
        status=AccountStatus.ACTIVE.value,
        role=UserRole.ADMINISTRATOR.value,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)

    try:
        yield db, admin
    finally:
        narrative_ids = list(
            db.scalars(
                select(Narrative.id).where(Narrative.submitted_by_id == admin.id)
            )
        )
        if narrative_ids:
            db.execute(
                delete(NarrativeRevision).where(
                    NarrativeRevision.narrative_id.in_(narrative_ids)
                )
            )
            db.execute(delete(Narrative).where(Narrative.id.in_(narrative_ids)))
        db.execute(delete(AuditEvent).where(AuditEvent.actor_user_id == admin.id))
        db.execute(delete(User).where(User.id == admin.id))
        db.commit()
        db.close()


def test_import_narratives_creates_owner_revisions_from_csv(import_context):
    db, admin = import_context

    summary = import_narratives(
        db,
        actor=admin,
        filename="narratives.csv",
        file_data=(
            b"content,language,topic,source_context\n"
            b'"A parent asked about vaccine safety.",en,safety,clinic\n'
            b'"Umubyeyi yabajije ku mutekano w\'urukingo.",rw,umutekano,community meeting\n'
        ),
    )

    assert summary.rows_processed == 2
    assert summary.narratives_created == 2
    narratives = list(
        db.scalars(select(Narrative).where(Narrative.submitted_by_id == admin.id))
    )
    assert len(narratives) == 2
    assert all(item.status == "submitted" for item in narratives)
    assert all(item.version == 1 for item in narratives)
    assert db.scalar(
        select(NarrativeRevision.id).where(
            NarrativeRevision.narrative_id == narratives[0].id
        )
    ) is not None


def test_import_narratives_supports_xlsx(import_context):
    db, admin = import_context
    workbook = Workbook()
    sheet = workbook.active
    sheet.append(["narrative", "language", "topic"])
    sheet.append(["A community member asked about vaccine ingredients.", "en", "ingredients"])
    content = BytesIO()
    workbook.save(content)

    summary = import_narratives(
        db,
        actor=admin,
        filename="narratives.xlsx",
        file_data=content.getvalue(),
    )

    assert summary.narratives_created == 1


def test_import_narratives_rejects_invalid_rows_atomically(import_context):
    db, admin = import_context

    with pytest.raises(NarrativeImportValidationError) as error:
        import_narratives(
            db,
            actor=admin,
            filename="narratives.csv",
            file_data=b"content,language\nValid narrative,en\n,rw\n",
        )

    assert len(error.value.errors) == 1
    assert error.value.errors[0]["row"] == 3
    assert error.value.errors[0]["message"] == "Field required"
    assert db.scalar(
        select(Narrative.id).where(Narrative.submitted_by_id == admin.id)
    ) is None


def test_import_endpoint_is_available_to_administrators(import_context):
    _db, admin = import_context

    def override_get_db():
        request_db = SessionLocal()
        try:
            yield request_db
        finally:
            request_db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: admin
    try:
        response = TestClient(app).post(
            "/api/v1/admin/narratives/import",
            files={
                "file": (
                    "narratives.csv",
                    b"content\nA new imported narrative\n",
                    "text/csv",
                )
            },
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 201
    assert response.json()["narratives_created"] == 1


def test_import_endpoint_rejects_non_administrators(import_context):
    _db, user = import_context
    user.role = UserRole.CHW.value
    _db.commit()

    app.dependency_overrides[get_db] = lambda: iter(())
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        response = TestClient(app).post(
            "/api/v1/admin/narratives/import",
            files={"file": ("narratives.csv", b"content\nBlocked\n", "text/csv")},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
