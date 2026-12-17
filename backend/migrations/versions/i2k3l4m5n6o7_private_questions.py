"""Persist private human questions separately from legacy analysis and publishing."""
from alembic import op
import sqlalchemy as sa

revision = "i2k3l4m5n6o7"
down_revision = "h1j2k3l4m5n6"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("vaccine_questions", sa.Column("mode", sa.String(24), nullable=False, server_default="legacy"))
    op.add_column("vaccine_questions", sa.Column("private_answer", sa.Text(), nullable=True))


def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM vaccine_questions WHERE mode <> 'legacy' LIMIT 1")).first():
        raise RuntimeError("Private questions require the private schema. Downgrade would remove their protections.")
    op.drop_column("vaccine_questions", "private_answer")
    op.drop_column("vaccine_questions", "mode")
