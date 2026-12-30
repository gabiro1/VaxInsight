"""Add lifecycle."""
from alembic import op

revision = "cd48fe52b391"
down_revision = "fb927c21e312"


def upgrade():
    op.execute("""
    CREATE TABLE lifecycle (
        user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        enabled boolean NOT NULL, last_active timestamptz NOT NULL DEFAULT now(),
        welcome_pending boolean NOT NULL DEFAULT false,
        reminded boolean NOT NULL DEFAULT false
    )
""")


def downgrade():
    op.execute("""DROP TABLE lifecycle""")
