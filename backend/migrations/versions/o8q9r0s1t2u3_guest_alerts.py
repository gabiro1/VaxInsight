"""Optional guest subscriptions and pending generic availability alerts."""
import sqlalchemy as sa
from alembic import op

revision = "o8q9r0s1t2u3"
down_revision = "n7p8q9r0s1t2"
branch_labels = depends_on = None


def upgrade():
    op.create_table("guest_subscriptions",
        sa.Column("id",sa.Uuid(),primary_key=True),
        sa.Column("question_id",sa.Uuid(),sa.ForeignKey("vaccine_questions.id",ondelete="CASCADE"),unique=True),
        sa.Column("narrative_id",sa.Uuid(),sa.ForeignKey("narratives.id",ondelete="CASCADE"),unique=True),
        sa.Column("address",sa.String(254),nullable=False),sa.Column("language",sa.String(2),nullable=False),
        sa.Column("challenge_hash",sa.String(64)),sa.Column("expires",sa.Integer(),nullable=False),
        sa.Column("verified",sa.Boolean(),nullable=False),
        sa.CheckConstraint("(question_id IS NULL) <> (narrative_id IS NULL)",name="ck_guest_subscription_target"))
    op.create_table("guest_alert_events",
        sa.Column("subscription_id",sa.Uuid(),sa.ForeignKey("guest_subscriptions.id",ondelete="CASCADE"),primary_key=True),
        sa.Column("version",sa.Integer(),primary_key=True),sa.Column("attempts",sa.Integer(),nullable=False),
        sa.Column("due",sa.Integer(),nullable=False))
    op.create_index("ix_guest_alert_events_due","guest_alert_events",["due"])


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM guest_subscriptions LIMIT 1")).first():
        raise RuntimeError("Remove guest subscriptions under the approved retention policy before downgrade")
    op.drop_table("guest_alert_events")
    op.drop_table("guest_subscriptions")
