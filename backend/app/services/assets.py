from datetime import date, datetime, timezone
import sqlite3

from app.config import settings
from app.database import get_connection
from app.schemas import (
    AssetAllocationItem,
    AssetOverviewResponse,
    AssetSnapshotItem,
    BankDepositItem,
    BankDepositUpdateRequest,
    FundBaselineUpdateRequest,
    FundItem,
    SyncResponse,
    TaiwanStockItem,
    TaiwanStockUpdateRequest,
)


def _row_to_bank(row: sqlite3.Row) -> BankDepositItem:
    total = round(row["twd_balance"] + row["fx_twd_balance"], 2)
    return BankDepositItem(
        bank_code=row["bank_code"],
        bank_name=row["bank_name"],
        twd_balance=row["twd_balance"],
        fx_twd_balance=row["fx_twd_balance"],
        total_balance=total,
        statement_date=row["statement_date"],
        source=row["source"],
        note=row["note"],
        updated_at=row["updated_at"],
    )


def _row_to_fund(row: sqlite3.Row) -> FundItem:
    total_units = round(row["baseline_units"] + row["accumulated_units"], 4)
    market_value = round(total_units * row["latest_nav"], 2)
    return FundItem(
        fund_code=row["fund_code"],
        fund_name=row["fund_name"],
        baseline_date=row["baseline_date"],
        baseline_units=row["baseline_units"],
        accumulated_units=row["accumulated_units"],
        total_units=total_units,
        latest_nav=row["latest_nav"],
        nav_date=row["nav_date"],
        market_value=market_value,
        invested_amount=row["invested_amount"],
        updated_at=row["updated_at"],
    )


def _row_to_stock(row: sqlite3.Row) -> TaiwanStockItem:
    return TaiwanStockItem(
        broker_code=row["broker_code"],
        broker_name=row["broker_name"],
        market_value=row["market_value"],
        unrealized_pnl=row["unrealized_pnl"],
        data_timestamp=row["data_timestamp"],
        highlight_note=row["highlight_note"],
        source=row["source"],
        updated_at=row["updated_at"],
    )


def _row_to_snapshot(row: sqlite3.Row) -> AssetSnapshotItem:
    return AssetSnapshotItem(
        id=row["id"],
        snapshot_date=row["snapshot_date"],
        total_assets=row["total_assets"],
        fund_total=row["fund_total"],
        taiwan_stock_total=row["taiwan_stock_total"],
        bank_deposit_total=row["bank_deposit_total"],
        created_at=row["created_at"],
    )


def get_bank_deposits(db_path: str | None = None) -> list[BankDepositItem]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM bank_deposits ORDER BY (twd_balance + fx_twd_balance) DESC, bank_code ASC"
        ).fetchall()
    return [_row_to_bank(r) for r in rows]


def update_bank_deposit(
    bank_code: str, payload: BankDepositUpdateRequest, db_path: str | None = None
) -> BankDepositItem | None:
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            UPDATE bank_deposits
            SET twd_balance = ?, fx_twd_balance = ?, statement_date = ?,
                source = 'manual', note = ?, updated_at = ?
            WHERE bank_code = ?
            """,
            (
                payload.twd_balance,
                payload.fx_twd_balance,
                payload.statement_date,
                payload.note,
                now,
                bank_code,
            ),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM bank_deposits WHERE bank_code = ?", (bank_code,)).fetchone()
    return _row_to_bank(row)


def get_funds(db_path: str | None = None) -> list[FundItem]:
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM funds ORDER BY fund_code ASC").fetchall()
    return [_row_to_fund(r) for r in rows]


def update_fund_baseline(
    fund_code: str, payload: FundBaselineUpdateRequest, db_path: str | None = None
) -> FundItem | None:
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(db_path) as conn:
        existing = conn.execute("SELECT * FROM funds WHERE fund_code = ?", (fund_code,)).fetchone()
        if not existing:
            return None
        new_nav = payload.latest_nav if payload.latest_nav is not None else existing["latest_nav"]
        new_nav_date = payload.nav_date if payload.nav_date else existing["nav_date"]
        conn.execute(
            """
            UPDATE funds
            SET baseline_date = ?, baseline_units = ?, latest_nav = ?, nav_date = ?, updated_at = ?
            WHERE fund_code = ?
            """,
            (
                payload.baseline_date,
                payload.baseline_units,
                new_nav,
                new_nav_date,
                now,
                fund_code,
            ),
        )
        row = conn.execute("SELECT * FROM funds WHERE fund_code = ?", (fund_code,)).fetchone()
    return _row_to_fund(row)


def get_taiwan_stocks(db_path: str | None = None) -> list[TaiwanStockItem]:
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM taiwan_stocks ORDER BY broker_code ASC").fetchall()
    return [_row_to_stock(r) for r in rows]


def update_taiwan_stock(
    broker_code: str, payload: TaiwanStockUpdateRequest, db_path: str | None = None
) -> TaiwanStockItem | None:
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            UPDATE taiwan_stocks
            SET market_value = ?, unrealized_pnl = ?, data_timestamp = ?,
                highlight_note = ?, source = 'manual', updated_at = ?
            WHERE broker_code = ?
            """,
            (
                payload.market_value,
                payload.unrealized_pnl,
                payload.data_timestamp,
                payload.highlight_note,
                now,
                broker_code,
            ),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM taiwan_stocks WHERE broker_code = ?", (broker_code,)).fetchone()
    return _row_to_stock(row)


def get_asset_overview(db_path: str | None = None) -> AssetOverviewResponse:
    banks = get_bank_deposits(db_path)
    funds = get_funds(db_path)
    stocks = get_taiwan_stocks(db_path)

    bank_total = round(sum(b.total_balance for b in banks), 2)
    fund_total = round(sum(f.market_value for f in funds), 2)
    stock_total = round(sum(s.market_value for s in stocks), 2)
    total_assets = round(fund_total + stock_total + bank_total, 2)

    def pct(val: float) -> float:
        return round((val / total_assets) * 100, 1) if total_assets > 0 else 0.0

    timestamps = [b.updated_at for b in banks] + [f.updated_at for f in funds] + [s.updated_at for s in stocks]
    last_updated = max(timestamps) if timestamps else datetime.now(timezone.utc).isoformat()

    allocations = [
        AssetAllocationItem(category="fund", label="基金市值", amount=fund_total, percentage=pct(fund_total)),
        AssetAllocationItem(category="taiwan_stock", label="台股庫存", amount=stock_total, percentage=pct(stock_total)),
        AssetAllocationItem(category="bank_deposit", label="銀行存款", amount=bank_total, percentage=pct(bank_total)),
    ]

    return AssetOverviewResponse(
        total_assets=total_assets,
        fund_total=fund_total,
        taiwan_stock_total=stock_total,
        bank_deposit_total=bank_total,
        allocations=allocations,
        last_updated_at=last_updated,
        excludes_liabilities_note="總資產僅統計基金、台股庫存與銀行存款（不計入信用貸款負債）。",
    )


def get_asset_snapshots(db_path: str | None = None) -> list[AssetSnapshotItem]:
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM asset_snapshots ORDER BY snapshot_date ASC").fetchall()
    return [_row_to_snapshot(r) for r in rows]


def record_asset_snapshot(snapshot_date: str | None = None, db_path: str | None = None) -> AssetSnapshotItem:
    overview = get_asset_overview(db_path)
    snap_date = snapshot_date or date.today().isoformat()
    now = datetime.now(timezone.utc).isoformat()

    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO asset_snapshots (
                snapshot_date, total_assets, fund_total, taiwan_stock_total,
                bank_deposit_total, created_at
            ) VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(snapshot_date) DO UPDATE SET
                total_assets = excluded.total_assets,
                fund_total = excluded.fund_total,
                taiwan_stock_total = excluded.taiwan_stock_total,
                bank_deposit_total = excluded.bank_deposit_total,
                created_at = excluded.created_at
            """,
            (
                snap_date,
                overview.total_assets,
                overview.fund_total,
                overview.taiwan_stock_total,
                overview.bank_deposit_total,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM asset_snapshots WHERE snapshot_date = ?", (snap_date,)).fetchone()
    return _row_to_snapshot(row)


def trigger_asset_sync(db_path: str | None = None) -> SyncResponse:
    gmail_configured = bool(settings.gmail_oauth_json.strip())
    snapshot = record_asset_snapshot(db_path=db_path)
    if gmail_configured:
        msg = "已更新資產快照；Gmail OAuth 已設定，可擴充執行信件與對帳單同步。"
    else:
        msg = "已重新計算最新總資產並更新今日快照（目前尚未設定 Gmail OAuth，使用基準資料與手動補登）。"
    return SyncResponse(
        status="ok",
        gmail_configured=gmail_configured,
        message=msg,
        snapshot=snapshot,
    )
