"""Nearest help centres (KVKs / agriculture offices) around the farmer's GPS position."""
from fastapi import APIRouter, Depends, Query, Request

from app.api.deps import get_current_user, get_services
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.rate_limit import limiter
from app.models import User
from app.services.container import ServiceContainer

router = APIRouter(prefix="/help", tags=["Help centres"])


@router.get("/nearby")
@limiter.limit(get_settings().RATE_LIMIT_TTS)
async def nearby(
    request: Request,
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    user: User = Depends(get_current_user),
    services: ServiceContainer = Depends(get_services),
):
    """Up to 5 nearest Krishi Vigyan Kendras / agriculture offices with distance and directions link.
    Falls back to the farmer's saved farm location when the browser cannot share GPS."""
    if lat is None or lon is None:
        if user.latitude is None or user.longitude is None:
            raise AppError("Location needed. Allow location access or save your farm location in Profile.",
                           code="location_required", status_code=422)
        lat, lon = user.latitude, user.longitude
    return await services.help_centres.nearby(lat, lon)
