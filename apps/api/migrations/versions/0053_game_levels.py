"""game_levels: a parent or a therapist can move the level of an area's games by hand, and the games of the coming days
follow the child's levels (B239)

A server from before this change works with the new columns: it leaves them empty. Only `plans.goals_by_therapist` is
filled for the plans that exist: those of a child for whom a therapist answered T7 (the goals) keep to their goals.

Revision ID: 0053
Revises: 0052
Create Date: 2026-12-28 13:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0053"
down_revision: str | Sequence[str] | None = "0052"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("skill_levels", sa.Column("aim", sa.Float(), nullable=True))
    op.add_column("skill_levels", sa.Column("aim_from", sa.Integer(), nullable=True))
    op.add_column(
        "skill_levels",
        sa.Column(
            "aim_by",
            sa.Enum("parent", "therapist", name="levelsetter", native_enum=False, create_constraint=True, length=16),
            nullable=True,
        ),
    )
    op.add_column("plans", sa.Column("goals_by_therapist", sa.Boolean(), nullable=True))
    op.execute(
        "update plans set goals_by_therapist = true where child_id in "
        "(select child_id from therapist_answers where question_id = 'T7')"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("plans", "goals_by_therapist")
    op.drop_column("skill_levels", "aim_by")
    op.drop_column("skill_levels", "aim_from")
    op.drop_column("skill_levels", "aim")
