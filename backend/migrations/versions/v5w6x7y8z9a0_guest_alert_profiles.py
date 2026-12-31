"""Allow one verified guest device to receive alerts for new submissions."""
from alembic import op
import sqlalchemy as sa

revision = "v5w6x7y8z9a0"
down_revision = "u4v5w6x7y8z9"
branch_labels = depends_on = None


def upgrade():
    op.create_table("guest_alert_profiles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("address", sa.String(254), nullable=False),
        sa.Column("language", sa.String(2), nullable=False),
        sa.Column("challenge_hash", sa.String(64)),
        sa.Column("expires", sa.BigInteger(), nullable=False))
    with op.batch_alter_table("guest_subscriptions") as batch:
        batch.add_column(sa.Column("profile_id", sa.Uuid(), nullable=True))
        batch.create_foreign_key("fk_guest_alert_profile", "guest_alert_profiles",
                                 ["profile_id"], ["id"], ondelete="CASCADE")
        batch.create_index("ix_guest_subscriptions_profile_id", ["profile_id"])


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM guest_alert_profiles LIMIT 1")).first():
        raise RuntimeError("Active guest notification profiles exist")
    with op.batch_alter_table("guest_subscriptions") as batch:
        batch.drop_index("ix_guest_subscriptions_profile_id")
        batch.drop_constraint("fk_guest_alert_profile", type_="foreignkey")
        batch.drop_column("profile_id")
    op.drop_table("guest_alert_profiles")
