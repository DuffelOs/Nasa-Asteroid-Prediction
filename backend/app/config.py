"""Application settings, read from environment variables (and a local .env file)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    nasa_api_key: str = "DEMO_KEY"
    nasa_base_url: str = "https://api.nasa.gov/neo/rest/v1"
    redis_url: str = "redis://redis:6379/0"
    # Stop spending NASA requests on cache misses once fewer than this many remain.
    rate_limit_reserve: int = 20
    # How many /neo/{id} lookups may run against NASA at the same time.
    lookup_concurrency: int = 5
    http_timeout_s: float = 15.0


@lru_cache
def get_settings() -> Settings:
    return Settings()
