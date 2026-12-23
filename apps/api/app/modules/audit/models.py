"""The audit log: who changed what, and when. Rows are only ever added, never changed or deleted by the app."""

import uuid
from typing import Any

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdTimeMixin


class AuditEntry(IdTimeMixin, Base):
    __tablename__ = "audit_log"

    # Who did it; empty for the server itself (for example the create-admin command).
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    action: Mapped[str] = mapped_column(String(64))  # for example "user.role_changed"
    target_id: Mapped[uuid.UUID | None] = mapped_column(index=True)
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    request_id: Mapped[str | None] = mapped_column(String(64))  # find the matching log lines
