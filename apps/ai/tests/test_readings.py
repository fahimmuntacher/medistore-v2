import hashlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from medistore_ai.app import create_app
from medistore_ai.readers import load_samples
from medistore_ai.settings import Settings

TOKEN = "test-token-test-token"
AUTH = {"Authorization": f"Bearer {TOKEN}"}
IMAGES = Path(__file__).resolve().parents[2] / "web" / "public" / "samples" / "prescriptions"


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings(token=TOKEN, max_bytes=500_000)))


def post(client: TestClient, content: bytes, content_type: str = "image/png", **headers: str):
    return client.post(
        "/v1/readings", content=content, headers={**AUTH, "Content-Type": content_type, **headers}
    )


@pytest.mark.parametrize("sample", load_samples(), ids=lambda sample: sample.file)
def test_reads_each_sample_the_website_offers(client: TestClient, sample) -> None:
    content = (IMAGES / sample.file).read_bytes()
    assert hashlib.sha256(content).hexdigest() == sample.sha256

    response = post(client, content)
    assert response.status_code == 200
    body = response.json()
    assert body["reader"] == "demo"
    assert [line["name"] for line in body["lines"]] == [line.name for line in sample.lines]
    assert {"rawText", "dosageForm", "confidence"} <= body["lines"][0].keys()


def test_never_invents_medicines_for_an_unknown_photo(client: TestClient) -> None:
    response = post(client, b"some other photo")
    assert response.status_code == 422
    assert "sample" in response.json()["detail"]


@pytest.mark.parametrize("header", ["", "Bearer wrong", TOKEN])
def test_needs_the_service_token(client: TestClient, header: str) -> None:
    assert post(client, b"x", Authorization=header).status_code == 401


def test_checks_the_file_before_reading_it(client: TestClient) -> None:
    assert post(client, b"x", "text/html").status_code == 415
    assert post(client, b"").status_code == 400
    assert post(client, b"x" * 500_001).status_code == 413


def test_refuses_to_start_with_a_weak_token() -> None:
    with pytest.raises(ValueError, match="token"):
        Settings(token="short")


def test_health_is_open(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok", "reader": "demo"}
