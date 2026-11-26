import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  LogOut,
  Pencil,
  RefreshCw,
  TrendingUp,
  X,
} from "lucide-react";
import { assetsApi, clearStoredToken, getStoredToken, setStoredToken } from "./api";
import { AllocationDonut, CATEGORY_COLORS, SnapshotTrendChart, formatTWD } from "./components/Charts";
import type { AssetOverview, AssetSnapshot, BankDeposit, FundItem, TaiwanStockItem } from "./types";

type TabKey = "banks" | "funds" | "stocks";

function useCountUp(target: number, durationMs = 520): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || target === 0) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startVal = display === 0 ? target * 0.85 : display;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = Math.min((now - startTime) / durationMs, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return display;
}

export function App() {
  const [tokenInput, setTokenInput] = useState("local-dev-token-change-me");
  const [isAuthed, setIsAuthed] = useState<boolean>(() => Boolean(getStoredToken()));
  const [authError, setAuthError] = useState("");

  const [overview, setOverview] = useState<AssetOverview | null>(null);
  const [snapshots, setSnapshots] = useState<AssetSnapshot[]>([]);
  const [banks, setBanks] = useState<BankDeposit[]>([]);
  const [funds, setFunds] = useState<FundItem[]>([]);
  const [stocks, setStocks] = useState<TaiwanStockItem[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>("banks");
  const [trendMode, setTrendMode] = useState<"total" | "breakdown">("total");
  const [hideAmounts, setHideAmounts] = useState(false);

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<string>("");

  const [editingBank, setEditingBank] = useState<BankDeposit | null>(null);
  const [editingFund, setEditingFund] = useState<FundItem | null>(null);
  const [editingStock, setEditingStock] = useState<TaiwanStockItem | null>(null);

  const animatedTotal = useCountUp(overview?.total_assets ?? 0);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setAuthError("");
    try {
      const [ov, sn, bk, fd, st] = await Promise.all([
        assetsApi.getOverview(),
        assetsApi.getSnapshots(),
        assetsApi.getBanks(),
        assetsApi.getFunds(),
        assetsApi.getStocks(),
      ]);
      setOverview(ov);
      setSnapshots(sn);
      setBanks(bk);
      setFunds(fd);
      setStocks(st);
      setIsAuthed(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "載入失敗";
      if (msg === "UNAUTHORIZED") {
        clearStoredToken();
        setIsAuthed(false);
        setAuthError("Bearer Token 無效或已過期，請重新輸入。");
      } else {
        setBanner(`連線錯誤：${msg}`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthed) {
      void loadAll();
    }
  }, [isAuthed, loadAll]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredToken(tokenInput.trim());
    void loadAll();
  };

  const handleLogout = () => {
    clearStoredToken();
    setIsAuthed(false);
    setOverview(null);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await assetsApi.syncAssets();
      setBanner(res.message);
      await loadAll();
    } catch (err) {
      setBanner(`同步失敗：${err instanceof Error ? err.message : "未知錯誤"}`);
    } finally {
      setSyncing(false);
    }
  };

  if (!isAuthed) {
    return (
      <div className="auth-screen">
        <div className="card auth-card reveal">
          <div className="brand" style={{ marginBottom: 18 }}>
            <div className="brand-mark">A</div>
            <div>
              <h1>自動記帳</h1>
              <p>私人資產總覽系統</p>
            </div>
          </div>
          <p className="card-subtitle" style={{ marginBottom: 20, lineHeight: 1.6 }}>
            請輸入 API Bearer Token 連線至本地後端服務，預設開發 Token 已為您預填。
          </p>
          <form onSubmit={handleLogin}>
            <div className="form-field">
              <label htmlFor="api-token">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <KeyRound size={13} /> APP_API_TOKEN
                </span>
              </label>
              <input
                id="api-token"
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                required
              />
            </div>
            {authError && (
              <p style={{ color: "var(--negative)", fontSize: "0.84rem", marginTop: 0 }}>{authError}</p>
            )}
            <button type="submit" className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }}>
              連線並載入資產總覽
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Period-over-period snapshot delta
  const latestSnap = snapshots.length >= 1 ? snapshots[snapshots.length - 1] : null;
  const prevSnap = snapshots.length >= 2 ? snapshots[snapshots.length - 2] : null;
  const deltaAmount = latestSnap && prevSnap ? latestSnap.total_assets - prevSnap.total_assets : null;
  const deltaPct =
    deltaAmount !== null && prevSnap && prevSnap.total_assets > 0
      ? (deltaAmount / prevSnap.total_assets) * 100
      : null;

  const getSharePct = (category: string) =>
    overview?.allocations.find((a) => a.category === category)?.percentage ?? 0;

  const totalStockPnl = stocks.reduce((acc, s) => acc + s.unrealized_pnl, 0);
  const maskedClass = hideAmounts ? "masked-blur" : "";

  return (
    <div className="container reveal">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <h1>私人資產總覽</h1>
            <p>{overview?.excludes_liabilities_note ?? "彙整基金市值、台股庫存與銀行存款"}</p>
          </div>
        </div>
        <div className="actions">
          <button
            className="btn btn-ghost"
            onClick={() => setHideAmounts((v) => !v)}
            title={hideAmounts ? "顯示金額" : "隱藏金額"}
            aria-label={hideAmounts ? "顯示金額" : "隱藏金額"}
          >
            {hideAmounts ? <EyeOff size={16} /> : <Eye size={16} />}
            <span>{hideAmounts ? "顯示金額" : "隱藏金額"}</span>
          </button>
          <button className="btn btn-primary" onClick={handleSync} disabled={syncing || loading}>
            <RefreshCw size={15} className={syncing ? "spin" : ""} />
            {syncing ? "更新中..." : "更新資產快照"}
          </button>
          <button className="btn btn-ghost" onClick={handleLogout} title="登出" aria-label="登出">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {banner && (
        <div className="banner" role="status">
          <span>{banner}</span>
          <button className="btn btn-sm" onClick={() => setBanner("")}>
            關閉
          </button>
        </div>
      )}

      {overview && (
        <>
          {/* Hero Net Worth Masthead */}
          <section className="masthead">
            <div className="masthead-top">
              <div>
                <div className="masthead-label">淨資產總額</div>
                <div className="masthead-value-row">
                  <div className={`masthead-value mono ${maskedClass}`}>{formatTWD(animatedTotal)}</div>
                  {deltaAmount !== null && deltaPct !== null && (
                    <span className={`delta-pill mono ${deltaAmount >= 0 ? "up" : "down"} ${maskedClass}`}>
                      {deltaAmount >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {deltaAmount >= 0 ? "+" : ""}
                      {formatTWD(deltaAmount)} ({deltaPct >= 0 ? "+" : ""}
                      {deltaPct.toFixed(1)}%)
                    </span>
                  )}
                </div>
              </div>
              <div className="masthead-meta">
                <strong>基準與對帳單彙整</strong>
                <span>最後更新：{overview.last_updated_at || latestSnap?.snapshot_date || "—"}</span>
              </div>
            </div>

            <div className="ribbon-wrap">
              <div className="ribbon-bar" aria-label="資產配置比例條">
                {overview.allocations.map((item) => (
                  <div
                    key={item.category}
                    className="ribbon-seg"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: CATEGORY_COLORS[item.category] ?? "#64706b",
                    }}
                    title={`${item.label} ${item.percentage}%`}
                  />
                ))}
              </div>
              <div className="ribbon-legend">
                {overview.allocations.map((item) => (
                  <span key={item.category} className="ribbon-legend-item">
                    <span
                      className="dot"
                      style={{ backgroundColor: CATEGORY_COLORS[item.category] ?? "#64706b", marginRight: 0 }}
                    />
                    <span>{item.label}</span>
                    <span className="mono">{item.percentage}%</span>
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 3-Column Asset Class Strip */}
          <section className="asset-strip">
            <div className="asset-card fund">
              <div className="asset-card-head">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <TrendingUp size={15} color={CATEGORY_COLORS.fund} /> 基金市值
                </span>
                <span className="share-chip mono">{getSharePct("fund")}%</span>
              </div>
              <div className={`asset-card-value mono ${maskedClass}`}>{formatTWD(overview.fund_total)}</div>
              <div className="asset-card-sub">
                <span>鉅亨買基金</span>
                <span>{funds.length} 檔持倉</span>
              </div>
            </div>

            <div className="asset-card stock">
              <div className="asset-card-head">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Landmark size={15} color={CATEGORY_COLORS.taiwan_stock} /> 台股庫存
                </span>
                <span className="share-chip mono">{getSharePct("taiwan_stock")}%</span>
              </div>
              <div className={`asset-card-value mono ${maskedClass}`}>
                {formatTWD(overview.taiwan_stock_total)}
              </div>
              <div className="asset-card-sub">
                <span>永豐金證券</span>
                <span
                  className={`mono ${maskedClass}`}
                  style={{
                    color: totalStockPnl >= 0 ? "var(--positive)" : "var(--negative)",
                    fontWeight: 600,
                  }}
                >
                  未實現 {totalStockPnl >= 0 ? "+" : ""}
                  {formatTWD(totalStockPnl)}
                </span>
              </div>
            </div>

            <div className="asset-card bank">
              <div className="asset-card-head">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Building2 size={15} color={CATEGORY_COLORS.bank_deposit} /> 銀行存款
                </span>
                <span className="share-chip mono">{getSharePct("bank_deposit")}%</span>
              </div>
              <div className={`asset-card-value mono ${maskedClass}`}>
                {formatTWD(overview.bank_deposit_total)}
              </div>
              <div className="asset-card-sub">
                <span>多幣別帳戶彙整</span>
                <span>{banks.length} 家銀行</span>
              </div>
            </div>
          </section>

          {/* Charts Grid */}
          <section className="charts-grid">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">資產配置比例</h2>
                <span className="card-subtitle">移動游標檢視細項</span>
              </div>
              <AllocationDonut
                allocations={overview.allocations}
                total={overview.total_assets}
                masked={hideAmounts}
              />
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">歷史資產快照趨勢</h2>
                  <span className="card-subtitle">共 {snapshots.length} 筆快照紀錄</span>
                </div>
                <div className="segmented" role="group" aria-label="趨勢圖檢視模式">
                  <button
                    className={trendMode === "total" ? "active" : ""}
                    onClick={() => setTrendMode("total")}
                  >
                    總資產曲線
                  </button>
                  <button
                    className={trendMode === "breakdown" ? "active" : ""}
                    onClick={() => setTrendMode("breakdown")}
                  >
                    各類別對比
                  </button>
                </div>
              </div>
              <SnapshotTrendChart snapshots={snapshots} mode={trendMode} masked={hideAmounts} />
            </div>
          </section>
        </>
      )}

      {/* Ledger Tables */}
      <section className="card">
        <div className="tabs-header">
          <div className="tabs" role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === "banks"}
              className={`tab-btn ${activeTab === "banks" ? "active" : ""}`}
              onClick={() => setActiveTab("banks")}
            >
              銀行存款明細 ({banks.length})
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "funds"}
              className={`tab-btn ${activeTab === "funds" ? "active" : ""}`}
              onClick={() => setActiveTab("funds")}
            >
              基金持倉與基準 ({funds.length})
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "stocks"}
              className={`tab-btn ${activeTab === "stocks" ? "active" : ""}`}
              onClick={() => setActiveTab("stocks")}
            >
              台股庫存 ({stocks.length})
            </button>
          </div>
          <span className="card-subtitle">點擊右側按鈕可補登或調整基準</span>
        </div>

        {activeTab === "banks" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>銀行</th>
                  <th>結算日</th>
                  <th className="num">臺幣餘額</th>
                  <th className="num">外幣折合臺幣</th>
                  <th className="num">合計與佔比</th>
                  <th>來源</th>
                  <th>備註</th>
                  <th className="num">操作</th>
                </tr>
              </thead>
              <tbody>
                {banks.map((b) => {
                  const bankTotal = overview?.bank_deposit_total ?? 0;
                  const ratio = bankTotal > 0 ? Math.min((b.total_balance / bankTotal) * 100, 100) : 0;
                  return (
                    <tr key={b.bank_code}>
                      <td style={{ fontWeight: 600 }}>{b.bank_name}</td>
                      <td className="mono" style={{ color: "var(--ink-muted)", fontSize: "0.82rem" }}>
                        {b.statement_date}
                      </td>
                      <td className={`num mono ${maskedClass}`}>{formatTWD(b.twd_balance)}</td>
                      <td className={`num mono ${maskedClass}`}>{formatTWD(b.fx_twd_balance)}</td>
                      <td className="num">
                        <div className={`mono ${maskedClass}`} style={{ fontWeight: 700 }}>
                          {formatTWD(b.total_balance)}
                        </div>
                        <div className="inline-bar-track" title={`佔存款 ${ratio.toFixed(1)}%`}>
                          <div
                            className="inline-bar-fill"
                            style={{ width: `${ratio}%`, backgroundColor: CATEGORY_COLORS.bank_deposit }}
                          />
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${b.source === "manual" ? "manual" : "auto"}`}>
                          {b.source === "manual" ? "手動補登" : "對帳單基準"}
                        </span>
                      </td>
                      <td style={{ color: "var(--ink-muted)", fontSize: "0.82rem" }}>{b.note || "—"}</td>
                      <td className="num">
                        <button className="btn btn-sm" onClick={() => setEditingBank(b)}>
                          <Pencil size={12} /> 補登
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "funds" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>基金代碼 / 名稱</th>
                  <th className="num">基準單位數</th>
                  <th className="num">累計變動</th>
                  <th className="num">目前總單位</th>
                  <th className="num">最新淨值</th>
                  <th className="num">目前市值與佔比</th>
                  <th className="num">操作</th>
                </tr>
              </thead>
              <tbody>
                {funds.map((f) => {
                  const fundTotal = overview?.fund_total ?? 0;
                  const ratio = fundTotal > 0 ? Math.min((f.market_value / fundTotal) * 100, 100) : 0;
                  return (
                    <tr key={f.fund_code}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          ({f.fund_code}) {f.fund_name}
                        </div>
                        <div style={{ fontSize: "0.76rem", color: "var(--ink-muted)", marginTop: 2 }}>
                          基準日 {f.baseline_date} · 淨值日 {f.nav_date}
                        </div>
                      </td>
                      <td className="num mono">{f.baseline_units.toFixed(2)}</td>
                      <td className="num mono">{f.accumulated_units.toFixed(2)}</td>
                      <td className="num mono" style={{ fontWeight: 600 }}>
                        {f.total_units.toFixed(2)}
                      </td>
                      <td className="num mono">{f.latest_nav.toFixed(2)}</td>
                      <td className="num">
                        <div className={`mono ${maskedClass}`} style={{ fontWeight: 700 }}>
                          {formatTWD(f.market_value)}
                        </div>
                        <div className="inline-bar-track" title={`佔基金 ${ratio.toFixed(1)}%`}>
                          <div
                            className="inline-bar-fill"
                            style={{ width: `${ratio}%`, backgroundColor: CATEGORY_COLORS.fund }}
                          />
                        </div>
                      </td>
                      <td className="num">
                        <button className="btn btn-sm" onClick={() => setEditingFund(f)}>
                          <Pencil size={12} /> 基準設定
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "stocks" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>券商</th>
                  <th>庫存資料時間</th>
                  <th className="num">台股庫存總市值</th>
                  <th className="num">未實現損益</th>
                  <th>重點庫存</th>
                  <th className="num">操作</th>
                </tr>
              </thead>
              <tbody>
                {stocks.map((s) => (
                  <tr key={s.broker_code}>
                    <td style={{ fontWeight: 600 }}>{s.broker_name}</td>
                    <td className="mono" style={{ color: "var(--ink-muted)", fontSize: "0.82rem" }}>
                      {s.data_timestamp}
                    </td>
                    <td className={`num mono ${maskedClass}`} style={{ fontWeight: 700 }}>
                      {formatTWD(s.market_value)}
                    </td>
                    <td className="num">
                      <span
                        className={`pnl-pill mono ${s.unrealized_pnl >= 0 ? "pos" : "neg"} ${maskedClass}`}
                      >
                        {s.unrealized_pnl >= 0 ? "+" : ""}
                        {formatTWD(s.unrealized_pnl)}
                      </span>
                    </td>
                    <td style={{ color: "var(--ink-secondary)", fontSize: "0.85rem" }}>
                      {s.highlight_note || "—"}
                    </td>
                    <td className="num">
                      <button className="btn btn-sm" onClick={() => setEditingStock(s)}>
                        <Pencil size={12} /> 更新
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingBank && (
        <BankEditDrawer
          bank={editingBank}
          onClose={() => setEditingBank(null)}
          onSaved={async () => {
            setEditingBank(null);
            await loadAll();
          }}
        />
      )}

      {editingFund && (
        <FundEditDrawer
          fund={editingFund}
          onClose={() => setEditingFund(null)}
          onSaved={async () => {
            setEditingFund(null);
            await loadAll();
          }}
        />
      )}

      {editingStock && (
        <StockEditDrawer
          stock={editingStock}
          onClose={() => setEditingStock(null)}
          onSaved={async () => {
            setEditingStock(null);
            await loadAll();
          }}
        />
      )}
    </div>
  );
}

function DrawerShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head">
          <div>
            <h3>{title}</h3>
            <p className="drawer-sub">{subtitle}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="關閉抽屜">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function BankEditDrawer({
  bank,
  onClose,
  onSaved,
}: {
  bank: BankDeposit;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [twd, setTwd] = useState(String(bank.twd_balance));
  const [fx, setFx] = useState(String(bank.fx_twd_balance));
  const [date, setDate] = useState(bank.statement_date);
  const [note, setNote] = useState(bank.note);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await assetsApi.updateBank(bank.bank_code, {
        twd_balance: Number(twd),
        fx_twd_balance: Number(fx),
        statement_date: date,
        note,
      });
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <DrawerShell title={`手動補登：${bank.bank_name}`} subtitle={`銀行代碼 ${bank.bank_code}`} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div className="form-field">
          <label>臺幣餘額 (TWD)</label>
          <input type="number" min="0" step="1" value={twd} onChange={(e) => setTwd(e.target.value)} required />
        </div>
        <div className="form-field">
          <label>外幣折合臺幣 (TWD)</label>
          <input type="number" min="0" step="1" value={fx} onChange={(e) => setFx(e.target.value)} required />
        </div>
        <div className="form-field">
          <label>結算日期</label>
          <input type="text" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div className="form-field">
          <label>備註</label>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="drawer-actions">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "儲存中..." : "儲存並更新快照"}
          </button>
        </div>
      </form>
    </DrawerShell>
  );
}

function FundEditDrawer({
  fund,
  onClose,
  onSaved,
}: {
  fund: FundItem;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [baselineDate, setBaselineDate] = useState(fund.baseline_date);
  const [baselineUnits, setBaselineUnits] = useState(String(fund.baseline_units));
  const [latestNav, setLatestNav] = useState(String(fund.latest_nav));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await assetsApi.updateFundBaseline(fund.fund_code, {
        baseline_date: baselineDate,
        baseline_units: Number(baselineUnits),
        latest_nav: Number(latestNav),
      });
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <DrawerShell
      title={`基準設定：${fund.fund_name}`}
      subtitle={`基金代碼 ${fund.fund_code}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div className="form-field">
          <label>基準日期（例如 2024-12-07 以前既有部位）</label>
          <input type="text" value={baselineDate} onChange={(e) => setBaselineDate(e.target.value)} required />
        </div>
        <div className="form-field">
          <label>基準單位數</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={baselineUnits}
            onChange={(e) => setBaselineUnits(e.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label>最新淨值 (TWD)</label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={latestNav}
            onChange={(e) => setLatestNav(e.target.value)}
            required
          />
        </div>
        <div className="drawer-actions">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "儲存中..." : "儲存並更新快照"}
          </button>
        </div>
      </form>
    </DrawerShell>
  );
}

function StockEditDrawer({
  stock,
  onClose,
  onSaved,
}: {
  stock: TaiwanStockItem;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [marketValue, setMarketValue] = useState(String(stock.market_value));
  const [pnl, setPnl] = useState(String(stock.unrealized_pnl));
  const [timestamp, setTimestamp] = useState(stock.data_timestamp);
  const [note, setNote] = useState(stock.highlight_note);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await assetsApi.updateStock(stock.broker_code, {
        market_value: Number(marketValue),
        unrealized_pnl: Number(pnl),
        data_timestamp: timestamp,
        highlight_note: note,
      });
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <DrawerShell
      title={`更新台股庫存：${stock.broker_name}`}
      subtitle={`券商代碼 ${stock.broker_code}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div className="form-field">
          <label>台股庫存總市值 (TWD)</label>
          <input
            type="number"
            min="0"
            step="1"
            value={marketValue}
            onChange={(e) => setMarketValue(e.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label>未實現損益 (TWD)</label>
          <input type="number" step="1" value={pnl} onChange={(e) => setPnl(e.target.value)} required />
        </div>
        <div className="form-field">
          <label>庫存資料時間</label>
          <input type="text" value={timestamp} onChange={(e) => setTimestamp(e.target.value)} required />
        </div>
        <div className="form-field">
          <label>重點庫存</label>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="drawer-actions">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "儲存中..." : "儲存並更新快照"}
          </button>
        </div>
      </form>
    </DrawerShell>
  );
}
