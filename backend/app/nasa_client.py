"""Thin async client for NASA's NeoWs API.

- The API key goes in the `X-Api-Key` header, never the URL, so it can't leak into logs.
- NASA's `X-RateLimit-Remaining` header is tracked; once it drops below a reserve we stop
  calling NASA for a few minutes instead of burning the last requests. The reserve shrinks
  for small quotas (DEMO_KEY allows ~10/hour), and the hold-back expires so one request
  can find out whether the hourly quota has refilled.
- `links` fields (which echo the request URL, key included) are removed from every response.
"""

import logging
import time
from collections.abc import Callable
from datetime import date

import httpx

from app.config import Settings
from app.parsing import strip_links

log = logging.getLogger(__name__)

HOLDBACK_SECONDS = 5 * 60


class NasaUnavailable(Exception):
    """NASA errored, timed out, or couldn't be reached."""


class NasaRateLimited(Exception):
    """NASA said 429, or we're holding back to protect the remaining quota."""


class NeoNotFound(Exception):
    """NASA has no object with that id."""


class NasaClient:
    def __init__(
        self,
        http: httpx.AsyncClient,
        settings: Settings,
        clock: Callable[[], float] = time.monotonic,
    ):
        self._http = http
        self._settings = settings
        self._clock = clock
        self.rate_limit_remaining: int | None = None
        self.rate_limit_limit: int | None = None
        self._checked_at: float | None = None

    async def get_feed(self, start: date, end: date) -> dict:
        params = {"start_date": start.isoformat(), "end_date": end.isoformat()}
        return await self._get("/feed", params=params)

    async def get_neo(self, neo_id: str) -> dict:
        return await self._get(f"/neo/{neo_id}")

    async def _get(self, path: str, params: dict | None = None) -> dict:
        if self._holding_back():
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

        try:
            body = response.json()
        except ValueError:
            log.warning("NASA returned a non-JSON body for %s", path)
            raise NasaUnavailable("NASA returned an unreadable response") from None
        return strip_links(body)

    def _reserve(self) -> int:
        reserve = self._settings.rate_limit_reserve
        if self.rate_limit_limit is not None:
            reserve = min(reserve, self.rate_limit_limit // 10)
        return reserve

    def _holding_back(self) -> bool:
        if self.rate_limit_remaining is None or self.rate_limit_remaining >= self._reserve():
            return False
        recently_checked = (
            self._checked_at is None or self._clock() - self._checked_at < HOLDBACK_SECONDS
        )
        return recently_checked

    def _track_rate_limit(self, response: httpx.Response) -> None:
        limit = response.headers.get("X-RateLimit-Limit")
        if limit is not None and limit.isdigit():
            self.rate_limit_limit = int(limit)
        remaining = response.headers.get("X-RateLimit-Remaining")
        if remaining is not None and remaining.isdigit():
            self.rate_limit_remaining = int(remaining)
            self._checked_at = self._clock()
