from app.core.schemas import ApiModel


class AppConfig(ApiModel):
    min_app_version: str  # an older app must update before it goes on, for example "1.0.0"
    latest_app_version: str  # an older app may tell the person about the new one
    features: dict[str, bool]  # telegramLogin: the "Log in with Telegram" button works. More names may come.
