"""Business logic: combine the NASA client, the cache and the parsers."""

import asyncio
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta

from app.cache import NEO_TTL, Cache, feed_ttl
from app.config import Settings
from app.models import Approach, ApproachesResponse, NeoDetail
from app.nasa_client import NasaClient, NasaRateLimited, NasaUnavailable, NeoNotFound
from app.parsing import diameter_m, earth_approaches, feed_entries, parse_neo_detail, parse_orbit


def _utc_now() -> datetime:
    return datetime.now(UTC)


class Service:
    def __init__(
        self,
        nasa: NasaClient,
        cache: Cache,
        settings: Settings,
        now: Callable[[], datetime] = _utc_now,
    ):
        self.nasa = nasa
        self.cache = cache
        self._settings = settings
        self._now = now

    def today(self) -> date:
        return self._now().date()

    async def approaches(self, start: date, days: int) -> tuple[ApproachesResponse, bool]:
        """Close approaches in [start, start + days - 1], each with its orbit if we can get it.

        Returns (response, all_from_cache).
        """
        end = start + timedelta(days=days - 1)
        feed, feed_hit = await self.cache.get_or_fetch(
            f"neows:feed:{start}:{end}",
            feed_ttl(end, self.today()),
            lambda: self.nasa.get_feed(start, end),
        )

        entries = [e for e in feed_entries(feed) if earth_approaches(e)]
        limit = asyncio.Semaphore(self._settings.lookup_concurrency)

        async def orbit_for(neo_id: str):
            async with limit:
                try:
                    raw, hit = await self._raw_neo(neo_id)
                except (NasaRateLimited, NasaUnavailable, NeoNotFound):
                    return None, False
                return parse_orbit(raw), hit

        results = await asyncio.gather(*(orbit_for(str(e["id"])) for e in entries))

        items = []
        for entry, (orbit, _) in zip(entries, results, strict=True):
            d_min, d_max = diameter_m(entry)
            items.append(
                Approach(
                    id=str(entry["id"]),
                    name=entry["name"],
                    hazardous=bool(entry["is_potentially_hazardous_asteroid"]),
                    diameter_m_min=d_min,
                    diameter_m_max=d_max,
                    approach=earth_approaches(entry)[0],
                    orbit=orbit,
                )
            )
        items.sort(key=lambda item: item.approach.epoch_ms)

        response = ApproachesResponse(
            start_date=start,
            end_date=end,
            count=len(items),
            orbits_missing=sum(item.orbit is None for item in items),
            items=items,
        )
        all_hit = feed_hit and all(hit for _, hit in results)
        return response, all_hit

    async def neo(self, neo_id: str) -> tuple[NeoDetail, bool]:
        raw, hit = await self._raw_neo(neo_id)
        return parse_neo_detail(raw, self._now()), hit

    async def _raw_neo(self, neo_id: str) -> tuple[dict, bool]:
        return await self.cache.get_or_fetch(
            f"neows:neo:{neo_id}", NEO_TTL, lambda: self.nasa.get_neo(neo_id)
        )
