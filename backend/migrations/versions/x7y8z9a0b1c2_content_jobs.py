"""Queue publication pushes and index latest question children with tie breakers."""
import sqlalchemy as sa
from alembic import op

revision = "x7y8z9a0b1c2"
down_revision = "w6x7y8z9a0b1"
branch_labels = depends_on = None

indexes = {
    "professional_responses": ["question_id", "status", "created_at", "id"],
    "question_analyses": ["question_id", "created_at", "id"],
    "question_review_notes": ["question_id", "created_at", "id"],
}


def upgrade():
    op.add_column("vaccine_contents", sa.Column("push_pending_at", sa.DateTime(timezone=True)))
    op.create_index("ix_pending_push", "vaccine_contents", ["push_pending_at"],
                    postgresql_where=sa.text("push_pending_at IS NOT NULL"))
    for table, columns in indexes.items():
        op.create_index("ix_latest_" + table, table, columns)


def downgrade():
    for table in indexes:
        op.drop_index("ix_latest_" + table, table_name=table)
    op.drop_index("ix_pending_push", table_name="vaccine_contents")
    op.drop_column("vaccine_contents", "push_pending_at")
