"""removed_slots: a clinic's removed time stays for its cancelled bookings (B192)

Deleting the row took the cancelled bookings of that time with it (bookings.slot_id, ON DELETE CASCADE), so a visit
disappeared from the family's list. No data changes, and a server from before this change works with the new column.
After a step back to that older server, the times removed until then show as free again.

Revision ID: 0051
Revises: 0050
Create Date: 2026-12-22 15:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0051"
down_revision: str | Sequence[str] | None = "0050"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("slots", sa.Column("removed_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("slots", "removed_at")
