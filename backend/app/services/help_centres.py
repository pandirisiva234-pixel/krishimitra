"""Nearest farmer help centres (Krishi Vigyan Kendras and agriculture offices) from OpenStreetMap.

Used when the farmer cannot get through to the Kisan Call Centre and wants to visit someone in person.
The free Overpass API is searched around the farmer's GPS position; results are cached per area.
A Google Maps search link is always returned too, so the farmer has a way forward even if OpenStreetMap
has no centre mapped nearby or the service is down.
"""
import asyncio
import logging
import math
import time

import httpx

logger = logging.getLogger(__name__)

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
# Searched one after another (Nominatim allows one request a second) when Overpass is busy
NOMINATIM_QUERIES = ["Krishi Vigyan Kendra", "Raitha Samparka Kendra", "Rythu Bharosa Kendra", "Agriculture Office"]
OVERPASS_URLS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
# Names used for KVKs and government agriculture offices across Indian states
NAME_PATTERN = ("Krishi Vigyan Kendra|KVK|Krishi Vignan|Raitha Samparka|Raita Samparka|Rythu Bharosa|Rythu Seva|"
                "Raithu Bharosa|Krishi Bhavan|Krishi Bhawan|Agricultur(e|al) (Office|Department)|"
                "Assistant Director of Agriculture|Krishi Vibhag|Uzhavar|Agri Clinic|Krishi Kendra|ATMA")
KVK_WORDS = ("krishi vigyan", "kvk", "krishi vignan")
CACHE_SECONDS = 24 * 3600


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance (haversine)."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def build_query(lat: float, lon: float, radius_m: int) -> str:
    around = f"around:{radius_m},{lat},{lon}"
    return (f'[out:json][timeout:10];('
            f'nwr({around})["name"~"{NAME_PATTERN}",i];'
            f'nwr({around})["office"="government"]["government"="agriculture"];'
            f');out center tags 60;')


def maps_search_url(lat: float, lon: float) -> str:
    return f"https://www.google.com/maps/search/Krishi+Vigyan+Kendra/@{lat:.4f},{lon:.4f},10z"


def parse_elements(elements: list[dict], lat: float, lon: float, limit: int = 12) -> list[dict]:
    seen: set[str] = set()
    out = []
    for el in elements:
        tags = el.get("tags") or {}
        name = (tags.get("name:en") or tags.get("name") or "").strip()
        la = el.get("lat") or (el.get("center") or {}).get("lat")
        lo = el.get("lon") or (el.get("center") or {}).get("lon")
        if not name or la is None or lo is None:
            continue
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        address = ", ".join(v for v in (tags.get("addr:street"), tags.get("addr:village") or tags.get("addr:city"),
                                          tags.get("addr:district"), tags.get("addr:postcode")) if v)
        out.append({
            "name": name,
            "kind": "kvk" if any(w in key for w in KVK_WORDS) else "agri_office",
            "latitude": la,
            "longitude": lo,
            "distance_km": round(distance_km(lat, lon, la, lo), 1),
            "address": address or None,
            "phone": tags.get("phone") or tags.get("contact:phone"),
            "directions_url": f"https://www.google.com/maps/dir/?api=1&destination={la},{lo}",
        })
    out.sort(key=lambda c: c["distance_km"])
    return out[:limit]


def nominatim_to_elements(results: list[dict]) -> list[dict]:
    """Turn Nominatim search results into the same shape as Overpass elements."""
    out = []
    for r in results:
        try:
            la, lo = float(r["lat"]), float(r["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        addr = r.get("address") or {}
        name = r.get("name") or (r.get("display_name") or "").split(",")[0]
        out.append({"lat": la, "lon": lo, "tags": {
            "name": name,
            "addr:village": addr.get("village") or addr.get("town") or addr.get("city"),
            "addr:district": addr.get("state_district") or addr.get("county"),
            "addr:postcode": addr.get("postcode"),
        }})
    return out


class HelpCentreFinder:
    def __init__(self, timeout: float = 12.0):
        self.timeout = timeout
        self._cache: dict[tuple[float, float], tuple[float, list[dict]]] = {}

    async def _overpass(self, client: httpx.AsyncClient, query: str) -> list[dict]:
        """Ask both Overpass servers at the same time and use whichever answers first (they are often busy)."""
        async def one(url: str) -> list[dict]:
            resp = await client.post(url, data={"data": query})
            if resp.status_code != 200:
                raise RuntimeError(f"Overpass {resp.status_code}")
            return resp.json().get("elements") or []

        tasks = [asyncio.create_task(one(u)) for u in OVERPASS_URLS]
        last: BaseException | None = None
        try:
            for fut in asyncio.as_completed(tasks):
                try:
                    return await fut
                except Exception as exc:  # noqa: BLE001  - try the other server's answer
                    last = exc
        finally:
            for t in tasks:
                t.cancel()
        raise RuntimeError("Overpass unavailable") from last

    async def _nominatim(self, client: httpx.AsyncClient, lat: float, lon: float, radius_deg: float = 0.6) -> list[dict]:
        """Backup search (a different OpenStreetMap service) inside a box of about 65 km around the farmer."""
        box = f"{lon - radius_deg},{lat + radius_deg},{lon + radius_deg},{lat - radius_deg}"
        elements: list[dict] = []
        for i, q in enumerate(NOMINATIM_QUERIES):
            if i:
                await asyncio.sleep(1.1)  # Nominatim usage policy: at most one request a second
            try:
                resp = await client.get(NOMINATIM_URL, params={"q": q, "format": "jsonv2", "limit": 10, "viewbox": box,
                                                               "bounded": 1, "addressdetails": 1, "countrycodes": "in"})
                if resp.status_code == 200:
                    elements += nominatim_to_elements(resp.json())
            except (httpx.HTTPError, ValueError):
                continue
        return elements

    async def nearby(self, lat: float, lon: float) -> dict:
        key = (round(lat, 2), round(lon, 2))
        hit = self._cache.get(key)
        if hit and time.monotonic() - hit[0] < CACHE_SECONDS:
            centres, ok = hit[1], True
        else:
            centres, ok = [], True
            async with httpx.AsyncClient(timeout=self.timeout,
                                         headers={"User-Agent": "KrishiMitra/1.0 (student project)"}) as client:
                try:
                    # main search, 60 km around the farmer
                    centres = parse_elements(await self._overpass(client, build_query(lat, lon, 60000)), lat, lon)
                except Exception as exc:  # noqa: BLE001  - fall back to the second map service
                    logger.warning("Overpass map search unavailable (%s); trying Nominatim", type(exc).__name__)
                if not centres:
                    try:
                        centres = parse_elements(await self._nominatim(client, lat, lon), lat, lon)
                    except Exception as exc:  # noqa: BLE001  - the map link below still helps the farmer
                        logger.warning("Nominatim search failed (%s); sending the Google Maps link only", type(exc).__name__)
            if centres:
                self._cache[key] = (time.monotonic(), centres)
            else:
                ok = False
        return {"centres": centres, "search_ok": ok, "maps_search_url": maps_search_url(lat, lon),
                "origin": {"latitude": lat, "longitude": lon}}
