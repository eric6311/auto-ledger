from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import verify_bearer_token
from app.config import settings
from app.schemas import (
    AssetOverviewResponse,
    AssetSnapshotItem,
    BankDepositItem,
    BankDepositUpdateRequest,
    FundBaselineUpdateRequest,
    FundItem,
    HealthResponse,
    SyncResponse,
    TaiwanStockItem,
    TaiwanStockUpdateRequest,
)
from app.services import assets as asset_service

router = APIRouter(prefix="/api/v1", dependencies=[Depends(verify_bearer_token)])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        mode="gcp_secret_manager" if settings.use_gcp_secret_manager else "local",
        gmail_configured=bool(settings.gmail_oauth_json.strip()),
    )


@router.get("/assets/overview", response_model=AssetOverviewResponse)
def get_overview() -> AssetOverviewResponse:
    return asset_service.get_asset_overview()


@router.get("/assets/snapshots", response_model=list[AssetSnapshotItem])
def get_snapshots() -> list[AssetSnapshotItem]:
    return asset_service.get_asset_snapshots()


@router.post("/assets/snapshots", response_model=AssetSnapshotItem)
def create_snapshot() -> AssetSnapshotItem:
    return asset_service.record_asset_snapshot()


@router.get("/assets/banks", response_model=list[BankDepositItem])
def list_banks() -> list[BankDepositItem]:
    return asset_service.get_bank_deposits()


@router.put("/assets/banks/{bank_code}", response_model=BankDepositItem)
def update_bank(bank_code: str, payload: BankDepositUpdateRequest) -> BankDepositItem:
    updated = asset_service.update_bank_deposit(bank_code, payload)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bank not found")
    asset_service.record_asset_snapshot()
    return updated


@router.get("/assets/funds", response_model=list[FundItem])
def list_funds() -> list[FundItem]:
    return asset_service.get_funds()


@router.put("/assets/funds/{fund_code}/baseline", response_model=FundItem)
def update_fund_baseline(fund_code: str, payload: FundBaselineUpdateRequest) -> FundItem:
    updated = asset_service.update_fund_baseline(fund_code, payload)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fund not found")
    asset_service.record_asset_snapshot()
    return updated


@router.get("/assets/stocks", response_model=list[TaiwanStockItem])
def list_stocks() -> list[TaiwanStockItem]:
    return asset_service.get_taiwan_stocks()


@router.put("/assets/stocks/{broker_code}", response_model=TaiwanStockItem)
def update_stock(broker_code: str, payload: TaiwanStockUpdateRequest) -> TaiwanStockItem:
    updated = asset_service.update_taiwan_stock(broker_code, payload)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Broker not found")
    asset_service.record_asset_snapshot()
    return updated


@router.post("/assets/sync", response_model=SyncResponse)
def sync_assets() -> SyncResponse:
    return asset_service.trigger_asset_sync()
