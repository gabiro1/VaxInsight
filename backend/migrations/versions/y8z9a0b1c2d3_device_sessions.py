"""Store coarse session metadata, never raw user agents or IPs."""

import sqlalchemy as sa
from alembic import op

revision = "y8z9a0b1c2d3"
down_revision = "x7y8z9a0b1c2"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("notification_devices", sa.Column("session_family_id", sa.Uuid()))
    for name in ("device_type", "operating_system", "client_name"):
        op.add_column("refresh_sessions", sa.Column(name, sa.String(32)))
    op.create_index(
        "ix_refresh_sessions_active_family",
        "refresh_sessions",
        ["user_id", "family_id"],
        postgresql_where=sa.text("revoked_at IS NULL"),
    )


def downgrade():
    op.drop_column("notification_devices", "session_family_id")
    op.drop_index("ix_refresh_sessions_active_family", table_name="refresh_sessions")
    for name in ("device_type", "operating_system", "client_name"):
        op.drop_column("refresh_sessions", name)
