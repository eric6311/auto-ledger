import { demoAssetsApi } from "./demoData";
import type {
  AssetOverview,
  AssetSnapshot,
  BankDeposit,
  FundItem,
  SyncResponse,
  TaiwanStockItem,
} from "./types";

const TOKEN_STORAGE_KEY = "auto_ledger_api_token";

export const IS_DEMO_MODE =
  import.meta.env.VITE_DEMO_MODE === "true" ||
  (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1");

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const realAssetsApi = {
  getOverview: () => apiFetch<AssetOverview>("/api/v1/assets/overview"),
  getSnapshots: () => apiFetch<AssetSnapshot[]>("/api/v1/assets/snapshots"),
  getBanks: () => apiFetch<BankDeposit[]>("/api/v1/assets/banks"),
  updateBank: (
    bankCode: string,
    payload: { twd_balance: number; fx_twd_balance: number; statement_date: string; note: string }
  ) =>
    apiFetch<BankDeposit>(`/api/v1/assets/banks/${bankCode}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getFunds: () => apiFetch<FundItem[]>("/api/v1/assets/funds"),
  updateFundBaseline: (
    fundCode: string,
    payload: { baseline_date: string; baseline_units: number; latest_nav?: number; nav_date?: string }
  ) =>
    apiFetch<FundItem>(`/api/v1/assets/funds/${fundCode}/baseline`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getStocks: () => apiFetch<TaiwanStockItem[]>("/api/v1/assets/stocks"),
  updateStock: (
    brokerCode: string,
    payload: { market_value: number; unrealized_pnl: number; data_timestamp: string; highlight_note: string }
  ) =>
    apiFetch<TaiwanStockItem>(`/api/v1/assets/stocks/${brokerCode}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  syncAssets: () => apiFetch<SyncResponse>("/api/v1/assets/sync", { method: "POST" }),
};

export const assetsApi = IS_DEMO_MODE ? demoAssetsApi : realAssetsApi;
