from datetime import UTC, datetime

import fakeredis
import httpx
import pytest
import respx

from app.cache import Cache
from app.config import Settings
from app.main import app, get_service
from app.nasa_client import NasaClient
from app.service import Service
from tests.conftest import load_fixture

BASE = "https://api.nasa.gov/neo/rest/v1"
IDS = ["2481457", "3134259", "3653472"]
NOW = datetime(2026, 12, 12, 3, 0, tzinfo=UTC)


@pytest.fixture
def settings():
    return Settings(nasa_api_key="test-key", nasa_base_url=BASE)


@pytest.fixture
async def api(settings):
    async with httpx.AsyncClient() as http:
        service = Service(
            NasaClient(http, settings),
            Cache(fakeredis.FakeAsyncRedis(decode_responses=True)),
            settings,
            now=lambda: NOW,
        )
        app.dependency_overrides[get_service] = lambda: service
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            yield client
        app.dependency_overrides.clear()


def mock_nasa(feed_status=200, neo_status=200):
    feed = respx.get(f"{BASE}/feed")
    if feed_status == 200:
        feed.respond(json=load_fixture("feed.json"), headers={"X-RateLimit-Remaining": "900"})
    else:
        feed.respond(feed_status)
    for neo_id in IDS:
        route = respx.get(f"{BASE}/neo/{neo_id}")
        if neo_status == 200:
            route.respond(json=load_fixture(f"neo_{neo_id}.json"))
        else:
            route.respond(neo_status)


@respx.mock
async def test_health(api):
    response = await api.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "redis": "up", "nasa_rate_limit_remaining": None}


@respx.mock
async def test_approaches_shape(api):
    mock_nasa()
    response = await api.get("/api/approaches", params={"start_date": "2026-12-12", "days": 7})
    assert response.status_code == 200
    body = response.json()
    assert body["start_date"] == "2026-12-12"
    assert body["end_date"] == "2026-12-18"
    assert body["count"] == 3
    assert body["orbits_missing"] == 0
    epochs = [item["approach"]["epoch_ms"] for item in body["items"]]
    assert epochs == sorted(epochs)
    first = body["items"][0]
    assert first["id"] == "3653472"
    assert set(first["orbit"]) >= {"a_au", "e", "i_deg", "om_deg", "w_deg", "ma_deg", "epoch_jd"}
    assert sum(item["hazardous"] for item in body["items"]) == 2


@respx.mock
async def test_approaches_default_window_is_today_plus_six(api):
    mock_nasa()
    body = (await api.get("/api/approaches")).json()
    assert (body["start_date"], body["end_date"]) == ("2026-12-12", "2026-12-18")


@respx.mock
async def test_approaches_miss_then_hit(api):
    mock_nasa()
    first = await api.get("/api/approaches", params={"start_date": "2026-12-12"})
    calls_after_first = respx.calls.call_count
    second = await api.get("/api/approaches", params={"start_date": "2026-12-12"})
    assert first.headers["X-Cache"] == "MISS"
    assert second.headers["X-Cache"] == "HIT"
    assert respx.calls.call_count == calls_after_first == 4
    assert first.json() == second.json()


@respx.mock
async def test_approaches_partial_when_reserve_hit(api):
    mock_nasa(neo_status=429)
    response = await api.get("/api/approaches", params={"start_date": "2026-12-12"})
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 3
    assert body["orbits_missing"] == 3
    assert all(item["orbit"] is None for item in body["items"])
    assert response.headers["X-Cache"] == "MISS"


@respx.mock
async def test_approaches_feed_down_502(api):
    mock_nasa(feed_status=500)
    response = await api.get("/api/approaches")
    assert response.status_code == 502
    assert "NASA" in response.json()["detail"]


@respx.mock
async def test_approaches_feed_rate_limited_503(api):
    mock_nasa(feed_status=429)
    assert (await api.get("/api/approaches")).status_code == 503


@pytest.mark.parametrize("days", [0, 8])
async def test_days_out_of_range_422(api, days):
    assert (await api.get("/api/approaches", params={"days": days})).status_code == 422


@respx.mock
async def test_neo_detail_next_approach(api):
    mock_nasa()
    response = await api.get("/api/neos/2481457")
    assert response.status_code == 200
    assert response.headers["X-Cache"] == "MISS"
    body = response.json()
    assert body["name"] == "481457 (2006 XD2)"
    assert body["hazardous"] is True
    assert body["next_approach"]["datetime_utc"].startswith("2026-12-15")
    assert (await api.get("/api/neos/2481457")).headers["X-Cache"] == "HIT"


@respx.mock
async def test_neo_not_found_404(api):
    respx.get(f"{BASE}/neo/999").respond(404)
    assert (await api.get("/api/neos/999")).status_code == 404


async def test_neo_id_non_digit_422(api):
    assert (await api.get("/api/neos/abc")).status_code == 422


@respx.mock
async def test_health_reports_rate_limit_after_call(api):
    mock_nasa()
    await api.get("/api/approaches")
    assert (await api.get("/api/health")).json()["nasa_rate_limit_remaining"] == 900


@pytest.mark.parametrize(
    "settings",
    [Settings(nasa_api_key="k", nasa_base_url=BASE, lookup_concurrency=1, rate_limit_reserve=20)],
)
@respx.mock
async def test_approaches_partial_when_reserve_reached_mid_load(api):
    """The quota runs low after the first lookup: later lookups are held back, not failed."""
    respx.get(f"{BASE}/feed").respond(
        json=load_fixture("feed.json"), headers={"X-RateLimit-Remaining": "900"}
    )
    for neo_id in IDS:
        respx.get(f"{BASE}/neo/{neo_id}").respond(
            json=load_fixture(f"neo_{neo_id}.json"),
            headers={"X-RateLimit-Limit": "1000", "X-RateLimit-Remaining": "5"},
        )
    response = await api.get("/api/approaches", params={"start_date": "2026-12-12"})
    body = response.json()
    assert response.status_code == 200
    assert body["count"] == 3
    assert body["orbits_missing"] == 2
    assert sum(item["orbit"] is not None for item in body["items"]) == 1
