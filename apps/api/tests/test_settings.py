import os
import subprocess
import sys
from typing import Any

import pytest
from pydantic import ValidationError

from app.core.settings import Settings
from tests.conftest import TEST_BUCKET, TEST_REDIS_URL


def test_settings_come_from_the_environment() -> None:
    s = Settings()
    assert s.env == "test"
    assert s.redis_url == TEST_REDIS_URL
    assert s.s3_bucket == TEST_BUCKET


def test_simulated_sms_is_fine_outside_production() -> None:
    assert Settings(env="dev", sms_provider="fake").sms_provider == "fake"


REAL_MAIL: dict[str, Any] = {"mail_provider": "smtp", "smtp_user": "info@example.com", "smtp_password": "p"}


def test_production_refuses_to_start_with_simulated_email() -> None:
    """B124: people sign in by email, so a simulated email would show anyone's code on screen."""
    with pytest.raises(ValidationError, match="Email is simulated"):
        Settings(env="prod", mail_provider="fake")


def test_the_server_itself_does_not_start() -> None:
    """The real start path: loading the app with ENV=prod and simulated email fails."""
    env = os.environ | {"ENV": "prod", "MAIL_PROVIDER": "fake"}
    r = subprocess.run([sys.executable, "-c", "import app.main"], env=env, capture_output=True, text=True)
    assert r.returncode != 0
    assert "Email is simulated" in r.stderr


def test_smtp_needs_its_mailbox() -> None:
    with pytest.raises(ValidationError, match="SMTP_USER"):
        Settings(env="dev", mail_provider="smtp")


def test_production_starts_with_real_email_and_simulated_sms() -> None:
    """Simulated SMS is allowed then: the phone sign-in is off in production (test_auth_email.py)."""
    s = Settings(env="prod", sms_provider="fake", health_keys="not-the-dev-key", **REAL_MAIL)
    assert (s.mail_provider, s.sms_provider) == ("smtp", "fake")


def test_production_refuses_a_real_ai_without_the_research_library() -> None:
    """A9.8: the assistant must never answer from the AI's own knowledge."""
    real = Settings.model_construct(env="prod", openrouter_api_key="k", research_path="", **REAL_MAIL)
    with pytest.raises(ValueError, match="RESEARCH_PATH"):
        real.safe_in_production()  # type: ignore[operator]


def test_eskiz_needs_its_account() -> None:
    """B121: a real SMS provider without its email and password would fail on the first sign-in."""
    with pytest.raises(ValidationError, match="ESKIZ_EMAIL"):
        Settings(env="dev", sms_provider="eskiz")


def test_production_starts_with_eskiz() -> None:
    s = Settings(
        env="prod",
        sms_provider="eskiz",
        eskiz_email="team@example.com",
        eskiz_password="p",
        health_keys="not-the-dev-key",
        **REAL_MAIL,
    )
    assert s.sms_provider == "eskiz"
