"""Permit French assistant questions."""
import sqlalchemy as sa
from alembic import op

revision = "q0s1t2u3v4w5"
down_revision = "p9r0s1t2u3v4"
branch_labels = depends_on = None

def languages(condition):
    with op.batch_alter_table("vaccine_questions") as batch:
        batch.drop_constraint("ck_vaccine_questions_language", type_="check")
        batch.create_check_constraint("ck_vaccine_questions_language", condition)

def upgrade():
    languages("language IN ('rw', 'en', 'fr')")

def downgrade():
    if op.get_bind().execute(sa.text("SELECT 1 FROM vaccine_questions WHERE language='fr' LIMIT 1")).first():
        raise RuntimeError("Downgrade would invalidate French questions")
    languages("language IN ('rw', 'en')")
