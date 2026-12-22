"""Link standalone notes to immutable AI answers. Older notes stay unlinked."""

from alembic import op
import sqlalchemy as sa

revision = "u4v5w6x7y8z9"
down_revision = "t3u4v5w6x7y8"
branch_labels = depends_on = None


def upgrade():
    op.add_column(
        "question_analyses", sa.Column("guest_receipt", sa.Uuid(), nullable=True)
    )
    op.create_index(
        "ix_guest_receipt", "question_analyses", ["guest_receipt"], unique=True
    )
    with op.batch_alter_table("question_review_notes") as batch:
        batch.add_column(sa.Column("analysis_id", sa.Uuid(), nullable=True))
        batch.create_foreign_key(
            "fk_note_analysis",
            "question_analyses",
            ["analysis_id"],
            ["id"],
            ondelete="CASCADE",
        )
        batch.create_index("ix_note_analysis", ["analysis_id"])


def downgrade():
    op.drop_index("ix_guest_receipt", table_name="question_analyses")
    op.drop_column("question_analyses", "guest_receipt")
    with op.batch_alter_table("question_review_notes") as batch:
        batch.drop_index("ix_note_analysis")
        batch.drop_constraint("fk_note_analysis", type_="foreignkey")
        batch.drop_column("analysis_id")
