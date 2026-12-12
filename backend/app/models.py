"""Response models for our API. NASA's raw JSON is mapped into these in parsing.py."""

from datetime import date, datetime

from pydantic import BaseModel


class Orbit(BaseModel):
    """Keplerian orbital elements (heliocentric ecliptic J2000)."""

    a_au: float  # semi-major axis
    e: float  # eccentricity
    i_deg: float  # inclination
    om_deg: float  # longitude of the ascending node (Ω)
    w_deg: float  # argument of perihelion (ω)
    ma_deg: float  # mean anomaly at epoch (M)
    epoch_jd: float  # epoch of the elements, Julian Date
    period_days: float
    orbit_class: str | None = None


class CloseApproach(BaseModel):
    datetime_utc: datetime
    epoch_ms: int
    miss_distance_km: float
    miss_distance_lunar: float
    velocity_kms: float


class Approach(BaseModel):
    """One asteroid's close approach to Earth inside the requested window."""

    id: str
    name: str
    hazardous: bool
    diameter_m_min: float
    diameter_m_max: float
    approach: CloseApproach
    orbit: Orbit | None


class ApproachesResponse(BaseModel):
    start_date: date
    end_date: date
    count: int
    orbits_missing: int
    items: list[Approach]


class NeoDetail(BaseModel):
    id: str
    name: str
    hazardous: bool
    diameter_m_min: float
    diameter_m_max: float
    orbit: Orbit | None
    approaches: list[CloseApproach]
    next_approach: CloseApproach | None


class Health(BaseModel):
    status: str
    redis: str
    nasa_rate_limit_remaining: int | None
