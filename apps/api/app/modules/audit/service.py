"""Adding an entry to the audit log."""

import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import request_id
from app.modules.audit.models import AuditEntry


def record(db: AsyncSession, actor_id: uuid.UUID | None, action: str, target_id: uuid.UUID | None, **data: Any) -> None:
    """Add an entry in the same transaction as the change, so there is never a change without its entry."""
    rid = request_id.get()
    db.add(
        AuditEntry(
            actor_id=actor_id, action=action, target_id=target_id, data=data, request_id=None if rid == "-" else rid
        )
    )
