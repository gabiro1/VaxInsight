"""Private reports concerning one published article revision."""
import sqlalchemy as sa
from alembic import op

revision = "n7p8q9r0s1t2"
down_revision = "m6o7p8q9r0s1"
branch_labels = depends_on = None


def upgrade():
    op.create_table("article_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("article_id", sa.Uuid(), sa.ForeignKey("vaccine_contents.id"), nullable=False),
        sa.Column("article_version", sa.Integer(), nullable=False),
        sa.Column("reporter_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("category", sa.String(24), nullable=False),
        sa.Column("note", sa.String(500)),
        sa.Column("state", sa.String(12), nullable=False),
        sa.UniqueConstraint("article_id", "article_version", "reporter_id", name="uq_article_report_reader"))
    op.create_index("ix_article_reports_state", "article_reports", ["state"])


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM article_reports LIMIT 1")).first():
        raise RuntimeError("Downgrade would discard moderation records")
    op.drop_table("article_reports")
