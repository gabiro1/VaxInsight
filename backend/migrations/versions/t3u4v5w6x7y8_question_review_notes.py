"""Store internal Health Expert notes for AI question review."""

import sqlalchemy as sa
from alembic import op


revision = "t3u4v5w6x7y8"
down_revision = "s2u3v4w5"
branch_labels = depends_on = None


def upgrade():
    op.create_table(
        "question_review_notes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("question_id", sa.Uuid(), nullable=False),
        sa.Column("reviewer_user_id", sa.Uuid(), nullable=True),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "length(note) BETWEEN 1 AND 10000 AND length(trim(note)) > 0",
            name="ck_question_review_notes_note_valid",
        ),
        sa.ForeignKeyConstraint(
            ["question_id"],
            ["vaccine_questions.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["reviewer_user_id"],
            ["users.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_question_review_notes_question_created_at",
        "question_review_notes",
        ["question_id", "created_at"],
    )
    op.create_index(
        "ix_question_review_notes_reviewer_user_id",
        "question_review_notes",
        ["reviewer_user_id"],
    )


def downgrade():
    op.drop_index("ix_question_review_notes_reviewer_user_id", table_name="question_review_notes")
    op.drop_index("ix_question_review_notes_question_created_at", table_name="question_review_notes")
    op.drop_table("question_review_notes")
