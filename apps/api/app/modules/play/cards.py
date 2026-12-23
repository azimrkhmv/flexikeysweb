"""My Voice cards the parent made (spec §11 AAC, Q2): a label, an emoji or the parent's own photo, and their recorded
voice. On the server, so the cards are the same on every device of the family. The files go straight to storage.
A recorded voice needs the voice_recording consent (G8); taking it back deletes the recordings (play.models)."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.errors import AppError
from app.modules.accounts.models import User
from app.modules.children.consents import require_consent
from app.modules.children.models import ConsentKind
from app.modules.children.service import get_visible_child
from app.modules.play import repository
from app.modules.play.models import VoiceCard
from app.modules.play.schemas import CardChange, CardIn, CardOut, CardUpload, UploadKind

MAX_CARDS = 200


def _out(c: VoiceCard) -> CardOut:
    """The files are private, so the answer has links that work for a while."""

    def url(key: str | None) -> str | None:
        return storage.download_url(key, storage.OFFLINE_TTL) if key else None

    return CardOut(
        id=c.id,
        category=c.category,
        label=c.label,
        emoji=c.emoji,
        photo_url=url(c.photo_key),
        audio_url=url(c.audio_key),
        created_at=c.created_at,
    )


def _check_file(child_id: uuid.UUID, key: str | None) -> None:
    """Only this child's own uploaded files."""
    if key is not None and not (key.startswith(f"children/{child_id}/voice/") and storage.exists(key)):
        raise AppError(422, "unknown_file")  # product rule 6


async def _card(db: AsyncSession, child_id: uuid.UUID, card_id: uuid.UUID) -> VoiceCard:
    """A card of another child answers as if it did not exist."""
    card = await db.get(VoiceCard, card_id)
    if card is None or card.child_id != child_id:  # product rule 6
        raise AppError(404, "not_found")
    return card


async def upload_link(db: AsyncSession, user: User, child_id: uuid.UUID, body: UploadKind) -> CardUpload:
    """The consent comes before the recording, so that no voice is stored without it."""
    await get_visible_child(db, user, child_id)
    if body.kind == "audio":
        await require_consent(db, child_id, ConsentKind.voice_recording)
    key = f"children/{child_id}/voice/{body.kind}-{uuid.uuid4()}"
    return CardUpload(storage_key=key, upload_url=storage.upload_url(key))


async def list_cards(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[CardOut]:
    """Every card of the child, so that a new device shows the same ones."""
    await get_visible_child(db, user, child_id)
    return [_out(c) for c in await repository.cards_of(db, child_id)]


async def add_card(db: AsyncSession, user: User, child_id: uuid.UUID, body: CardIn) -> CardOut:
    """The files are already uploaded; the card only names them."""
    await get_visible_child(db, user, child_id)
    if await repository.card_count(db, child_id) >= MAX_CARDS:
        raise AppError(409, "too_many_cards")
    if body.audio_key:
        await require_consent(db, child_id, ConsentKind.voice_recording)
    _check_file(child_id, body.photo_key)
    _check_file(child_id, body.audio_key)
    card = VoiceCard(child_id=child_id, made_by=user.id, **body.model_dump())
    db.add(card)
    await db.commit()
    await db.refresh(card)
    return _out(card)


async def change_card(
    db: AsyncSession, user: User, child_id: uuid.UUID, card_id: uuid.UUID, body: CardChange
) -> CardOut:
    """A field that was not sent stays; a photo or recording sent as null is taken off the card."""
    await get_visible_child(db, user, child_id)
    card = await _card(db, child_id, card_id)
    change = body.model_dump(exclude_unset=True)
    if change.get("audio_key"):
        await require_consent(db, child_id, ConsentKind.voice_recording)
    files = [f for f in ("photo_key", "audio_key") if f in change]
    for field in files:
        _check_file(child_id, change[field])
    old = [key for f in files if (key := getattr(card, f)) and key != change[f]]
    for k, v in change.items():
        setattr(card, k, v)
    await db.commit()
    await db.refresh(card)
    for key in old:  # only now: a change that failed must leave the card its files (B207)
        storage.remove(key)
    return _out(card)


async def delete_card(db: AsyncSession, user: User, child_id: uuid.UUID, card_id: uuid.UUID) -> None:
    """The files go first, so that none stays in storage without a card."""
    await get_visible_child(db, user, child_id)
    card = await _card(db, child_id, card_id)
    for key in (card.photo_key, card.audio_key):
        if key:
            storage.remove(key)
    await db.delete(card)
    await db.commit()
