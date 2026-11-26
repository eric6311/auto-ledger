import { useState } from "react";
import type { AssetAllocationItem, AssetSnapshot } from "../types";

export const ARC_COLORS: Record<string, string> = {
  fund: "#FF5B37",
  bank_deposit: "#FFC247",
  taiwan_stock: "#7B4BFF",
};

export function formatTWD(amount: number): string {
  return new Intl.NumberFormat("zh-TW", {
    style: "currency",
    currency: "TWD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(amount: number): string {
  return new Intl.NumberFormat("zh-TW", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatShortK(amount: number): string {
  if (Math.abs(amount) >= 1000) {
    return `${formatNumber(amount / 1000)}k`;
  }
  return formatNumber(amount);
}

/**
 * Horseshoe / open-bottom 3-segment arc gauge inspired by Outcrowd's Available gauge.
 */
export function ArcGauge({
  allocations,
  total,
  masked = false,
}: {
  allocations: AssetAllocationItem[];
  total: number;
  masked?: boolean;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const cx = 110;
  const cy = 104;
  const r = 78;
  const totalSweep = 240; // degrees from 150deg to 390deg
  const startAngle = 150;
  const gapDeg = 10;

  const activeItems = allocations.filter((a) => a.amount > 0);
  const availableSweep = totalSweep - gapDeg * Math.max(activeItems.length - 1, 0);

  const polarToCartesian = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (startDeg: number, endDeg: number) => {
    const start = polarToCartesian(startDeg);
    const end = polarToCartesian(endDeg);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  let cursor = startAngle;
  const segments = activeItems.map((item) => {
    const fraction = total > 0 ? item.amount / total : 0;
    const sweep = Math.max(fraction * availableSweep, 4);
    const segStart = cursor;
    const segEnd = cursor + sweep;
    cursor = segEnd + gapDeg;
    return {
      ...item,
      path: describeArc(segStart, segEnd),
      color: ARC_COLORS[item.category] ?? "#7B4BFF",
    };
  });

  const activeItem = hovered ? allocations.find((a) => a.category === hovered) : null;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <svg width="220" height="175" viewBox="0 0 220 175" role="img" aria-label="資產配置圓弧圖">
          <path
            d={describeArc(startAngle, startAngle + totalSweep)}
            fill="none"
            stroke="#F1F2F6"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {segments.map((seg) => {
            const isActive = hovered === seg.category;
            const isDimmed = hovered !== null && !isActive;
            return (
              <path
                key={seg.category}
                d={seg.path}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? 16 : 12}
                strokeLinecap="round"
                opacity={isDimmed ? 0.3 : 1}
                style={{
                  cursor: "pointer",
                  transition: "stroke-width 0.18s ease, opacity 0.18s ease",
                }}
                onMouseEnter={() => setHovered(seg.category)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fill="#0D0F12"
            className={masked ? "masked-blur" : undefined}
          >
            <tspan fill="#8B909A" fontWeight="600">
              $
            </tspan>
            {activeItem ? formatShortK(activeItem.amount) : formatShortK(total)}
          </text>
          <text x={cx} y={cy + 20} textAnchor="middle" fontSize="12" fill="#8B909A" fontWeight="500">
            {activeItem ? `${activeItem.label} · ${activeItem.percentage}%` : "總資產規模"}
          </text>
        </svg>
      </div>

      <div className="arc-legend">
        {allocations.map((item) => (
          <div
            key={item.category}
            className={`arc-legend-item ${hovered === item.category ? "active" : ""}`}
            onMouseEnter={() => setHovered(item.category)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="dot" style={{ backgroundColor: ARC_COLORS[item.category] ?? "#7B4BFF" }} />
            <span>{item.label}</span>
          </div>
        ))}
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

/**
 * Compact sparkline curve with floating date pill tooltip (for both white Income-style card and Violet feature card).
 */
export function MiniTrendCurve({
  snapshots,
  variant = "violet",
  valueAccessor = (s) => s.total_assets,
  onHoverSnapshot,
}: {
  snapshots: AssetSnapshot[];
  variant?: "violet" | "white";
  valueAccessor?: (s: AssetSnapshot) => number;
  onHoverSnapshot?: (snap: AssetSnapshot | null) => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (snapshots.length === 0) {
    return null;
  }

  const width = 220;
  const height = 104;
  const padX = 16;
  const padTop = 26;
  const padBottom = 10;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const values = snapshots.map(valueAccessor);
  const minVal = Math.min(...values) * 0.96;
  const maxVal = Math.max(...values) * 1.03;
  const span = Math.max(maxVal - minVal, 1);

  const pts = snapshots.map((snap, idx) => {
    const x = snapshots.length === 1 ? padX + innerW / 2 : padX + (idx / (snapshots.length - 1)) * innerW;
    const y = padTop + innerH - ((valueAccessor(snap) - minVal) / span) * innerH;
    return { x, y, snap };
  });

  const linePath = buildSmoothPath(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;

  const activeIdx = hoverIdx !== null ? hoverIdx : Math.max(pts.length - 2, 0);
  const active = pts[activeIdx];
  const isWhite = variant === "white";

  const pillWidth = 54;
  const pillX = Math.min(Math.max(active.x - pillWidth / 2, 4), width - pillWidth - 4);
  const pillY = Math.max(active.y - 26, 2);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", maxWidth: 220, height: "auto", overflow: "visible" }}
      onMouseLeave={() => {
        setHoverIdx(null);
        onHoverSnapshot?.(null);
      }}
    >
      <defs>
        <linearGradient id={`grad-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isWhite ? "#FFFFFF" : "#7B4BFF"} stopOpacity={isWhite ? "0.28" : "0.18"} />
          <stop offset="100%" stopColor={isWhite ? "#FFFFFF" : "#7B4BFF"} stopOpacity="0" />
        </linearGradient>
      </defs>

      <path d={areaPath} fill={`url(#grad-${variant})`} />
      <path
        d={linePath}
        fill="none"
        stroke={isWhite ? "#FFFFFF" : "#7B4BFF"}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      <line
        x1={active.x}
        y1={active.y}
        x2={active.x}
        y2={height}
        stroke={isWhite ? "rgba(255,255,255,0.45)" : "#D1D5DB"}
        strokeDasharray="3 3"
      />

      <circle
        cx={active.x}
        cy={active.y}
        r="4"
        fill={isWhite ? "#FFFFFF" : "#7B4BFF"}
        stroke={isWhite ? "#7B4BFF" : "#FFFFFF"}
        strokeWidth="2"
      />

      {/* Floating Date Pill */}
      <g style={{ pointerEvents: "none" }}>
        <rect
          x={pillX}
          y={pillY}
          width={pillWidth}
          height="20"
          rx="10"
          fill={isWhite ? "#FFFFFF" : "#0D0F12"}
        />
        <text
          x={pillX + pillWidth / 2}
          y={pillY + 13.5}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill={isWhite ? "#0D0F12" : "#FFFFFF"}
        >
          {active.snap.snapshot_date.slice(5)}
        </text>
      </g>

      {pts.map((p, idx) => {
        const colW = pts.length > 1 ? innerW / (pts.length - 1) : innerW;
        return (
          <rect
            key={p.snap.snapshot_date}
            x={p.x - colW / 2}
            y={0}
            width={colW}
            height={height}
            fill="transparent"
            style={{ cursor: "pointer" }}
            onMouseEnter={() => {
              setHoverIdx(idx);
              onHoverSnapshot?.(p.snap);
            }}
          />
        );
      })}
    </svg>
  );
}
