"""Add private fact-check revisions."""
from alembic import op
import sqlalchemy as sa

revision = "h1j2k3l4m5n6"
down_revision = "g1h2i3j4k5l6"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "fact_check_revisions",
        sa.Column("narrative_id", sa.Uuid(), sa.ForeignKey("narratives.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("version", sa.Integer(), primary_key=True),
        sa.Column("narrative_version", sa.Integer(), nullable=False),
        sa.Column("state", sa.String(12), nullable=False),
        sa.Column("chw_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("expert_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("response", sa.Text(), nullable=False),
        sa.Column("sources", sa.JSON(), nullable=False),
        sa.Column("internal_reason", sa.Text()),
        sa.CheckConstraint("state IN ('draft','submitted','returned','rejected','approved')", name="ck_fact_check_state"),
        sa.CheckConstraint("version > 0 AND narrative_version > 0", name="ck_fact_check_versions"),
        sa.CheckConstraint("chw_id <> expert_id", name="ck_fact_check_distinct_roles"),
    )


def downgrade():
    op.drop_table("fact_check_revisions")
