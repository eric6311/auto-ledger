from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    mode: str
    gmail_configured: bool


class BankDepositItem(BaseModel):
    bank_code: str
    bank_name: str
    twd_balance: float
    fx_twd_balance: float
    total_balance: float
    statement_date: str
    source: str
    note: str = ""
    updated_at: str


class BankDepositUpdateRequest(BaseModel):
    twd_balance: float = Field(ge=0)
    fx_twd_balance: float = Field(default=0, ge=0)
    statement_date: str = Field(min_length=4, max_length=20)
    note: str = ""


class FundItem(BaseModel):
    fund_code: str
    fund_name: str
    baseline_date: str
    baseline_units: float
    accumulated_units: float
    total_units: float
    latest_nav: float
    nav_date: str
    market_value: float
    invested_amount: float
    updated_at: str


class FundBaselineUpdateRequest(BaseModel):
    baseline_date: str = Field(min_length=4, max_length=20)
    baseline_units: float = Field(ge=0)
    latest_nav: float | None = Field(default=None, gt=0)
    nav_date: str | None = None


class TaiwanStockItem(BaseModel):
    broker_code: str
    broker_name: str
    market_value: float
    unrealized_pnl: float
    data_timestamp: str
    highlight_note: str = ""
    source: str
    updated_at: str


class TaiwanStockUpdateRequest(BaseModel):
    market_value: float = Field(ge=0)
    unrealized_pnl: float
    data_timestamp: str = Field(min_length=4, max_length=32)
    highlight_note: str = ""


class AssetAllocationItem(BaseModel):
    category: str
    label: str
    amount: float
    percentage: float


class AssetOverviewResponse(BaseModel):
    total_assets: float
    fund_total: float
    taiwan_stock_total: float
    bank_deposit_total: float
    allocations: list[AssetAllocationItem]
    last_updated_at: str
    excludes_liabilities_note: str


class AssetSnapshotItem(BaseModel):
    id: int
    snapshot_date: str
    total_assets: float
    fund_total: float
    taiwan_stock_total: float
    bank_deposit_total: float
    created_at: str


class SyncResponse(BaseModel):
    status: str
    gmail_configured: bool
    message: str
    snapshot: AssetSnapshotItem
