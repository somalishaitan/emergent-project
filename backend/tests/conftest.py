"""Shared pytest fixtures for FinnSol backend tests."""
import os
import requests
import pytest
from dotenv import load_dotenv
from pathlib import Path

# Load frontend .env for EXPO_PUBLIC_BACKEND_URL (the public URL)
load_dotenv(Path(__file__).parent.parent.parent / "frontend" / ".env")

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
ACCESS_CODE = "Naantali"


@pytest.fixture(scope="session")
def base_url() -> str:
    return BASE_URL


@pytest.fixture
def api_client():
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


@pytest.fixture
def auth_token(api_client) -> str:
    resp = api_client.post(f"{BASE_URL}/api/auth/verify", json={"code": ACCESS_CODE})
    assert resp.status_code == 200, f"Auth failed: {resp.text}"
    return resp.json()["token"]


@pytest.fixture
def auth_headers(auth_token):
    return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}
