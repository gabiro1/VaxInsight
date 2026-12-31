from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from uuid import uuid4

from openpyxl import load_workbook
from pydantic import ValidationError
from sqlalchemy import insert, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.narrative import (
    Narrative,
    NarrativeRevision,
    NarrativeRevisionAction,
    NarrativeStatus,
    generate_narrative_reference,
)
from app.models.user import User
from app.schemas.narrative import NarrativeCreate
from app.services.audit import add_audit_event
from app.services.narratives import NarrativePersistenceError

MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024
MAX_IMPORT_ROWS = 1_000

_FIELD_ALIASES = {
    "content": {"content", "narrative", "text", "narrative_content"},
    "language": {"language", "lang"},
    "topic": {"topic", "category", "vaccine_category"},
    "source_context": {"source_context", "context", "where_heard"},
}
_LANGUAGE_ALIASES = {
    "rw": "rw",
    "kinyarwanda": "rw",
    "rwanda": "rw",
    "en": "en",
    "english": "en",
}


class NarrativeImportError(ValueError):
    """Raised when an uploaded narrative file cannot be processed."""


class NarrativeImportValidationError(NarrativeImportError):
    """Raised when one or more uploaded rows fail validation."""

    def __init__(self, errors: list[dict[str, Any]]):
        self.errors = errors
        super().__init__("The uploaded file contains invalid narrative rows")


@dataclass(frozen=True)
class NarrativeImportSummary:
    filename: str
    rows_processed: int
    narratives_created: int


def _normalize_header(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(value or "").strip().lower()).strip("_")


def _cell_text(value: Any) -> str | None:
    if value is None:
        return None
    normalized = str(value).strip()
    return normalized or None


def _trim_row(row: list[Any]) -> list[Any]:
    trimmed = list(row)
    while trimmed and _cell_text(trimmed[-1]) is None:
        trimmed.pop()
    return trimmed


def _read_rows(file_data: bytes, filename: str) -> tuple[list[Any], list[list[Any]]]:
    suffix = Path(filename).suffix.lower()
    if suffix == ".csv":
        try:
            content = file_data.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise NarrativeImportError("CSV files must use UTF-8 encoding") from error
        rows = list(csv.reader(io.StringIO(content)))
    elif suffix == ".xlsx":
        try:
            workbook = load_workbook(
                io.BytesIO(file_data),
                read_only=True,
                data_only=True,
            )
            try:
                rows = [list(row) for row in workbook.active.iter_rows(values_only=True)]
            finally:
                workbook.close()
        except Exception as error:
            raise NarrativeImportError("The Excel file could not be read") from error
    else:
        raise NarrativeImportError("Use a .csv or .xlsx file")

    if not rows:
        raise NarrativeImportError("The uploaded file is empty")

    headers = _trim_row(rows[0])
    if not headers:
        raise NarrativeImportError("The uploaded file must contain a header row")

    data_rows = []
    for row in rows[1:]:
        trimmed = _trim_row(row)
        if not trimmed:
            continue
        if len(trimmed) > len(headers):
            raise NarrativeImportError("A data row contains more columns than the header")
        data_rows.append(trimmed + [None] * (len(headers) - len(trimmed)))
        if len(data_rows) > MAX_IMPORT_ROWS:
            raise NarrativeImportError(
                f"Files may contain at most {MAX_IMPORT_ROWS} narrative rows"
            )

    return headers, data_rows


def _field_indexes(headers: list[Any]) -> dict[str, int]:
    indexes: dict[str, int] = {}
    for index, header in enumerate(headers):
        normalized = _normalize_header(header)
        for field, aliases in _FIELD_ALIASES.items():
            if normalized in aliases:
                if field in indexes:
                    raise NarrativeImportError(f"The file contains duplicate {field} columns")
                indexes[field] = index
                break

    if "content" not in indexes:
        raise NarrativeImportError(
            "The file must contain a content or narrative column"
        )
    return indexes


def _row_payload(row: list[Any], indexes: dict[str, int]) -> dict[str, str]:
    payload: dict[str, str] = {}
    for field, index in indexes.items():
        value = _cell_text(row[index])
        if value is None:
            continue
        if field == "language":
            value = _LANGUAGE_ALIASES.get(value.casefold(), value)
        payload[field] = value
    return payload


def _validation_message(error: ValidationError) -> str:
    return "; ".join(str(item.get("msg", "Invalid value")) for item in error.errors())


def _duplicate_key(narrative: NarrativeCreate) -> tuple[str, str, str | None, str | None]:
    return (
        narrative.content.strip().casefold(),
        narrative.language.value,
        narrative.topic,
        narrative.source_context,
    )


def import_narratives(
    db: Session,
    *,
    actor: User,
    filename: str | None,
    file_data: bytes,
) -> NarrativeImportSummary:
    """Validate and atomically import an admin-owned narrative batch."""

    safe_filename = Path(filename or "").name
    if len(file_data) > MAX_IMPORT_FILE_BYTES:
        raise NarrativeImportError("Files may not exceed 5 MB")

    headers, rows = _read_rows(file_data, safe_filename)
    indexes = _field_indexes(headers)
    parsed: list[tuple[int, NarrativeCreate]] = []
    errors: list[dict[str, Any]] = []
    seen: dict[tuple[str, str, str | None, str | None], int] = {}

    for row_number, row in enumerate(rows, start=2):
        payload = _row_payload(row, indexes)
        try:
            narrative = NarrativeCreate.model_validate(payload)
        except ValidationError as error:
            errors.append({"row": row_number, "message": _validation_message(error)})
            continue

        key = _duplicate_key(narrative)
        previous_row = seen.get(key)
        if previous_row is not None:
            errors.append(
                {
                    "row": row_number,
                    "message": f"Duplicate narrative; the same narrative appears on row {previous_row}",
                }
            )
            continue
        seen[key] = row_number
        parsed.append((row_number, narrative))

    if not parsed and not errors:
        errors.append({"row": 2, "message": "The file contains no narrative rows"})

    if errors:
        raise NarrativeImportValidationError(errors)

    try:
        existing_rows = db.execute(
            select(
                Narrative.content,
                Narrative.language,
                Narrative.topic,
                Narrative.source_context,
            ).where(Narrative.submitted_by_id == actor.id)
        ).all()
        existing_keys = {
            (
                content.strip().casefold(),
                language,
                topic,
                source_context,
            )
            for content, language, topic, source_context in existing_rows
        }
        existing_duplicates = [
            row
            for row, narrative in parsed
            if _duplicate_key(narrative) in existing_keys
        ]
        if existing_duplicates:
            raise NarrativeImportValidationError(
                [
                    {
                        "row": row,
                        "message": "This narrative was already imported by this administrator",
                    }
                    for row in existing_duplicates
                ]
            )

        # Check candidate references together, retrying only if the batch falls short.
        available = set()
        for _ in range(10):
            candidates = {generate_narrative_reference() for _ in range(len(parsed) - len(available) + 8)}
            used = db.scalars(select(Narrative.reference).where(Narrative.reference.in_(candidates)))
            available.update(candidates.difference(used))
            if len(available) >= len(parsed):
                break
        else:
            raise NarrativePersistenceError

        narratives = []
        revisions = []
        for _, data in parsed:
            narrative_id = uuid4()
            narratives.append(dict(
                id=narrative_id, reference=available.pop(), submitted_by_id=actor.id,
                content=data.content.strip(), language=data.language.value, topic=data.topic,
                source_context=data.source_context, status=NarrativeStatus.SUBMITTED.value, version=1,
            ))
            revisions.append(dict(
                narrative_id=narrative_id, changed_by_user_id=actor.id, version=1,
                action=NarrativeRevisionAction.CREATED.value, content=data.content.strip(),
            ))
        db.execute(insert(Narrative).execution_options(render_nulls=True), narratives)
        db.execute(insert(NarrativeRevision), revisions)

        add_audit_event(
            db,
            action="narratives_imported",
            outcome="success",
            actor_user_id=actor.id,
            details={"rows": len(parsed)},
        )
        db.commit()
    except (NarrativeImportValidationError, NarrativePersistenceError):
        db.rollback()
        raise
    except SQLAlchemyError as error:
        db.rollback()
        raise NarrativePersistenceError from error

    return NarrativeImportSummary(
        filename=safe_filename,
        rows_processed=len(rows),
        narratives_created=len(parsed),
    )
