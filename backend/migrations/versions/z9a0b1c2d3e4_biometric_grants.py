"""Allow one biometric return after a device signs out."""

import sqlalchemy as sa
from alembic import op

revision = "z9a0b1c2d3e4"
down_revision = "y8z9a0b1c2d3"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("refresh_sessions", sa.Column("biometric_grant_hash", sa.String(64)))
    op.create_unique_constraint("uq_refresh_sessions_biometric_grant", "refresh_sessions", ["biometric_grant_hash"])


def downgrade():
    op.drop_constraint("uq_refresh_sessions_biometric_grant", "refresh_sessions", type_="unique")
    op.drop_column("refresh_sessions", "biometric_grant_hash")
