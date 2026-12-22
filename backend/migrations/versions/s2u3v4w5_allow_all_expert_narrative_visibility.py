"""Allow each Health Expert to receive the same narrative work item."""

import sqlalchemy as sa
from alembic import op


revision = "s2u3v4w5"
down_revision = "r1t2u3v4w5"
branch_labels = depends_on = None


def upgrade():
    op.drop_index(
        "uq_narrative_assignments_active_narrative",
        table_name="narrative_assignments",
    )
    op.create_index(
        "uq_narrative_assignments_active_reviewer",
        "narrative_assignments",
        ["narrative_id", "reviewer_id"],
        unique=True,
        postgresql_where=sa.text("status = 'active'"),
        sqlite_where=sa.text("status = 'active'"),
    )


def downgrade():
    op.drop_index(
        "uq_narrative_assignments_active_reviewer",
        table_name="narrative_assignments",
    )
    op.create_index(
        "uq_narrative_assignments_active_narrative",
        "narrative_assignments",
        ["narrative_id"],
        unique=True,
        postgresql_where=sa.text("status = 'active'"),
        sqlite_where=sa.text("status = 'active'"),
    )
