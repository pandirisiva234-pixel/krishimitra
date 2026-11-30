"""OpenWeather client (free endpoints only: current weather, 5-day/3-hour forecast, geocoding)."""
import logging
from datetime import datetime, timedelta, timezone

import httpx

from app.core.exceptions import ExternalServiceError, NotFoundError, ServiceNotConfiguredError

BASE = "https://api.openweathermap.org"
OPEN_METEO = "https://api.open-meteo.com/v1/forecast"
# Some OpenWeather stations (e.g. the one at Bengaluru airport) report only now and then. If the
# reading is older than this, the temperature, humidity and wind are refreshed from Open-Meteo
# (free, no key, updated every 15 minutes).
STALE_AFTER = timedelta(minutes=30)

logger = logging.getLogger(__name__)


def _ts(value: int | None) -> datetime | None:
    return datetime.fromtimestamp(value, tz=timezone.utc) if value else None


class OpenWeatherClient:
    def __init__(self, api_key: str | None, timeout: float = 10.0):
        self.api_key = api_key
        self.timeout = timeout

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    async def _get(self, path: str, params: dict) -> dict | list:
        if not self.api_key:
            raise ServiceNotConfiguredError("OpenWeather API key is not set. Add OPENWEATHER_API_KEY to backend/.env")
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.get(f"{BASE}{path}", params={**params, "appid": self.api_key})
        except httpx.HTTPError as exc:
            raise ExternalServiceError("Could not reach the weather service") from exc
        if resp.status_code == 401:
            raise ExternalServiceError("OpenWeather rejected the API key (new keys can take up to 2 hours to activate)")
        if resp.status_code == 404:
            raise NotFoundError("Location not found")
        if resp.status_code == 429:
            raise ExternalServiceError("Weather service rate limit reached; try again shortly")
        if resp.status_code >= 400:
            raise ExternalServiceError(f"Weather service error ({resp.status_code})")
        return resp.json()

    async def current(self, lat: float, lon: float) -> dict:
        data = await self._get("/data/2.5/weather", {"lat": lat, "lon": lon, "units": "metric"})
        current = parse_current(data)
        observed = datetime.fromisoformat(current["observed_at"])
        if datetime.now(timezone.utc) - observed > STALE_AFTER:
            current = await self._refresh_from_open_meteo(current, lat, lon)
        return current

    async def _refresh_from_open_meteo(self, current: dict, lat: float, lon: float) -> dict:
        params = {"latitude": lat, "longitude": lon, "timezone": "UTC", "wind_speed_unit": "ms",
                  "current": "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation"}
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.get(OPEN_METEO, params=params)
            resp.raise_for_status()
            return merge_open_meteo(current, resp.json())
        except Exception:  # noqa: BLE001  - keep the OpenWeather reading if Open-Meteo is unavailable
            logger.warning("Open-Meteo refresh failed; showing the older OpenWeather reading", exc_info=True)
            return current

    async def forecast(self, lat: float, lon: float) -> dict:
        data = await self._get("/data/2.5/forecast", {"lat": lat, "lon": lon, "units": "metric"})
        return parse_forecast(data)

    async def geocode(self, query: str, limit: int = 5) -> list[dict]:
        data = await self._get("/geo/1.0/direct", {"q": query, "limit": limit})
        return [
            {"name": d["name"], "state": d.get("state"), "country": d.get("country", ""),
             "latitude": d["lat"], "longitude": d["lon"]}
            for d in data
        ]


def merge_open_meteo(current: dict, data: dict) -> dict:
    """Replace the fast-changing values of a stale OpenWeather reading with Open-Meteo's current values."""
    now = data.get("current") or {}
    if now.get("temperature_2m") is None or not now.get("time"):
        return current
    observed = datetime.fromisoformat(now["time"]).replace(tzinfo=timezone.utc)
    merged = {**current, "temperature_c": now["temperature_2m"], "observed_at": observed.isoformat(),
              "source": "open-meteo"}
    if now.get("apparent_temperature") is not None:
        merged["feels_like_c"] = now["apparent_temperature"]
    if now.get("relative_humidity_2m") is not None:
        merged["humidity_pct"] = int(now["relative_humidity_2m"])
    if now.get("wind_speed_10m") is not None:
        merged["wind_speed_ms"] = float(now["wind_speed_10m"])
    if now.get("precipitation") is not None:
        merged["rain_1h_mm"] = now["precipitation"]
    return merged


def parse_current(data: dict) -> dict:
    main, wind, weather = data["main"], data.get("wind", {}), (data.get("weather") or [{}])[0]
    return {
        "location_name": data.get("name") or None,
        "latitude": data["coord"]["lat"],
        "longitude": data["coord"]["lon"],
        "temperature_c": main["temp"],
        "feels_like_c": main.get("feels_like", main["temp"]),
        "humidity_pct": int(main["humidity"]),
        "pressure_hpa": main.get("pressure"),
        "wind_speed_ms": float(wind.get("speed", 0.0)),
        "wind_deg": wind.get("deg"),
        "clouds_pct": data.get("clouds", {}).get("all"),
        "rain_1h_mm": data.get("rain", {}).get("1h"),
        "description": weather.get("description", ""),
        "icon": weather.get("icon"),
        "observed_at": _ts(data.get("dt")).isoformat(),
        "sunrise": _iso(_ts(data.get("sys", {}).get("sunrise"))),
        "sunset": _iso(_ts(data.get("sys", {}).get("sunset"))),
    }


def _iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def parse_forecast(data: dict) -> dict:
    city = data.get("city", {})
    points = []
    for item in data.get("list", []):
        weather = (item.get("weather") or [{}])[0]
        points.append({
            "time": _ts(item["dt"]).isoformat(),
            "temperature_c": item["main"]["temp"],
            "humidity_pct": int(item["main"]["humidity"]),
            "wind_speed_ms": float(item.get("wind", {}).get("speed", 0.0)),
            "rain_3h_mm": float(item.get("rain", {}).get("3h", 0.0)),
            "pop": float(item.get("pop", 0.0)),
            "description": weather.get("description", ""),
            "icon": weather.get("icon"),
        })
    return {
        "location_name": city.get("name") or None,
        "latitude": city.get("coord", {}).get("lat"),
        "longitude": city.get("coord", {}).get("lon"),
        "timezone_offset": city.get("timezone", 0),
        "points": points,
    }
