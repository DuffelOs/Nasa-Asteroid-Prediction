from datetime import UTC, datetime

from app.parsing import (
    earth_approaches,
    feed_entries,
    parse_close_approach,
    parse_neo_detail,
    parse_orbit,
    strip_links,
)


def test_strip_links_removes_nested_links():
    raw = {
        "links": {"self": "http://x?api_key=SECRET"},
        "items": [{"id": "1", "links": {"self": "http://y?api_key=SECRET"}}],
        "nested": {"deep": {"links": {}, "keep": 1}},
    }
    cleaned = strip_links(raw)
    assert "SECRET" not in str(cleaned)
    assert cleaned == {"items": [{"id": "1"}], "nested": {"deep": {"keep": 1}}}


def test_parse_orbit_values(neo_raw):
    od = neo_raw["orbital_data"]
    orbit = parse_orbit(neo_raw)
    assert orbit is not None
    assert orbit.a_au == float(od["semi_major_axis"])
    assert orbit.e == float(od["eccentricity"])
    assert orbit.i_deg == float(od["inclination"])
    assert orbit.om_deg == float(od["ascending_node_longitude"])
    assert orbit.w_deg == float(od["perihelion_argument"])
    assert orbit.ma_deg == float(od["mean_anomaly"])
    assert orbit.epoch_jd == float(od["epoch_osculation"])
    assert orbit.period_days == float(od["orbital_period"])
    assert orbit.orbit_class == od["orbit_class"]["orbit_class_type"]


def test_parse_orbit_handles_leading_dot_strings(neo_raw):
    neo_raw["orbital_data"]["eccentricity"] = ".6758634748619897"
    assert parse_orbit(neo_raw).e == 0.6758634748619897


def test_parse_orbit_missing_field_returns_none(neo_raw):
    del neo_raw["orbital_data"]["eccentricity"]
    assert parse_orbit(neo_raw) is None


def test_parse_orbit_without_orbital_data_returns_none(neo_raw):
    del neo_raw["orbital_data"]
    assert parse_orbit(neo_raw) is None


def test_parse_close_approach_datetime():
    raw = {
        "close_approach_date_full": "2026-Dec-12 04:55",
        "epoch_date_close_approach": 1797051300000,
        "miss_distance": {"kilometers": "1752567.8", "lunar": "4.557"},
        "relative_velocity": {"kilometers_per_second": "4.2995"},
        "orbiting_body": "Earth",
    }
    ca = parse_close_approach(raw)
    assert ca.datetime_utc == datetime(2026, 12, 12, 4, 55, tzinfo=UTC)
    assert ca.epoch_ms == 1797051300000
    assert ca.miss_distance_km == 1752567.8
    assert ca.miss_distance_lunar == 4.557
    assert ca.velocity_kms == 4.2995


def test_earth_approaches_filters_other_bodies(neo_raw):
    bodies = {c["orbiting_body"] for c in neo_raw["close_approach_data"]}
    assert bodies - {"Earth"}, "fixture should include non-Earth approaches"
    earth_count = sum(c["orbiting_body"] == "Earth" for c in neo_raw["close_approach_data"])
    result = earth_approaches(neo_raw)
    assert len(result) == earth_count
    assert [c.epoch_ms for c in result] == sorted(c.epoch_ms for c in result)


def test_next_approach_is_first_future(neo_raw):
    now = datetime(2026, 12, 12, tzinfo=UTC)
    detail = parse_neo_detail(neo_raw, now)
    future = [c for c in detail.approaches if c.datetime_utc >= now]
    assert detail.next_approach == future[0]
    assert detail.hazardous is True
    assert detail.name == neo_raw["name"]


def test_next_approach_none_when_all_past(neo_raw):
    detail = parse_neo_detail(neo_raw, datetime(2300, 1, 1, tzinfo=UTC))
    assert detail.next_approach is None


def test_feed_entries_flattens_dates(feed_raw):
    entries = feed_entries(feed_raw)
    assert sorted(e["id"] for e in entries) == ["2481457", "3134259", "3653472"]
