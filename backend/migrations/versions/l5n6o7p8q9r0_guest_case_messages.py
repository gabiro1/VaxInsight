"""Private guest messages. No backfill."""
import sqlalchemy as sa
from alembic import op

revision = "l5n6o7p8q9r0"
down_revision = "k4m5n6o7p8q9"
branch_labels = depends_on = None


def upgrade():
    op.create_table("guest_case_messages",
        sa.Column("narrative_id", sa.Uuid(), sa.ForeignKey("narratives.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("sequence", sa.Integer(), primary_key=True),
        sa.Column("narrative_version", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("assignment_id", sa.Uuid(), sa.ForeignKey("narrative_assignments.id")),
        sa.Column("expert_id", sa.Uuid(), sa.ForeignKey("users.id")))


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM guest_case_messages LIMIT 1")).first():
        raise RuntimeError("Downgrade would discard private guest messages")
    op.drop_table("guest_case_messages")
