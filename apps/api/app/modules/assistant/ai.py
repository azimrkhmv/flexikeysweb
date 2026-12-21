"""The AI behind the assistant (A9.2): one setting picks OpenRouter (any model through one key) or a pretend AI
that answers with a fixed sentence, for tests and for computers without the key. AI never builds the plan; it only
answers from what it is given (spec §13)."""

import asyncio
import json
import logging
import urllib.request
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import Lang
from app.modules.assistant import repository

log = logging.getLogger("app.ai")
OPENROUTER = "https://openrouter.ai/api/v1/chat/completions"
LANG_NAME = {  # the language of an answer, as the AI is told it
    Lang.uz: "Uzbek (Latin script)",
    Lang.ru: "Russian",
    Lang.en: "English",
}


@dataclass
class AiReply:
    text: str
    model: str
    input_tokens: int
    output_tokens: int
    cost_usd: Decimal


class Ai(Protocol):
    async def chat(self, messages: list[dict[str, str]]) -> AiReply: ...


@dataclass
class FakeAi:
    """Answers with a fixed sentence and keeps what it was sent, so a test can read every request."""

    sent: list[list[dict[str, str]]] = field(default_factory=list)
    answer: str = "This is a pretend answer. The real assistant is not connected here."
    replies: list[str] = field(default_factory=list)  # given first, one per call, before `answer`

    async def chat(self, messages: list[dict[str, str]]) -> AiReply:
        self.sent.append(messages)
        return AiReply(self.replies.pop(0) if self.replies else self.answer, "fake", 0, 0, Decimal(0))


@dataclass
class OpenRouterAi:
    timeout: int = 60  # seconds for one call; the plan worker waits 30 (B169)

    async def chat(self, messages: list[dict[str, str]]) -> AiReply:
        body = {"model": settings.ai_model, "messages": messages, "max_tokens": 600, "usage": {"include": True}}
        request = urllib.request.Request(
            OPENROUTER,
            data=json.dumps(body).encode(),
            headers={"Authorization": f"Bearer {settings.openrouter_api_key}", "Content-Type": "application/json"},
        )
        try:
            # ponytail: the standard library in a thread; an async HTTP client when many people chat at once.
            raw = await asyncio.to_thread(lambda: urllib.request.urlopen(request, timeout=self.timeout).read())  # noqa: S310
            data = json.loads(raw)
            usage = data.get("usage") or {}
            return AiReply(
                text=data["choices"][0]["message"]["content"].strip(),
                model=data.get("model", settings.ai_model),
                input_tokens=int(usage.get("prompt_tokens", 0)),
                output_tokens=int(usage.get("completion_tokens", 0)),
                cost_usd=Decimal(str(usage.get("cost", 0))),
            )
        except Exception as e:  # the network, the provider or an odd answer: the parent can try again
            log.warning("AI call failed: %s", type(e).__name__)
            raise AppError(503, "ai_unavailable") from None


async def over_budget(db: AsyncSession) -> bool:
    """A9.6: this month's AI spending (UTC month) reached AI_MONTHLY_LIMIT_USD."""
    month = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return await repository.spent_since(db, month) >= Decimal(str(settings.ai_monthly_limit_usd))


def make_ai(timeout: int = 60) -> Ai:
    return OpenRouterAi(timeout) if settings.ai_provider == "openrouter" else FakeAi()


def get_ai() -> Ai:
    """FastAPI dependency."""
    return make_ai()
