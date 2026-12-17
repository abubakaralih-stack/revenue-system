import os
import pytest
from fastapi.testclient import TestClient

# Ensure env is loaded before app import
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg2://erp_user:erp_password@localhost:5433/ecommerce_erp")

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    return TestClient(app)


@pytest.fixture(scope="session")
def admin_token(client):
    r = client.post("/api/auth/login", json={"email": "admin@erp.com", "password": "admin123"})
    assert r.status_code == 200
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def staff_token(client):
    r = client.post("/api/auth/login", json={"email": "staff@erp.com", "password": "staff123"})
    assert r.status_code == 200
    return r.json()["access_token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}
