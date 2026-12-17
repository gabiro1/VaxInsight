"""add research metadata and approved narrative publication

Revision ID: d1e2f3a4b5c6
Revises: c9d0e1f2a3b4
Create Date: 2026-11-16

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d1e2f3a4b5c6"
down_revision: str | None = "c9d0e1f2a3b4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "narratives",
        sa.Column(
            "language",
            sa.String(length=8),
            server_default="rw",
            nullable=False,
        ),
    )
    op.add_column("narratives", sa.Column("topic", sa.String(length=255)))
    op.add_column(
        "narratives",
        sa.Column("source_context", sa.String(length=100)),
    )
    op.add_column(
        "narratives",
        sa.Column(
            "publication_status",
            sa.String(length=32),
            server_default="pending_review",
            nullable=False,
        ),
    )
    op.add_column("narratives", sa.Column("published_content", sa.Text()))
    op.add_column(
        "narratives",
        sa.Column("published_at", sa.DateTime(timezone=True)),
    )
    op.add_column(
        "narratives",
        sa.Column("published_by_user_id", sa.Uuid()),
    )
    op.create_foreign_key(
        "fk_narratives_published_by_user_id",
        "narratives",
        "users",
        ["published_by_user_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_check_constraint(
        "ck_narratives_language",
        "narratives",
        "language IN ('rw', 'en')",
    )
    op.create_check_constraint(
        "ck_narratives_publication_status",
        "narratives",
        "publication_status IN ('pending_review', 'published', 'withheld')",
    )
    op.create_index(
        "ix_narratives_publication_status_published_at",
        "narratives",
        ["publication_status", "published_at"],
    )
    op.add_column(
        "narrative_reviews",
        sa.Column("public_message", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("narrative_reviews", "public_message")
    op.drop_index(
        "ix_narratives_publication_status_published_at",
        table_name="narratives",
    )
    op.drop_constraint(
        "ck_narratives_publication_status",
        "narratives",
        type_="check",
    )
    op.drop_constraint("ck_narratives_language", "narratives", type_="check")
    op.drop_constraint(
        "fk_narratives_published_by_user_id",
        "narratives",
        type_="foreignkey",
    )
    op.drop_column("narratives", "published_by_user_id")
    op.drop_column("narratives", "published_at")
    op.drop_column("narratives", "published_content")
    op.drop_column("narratives", "publication_status")
    op.drop_column("narratives", "source_context")
    op.drop_column("narratives", "topic")
    op.drop_column("narratives", "language")
