from fastapi import APIRouter

from app.modules.app_config import service
from app.modules.app_config.schemas import AppConfig

router = APIRouter(prefix="/app", tags=["app"])


@router.get("/config")
async def app_config() -> AppConfig:
    """For the phone app when it starts, without signing in: the oldest version that still works, the newest one, and
    what is on (B180)."""
    return service.app_config()
