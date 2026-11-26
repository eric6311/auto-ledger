import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { IS_DEMO_MODE, assetsApi, clearStoredToken, getStoredToken, setStoredToken } from "./api";
import {
  ARC_COLORS,
  ArcGauge,
  MiniTrendCurve,
  formatNumber,
  formatShortK,
  formatTWD,
} from "./components/Charts";
import type { AssetOverview, AssetSnapshot, BankDeposit, FundItem, TaiwanStockItem } from "./types";

type NavTab = "overview" | "banks" | "funds" | "stocks";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "早安，歡迎回來！";
  if (hour < 18) return "午安，歡迎回來！";
  return "晚安，歡迎回來！";
}

function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function App() {
  const [tokenInput, setTokenInput] = useState("local-dev-token-change-me");
  const [isAuthed, setIsAuthed] = useState<boolean>(() => IS_DEMO_MODE || Boolean(getStoredToken()));
  const [authError, setAuthError] = useState("");

  const [overview, setOverview] = useState<AssetOverview | null>(null);
  const [snapshots, setSnapshots] = useState<AssetSnapshot[]>([]);
  const [banks, setBanks] = useState<BankDeposit[]>([]);
  const [funds, setFunds] = useState<FundItem[]>([]);
  const [stocks, setStocks] = useState<TaiwanStockItem[]>([]);

  const [activeNav, setActiveNav] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [hideAmounts, setHideAmounts] = useState(false);

  const [expandedGroup, setExpandedGroup] = useState<"banks" | "funds" | "stocks" | null>("banks");
  const [hoveredSnap, setHoveredSnap] = useState<AssetSnapshot | null>(null);

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<string>("");

  const [editingBank, setEditingBank] = useState<BankDeposit | null>(null);
  const [editingFund, setEditingFund] = useState<FundItem | null>(null);
  const [editingStock, setEditingStock] = useState<TaiwanStockItem | null>(null);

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
        <div className="auth-card reveal">
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <BrandLogo />
            <div>
              <h2 style={{ margin: 0, fontSize: "1.2rem" }}>自動記帳</h2>
              <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>個人資產管理儀表板</span>
            </div>
          </div>
          <p style={{ color: "var(--ink-muted)", fontSize: "0.86rem", marginBottom: 20 }}>
            請輸入 API Bearer Token 連線至本地後端服務（預設開發 Token 已預填）。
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
            <button type="submit" className="btn-black-pill" style={{ width: "100%", justifyContent: "center" }}>
              連線並載入資產總覽
            </button>
          </form>
        </div>
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredBanks = q
    ? banks.filter((b) => b.bank_name.toLowerCase().includes(q) || b.note.toLowerCase().includes(q))
    : banks;
  const filteredFunds = q
    ? funds.filter((f) => f.fund_name.toLowerCase().includes(q) || f.fund_code.toLowerCase().includes(q))
    : funds;
  const filteredStocks = q
    ? stocks.filter((s) => s.broker_name.toLowerCase().includes(q) || s.highlight_note.toLowerCase().includes(q))
    : stocks;

  const latestSnap = snapshots.length >= 1 ? snapshots[snapshots.length - 1] : null;
  const prevSnap = snapshots.length >= 2 ? snapshots[snapshots.length - 2] : null;
  const deltaAmount = latestSnap && prevSnap ? latestSnap.total_assets - prevSnap.total_assets : 0;
  const deltaPct =
    prevSnap && prevSnap.total_assets > 0 ? (deltaAmount / prevSnap.total_assets) * 100 : 0;

  const totalStockPnl = stocks.reduce((acc, s) => acc + s.unrealized_pnl, 0);
  const maskedClass = hideAmounts ? "masked-blur" : "";

  const getSharePct = (cat: string) =>
    overview?.allocations.find((a) => a.category === cat)?.percentage ?? 0;

  const maxCategoryAmount = Math.max(
    overview?.fund_total ?? 0,
    overview?.bank_deposit_total ?? 0,
    overview?.taiwan_stock_total ?? 0,
    1
  );

  const activeTrendSnap = hoveredSnap ?? latestSnap;

  return (
    <div className="app-shell reveal">
      {/* Top Floating Nav */}
      <header className="nav-bar">
        <button className="logo-btn" onClick={() => setActiveNav("overview")} aria-label="回到總覽">
          <BrandLogo />
        </button>

        <nav className="nav-pills" aria-label="主要導覽">
          <button
            className={`nav-pill ${activeNav === "overview" ? "active" : ""}`}
            onClick={() => setActiveNav("overview")}
          >
            總覽
          </button>
          <button
            className={`nav-pill ${activeNav === "banks" ? "active" : ""}`}
            onClick={() => setActiveNav("banks")}
          >
            銀行存款
          </button>
          <button
            className={`nav-pill ${activeNav === "funds" ? "active" : ""}`}
            onClick={() => setActiveNav("funds")}
          >
            基金持倉
          </button>
          <button
            className={`nav-pill ${activeNav === "stocks" ? "active" : ""}`}
            onClick={() => setActiveNav("stocks")}
          >
            台股庫存
          </button>
        </nav>

        <div className="nav-tools">
          <button
            className="icon-circle"
            onClick={() => setHideAmounts((v) => !v)}
            title={hideAmounts ? "顯示金額" : "隱藏金額"}
            aria-label={hideAmounts ? "顯示金額" : "隱藏金額"}
          >
            {hideAmounts ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <button className="icon-circle" onClick={handleLogout} title="登出" aria-label="登出">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Greeting + Primary CTA */}
      <div className="greeting-row">
        <h1 className="greeting-title">{getGreeting()}</h1>
        <button className="btn-black-pill" onClick={handleSync} disabled={syncing || loading}>
          <RefreshCw size={15} className={syncing ? "spin" : ""} />
          {syncing ? "更新中..." : "+ 更新資產快照"}
        </button>
      </div>

      {/* Filter Chips & Search */}
      <div className="filter-row">
        <div className="filter-chips">
          <span className="chip">
            更新時間：{formatDateTime(overview?.last_updated_at || latestSnap?.created_at || "")}
          </span>
          <span className="chip">共 {snapshots.length} 筆快照</span>
          {overview?.excludes_liabilities_note && (
            <span className="chip" style={{ color: "var(--ink-muted)", fontWeight: 500 }}>
              {overview.excludes_liabilities_note}
            </span>
          )}
        </div>

        <div className="search-box">
          <Search size={15} color="#8B909A" />
          <input
            type="search"
            placeholder="搜尋銀行、基金或備註..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {banner && (
        <div className="banner" role="status">
          <span>{banner}</span>
          <button className="pill-ghost" onClick={() => setBanner("")}>
            關閉
          </button>
        </div>
      )}

      {/* OVERVIEW BENTO */}
      {activeNav === "overview" && overview && (
        <main className="bento-grid">
          {/* LEFT COLUMN: My Accounts + Overlapping Cards + Tree */}
          <section className="bento-card tall">
            <div className="bento-head">
              <h2 className="bento-title">我的帳戶</h2>
              <button
                className="pill-ghost"
                onClick={() => {
                  if (banks[0]) setEditingBank(banks[0]);
                  else setActiveNav("banks");
                }}
              >
                <Plus size={13} /> 補登帳戶
              </button>
            </div>

            {/* Overlapping Purple + Frosted Asset Card */}
            <div className="wallet-cards">
              <div className="wallet-card-back">
                <div style={{ display: "flex", gap: 4 }}>
                  <span style={{ width: 12, height: 12, borderRadius: "50%", background: "rgba(255,255,255,0.9)" }} />
                  <span style={{ width: 12, height: 12, borderRadius: "50%", background: "rgba(255,255,255,0.45)", marginLeft: -5 }} />
                </div>
                <div className="mono" style={{ fontSize: "0.74rem", opacity: 0.9 }}>
                  •••• {banks.length} 家
                </div>
              </div>

              <div className="wallet-card-front">
                <div className="wallet-card-row">
                  <span style={{ fontWeight: 800, fontSize: "0.95rem", letterSpacing: "-0.02em" }}>
                    ASSET TWD
                  </span>
                  <span style={{ fontSize: "0.74rem", color: "var(--ink-muted)", fontWeight: 600 }}>
                    個人總覽
                  </span>
                </div>
                <div>
                  <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>淨資產總額</div>
                  <div className={`num-display ${maskedClass}`} style={{ fontSize: "1.35rem", fontWeight: 700 }}>
                    {formatTWD(overview.total_assets)}
                  </div>
                </div>
                <div className="wallet-card-row" style={{ fontSize: "0.74rem", color: "var(--ink-muted)" }}>
                  <span className="mono">••• {funds.length + banks.length} 項目</span>
                  <span className="mono">{latestSnap?.snapshot_date.slice(5) ?? "LIVE"}</span>
                </div>
              </div>
            </div>

            {/* Net Worth Summary Line */}
            <div className="networth-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: "0.94rem" }}>
                <Wallet size={16} /> 淨資產合計
              </span>
              <span className={`mono ${maskedClass}`} style={{ fontWeight: 700, fontSize: "0.96rem" }}>
                {formatTWD(overview.total_assets)}
              </span>
            </div>

            {/* Expandable Account Tree */}
            <div className="tree-group">
              <button
                className="tree-trigger"
                onClick={() => setExpandedGroup(expandedGroup === "banks" ? null : "banks")}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {expandedGroup === "banks" ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  銀行存款 ({filteredBanks.length})
                </span>
                <span className={`mono ${maskedClass}`} style={{ fontSize: "0.86rem" }}>
                  {formatTWD(overview.bank_deposit_total)}
                </span>
              </button>
              {expandedGroup === "banks" && (
                <div className="tree-items">
                  {filteredBanks.map((b) => (
                    <button key={b.bank_code} className="tree-item" onClick={() => setEditingBank(b)}>
                      <span>{b.bank_name}</span>
                      <span className={`mono ${maskedClass}`}>{formatTWD(b.total_balance)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="tree-group">
              <button
                className="tree-trigger"
                onClick={() => setExpandedGroup(expandedGroup === "funds" ? null : "funds")}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {expandedGroup === "funds" ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  基金持倉 ({filteredFunds.length})
                </span>
                <span className={`mono ${maskedClass}`} style={{ fontSize: "0.86rem" }}>
                  {formatTWD(overview.fund_total)}
                </span>
              </button>
              {expandedGroup === "funds" && (
                <div className="tree-items">
                  {filteredFunds.map((f) => (
                    <button key={f.fund_code} className="tree-item" onClick={() => setEditingFund(f)}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 165 }}>
                        {f.fund_name}
                      </span>
                      <span className={`mono ${maskedClass}`}>{formatTWD(f.market_value)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="tree-group">
              <button
                className="tree-trigger"
                onClick={() => setExpandedGroup(expandedGroup === "stocks" ? null : "stocks")}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {expandedGroup === "stocks" ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  台股庫存 ({filteredStocks.length})
                </span>
                <span className={`mono ${maskedClass}`} style={{ fontSize: "0.86rem" }}>
                  {formatTWD(overview.taiwan_stock_total)}
                </span>
              </button>
              {expandedGroup === "stocks" && (
                <div className="tree-items">
                  {filteredStocks.map((s) => (
                    <button key={s.broker_code} className="tree-item" onClick={() => setEditingStock(s)}>
                      <span>{s.broker_name}</span>
                      <span className={`mono ${maskedClass}`}>{formatTWD(s.market_value)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* MIDDLE COLUMN: Asset Allocation Pillars + Historical Trend */}
          <div className="bento-col-stack">
            <section className="bento-card">
              <div className="bento-head">
                <h2 className="bento-title">資產配置結構</h2>
                <button className="pill-ghost" onClick={() => setActiveNav("banks")}>
                  查看明細 <ChevronRight size={13} />
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div className={`big-split-num num-display ${maskedClass}`}>
                  <span className="currency">$</span>
                  {formatShortK(overview.total_assets)}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)", lineHeight: 1.35 }}>
                  目前總資產
                  <br />
                  三大類即時彙整
                </div>
              </div>

              <div className="pillar-grid">
                <div className="pillar-col">
                  <div className={`pillar-amount num-display ${maskedClass}`}>
                    {formatTWD(overview.fund_total)}
                  </div>
                  <div className="pillar-label">基金市值</div>
                  <div className="pillar-track">
                    <div
                      className="pillar-bar black"
                      style={{ height: `${Math.max((overview.fund_total / maxCategoryAmount) * 100, 28)}%` }}
                    />
                  </div>
                </div>

                <div className="pillar-col">
                  <div className={`pillar-amount num-display ${maskedClass}`}>
                    {formatTWD(overview.bank_deposit_total)}
                  </div>
                  <div className="pillar-label">銀行存款</div>
                  <div className="pillar-track">
                    <div
                      className="pillar-bar violet"
                      style={{
                        height: `${Math.max((overview.bank_deposit_total / maxCategoryAmount) * 100, 28)}%`,
                      }}
                    >
                      <span className="pillar-badge">{getSharePct("bank_deposit")}%</span>
                    </div>
                  </div>
                </div>

                <div className="pillar-col">
                  <div className={`pillar-amount num-display ${maskedClass}`}>
                    {formatTWD(overview.taiwan_stock_total)}
                  </div>
                  <div className="pillar-label">台股庫存</div>
                  <div className="pillar-track">
                    <div
                      className="pillar-bar striped"
                      style={{
                        height: `${Math.max((overview.taiwan_stock_total / maxCategoryAmount) * 100, 28)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="bento-card" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div className="bento-head">
                <h2 className="bento-title">歷史資產趨勢</h2>
                <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 600 }}>
                  {activeTrendSnap ? activeTrendSnap.snapshot_date : "近幾期"}
                </span>
              </div>

              <div className="trend-card-body">
                <div>
                  <div className={`big-split-num num-display ${maskedClass}`} style={{ fontSize: "1.9rem" }}>
                    <span className="currency">$</span>
                    {formatNumber(activeTrendSnap?.total_assets ?? overview.total_assets)}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className={`trend-badge ${deltaAmount >= 0 ? "up" : "down"} ${maskedClass}`}>
                      {deltaAmount >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                      {deltaPct >= 0 ? "+" : ""}
                      {deltaPct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <MiniTrendCurve
                  snapshots={snapshots}
                  variant="violet"
                  onHoverSnapshot={(s) => setHoveredSnap(s)}
                />
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Arc Gauge + Full Violet Feature Card */}
          <div className="bento-col-stack">
            <section className="bento-card">
              <div className="bento-head" style={{ marginBottom: 4 }}>
                <h2 className="bento-title">資產配置比例</h2>
                <span style={{ fontSize: "0.76rem", color: "var(--ink-muted)" }}>懸浮檢視佔比</span>
              </div>
              <ArcGauge
                allocations={overview.allocations}
                total={overview.total_assets}
                masked={hideAmounts}
              />
            </section>

            <section className="bento-card violet-feature">
              <div className="bento-head">
                <h2 className="bento-title" style={{ color: "#FFFFFF" }}>
                  台股未實現損益
                </h2>
                <span style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.8)", fontWeight: 600 }}>
                  {stocks[0]?.broker_name ?? "永豐金證券"}
                </span>
              </div>

              <div className="trend-card-body">
                <div>
                  <div className={`big-split-num num-display ${maskedClass}`} style={{ fontSize: "1.9rem", color: "#FFFFFF" }}>
                    <span className="currency">{totalStockPnl >= 0 ? "+$" : "-$"}</span>
                    {formatNumber(Math.abs(totalStockPnl))}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className={`violet-badge ${maskedClass}`}>
                      庫存市值 {formatShortK(overview.taiwan_stock_total)}
                    </span>
                  </div>
                </div>

                <MiniTrendCurve
                  snapshots={snapshots}
                  variant="white"
                  valueAccessor={(s) => s.taiwan_stock_total}
                />
              </div>
            </section>
          </div>
        </main>
      )}

      {/* DETAIL TABLES FOR BANKS / FUNDS / STOCKS */}
      {activeNav === "banks" && (
        <section className="bento-card">
          <div className="bento-head">
            <h2 className="bento-title">銀行存款明細 ({filteredBanks.length})</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
              合計 {formatTWD(overview?.bank_deposit_total ?? 0)}
            </span>
          </div>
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
                {filteredBanks.map((b) => {
                  const bankTotal = overview?.bank_deposit_total ?? 0;
                  const ratio = bankTotal > 0 ? Math.min((b.total_balance / bankTotal) * 100, 100) : 0;
                  return (
                    <tr key={b.bank_code}>
                      <td style={{ fontWeight: 700 }}>{b.bank_name}</td>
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
                            style={{ width: `${ratio}%`, backgroundColor: ARC_COLORS.bank_deposit }}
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
                        <button className="pill-ghost" onClick={() => setEditingBank(b)}>
                          <Pencil size={12} /> 補登
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeNav === "funds" && (
        <section className="bento-card">
          <div className="bento-head">
            <h2 className="bento-title">基金持倉與基準設定 ({filteredFunds.length})</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
              合計 {formatTWD(overview?.fund_total ?? 0)}
            </span>
          </div>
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
                {filteredFunds.map((f) => {
                  const fundTotal = overview?.fund_total ?? 0;
                  const ratio = fundTotal > 0 ? Math.min((f.market_value / fundTotal) * 100, 100) : 0;
                  return (
                    <tr key={f.fund_code}>
                      <td>
                        <div style={{ fontWeight: 700 }}>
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
                            style={{ width: `${ratio}%`, backgroundColor: ARC_COLORS.fund }}
                          />
                        </div>
                      </td>
                      <td className="num">
                        <button className="pill-ghost" onClick={() => setEditingFund(f)}>
                          <Pencil size={12} /> 基準設定
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeNav === "stocks" && (
        <section className="bento-card">
          <div className="bento-head">
            <h2 className="bento-title">台股庫存明細 ({filteredStocks.length})</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
              合計 {formatTWD(overview?.taiwan_stock_total ?? 0)}
            </span>
          </div>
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
                {filteredStocks.map((s) => (
                  <tr key={s.broker_code}>
                    <td style={{ fontWeight: 700 }}>{s.broker_name}</td>
                    <td className="mono" style={{ color: "var(--ink-muted)", fontSize: "0.82rem" }}>
                      {s.data_timestamp}
                    </td>
                    <td className={`num mono ${maskedClass}`} style={{ fontWeight: 700 }}>
                      {formatTWD(s.market_value)}
                    </td>
                    <td className="num">
                      <span
                        className={`trend-badge mono ${s.unrealized_pnl >= 0 ? "up" : "down"} ${maskedClass}`}
                      >
                        {s.unrealized_pnl >= 0 ? "+" : ""}
                        {formatTWD(s.unrealized_pnl)}
                      </span>
                    </td>
                    <td style={{ color: "var(--ink-secondary)", fontSize: "0.85rem" }}>
                      {s.highlight_note || "—"}
                    </td>
                    <td className="num">
                      <button className="pill-ghost" onClick={() => setEditingStock(s)}>
                        <Pencil size={12} /> 更新
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Slide-over Drawers */}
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

function BrandLogo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="#0D0F12" />
      <path
        d="M11 19.5C9.067 19.5 7.5 17.933 7.5 16C7.5 14.067 9.067 12.5 11 12.5H14.5M21 12.5C22.933 12.5 24.5 14.067 24.5 16C24.5 17.933 22.933 19.5 21 19.5H17.5M12.5 16H19.5"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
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
          <button className="icon-circle" onClick={onClose} aria-label="關閉抽屜">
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
          <button type="button" className="pill-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn-black-pill" disabled={saving}>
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
          <button type="button" className="pill-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn-black-pill" disabled={saving}>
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
          <button type="button" className="pill-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn-black-pill" disabled={saving}>
            {saving ? "儲存中..." : "儲存並更新快照"}
          </button>
        </div>
      </form>
    </DrawerShell>
  );
}
