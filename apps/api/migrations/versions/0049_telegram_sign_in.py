"""telegram_sign_in: log in with Telegram (B168)

Revision ID: 0049
Revises: 0048
Create Date: 2026-12-11 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0049"
down_revision: str | Sequence[str] | None = "0048"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("users", sa.Column("telegram_id", sa.BigInteger(), nullable=True))
    op.add_column("users", sa.Column("telegram_username", sa.String(length=64), nullable=True))
    op.create_unique_constraint(op.f("uq_users_telegram_id"), "users", ["telegram_id"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(op.f("uq_users_telegram_id"), "users", type_="unique")
    op.drop_column("users", "telegram_username")
    op.drop_column("users", "telegram_id")
