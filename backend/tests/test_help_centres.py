"""Nearest help centres: OpenStreetMap Overpass is mocked with respx."""
import httpx
import respx

from app.services.help_centres import distance_km, parse_elements

ELEMENTS = [
    {"type": "node", "lat": 13.30, "lon": 77.60, "tags": {"name": "Krishi Vigyan Kendra, Hadonahalli", "phone": "080-1234"}},
    {"type": "way", "center": {"lat": 13.20, "lon": 77.70}, "tags": {"name": "Raitha Samparka Kendra Devanahalli"}},
    {"type": "node", "lat": 13.20, "lon": 77.70, "tags": {"name": "Raitha Samparka Kendra Devanahalli"}},  # duplicate
    {"type": "node", "lat": 13.0, "lon": 77.0, "tags": {}},  # no name
]


def test_distance_and_parsing_sorted_nearest_first():
    assert 110 < distance_km(13.0, 77.0, 14.0, 77.0) < 112
    out = parse_elements(ELEMENTS, 13.21, 77.71)
    assert [c["name"] for c in out] == ["Raitha Samparka Kendra Devanahalli", "Krishi Vigyan Kendra, Hadonahalli"]
    assert out[0]["kind"] == "agri_office" and out[1]["kind"] == "kvk"
    assert out[1]["phone"] == "080-1234"
    assert out[0]["directions_url"].startswith("https://www.google.com/maps/dir/")


@respx.mock
def test_nearby_endpoint(client, farmer):
    respx.post("https://overpass-api.de/api/interpreter").mock(return_value=httpx.Response(200, json={"elements": ELEMENTS}))
    resp = client.get("/api/help/nearby?lat=13.21&lon=77.71", headers=farmer["headers"])
    assert resp.status_code == 200
    body = resp.json()
    assert body["search_ok"] is True and len(body["centres"]) == 2
    assert "google.com/maps/search" in body["maps_search_url"]


@respx.mock
def test_nearby_still_gives_map_link_when_overpass_is_down(client, farmer):
    respx.post("https://overpass-api.de/api/interpreter").mock(return_value=httpx.Response(504))
    respx.post("https://overpass.kumi.systems/api/interpreter").mock(side_effect=httpx.ConnectError("down"))
    respx.get("https://nominatim.openstreetmap.org/search").mock(return_value=httpx.Response(503))
    resp = client.get("/api/help/nearby?lat=10.5&lon=78.5", headers=farmer["headers"])
    assert resp.status_code == 200
    assert resp.json()["centres"] == [] and resp.json()["search_ok"] is False
    assert resp.json()["maps_search_url"]


@respx.mock
def test_nearby_falls_back_to_nominatim(client, farmer):
    respx.post("https://overpass-api.de/api/interpreter").mock(return_value=httpx.Response(504))
    respx.post("https://overpass.kumi.systems/api/interpreter").mock(return_value=httpx.Response(504))
    respx.get("https://nominatim.openstreetmap.org/search").mock(return_value=httpx.Response(200, json=[
        {"lat": "18.30", "lon": "83.90", "name": "Krishi Vigyan Kendra Amadalavalasa",
         "address": {"town": "Amadalavalasa", "state_district": "Srikakulam"}}]))
    resp = client.get("/api/help/nearby?lat=18.29&lon=83.89", headers=farmer["headers"])
    body = resp.json()
    assert body["search_ok"] is True
    assert body["centres"][0]["name"] == "Krishi Vigyan Kendra Amadalavalasa"
    assert body["centres"][0]["address"] == "Amadalavalasa, Srikakulam"
    assert body["origin"] == {"latitude": 18.29, "longitude": 83.89}
