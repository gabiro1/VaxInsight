"""Locale-specific editorial FAQ drafts and approved snapshots; no seed content."""
import sqlalchemy as sa
from alembic import op

revision = "p9r0s1t2u3v4"
down_revision = "o8q9r0s1t2u3"
branch_labels = depends_on = None


def upgrade():
    op.create_table("faqs",sa.Column("id",sa.Uuid(),primary_key=True),
        sa.Column("locale",sa.String(2),nullable=False),sa.Column("kind",sa.String(8),nullable=False),
        sa.Column("version",sa.Integer(),nullable=False),sa.Column("state",sa.String(12),nullable=False),
        sa.Column("draft",sa.JSON(),nullable=False),sa.Column("published",sa.JSON(none_as_null=True)))


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM faqs LIMIT 1")).first():
        raise RuntimeError("Downgrade would discard editorial FAQ records")
    op.drop_table("faqs")
