export interface AssetAllocationItem {
  category: "fund" | "taiwan_stock" | "bank_deposit" | string;
  label: string;
  amount: number;
  percentage: number;
}

export interface AssetOverview {
  total_assets: number;
  fund_total: number;
  taiwan_stock_total: number;
  bank_deposit_total: number;
  allocations: AssetAllocationItem[];
  last_updated_at: string;
  excludes_liabilities_note: string;
}

export interface AssetSnapshot {
  id: number;
  snapshot_date: string;
  total_assets: number;
  fund_total: number;
  taiwan_stock_total: number;
  bank_deposit_total: number;
  created_at: string;
}

export interface BankDeposit {
  bank_code: string;
  bank_name: string;
  twd_balance: number;
  fx_twd_balance: number;
  total_balance: number;
  statement_date: string;
  source: string;
  note: string;
  updated_at: string;
}

export interface FundItem {
  fund_code: string;
  fund_name: string;
  baseline_date: string;
  baseline_units: number;
  accumulated_units: number;
  total_units: number;
  latest_nav: number;
  nav_date: string;
  market_value: number;
  invested_amount: number;
  updated_at: string;
}

export interface TaiwanStockItem {
  broker_code: string;
  broker_name: string;
  market_value: number;
  unrealized_pnl: number;
  data_timestamp: string;
  highlight_note: string;
  source: string;
  updated_at: string;
}

export interface SyncResponse {
  status: string;
  gmail_configured: boolean;
  message: string;
  snapshot: AssetSnapshot;
}
