"""Record explicit closure of a specific private approval."""
import sqlalchemy as sa
from alembic import op

revision = "k4m5n6o7p8q9"
down_revision = "j3l4m5n6o7p8"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("fact_check_resolutions",
        sa.Column("narrative_id", sa.Uuid(), primary_key=True),
        sa.Column("approval_version", sa.Integer(), primary_key=True),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["narrative_id","approval_version"],
            ["fact_check_revisions.narrative_id","fact_check_revisions.version"], ondelete="CASCADE"))


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM fact_check_resolutions LIMIT 1")).first():
        raise RuntimeError("Downgrade would discard resolution history")
    op.drop_table("fact_check_resolutions")
