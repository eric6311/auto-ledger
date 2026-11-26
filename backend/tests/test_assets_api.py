from pathlib import Path
from fastapi.testclient import TestClient
import pytest

from app.config import settings
from app.database import init_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_ledger.db"
    monkeypatch.setattr(settings, "database_path", str(db_file))
    monkeypatch.setattr(settings, "app_api_token", "test-secret-token")
    init_db(str(db_file))
    with TestClient(app) as test_client:
        yield test_client


def test_health_requires_bearer_token(client: TestClient):
    res_unauth = client.get("/api/v1/health")
    assert res_unauth.status_code == 401

    res_wrong = client.get("/api/v1/health", headers={"Authorization": "Bearer wrong"})
    assert res_wrong.status_code == 401

    res_ok = client.get("/api/v1/health", headers={"Authorization": "Bearer test-secret-token"})
    assert res_ok.status_code == 200
    assert res_ok.json()["status"] == "ok"


def test_overview_and_manual_updates(client: TestClient):
    headers = {"Authorization": "Bearer test-secret-token"}

    overview = client.get("/api/v1/assets/overview", headers=headers)
    assert overview.status_code == 200
    data = overview.json()
    assert data["bank_deposit_total"] == 641186.0
    assert data["taiwan_stock_total"] == 152650.0
    assert data["fund_total"] == 747195.09
    assert data["total_assets"] == 1541031.09

    # Update Cathay bank deposit manually
    update_bank = client.put(
        "/api/v1/assets/banks/cathay",
        headers=headers,
        json={
            "twd_balance": 50000,
            "fx_twd_balance": 0,
            "statement_date": "2026-11-26",
            "note": "手動補登測試",
        },
    )
    assert update_bank.status_code == 200
    assert update_bank.json()["total_balance"] == 50000.0

    # Update fund baseline units
    update_fund = client.put(
        "/api/v1/assets/funds/A36004/baseline",
        headers=headers,
        json={"baseline_date": "2024-12-07", "baseline_units": 100.0},
    )
    assert update_fund.status_code == 200
    assert update_fund.json()["total_units"] == 405.1

    # Verify overview reflects both updates
    overview_after = client.get("/api/v1/assets/overview", headers=headers).json()
    assert overview_after["bank_deposit_total"] == 691186.0
    assert overview_after["total_assets"] > 1541031.09
