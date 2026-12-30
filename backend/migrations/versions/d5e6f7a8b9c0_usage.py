"""Add usage."""
from alembic import op

revision = "d5e6f7a8b9c0"
down_revision = "c4d5e6f7a8b9"


def upgrade():
    op.execute("""CREATE TABLE usage_counts (day date, event text, total bigint NOT NULL, PRIMARY KEY(day,event))""")


def downgrade():
    op.execute("""DROP TABLE usage_counts""")
