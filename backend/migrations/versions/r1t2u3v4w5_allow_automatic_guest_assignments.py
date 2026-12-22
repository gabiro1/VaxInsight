"""Allow system-created guest narrative assignments."""

import sqlalchemy as sa
from alembic import op


revision = "r1t2u3v4w5"
down_revision = "q0s1t2u3v4w5"
branch_labels = depends_on = None


def upgrade():
    op.alter_column(
        "narrative_assignments",
        "assigned_by_user_id",
        existing_type=sa.Uuid(),
        nullable=True,
    )


def downgrade():
    connection = op.get_bind()
    if connection.execute(
        sa.text(
            "SELECT 1 FROM narrative_assignments "
            "WHERE assigned_by_user_id IS NULL LIMIT 1"
        )
    ).first():
        raise RuntimeError("Cannot make automatic guest assignments require an actor")
    op.alter_column(
        "narrative_assignments",
        "assigned_by_user_id",
        existing_type=sa.Uuid(),
        nullable=False,
    )
