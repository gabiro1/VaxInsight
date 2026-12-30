"""Add feedback."""
from alembic import op

revision = "fb927c21e312"
down_revision = "d5e6f7a8b9c0"


def upgrade():
    op.execute("""
    CREATE TABLE ideas (
        id uuid PRIMARY KEY, author uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title varchar(90) NOT NULL, description varchar(600) NOT NULL, category text NOT NULL,
        status text NOT NULL DEFAULT 'pending', created timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE idea_votes (
        idea uuid REFERENCES ideas(id) ON DELETE CASCADE,
        voter uuid REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(idea, voter)
    )
""")


def downgrade():
    op.execute("""DROP TABLE idea_votes; DROP TABLE ideas""")
