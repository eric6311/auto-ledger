import { useState } from "react";
import type { AssetAllocationItem, AssetSnapshot } from "../types";

export const CATEGORY_COLORS: Record<string, string> = {
  fund: "#2f4878",
  taiwan_stock: "#136f4e",
  bank_deposit: "#9e7b3b",
};

export function formatTWD(amount: number): string {
  return new Intl.NumberFormat("zh-TW", {
    style: "currency",
    currency: "TWD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactTWD(amount: number): string {
  if (Math.abs(amount) >= 10000) {
    return `${(amount / 10000).toFixed(amount >= 1000000 ? 0 : 1)}萬`;
  }
  return String(Math.round(amount));
}

export function AllocationDonut({
  allocations,
  total,
  masked = false,
}: {
  allocations: AssetAllocationItem[];
  total: number;
  masked?: boolean;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  const activeItem = hovered ? allocations.find((a) => a.category === hovered) : null;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "center", padding: "6px 0 4px" }}>
        <svg width="196" height="196" viewBox="0 0 196 196" role="img" aria-label="資產配置圖">
          <circle cx="98" cy="98" r={radius} fill="none" stroke="#efefe9" strokeWidth="22" />
          {allocations.map((item) => {
            const fraction = total > 0 ? item.amount / total : 0;
            const dash = fraction * circumference;
            const offset = -accumulatedOffset;
            accumulatedOffset += dash;
            const isActive = hovered === item.category;
            const isDimmed = hovered !== null && !isActive;

            return (
              <circle
                key={item.category}
                cx="98"
                cy="98"
                r={radius}
                fill="none"
                stroke={CATEGORY_COLORS[item.category] ?? "#64706b"}
                strokeWidth={isActive ? 26 : 20}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                transform="rotate(-90 98 98)"
                opacity={isDimmed ? 0.35 : 1}
                style={{
                  cursor: "pointer",
                  transition: "stroke-width 0.18s ease, opacity 0.18s ease",
                }}
                onMouseEnter={() => setHovered(item.category)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
          <text x="98" y="88" textAnchor="middle" fontSize="11.5" fill="#64706b">
            {activeItem ? activeItem.label : "淨資產總額"}
          </text>
          <text
            x="98"
            y="109"
            textAnchor="middle"
            fontSize="14.5"
            fontWeight="700"
            fill="#111917"
            className={masked ? "masked-blur" : undefined}
          >
            {activeItem ? `${activeItem.percentage}%` : formatTWD(total)}
          </text>
          {activeItem && (
            <text
              x="98"
              y="125"
              textAnchor="middle"
              fontSize="10.5"
              fill="#64706b"
              className={masked ? "masked-blur" : undefined}
            >
              {formatTWD(activeItem.amount)}
            </text>
          )}
        </svg>
      </div>

      <div className="allocation-list">
        {allocations.map((item) => {
          const isActive = hovered === item.category;
          return (
            <div
              className={`allocation-row ${isActive ? "active" : ""}`}
              key={item.category}
              onMouseEnter={() => setHovered(item.category)}
              onMouseLeave={() => setHovered(null)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", fontWeight: 500 }}>
                <span
                  className="dot"
                  style={{ backgroundColor: CATEGORY_COLORS[item.category] ?? "#64706b" }}
                />
                {item.label}
              </span>
              <span className={`mono ${masked ? "masked-blur" : ""}`} style={{ fontSize: "0.82rem" }}>
                {formatTWD(item.amount)}{" "}
                <span style={{ color: "var(--ink-muted)" }}>({item.percentage}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function SnapshotTrendChart({
  snapshots,
  mode,
  masked = false,
}: {
  snapshots: AssetSnapshot[];
  mode: "total" | "breakdown";
  masked?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (snapshots.length === 0) {
    return <p className="card-subtitle">尚無歷史資產快照資料。</p>;
  }

  const width = 580;
  const height = 240;
  const padLeft = 52;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const allValues =
    mode === "total"
      ? snapshots.map((s) => s.total_assets)
      : snapshots.flatMap((s) => [s.fund_total, s.taiwan_stock_total, s.bank_deposit_total]);

  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const minVal = rawMin * (mode === "total" ? 0.95 : 0.9);
  const maxVal = rawMax * 1.04;
  const span = Math.max(maxVal - minVal, 1);

  const getX = (idx: number) =>
    snapshots.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (snapshots.length - 1)) * innerW;
  const getY = (val: number) => padTop + innerH - ((val - minVal) / span) * innerH;

  const totalPts = snapshots.map((snap, idx) => ({
    x: getX(idx),
    y: getY(snap.total_assets),
    snap,
  }));

  const fundPts = snapshots.map((s, idx) => ({ x: getX(idx), y: getY(s.fund_total) }));
  const stockPts = snapshots.map((s, idx) => ({ x: getX(idx), y: getY(s.taiwan_stock_total) }));
  const bankPts = snapshots.map((s, idx) => ({ x: getX(idx), y: getY(s.bank_deposit_total) }));

  const totalLine = buildSmoothPath(totalPts);
  const totalArea = `${totalLine} L ${totalPts[totalPts.length - 1].x.toFixed(1)} ${padTop + innerH} L ${totalPts[0].x.toFixed(1)} ${padTop + innerH} Z`;

  const gridTicks = [0, 0.33, 0.66, 1].map((t) => {
    const val = minVal + t * span;
    return { y: getY(val), label: formatCompactTWD(val) };
  });

  const activeIdx = hoverIdx !== null ? hoverIdx : snapshots.length - 1;
  const active = totalPts[activeIdx];

  return (
    <div className="trend-container">
      <div className="trend-summary">
        <div>
          <span className="card-subtitle" style={{ marginRight: 8 }}>
            {active.snap.snapshot_date}
          </span>
          <span className={`trend-summary-main mono ${masked ? "masked-blur" : ""}`}>
            {formatTWD(active.snap.total_assets)}
          </span>
        </div>
        <div className={`card-subtitle mono ${masked ? "masked-blur" : ""}`} style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <span>
            <span className="dot" style={{ backgroundColor: CATEGORY_COLORS.fund, marginRight: 5 }} />
            基金 {formatTWD(active.snap.fund_total)}
          </span>
          <span>
            <span className="dot" style={{ backgroundColor: CATEGORY_COLORS.taiwan_stock, marginRight: 5 }} />
            台股 {formatTWD(active.snap.taiwan_stock_total)}
          </span>
          <span>
            <span className="dot" style={{ backgroundColor: CATEGORY_COLORS.bank_deposit, marginRight: 5 }} />
            存款 {formatTWD(active.snap.bank_deposit_total)}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "auto", overflow: "visible" }}
        role="img"
        aria-label="資產趨勢圖"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="privateBankArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b3b32" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0b3b32" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="#e2e3dc"
              strokeDasharray={i === 0 ? undefined : "3 4"}
            />
            <text
              x={padLeft - 8}
              y={tick.y + 3.5}
              textAnchor="end"
              fontSize="10"
              fill="#64706b"
              className={masked ? "masked-blur" : undefined}
            >
              {tick.label}
            </text>
          </g>
        ))}

        {mode === "total" ? (
          <>
            <path d={totalArea} fill="url(#privateBankArea)" />
            <path d={totalLine} fill="none" stroke="#0b3b32" strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d={buildSmoothPath(fundPts)} fill="none" stroke={CATEGORY_COLORS.fund} strokeWidth="2.2" />
            <path d={buildSmoothPath(stockPts)} fill="none" stroke={CATEGORY_COLORS.taiwan_stock} strokeWidth="2.2" />
            <path d={buildSmoothPath(bankPts)} fill="none" stroke={CATEGORY_COLORS.bank_deposit} strokeWidth="2.2" />
          </>
        )}

        {/* Active Crosshair */}
        <line
          x1={active.x}
          y1={padTop}
          x2={active.x}
          y2={padTop + innerH}
          stroke="#cdd0c6"
          strokeDasharray="3 3"
        />

        {totalPts.map((p, idx) => {
          const isSelected = idx === activeIdx;
          const colW = snapshots.length > 1 ? innerW / (snapshots.length - 1) : innerW;
          return (
            <g key={p.snap.snapshot_date}>
              {/* Invisible wide hit-area for smooth scrubbing */}
              <rect
                x={p.x - colW / 2}
                y={padTop}
                width={colW}
                height={innerH + 20}
                fill="transparent"
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoverIdx(idx)}
              />
              {mode === "total" && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isSelected ? 5.5 : 3.5}
                  fill={isSelected ? "#0b3b32" : "#ffffff"}
                  stroke="#0b3b32"
                  strokeWidth="2"
                  style={{ pointerEvents: "none", transition: "r 0.12s ease" }}
                />
              )}
              <text
                x={p.x}
                y={height - 8}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isSelected ? 700 : 400}
                fill={isSelected ? "#111917" : "#64706b"}
                style={{ pointerEvents: "none" }}
              >
                {p.snap.snapshot_date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
