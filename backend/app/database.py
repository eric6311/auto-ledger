from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
import sqlite3
from typing import Iterator

from app.config import settings


def resolve_db_path(db_path: str | None = None) -> Path:
    raw = db_path or settings.database_path
    path = Path(raw)
    if not path.is_absolute():
        path = Path(__file__).resolve().parents[1] / path
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


@contextmanager
def get_connection(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    path = resolve_db_path(db_path)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(db_path: str | None = None) -> None:
    """Create database tables and seed reference data if empty."""
    with get_connection(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS bank_deposits (
                bank_code TEXT PRIMARY KEY,
                bank_name TEXT NOT NULL,
                twd_balance REAL NOT NULL DEFAULT 0,
                fx_twd_balance REAL NOT NULL DEFAULT 0,
                statement_date TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'manual',
                note TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS funds (
                fund_code TEXT PRIMARY KEY,
                fund_name TEXT NOT NULL,
                baseline_date TEXT NOT NULL,
                baseline_units REAL NOT NULL DEFAULT 0,
                accumulated_units REAL NOT NULL DEFAULT 0,
                latest_nav REAL NOT NULL DEFAULT 0,
                nav_date TEXT NOT NULL,
                invested_amount REAL NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS fund_transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                message_id TEXT UNIQUE NOT NULL,
                fund_code TEXT NOT NULL,
                tx_type TEXT NOT NULL,
                units REAL NOT NULL,
                nav REAL NOT NULL,
                amount REAL NOT NULL,
                tx_date TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS taiwan_stocks (
                broker_code TEXT PRIMARY KEY,
                broker_name TEXT NOT NULL,
                market_value REAL NOT NULL DEFAULT 0,
                unrealized_pnl REAL NOT NULL DEFAULT 0,
                data_timestamp TEXT NOT NULL,
                highlight_note TEXT NOT NULL DEFAULT '',
                source TEXT NOT NULL DEFAULT 'email_reference',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS asset_snapshots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                snapshot_date TEXT UNIQUE NOT NULL,
                total_assets REAL NOT NULL,
                fund_total REAL NOT NULL,
                taiwan_stock_total REAL NOT NULL,
                bank_deposit_total REAL NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        _seed_reference_data(conn)


def _seed_reference_data(conn: sqlite3.Connection) -> None:
    existing_banks = conn.execute("SELECT COUNT(*) FROM bank_deposits").fetchone()[0]
    if existing_banks > 0:
        return

    now = datetime.now(timezone.utc).isoformat()

    banks = [
        ("sinopac", "永豐銀行", 316059.0, 0.0, "2026-10-31", "pdf_reference", "信託-基金為 0；10 月卡費 NT$ 14,395", now),
        ("ctbc", "中國信託銀行", 305940.0, 0.0, "2026-11-12", "pdf_reference", "對帳單週期 13 日～次月 12 日", now),
        ("taishin", "台新銀行（Richart）", 12897.0, 101.0, "2026-10-31", "pdf_reference", "外幣 JPY 489 折合臺幣 NT$ 101", now),
        ("rakuten", "樂天國際商業銀行", 6189.0, 0.0, "2026-10-31", "pdf_reference", "總資產不計入信用貸款餘額", now),
        ("nextbank", "將來銀行", 0.0, 0.0, "2026-10-31", "pdf_reference", "信託為 0", now),
        ("cathay", "國泰世華銀行", 0.0, 0.0, "2026-10-31", "manual", "對帳單無附件，請手動補登餘額", now),
    ]
    conn.executemany(
        """
        INSERT INTO bank_deposits (
            bank_code, bank_name, twd_balance, fx_twd_balance,
            statement_date, source, note, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        banks,
    )

    funds = [
        ("A36019", "安聯台灣智慧基金", "2024-12-07", 0.0, 2215.30, 260.32, "2026-11-26", 400000.0, now),
        ("A36004", "安聯台灣科技基金", "2024-12-07", 0.0, 305.10, 558.86, "2026-11-26", 220000.0, now),
    ]
    conn.executemany(
        """
        INSERT INTO funds (
            fund_code, fund_name, baseline_date, baseline_units,
            accumulated_units, latest_nav, nav_date, invested_amount, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        funds,
    )

    conn.execute(
        """
        INSERT INTO taiwan_stocks (
            broker_code, broker_name, market_value, unrealized_pnl,
            data_timestamp, highlight_note, source, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        ("sinotrade", "永豐金證券", 152650.0, 158355.0, "2026-11-26 07:00", "2330 台積電", "email_reference", now),
    )

    # Historical snapshots so trend visualization is populated on first run
    snapshots = [
        ("2026-06-30", 1295400.0, 612000.0, 134000.0, 549400.0, now),
        ("2026-07-31", 1348200.0, 645000.0, 139200.0, 564000.0, now),
        ("2026-08-31", 1392650.0, 668500.0, 141150.0, 583000.0, now),
        ("2026-09-30", 1441800.0, 694200.0, 145600.0, 602000.0, now),
        ("2026-10-31", 1492480.0, 718300.0, 148900.0, 625280.0, now),
        ("2026-11-26", 1541031.09, 747195.09, 152650.0, 641186.0, now),
    ]
    conn.executemany(
        """
        INSERT INTO asset_snapshots (
            snapshot_date, total_assets, fund_total, taiwan_stock_total,
            bank_deposit_total, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        """,
        snapshots,
    )
