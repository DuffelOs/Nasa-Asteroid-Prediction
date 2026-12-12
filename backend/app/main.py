"""FastAPI entry point: routes, error mapping, and app-wide clients."""

import logging
from contextlib import asynccontextmanager
from datetime import date
from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, Path, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from redis.asyncio import Redis

from app.cache import Cache
from app.config import get_settings
from app.models import ApproachesResponse, Health, NeoDetail
from app.nasa_client import NasaClient, NasaRateLimited, NasaUnavailable, NeoNotFound
from app.service import Service

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    if settings.nasa_api_key == "DEMO_KEY":
        log.warning("NASA_API_KEY not set: using DEMO_KEY, which allows very few requests")
    async with httpx.AsyncClient() as http:
        redis = Redis.from_url(settings.redis_url, decode_responses=True)
        app.state.service = Service(NasaClient(http, settings), Cache(redis), settings)
        yield
        await redis.aclose()


app = FastAPI(title="NASA Asteroid Tracker API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["GET"],
    expose_headers=["X-Cache"],
)


def get_service(request: Request) -> Service:
    return request.app.state.service


ServiceDep = Annotated[Service, Depends(get_service)]


@app.exception_handler(NasaUnavailable)
async def nasa_unavailable(_: Request, exc: NasaUnavailable):
    return JSONResponse(status_code=502, content={"detail": f"NASA API unavailable: {exc}"})


@app.exception_handler(NasaRateLimited)
async def nasa_rate_limited(_: Request, exc: NasaRateLimited):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(NeoNotFound)
async def neo_not_found(_: Request, exc: NeoNotFound):
    return JSONResponse(status_code=404, content={"detail": f"No asteroid with id {exc}"})


def _cache_header(response: Response, hit: bool) -> None:
    response.headers["X-Cache"] = "HIT" if hit else "MISS"


@app.get("/api/health", response_model=Health)
async def health(service: ServiceDep) -> Health:
    return Health(
        status="ok",
        redis="up" if await service.cache.ping() else "down",
        nasa_rate_limit_remaining=service.nasa.rate_limit_remaining,
    )


@app.get("/api/approaches", response_model=ApproachesResponse)
async def approaches(
    response: Response,
    service: ServiceDep,
    start_date: date | None = None,
    days: Annotated[int, Query(ge=1, le=7)] = 7,
) -> ApproachesResponse:
    """Asteroids making close approaches to Earth in a window of up to 7 days."""
    result, hit = await service.approaches(start_date or service.today(), days)
    _cache_header(response, hit)
    return result


@app.get("/api/neos/{neo_id}", response_model=NeoDetail)
async def neo(
    response: Response,
    service: ServiceDep,
    neo_id: Annotated[str, Path(pattern=r"^\d{1,10}$")],
) -> NeoDetail:
    """One asteroid: orbit, past and future close approaches to Earth."""
    result, hit = await service.neo(neo_id)
    _cache_header(response, hit)
    return result
