import logging
from datetime import date

import httpx
import pytest
import respx

from app.config import Settings
from app.nasa_client import NasaClient, NasaRateLimited, NasaUnavailable, NeoNotFound

BASE = "https://api.nasa.gov/neo/rest/v1"
KEY = "test-key"


@pytest.fixture
def settings():
    return Settings(nasa_api_key=KEY, nasa_base_url=BASE, rate_limit_reserve=20)


@pytest.fixture
async def client(settings):
    async with httpx.AsyncClient() as http:
        yield NasaClient(http, settings)


@respx.mock
async def test_sends_key_in_header_not_query(client):
    route = respx.get(f"{BASE}/neo/123").respond(json={"id": "123"})
    await client.get_neo("123")
    request = route.calls.last.request
    assert request.headers["X-Api-Key"] == KEY
    assert "api_key" not in str(request.url)
    assert KEY not in str(request.url)


@respx.mock
async def test_feed_sends_dates(client):
    route = respx.get(f"{BASE}/feed").respond(json={"near_earth_objects": {}})
    await client.get_feed(date(2026, 12, 12), date(2026, 12, 18))
    params = route.calls.last.request.url.params
    assert params["start_date"] == "2026-12-12"
    assert params["end_date"] == "2026-12-18"


@respx.mock
async def test_tracks_rate_limit_header(client):
    respx.get(f"{BASE}/neo/1").respond(json={}, headers={"X-RateLimit-Remaining": "987"})
    assert client.rate_limit_remaining is None
    await client.get_neo("1")
    assert client.rate_limit_remaining == 987


@respx.mock
async def test_reserve_blocks_before_request(client):
    route = respx.get(f"{BASE}/neo/1").respond(json={})
    client.rate_limit_remaining = 19
    with pytest.raises(NasaRateLimited):
        await client.get_neo("1")
    assert not route.called


@respx.mock
async def test_429_maps_to_rate_limited(client):
    respx.get(f"{BASE}/neo/1").respond(429)
    with pytest.raises(NasaRateLimited):
        await client.get_neo("1")


@respx.mock
async def test_404_maps_to_not_found(client):
    respx.get(f"{BASE}/neo/1").respond(404)
    with pytest.raises(NeoNotFound):
        await client.get_neo("1")


@respx.mock
async def test_500_maps_to_unavailable(client):
    respx.get(f"{BASE}/neo/1").respond(500)
    with pytest.raises(NasaUnavailable):
        await client.get_neo("1")


@respx.mock
async def test_timeout_maps_to_unavailable(client):
    respx.get(f"{BASE}/neo/1").mock(side_effect=httpx.ReadTimeout("slow"))
    with pytest.raises(NasaUnavailable):
        await client.get_neo("1")


@respx.mock
async def test_links_stripped(client):
    respx.get(f"{BASE}/neo/1").respond(
        json={"id": "1", "links": {"self": f"{BASE}/neo/1?api_key={KEY}"}}
    )
    assert await client.get_neo("1") == {"id": "1"}


@respx.mock
async def test_key_never_logged(client, caplog):
    caplog.set_level(logging.DEBUG)
    respx.get(f"{BASE}/neo/1").respond(500)
    with pytest.raises(NasaUnavailable) as exc_info:
        await client.get_neo("1")
    assert KEY not in caplog.text
    assert KEY not in str(exc_info.value)


@respx.mock
async def test_reserve_scales_down_for_small_limits(client):
    """DEMO_KEY allows ~10 requests/hour; a fixed reserve of 20 would block it forever."""
    route = respx.get(f"{BASE}/neo/1").respond(
        json={}, headers={"X-RateLimit-Limit": "10", "X-RateLimit-Remaining": "9"}
    )
    await client.get_neo("1")
    await client.get_neo("1")
    assert route.call_count == 2


@respx.mock
async def test_holdback_expires_so_quota_can_be_rechecked(settings):
    now = [1000.0]
    async with httpx.AsyncClient() as http:
        client = NasaClient(http, settings, clock=lambda: now[0])
        route = respx.get(f"{BASE}/neo/1").respond(
            json={}, headers={"X-RateLimit-Limit": "1000", "X-RateLimit-Remaining": "5"}
        )
        await client.get_neo("1")
        with pytest.raises(NasaRateLimited):
            await client.get_neo("1")
        now[0] += 301  # past the 5-minute hold-back
        await client.get_neo("1")
        assert route.call_count == 2


@respx.mock
async def test_non_json_body_maps_to_unavailable(client):
    respx.get(f"{BASE}/neo/1").respond(200, text="<html>gateway error</html>")
    with pytest.raises(NasaUnavailable):
        await client.get_neo("1")
