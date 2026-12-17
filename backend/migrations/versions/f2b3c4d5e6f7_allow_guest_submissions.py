"""allow guest narrative and question submissions

Revision ID: f2b3c4d5e6f7
Revises: e2f3a4b5c6d7
Create Date: 2026-11-26

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f2b3c4d5e6f7"
down_revision: str | None = "e2f3a4b5c6d7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "narratives",
        "submitted_by_id",
        existing_type=sa.Uuid(),
        nullable=True,
    )
    op.alter_column(
        "narrative_revisions",
        "changed_by_user_id",
        existing_type=sa.Uuid(),
        nullable=True,
    )
    op.add_column(
        "narratives",
        sa.Column(
            "is_guest",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "ck_narratives_submission_source",
        "narratives",
        "(is_guest AND submitted_by_id IS NULL) OR "
        "(NOT is_guest AND submitted_by_id IS NOT NULL)",
    )

    op.alter_column(
        "vaccine_questions",
        "asked_by_user_id",
        existing_type=sa.Uuid(),
        nullable=True,
    )
    op.add_column(
        "vaccine_questions",
        sa.Column(
            "is_guest",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "ck_vaccine_questions_submission_source",
        "vaccine_questions",
        "(is_guest AND asked_by_user_id IS NULL) OR "
        "(NOT is_guest AND asked_by_user_id IS NOT NULL)",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_vaccine_questions_submission_source",
        "vaccine_questions",
        type_="check",
    )
    op.drop_column("vaccine_questions", "is_guest")
    op.alter_column(
        "vaccine_questions",
        "asked_by_user_id",
        existing_type=sa.Uuid(),
        nullable=False,
    )

    op.drop_constraint(
        "ck_narratives_submission_source",
        "narratives",
        type_="check",
    )
    op.drop_column("narratives", "is_guest")
    op.alter_column(
        "narrative_revisions",
        "changed_by_user_id",
        existing_type=sa.Uuid(),
        nullable=False,
    )
    op.alter_column(
        "narratives",
        "submitted_by_id",
        existing_type=sa.Uuid(),
        nullable=False,
    )
