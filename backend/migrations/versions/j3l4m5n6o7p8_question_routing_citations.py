"""Store private question routing and expert citations without backfilling old records."""
from alembic import op
import sqlalchemy as sa

revision = "j3l4m5n6o7p8"
down_revision = "i2k3l4m5n6o7"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("vaccine_questions", sa.Column("routing_category", sa.String(24)))
    op.add_column("vaccine_questions", sa.Column("routing_rule_version", sa.Integer()))
    op.add_column("vaccine_questions", sa.Column("private_citations", sa.JSON(none_as_null=True)))


def downgrade():
    present = op.get_bind().execute(sa.text("""
        SELECT 1 FROM vaccine_questions WHERE routing_category IS NOT NULL
        OR routing_rule_version IS NOT NULL OR private_citations IS NOT NULL LIMIT 1
    """)).first()
    if present:
        raise RuntimeError("Downgrade would discard private citations or routing data")
    for name in ("private_citations", "routing_rule_version", "routing_category"):
        op.drop_column("vaccine_questions", name)
