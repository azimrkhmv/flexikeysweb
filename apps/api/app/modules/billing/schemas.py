"""What the plan addresses send."""

from datetime import datetime
from typing import Literal

from app.core.schemas import ApiModel


class PlanStatus(ApiModel):
    plan: Literal["free", "pro"]
    trial: bool  # Pro because of the trial
    trial_used: bool  # the family has had its trial (it is once per family)
    trial_ends_at: datetime | None
    paid_until: datetime | None
