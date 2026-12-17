"""add secure narrative tracking credentials and references

Revision ID: g1h2i3j4k5l6
Revises: f2b3c4d5e6f7
Create Date: 2026-11-26
"""

from collections.abc import Sequence
from datetime import UTC, datetime
import secrets

import sqlalchemy as sa
from alembic import op

revision: str = "g1h2i3j4k5l6"
down_revision: str | None = "f2b3c4d5e6f7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _reference(year: int, used: set[str]) -> str:
    while True:
        candidate = f"VAX-{year:04d}-{secrets.randbelow(1_000_000):06d}"
        if candidate not in used:
            used.add(candidate)
            return candidate


def upgrade() -> None:
    op.add_column("narratives", sa.Column("reference", sa.String(length=32), nullable=True))
    op.add_column(
        "narratives",
        sa.Column("tracking_secret_hash", sa.String(length=64), nullable=True),
    )

    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT id, submitted_at FROM narratives")).all()
    used: set[str] = set()
    for narrative_id, submitted_at in rows:
        timestamp = submitted_at or datetime.now(UTC)
        year = timestamp.year if hasattr(timestamp, "year") else datetime.now(UTC).year
        bind.execute(
            sa.text("UPDATE narratives SET reference = :reference WHERE id = :id"),
            {"reference": _reference(year, used), "id": narrative_id},
        )

    op.alter_column("narratives", "reference", nullable=False)
    op.create_unique_constraint("uq_narratives_reference", "narratives", ["reference"])


def downgrade() -> None:
    op.drop_constraint("uq_narratives_reference", "narratives", type_="unique")
    op.drop_column("narratives", "tracking_secret_hash")
    op.drop_column("narratives", "reference")
