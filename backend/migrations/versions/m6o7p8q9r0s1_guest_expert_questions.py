"""Account-free private question lookup. Existing records retain their mode."""
import sqlalchemy as sa
from alembic import op

revision = "m6o7p8q9r0s1"
down_revision = "l5n6o7p8q9r0"
branch_labels = depends_on = None


def upgrade():
    op.add_column("vaccine_questions", sa.Column("guest_tracking_hash", sa.String(64)))


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM vaccine_questions WHERE mode = 'private_guest' OR guest_tracking_hash IS NOT NULL LIMIT 1")).first():
        raise RuntimeError("Downgrade would remove access to private guest questions")
    op.drop_column("vaccine_questions", "guest_tracking_hash")
