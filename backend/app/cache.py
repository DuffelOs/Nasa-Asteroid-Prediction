"""Redis cache-aside.

    1. Look in Redis.        Hit  -> return it, no NASA call.
    2. Miss -> call NASA.    Store the result with a TTL, then return it.

If Redis is unreachable the app keeps working: every request is treated as a miss.
"""

import json
import logging
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

from redis.asyncio import Redis
from redis.exceptions import RedisError

log = logging.getLogger(__name__)

FEED_TTL_CURRENT = 60 * 60  # windows that include today or the future can still change
FEED_TTL_PAST = 24 * 60 * 60
NEO_TTL = 24 * 60 * 60  # orbital elements change slowly


def feed_ttl(end: date, today: date) -> int:
    return FEED_TTL_CURRENT if end >= today else FEED_TTL_PAST


class Cache:
    def __init__(self, redis: Redis | None):
        self._redis = redis

    async def get_or_fetch(
        self, key: str, ttl: int, fetch: Callable[[], Awaitable[Any]]
    ) -> tuple[Any, bool]:
        """Return (value, hit). Errors from `fetch` propagate and nothing is cached."""
        cached = await self._get(key)
        if cached is not None:
            return json.loads(cached), True

        value = await fetch()
        await self._set(key, json.dumps(value), ttl)
        return value, False

    async def ping(self) -> bool:
        if self._redis is None:
            return False
        try:
            return bool(await self._redis.ping())
        except (RedisError, OSError):
            return False

    async def _get(self, key: str) -> str | None:
        if self._redis is None:
            return None
        try:
            return await self._redis.get(key)
        except (RedisError, OSError) as exc:
            log.warning("Redis read failed for %s, fetching directly: %s", key, exc)
            return None

    async def _set(self, key: str, value: str, ttl: int) -> None:
        if self._redis is None:
            return
        try:
            await self._redis.set(key, value, ex=ttl)
        except (RedisError, OSError) as exc:
            log.warning("Redis write failed for %s: %s", key, exc)
