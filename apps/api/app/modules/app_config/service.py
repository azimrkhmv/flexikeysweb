"""The versions and features the phone app must know before anybody signs in. The numbers are settings, so a new version
in the shop needs no new code here."""

from app.core.settings import settings
from app.modules.app_config.schemas import AppConfig


def app_config() -> AppConfig:
    """What is on follows the same settings as the website's buttons."""
    return AppConfig(
        min_app_version=settings.app_min_version,
        latest_app_version=settings.app_latest_version,
        features={"telegramLogin": settings.telegram_provider != "off"},
    )
