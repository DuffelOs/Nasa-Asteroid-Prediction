from tests.conftest import FIXTURES


def test_fixtures_contain_no_api_key():
    for path in FIXTURES.glob("*.json"):
        text = path.read_text()
        assert "api_key" not in text, f"{path.name} contains an api_key"
        assert '"links"' not in text, f"{path.name} still has NASA links"
