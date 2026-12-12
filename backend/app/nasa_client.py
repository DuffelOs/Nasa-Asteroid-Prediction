"""Thin async client for NASA's NeoWs API.

- The API key goes in the `X-Api-Key` header, never the URL, so it can't leak into logs.
- NASA's `X-RateLimit-Remaining` header is tracked; once it drops below a reserve we stop
  calling NASA instead of burning the last requests.
- `links` fields (which echo the request URL, key included) are removed from every response.
"""

import logging
from datetime import date

import httpx

from app.config import Settings
from app.parsing import strip_links

log = logging.getLogger(__name__)


class NasaUnavailable(Exception):
    """NASA errored, timed out, or couldn't be reached."""


class NasaRateLimited(Exception):
    """NASA said 429, or we're holding back to protect the remaining quota."""


class NeoNotFound(Exception):
    """NASA has no object with that id."""


class NasaClient:
    def __init__(self, http: httpx.AsyncClient, settings: Settings):
        self._http = http
        self._settings = settings
        self.rate_limit_remaining: int | None = None

    async def get_feed(self, start: date, end: date) -> dict:
        params = {"start_date": start.isoformat(), "end_date": end.isoformat()}
        return await self._get("/feed", params=params)

    async def get_neo(self, neo_id: str) -> dict:
        return await self._get(f"/neo/{neo_id}")

    async def _get(self, path: str, params: dict | None = None) -> dict:
        reserve = self._settings.rate_limit_reserve
        if self.rate_limit_remaining is not None and self.rate_limit_remaining < reserve:
            raise NasaRateLimited(
                f"Holding back: only {self.rate_limit_remaining} NASA requests left this hour"
            )

        url = f"{self._settings.nasa_base_url}{path}"
        try:
            response = await self._http.get(
                url,
                params=params,
                headers={"X-Api-Key": self._settings.nasa_api_key},
                timeout=self._settings.http_timeout_s,
            )
        except httpx.HTTPError as exc:
            log.warning("NASA request to %s failed: %s", path, type(exc).__name__)
            raise NasaUnavailable("Could not reach NASA") from None

        self._track_rate_limit(response)

        if response.status_code == 429:
            raise NasaRateLimited("NASA rate limit reached, try again later")
        if response.status_code == 404 and path.startswith("/neo/"):
            raise NeoNotFound(path.removeprefix("/neo/"))
        if response.status_code >= 400:
            log.warning("NASA returned %s for %s", response.status_code, path)
            raise NasaUnavailable(f"NASA returned HTTP {response.status_code}")

        return strip_links(response.json())

    def _track_rate_limit(self, response: httpx.Response) -> None:
        remaining = response.headers.get("X-RateLimit-Remaining")
        if remaining is not None and remaining.isdigit():
            self.rate_limit_remaining = int(remaining)
