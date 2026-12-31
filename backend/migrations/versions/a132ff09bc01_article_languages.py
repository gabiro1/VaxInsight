"""Support French and unique article editions."""
from alembic import op
import sqlalchemy as sa

revision = "a132ff09bc01"
down_revision = "cd48fe52b391"


def languages(values):
    name = "ck_vaccine_contents_language"
    op.drop_constraint(name, "vaccine_contents", type_="check")
    op.create_check_constraint(name, "vaccine_contents", f"language IN ({values})")


def upgrade():
    languages("'rw', 'en', 'fr'")
    op.create_index("uq_article_edition", "vaccine_contents", ["category", "language", "version"],
                    unique=True, postgresql_where=sa.text("category LIKE 'article/%'"))


def downgrade():
    languages("'rw', 'en'")
    op.drop_index("uq_article_edition", table_name="vaccine_contents")

