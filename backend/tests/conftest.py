import json
from pathlib import Path

import pytest

FIXTURES = Path(__file__).parent / "fixtures"


def load_fixture(name: str) -> dict:
    return json.loads((FIXTURES / name).read_text())


@pytest.fixture
def feed_raw() -> dict:
    return load_fixture("feed.json")


@pytest.fixture
def neo_raw() -> dict:
    """A potentially hazardous asteroid, 481457 (2006 XD2)."""
    return load_fixture("neo_2481457.json")
