import type {
  AssetOverview,
  AssetSnapshot,
  BankDeposit,
  FundItem,
  SyncResponse,
  TaiwanStockItem,
} from "./types";

const initialBanks: BankDeposit[] = [
  {
    bank_code: "cathay",
    bank_name: "國泰世華銀行",
    twd_balance: 285000,
    fx_twd_balance: 95000,
    total_balance: 380000,
    statement_date: "2026-11-25",
    source: "statement",
    note: "薪轉與美元活存",
    updated_at: "2026-11-26T10:00:00+08:00",
  },
  {
    bank_code: "esun",
    bank_name: "玉山銀行",
    twd_balance: 162000,
    fx_twd_balance: 48000,
    total_balance: 210000,
    statement_date: "2026-11-25",
    source: "statement",
    note: "日幣旅費專戶",
    updated_at: "2026-11-26T10:00:00+08:00",
  },
  {
    bank_code: "richart",
    bank_name: "台新 Richart",
    twd_balance: 145000,
    fx_twd_balance: 0,
    total_balance: 145000,
    statement_date: "2026-11-24",
    source: "manual",
    note: "緊急預備金",
    updated_at: "2026-11-24T21:15:00+08:00",
  },
  {
    bank_code: "linebank",
    bank_name: "LINE Bank",
    twd_balance: 68000,
    fx_twd_balance: 0,
    total_balance: 68000,
    statement_date: "2026-11-22",
    source: "manual",
    note: "日常消費扣款",
    updated_at: "2026-11-22T18:30:00+08:00",
  },
];

const initialFunds: FundItem[] = [
  {
    fund_code: "F001",
    fund_name: "安聯收益成長基金-AM穩定月收類股",
    baseline_date: "2025-01-01",
    baseline_units: 1850.5,
    accumulated_units: 620.25,
    total_units: 2470.75,
    latest_nav: 215.4,
    nav_date: "2026-11-25",
    market_value: 532200,
    invested_amount: 465000,
    updated_at: "2026-11-26T09:00:00+08:00",
  },
  {
    fund_code: "F002",
    fund_name: "摩根全球創新成長基金",
    baseline_date: "2025-03-15",
    baseline_units: 820.0,
    accumulated_units: 410.8,
    total_units: 1230.8,
    latest_nav: 298.5,
    nav_date: "2026-11-25",
    market_value: 367394,
    invested_amount: 310000,
    updated_at: "2026-11-26T09:00:00+08:00",
  },
];

const initialStocks: TaiwanStockItem[] = [
  {
    broker_code: "sinopac",
    broker_name: "永豐金證券",
    market_value: 418500,
    unrealized_pnl: 64200,
    data_timestamp: "2026-11-26 13:30",
    highlight_note: "0050 / 006208 / 台積電零股",
    source: "manual",
    updated_at: "2026-11-26T14:00:00+08:00",
  },
];

const initialSnapshots: AssetSnapshot[] = [
  {
    id: 1,
    snapshot_date: "2026-06-30",
    total_assets: 1715000,
    fund_total: 745000,
    taiwan_stock_total: 310000,
    bank_deposit_total: 660000,
    created_at: "2026-06-30T22:00:00+08:00",
  },
  {
    id: 2,
    snapshot_date: "2026-07-31",
    total_assets: 1782000,
    fund_total: 778000,
    taiwan_stock_total: 332000,
    bank_deposit_total: 672000,
    created_at: "2026-07-31T22:00:00+08:00",
  },
  {
    id: 3,
    snapshot_date: "2026-08-31",
    total_assets: 1846000,
    fund_total: 805000,
    taiwan_stock_total: 356000,
    bank_deposit_total: 685000,
    created_at: "2026-08-31T22:00:00+08:00",
  },
  {
    id: 4,
    snapshot_date: "2026-09-30",
    total_assets: 1938000,
    fund_total: 842000,
    taiwan_stock_total: 378000,
    bank_deposit_total: 718000,
    created_at: "2026-09-30T22:00:00+08:00",
  },
  {
    id: 5,
    snapshot_date: "2026-10-31",
    total_assets: 2041000,
    fund_total: 876000,
    taiwan_stock_total: 395000,
    bank_deposit_total: 770000,
    created_at: "2026-10-31T22:00:00+08:00",
  },
  {
    id: 6,
    snapshot_date: "2026-11-26",
    total_assets: 2121094,
    fund_total: 899594,
    taiwan_stock_total: 418500,
    bank_deposit_total: 803000,
    created_at: "2026-11-26T22:00:00+08:00",
  },
];

let banksState = structuredClone(initialBanks);
let fundsState = structuredClone(initialFunds);
let stocksState = structuredClone(initialStocks);
let snapshotsState = structuredClone(initialSnapshots);

function computeTotals() {
  const bankTotal = banksState.reduce((s, b) => s + b.total_balance, 0);
  const fundTotal = fundsState.reduce((s, f) => s + f.market_value, 0);
  const stockTotal = stocksState.reduce((s, st) => s + st.market_value, 0);
  const total = bankTotal + fundTotal + stockTotal;
  return { bankTotal, fundTotal, stockTotal, total };
}

export const demoAssetsApi = {
  async getOverview(): Promise<AssetOverview> {
    const { bankTotal, fundTotal, stockTotal, total } = computeTotals();
    const pct = (v: number) => (total > 0 ? Number(((v / total) * 100).toFixed(1)) : 0);
    return {
      total_assets: total,
      fund_total: fundTotal,
      taiwan_stock_total: stockTotal,
      bank_deposit_total: bankTotal,
      allocations: [
        { category: "fund", label: "基金市值", amount: fundTotal, percentage: pct(fundTotal) },
        { category: "taiwan_stock", label: "台股庫存", amount: stockTotal, percentage: pct(stockTotal) },
        { category: "bank_deposit", label: "銀行存款", amount: bankTotal, percentage: pct(bankTotal) },
      ],
      last_updated_at: "2026-11-26T22:00:00+08:00",
      excludes_liabilities_note: "靜態展示模式（此為虛擬範例資料，實際使用會連線本地後端）",
    };
  },

  async getSnapshots(): Promise<AssetSnapshot[]> {
    return structuredClone(snapshotsState);
  },

  async getBanks(): Promise<BankDeposit[]> {
    return structuredClone(banksState);
  },

  async updateBank(
    bankCode: string,
    payload: { twd_balance: number; fx_twd_balance: number; statement_date: string; note: string }
  ): Promise<BankDeposit> {
    const idx = banksState.findIndex((b) => b.bank_code === bankCode);
    if (idx === -1) throw new Error("Bank not found");
    const updated: BankDeposit = {
      ...banksState[idx],
      twd_balance: payload.twd_balance,
      fx_twd_balance: payload.fx_twd_balance,
      total_balance: payload.twd_balance + payload.fx_twd_balance,
      statement_date: payload.statement_date,
      note: payload.note,
      source: "manual",
      updated_at: new Date().toISOString(),
    };
    banksState[idx] = updated;
    return structuredClone(updated);
  },

  async getFunds(): Promise<FundItem[]> {
    return structuredClone(fundsState);
  },

  async updateFundBaseline(
    fundCode: string,
    payload: { baseline_date: string; baseline_units: number; latest_nav?: number; nav_date?: string }
  ): Promise<FundItem> {
    const idx = fundsState.findIndex((f) => f.fund_code === fundCode);
    if (idx === -1) throw new Error("Fund not found");
    const current = fundsState[idx];
    const totalUnits = payload.baseline_units + current.accumulated_units;
    const nav = payload.latest_nav ?? current.latest_nav;
    const updated: FundItem = {
      ...current,
      baseline_date: payload.baseline_date,
      baseline_units: payload.baseline_units,
      total_units: totalUnits,
      latest_nav: nav,
      market_value: Math.round(totalUnits * nav),
      updated_at: new Date().toISOString(),
    };
    fundsState[idx] = updated;
    return structuredClone(updated);
  },

  async getStocks(): Promise<TaiwanStockItem[]> {
    return structuredClone(stocksState);
  },

  async updateStock(
    brokerCode: string,
    payload: { market_value: number; unrealized_pnl: number; data_timestamp: string; highlight_note: string }
  ): Promise<TaiwanStockItem> {
    const idx = stocksState.findIndex((s) => s.broker_code === brokerCode);
    if (idx === -1) throw new Error("Stock broker not found");
    const updated: TaiwanStockItem = {
      ...stocksState[idx],
      ...payload,
      updated_at: new Date().toISOString(),
    };
    stocksState[idx] = updated;
    return structuredClone(updated);
  },

  async syncAssets(): Promise<SyncResponse> {
    const { bankTotal, fundTotal, stockTotal, total } = computeTotals();
    const today = new Date().toISOString().slice(0, 10);
    const snap: AssetSnapshot = {
      id: snapshotsState.length + 1,
      snapshot_date: today,
      total_assets: total,
      fund_total: fundTotal,
      taiwan_stock_total: stockTotal,
      bank_deposit_total: bankTotal,
      created_at: new Date().toISOString(),
    };
    const existingIdx = snapshotsState.findIndex((s) => s.snapshot_date === today);
    if (existingIdx >= 0) {
      snapshotsState[existingIdx] = snap;
    } else {
      snapshotsState.push(snap);
    }
    return {
      status: "ok",
      gmail_configured: false,
      message: "展示模式：已依目前編輯數值更新今日模擬快照！",
      snapshot: snap,
    };
  },
};
