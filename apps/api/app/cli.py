"""Server commands.

    uv run python -m app.cli create-admin +998901234567    the first admin (cannot be made on the website)
    uv run python -m app.cli reset-second-step +998…       a new authenticator secret for an admin (A13.1)
    uv run python -m app.cli check-health-key              can this key read every stored health answer?
    uv run python -m app.cli load-exercises                the exercise library from app/content/exercises.json
    uv run python -m app.cli load-daily-questions          the daily question list from app/content/daily.json
    uv run python -m app.cli load-kits                     the Home Kit boxes from app/content/kits.json
    uv run python -m app.cli load-placeholder-videos       test servers only: a placeholder for every missing video
    uv run python -m app.cli add-video bridge ru file.mp4 [seconds]   a finished video; it waits for physio review
    uv run python -m app.cli add-poster bridge ru picture.jpg   a picture from that video, for its card

In Docker: `docker compose exec api python -m app.cli ...`
"""

import asyncio
import sys
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json, encrypt_json
from app.core.db import SessionLocal, engine
from app.core.errors import AppError
from app.modules.accounts.admin import create_staff
from app.modules.accounts.models import Role, User
from app.modules.auth import totp
from app.modules.auth.service import normalize_email, normalize_phone
from app.modules.intake.models import IntakeAnswer
from app.modules.kits.service import load_kits
from app.modules.today.service import load_daily_questions
from app.modules.videos.models import VideoLang
from app.modules.videos.service import add_poster_file, add_video_file, load_exercises, load_placeholders


async def create_admin(who: str) -> None:
    """`who`: the admin's email (B124), or a phone number for the older phone sign-in."""
    async with SessionLocal() as db:
        try:
            user = await create_staff(db, who, Role.admin)
        except AppError as e:
            sys.exit(f"Not created: {e.code}")
        secret = await set_second_step(db, user)
        label = user.email or user.phone or ""
        print(f"Admin created: {label}. Sign in on the website with it.")
        print_second_step(label, secret)
    await engine.dispose()


async def set_second_step(db: AsyncSession, user: User) -> str:
    """A new authenticator secret (encrypted in the database); the old one stops working."""
    secret = totp.new_secret()
    user.totp_secret, user.totp_last_step = encrypt_json(secret), None
    await db.commit()
    return secret


def print_second_step(label: str, secret: str) -> None:
    # Shown only here, on the server's console: add it to the admin's authenticator app now.
    print(f"Second sign-in step: add this key to an authenticator app: {secret}")
    print(f"  or open: {totp.uri(secret, label)}")


async def reset_second_step(who: str) -> None:
    async with SessionLocal() as db:
        same = User.email == normalize_email(who) if "@" in who else User.phone == normalize_phone(who)
        user = await db.scalar(select(User).where(same, User.role == Role.admin))
        if user is None:
            sys.exit("No admin with this email or number.")
        print_second_step(user.email or user.phone or "", await set_second_step(db, user))
    await engine.dispose()


async def check_health_key() -> None:
    """The restore test (docs/health-key.md): every encrypted health answer must decrypt with HEALTH_KEYS."""
    async with SessionLocal() as db:
        secrets = list(await db.scalars(select(IntakeAnswer.secret).where(IntakeAnswer.secret.is_not(None))))
    await engine.dispose()
    failed = 0
    for token in secrets:
        try:
            decrypt_json(str(token))
        except RuntimeError:
            failed += 1
    print(f"{len(secrets) - failed} of {len(secrets)} health answers readable with this key.")
    if not secrets:
        sys.exit("FAILED: this database has no health answers, so there is nothing to test.")
    if failed:
        sys.exit("FAILED: this key cannot read them. Use the backed-up key (docs/health-key.md).")


async def load_library() -> None:
    async with SessionLocal() as db:
        print(f"{await load_exercises(db)} exercises loaded.")
    await engine.dispose()


async def load_daily() -> None:
    async with SessionLocal() as db:
        print(f"{await load_daily_questions(db)} daily questions loaded.")
    await engine.dispose()


async def load_kit_list() -> None:
    async with SessionLocal() as db:
        print(f"{await load_kits(db)} Home Kit boxes loaded.")
    await engine.dispose()


async def placeholder_videos() -> None:
    async with SessionLocal() as db:
        try:
            print(f"{await load_placeholders(db)} placeholder videos added.")
        except AppError as e:
            sys.exit(f"Not loaded: {e.code}")
    await engine.dispose()


async def add_video(exercise_id: str, lang: str, file: str, seconds: str | None) -> None:
    if lang not in {v.value for v in VideoLang}:
        sys.exit("The language is uz, ru or en.")
    async with SessionLocal() as db:
        try:
            video = await add_video_file(
                db, exercise_id, VideoLang(lang), Path(file), int(seconds) if seconds else None
            )
        except AppError as e:
            sys.exit(f"Not added: {e.code}")
        print(f"{video.exercise_id} ({video.lang.value}): added, waiting for a physiotherapist's review.")
    await engine.dispose()


async def add_poster(exercise_id: str, lang: str, file: str) -> None:
    if lang not in {v.value for v in VideoLang}:
        sys.exit("The language is uz, ru or en.")
    async with SessionLocal() as db:
        try:
            await add_poster_file(db, exercise_id, VideoLang(lang), Path(file))
        except AppError as e:
            sys.exit(f"Not added: {e.code}")
        print(f"{exercise_id} ({lang}): the video has a picture.")
    await engine.dispose()


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["create-admin", who]:
            asyncio.run(create_admin(who))
        case ["reset-second-step", who]:
            asyncio.run(reset_second_step(who))
        case ["check-health-key"]:
            asyncio.run(check_health_key())
        case ["load-exercises"]:
            asyncio.run(load_library())
        case ["load-daily-questions"]:
            asyncio.run(load_daily())
        case ["load-kits"]:
            asyncio.run(load_kit_list())
        case ["load-placeholder-videos"]:
            asyncio.run(placeholder_videos())
        case ["add-video", exercise_id, lang, file, *rest] if len(rest) <= 1:
            asyncio.run(add_video(exercise_id, lang, file, rest[0] if rest else None))
        case ["add-poster", exercise_id, lang, file]:
            asyncio.run(add_poster(exercise_id, lang, file))
        case _:
            sys.exit(__doc__)
