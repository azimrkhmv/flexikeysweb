"""What the admin console's addresses take and return."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.auth.schemas import UserOut


class AdminUser(UserOut):
    name: str | None
    created_at: datetime


class Health(ApiModel):
    database: bool
    redis: bool


class Overview(ApiModel):
    users: int
    children: int
    paying: int  # families with paid Pro now (a trial does not count)
    sessions_week: int  # game sittings in the last 7 days
    ai_questions_by_role: dict[str, int]  # AI calls since the start, by the asker's role
    ai_questions_by_day: dict[str, int]  # YYYY-MM-DD for the last 14 days
    health: Health


class AuditOut(ApiModel):
    id: uuid.UUID
    actor_id: uuid.UUID | None
    action: str
    target_id: uuid.UUID | None
    data: dict[str, Any]
    created_at: datetime


class FlagOut(ApiModel):
    key: str
    enabled: bool
    description: str


class FlagChange(ApiModel):
    key: str
    enabled: bool


class FeedbackIn(ApiModel):
    text: str = Field(min_length=1, max_length=2000)
    page: str = Field(default="", max_length=200)


class FeedbackOut(ApiModel):
    id: uuid.UUID
    email: str | None  # who sent it (B124); None once the account is deleted
    phone: str | None
    name: str | None
    page: str
    text: str
    created_at: datetime
