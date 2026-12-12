from datetime import date

import fakeredis
import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from app.cache import Cache, feed_ttl


@pytest.fixture
def redis():
    return fakeredis.FakeAsyncRedis(decode_responses=True)


class Counter:
    def __init__(self, value):
        self.value = value
        self.calls = 0

    async def __call__(self):
        self.calls += 1
        return self.value


async def test_miss_then_hit(redis):
    cache = Cache(redis)
    fetch = Counter({"answer": 42})

    first, first_hit = await cache.get_or_fetch("k", 60, fetch)
    second, second_hit = await cache.get_or_fetch("k", 60, fetch)

    assert (first, first_hit) == ({"answer": 42}, False)
    assert (second, second_hit) == ({"answer": 42}, True)
    assert fetch.calls == 1


async def test_ttl_set(redis):
    await Cache(redis).get_or_fetch("k", 120, Counter([1]))
    assert 0 < await redis.ttl("k") <= 120


class BrokenRedis:
    async def get(self, *args, **kwargs):
        raise RedisConnectionError("redis is down")

    async def set(self, *args, **kwargs):
        raise RedisConnectionError("redis is down")

    async def ping(self):
        raise RedisConnectionError("redis is down")


async def test_redis_down_falls_through():
    fetch = Counter({"ok": True})
    value, hit = await Cache(BrokenRedis()).get_or_fetch("k", 60, fetch)
    assert (value, hit) == ({"ok": True}, False)
    assert fetch.calls == 1


async def test_no_redis_client_falls_through():
    value, hit = await Cache(None).get_or_fetch("k", 60, Counter("v"))
    assert (value, hit) == ("v", False)


async def test_ping(redis):
    assert await Cache(redis).ping() is True
    assert await Cache(BrokenRedis()).ping() is False
    assert await Cache(None).ping() is False


async def test_fetch_errors_are_not_cached(redis):
    cache = Cache(redis)

    async def boom():
        raise RuntimeError("nasa down")

    with pytest.raises(RuntimeError):
        await cache.get_or_fetch("k", 60, boom)
    assert await redis.get("k") is None


def test_feed_ttl_past_vs_current():
    today = date(2026, 12, 12)
    assert feed_ttl(end=date(2026, 12, 18), today=today) == 3600
    assert feed_ttl(end=date(2026, 12, 12), today=today) == 3600
    assert feed_ttl(end=date(2026, 12, 11), today=today) == 86400
