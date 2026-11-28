import os
import subprocess
import sys

import pytest
from pydantic import ValidationError

from app.settings import Settings


def test_settings_come_from_the_environment() -> None:
    s = Settings()
    assert s.env == "test"
    assert s.redis_url == "redis://localhost:6380/1"
    assert s.s3_bucket == "flexikeys-test"


def test_simulated_sms_is_fine_outside_production() -> None:
    assert Settings(env="dev", sms_provider="fake").sms_provider == "fake"


def test_production_refuses_to_start_with_simulated_sms() -> None:
    with pytest.raises(ValidationError, match="SMS is simulated"):
        Settings(env="prod", sms_provider="fake")


def test_the_server_itself_does_not_start() -> None:
    """The real start path: loading the app with ENV=prod and simulated SMS fails."""
    env = os.environ | {"ENV": "prod", "SMS_PROVIDER": "fake"}
    r = subprocess.run([sys.executable, "-c", "import app.main"], env=env, capture_output=True, text=True)
    assert r.returncode != 0
    assert "SMS is simulated" in r.stderr


def test_production_refuses_a_real_ai_without_the_research_library() -> None:
    """A9.8: the assistant must never answer from the AI's own knowledge."""
    real = Settings.model_construct(
        env="prod", sms_provider="eskiz", eskiz_email="e", eskiz_password="p", openrouter_api_key="k", research_path=""
    )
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
    )
    assert s.sms_provider == "eskiz"
