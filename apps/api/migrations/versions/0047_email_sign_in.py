"""email_sign_in: people sign in with their email (B124); phone becomes optional

Revision ID: 0047
Revises: 0046
Create Date: 2026-11-28 18:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0047"
down_revision: str | Sequence[str] | None = "0046"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("users", sa.Column("email", sa.String(length=254), nullable=True))
    op.create_unique_constraint(op.f("uq_users_email"), "users", ["email"])
    op.alter_column("users", "phone", existing_type=sa.String(length=16), nullable=True)

    op.add_column("helper_invites", sa.Column("email", sa.String(length=254), nullable=True))
    op.create_index(op.f("ix_helper_invites_email"), "helper_invites", ["email"], unique=False)
    op.alter_column("helper_invites", "phone", existing_type=sa.String(length=16), nullable=True)

    op.add_column("care_links", sa.Column("email", sa.String(length=254), nullable=True))
    op.create_index(op.f("ix_care_links_email"), "care_links", ["email"], unique=False)


def downgrade() -> None:
    """Downgrade schema. Accounts and invites that only have an email are deleted: the old schema needs a phone."""
    op.drop_index(op.f("ix_care_links_email"), table_name="care_links")
    op.drop_column("care_links", "email")

    op.execute("DELETE FROM helper_invites WHERE phone IS NULL")
    op.alter_column("helper_invites", "phone", existing_type=sa.String(length=16), nullable=False)
    op.drop_index(op.f("ix_helper_invites_email"), table_name="helper_invites")
    op.drop_column("helper_invites", "email")

    op.execute("DELETE FROM users WHERE phone IS NULL")
    op.alter_column("users", "phone", existing_type=sa.String(length=16), nullable=False)
    op.drop_constraint(op.f("uq_users_email"), "users", type_="unique")
    op.drop_column("users", "email")
