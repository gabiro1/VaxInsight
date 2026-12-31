"""Count consented visits and cover list filters, ordering and substring search."""
from alembic import op
import sqlalchemy as sa

revision = "w6x7y8z9a0b1"
down_revision = "v5w6x7y8z9a0"
branch_labels = depends_on = None

LOOKUPS = {
    "users": ["created_at id", "updated_at id", "last_login_at id", "status id", "role id"],
    "account_invitations": ["created_at id", "expires_at id", "email id"],
    "faqs": ["locale kind state", "locale state"],
    "narratives": ["submitted_at id", "status submitted_at id"],
    "narrative_assignments": ["updated_at id", "reviewer_id status updated_at id"],
    "narrative_reviews": ["reviewer_id reviewed_at id", "reviewed_at id", "narrative_id reviewed_at id"],
    "vaccine_questions": ["mode status created_at id", "asked_by_user_id created_at id"],
    "notification_devices": ["user_id created_at"],
    "vaccine_contents": ["status language published_at created_at id", "updated_at created_at id"],
    "guest_subscriptions": ["verified expires"],
}


def indexes():
    for table, groups in LOOKUPS.items():
        for group in groups:
            yield "ix_" + table + "_" + group.replace(" ", "_"), table, group.split()


def upgrade():
    op.create_table("daily_public_visits", sa.Column("day", sa.Date(), primary_key=True),
                    sa.Column("visits", sa.BigInteger(), nullable=False))
    for name, table, columns in indexes():
        op.create_index(name, table, columns)
    if op.get_bind().dialect.name == "postgresql":
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
        for table in ("users", "account_invitations"):
            op.create_index("ix_" + table + "_email_trgm", table, ["email"],
                            postgresql_using="gin", postgresql_ops={"email": "gin_trgm_ops"})


def downgrade():
    if op.get_bind().dialect.name == "postgresql":
        for table in ("users", "account_invitations"):
            op.drop_index("ix_" + table + "_email_trgm", table_name=table)
    for name, table, _ in indexes():
        op.drop_index(name, table_name=table)
    op.drop_table("daily_public_visits")
