"""add post-analysis notification reminder timestamps

Revision ID: e2f3a4b5c6d7
Revises: d1e2f3a4b5c6
Create Date: 2026-11-18

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e2f3a4b5c6d7"
down_revision: str | None = "d1e2f3a4b5c6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "notification_preferences",
        sa.Column("last_analysis_completed_at", sa.DateTime(timezone=True)),
    )
    op.add_column(
        "notification_preferences",
        sa.Column("last_analysis_reminder_at", sa.DateTime(timezone=True)),
    )
    op.create_index(
        "ix_notification_preferences_analysis_completed_at",
        "notification_preferences",
        ["last_analysis_completed_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_notification_preferences_analysis_completed_at",
        table_name="notification_preferences",
    )
    op.drop_column("notification_preferences", "last_analysis_reminder_at")
    op.drop_column("notification_preferences", "last_analysis_completed_at")
