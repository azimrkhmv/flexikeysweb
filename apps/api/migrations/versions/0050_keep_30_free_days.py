"""keep the 30 free days that were promised (B216)

Until this change the website promised every new family that the first 30 days are free. From now on they are the first
14 days of Pro. A family whose owner finished sign-up (users.consent_at) less than 30 days ago keeps the old promise:
Pro until 30 days after that sign-up (Bekzod, 22 Dec 2026).

The free days are 14 days from family_plans.trial_started_at (TRIAL in app/modules/billing/service.py), so the start is
set to 16 days after the sign-up, and they end on day 30. The start may lie in the future; only its end is ever read.
A later start stays, paid_until is not touched, and a second run finds nothing to change.

Revision ID: 0050
Revises: 0049
Create Date: 2026-12-22 12:00:00.000000

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0050"
down_revision: str | Sequence[str] | None = "0049"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Change data only."""
    op.execute("""
        INSERT INTO family_plans (family_id, trial_started_at, created_at, updated_at)
        SELECT m.family_id, u.consent_at + interval '16 days', now(), now()
        FROM users u
        JOIN family_members m ON m.user_id = u.id AND m.role = 'owner'
        WHERE u.role = 'parent' AND u.consent_at > now() - interval '30 days'
        ON CONFLICT (family_id) DO UPDATE
        SET trial_started_at = excluded.trial_started_at, updated_at = now()
        WHERE family_plans.trial_started_at IS NULL OR family_plans.trial_started_at < excluded.trial_started_at
    """)


def downgrade() -> None:
    """Nothing: the start that a row had before is not kept anywhere, and the version before works with these rows."""
