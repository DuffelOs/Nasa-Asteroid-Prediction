"""Turn NASA NeoWs JSON into our models.

NASA sends most numbers as strings (sometimes like ".675"), includes close approaches to
other planets, and embeds request URLs (which can contain the API key) in `links` fields.
"""

from datetime import UTC, datetime
from typing import Any

from app.models import CloseApproach, NeoDetail, Orbit

_ORBIT_FIELDS = {
    "a_au": "semi_major_axis",
    "e": "eccentricity",
    "i_deg": "inclination",
    "om_deg": "ascending_node_longitude",
    "w_deg": "perihelion_argument",
    "ma_deg": "mean_anomaly",
    "epoch_jd": "epoch_osculation",
    "period_days": "orbital_period",
}


def strip_links(obj: Any) -> Any:
    """Recursively drop every `links` key so request URLs never reach the cache or clients."""
    if isinstance(obj, dict):
        return {k: strip_links(v) for k, v in obj.items() if k != "links"}
    if isinstance(obj, list):
        return [strip_links(v) for v in obj]
    return obj


def parse_orbit(raw_neo: dict) -> Orbit | None:
    """Orbital elements, or None if NASA didn't send a complete, numeric set."""
    od = raw_neo.get("orbital_data")
    if not od:
        return None
    try:
        values = {ours: float(od[theirs]) for ours, theirs in _ORBIT_FIELDS.items()}
    except (KeyError, TypeError, ValueError):
        return None
    orbit_class = (od.get("orbit_class") or {}).get("orbit_class_type")
    return Orbit(**values, orbit_class=orbit_class)


def parse_close_approach(raw: dict) -> CloseApproach:
    when = datetime.strptime(raw["close_approach_date_full"], "%Y-%b-%d %H:%M")
    return CloseApproach(
        datetime_utc=when.replace(tzinfo=UTC),
        epoch_ms=int(raw["epoch_date_close_approach"]),
        miss_distance_km=float(raw["miss_distance"]["kilometers"]),
        miss_distance_lunar=float(raw["miss_distance"]["lunar"]),
        velocity_kms=float(raw["relative_velocity"]["kilometers_per_second"]),
    )


def earth_approaches(raw_neo: dict) -> list[CloseApproach]:
    """Close approaches to Earth only, oldest first."""
    approaches = [
        parse_close_approach(c)
        for c in raw_neo.get("close_approach_data", [])
        if c.get("orbiting_body") == "Earth"
    ]
    return sorted(approaches, key=lambda c: c.epoch_ms)


def diameter_m(raw_neo: dict) -> tuple[float, float]:
    meters = raw_neo["estimated_diameter"]["meters"]
    return float(meters["estimated_diameter_min"]), float(meters["estimated_diameter_max"])


def parse_neo_detail(raw_neo: dict, now: datetime) -> NeoDetail:
    approaches = earth_approaches(raw_neo)
    upcoming = [c for c in approaches if c.datetime_utc >= now]
    d_min, d_max = diameter_m(raw_neo)
    return NeoDetail(
        id=str(raw_neo["id"]),
        name=raw_neo["name"],
        hazardous=bool(raw_neo["is_potentially_hazardous_asteroid"]),
        diameter_m_min=d_min,
        diameter_m_max=d_max,
        orbit=parse_orbit(raw_neo),
        approaches=approaches,
        next_approach=upcoming[0] if upcoming else None,
    )


def feed_entries(raw_feed: dict) -> list[dict]:
    """The feed groups objects by date; flatten them into one list."""
    return [neo for day in raw_feed.get("near_earth_objects", {}).values() for neo in day]
