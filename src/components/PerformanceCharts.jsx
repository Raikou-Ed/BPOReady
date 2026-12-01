import React, { useState } from "react";

const DEFAULT_BAR_COLORS = [
  { bar: "bg-blue-500", text: "text-blue-700" },
  { bar: "bg-indigo-500", text: "text-indigo-700" },
  { bar: "bg-emerald-500", text: "text-emerald-700" },
  { bar: "bg-purple-500", text: "text-purple-700" },
  { bar: "bg-amber-500", text: "text-amber-700" },
];

/**
 * Reusable vertical column bar chart (0–100 scale) with Y-axis ticks and passing threshold line.
 */
export function VerticalBarChart({
  title,
  subtitle,
  data = [],
  passingThreshold = 75,
  thresholdLabel = "BPO Benchmark",
  height = 170,
  emptyMessage = "No chart data available yet.",
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 text-center text-xs text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-4">
      {(title || subtitle) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            {title && (
              <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                {title}
              </h4>
            )}
            {subtitle && <p className="text-[11px] text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {passingThreshold != null && (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-orange-600 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200 self-start sm:self-auto">
              <span className="inline-block w-4 border-t-2 border-dashed border-orange-400" />
              {thresholdLabel} ({passingThreshold}%)
            </span>
          )}
        </div>
      )}

      {/* Plot Area */}
      <div className="flex gap-2 items-end" style={{ height: `${height}px` }}>
        {/* Y-Axis Labels */}
        <div className="flex flex-col justify-between h-full text-right pr-1.5 shrink-0">
          {[100, 75, 50, 25, 0].map((tick) => (
            <span key={tick} className="text-[9px] text-gray-400 font-semibold leading-none">
              {tick}%
            </span>
          ))}
        </div>

        {/* Grid + Columns */}
        <div className="relative flex-1 h-full">
          {[0, 25, 50, 75, 100].map((tick) => (
            <div
              key={tick}
              className="absolute w-full border-t border-gray-200"
              style={{ bottom: `${tick}%` }}
            />
          ))}

          {passingThreshold != null && (
            <div
              className="absolute w-full border-t-2 border-dashed border-orange-400 z-10 pointer-events-none"
              style={{ bottom: `${Math.min(100, Math.max(0, passingThreshold))}%` }}
            />
          )}

          <div className="absolute inset-0 flex items-end gap-2 sm:gap-3 px-2">
            {data.map((item, idx) => {
              const val = Math.min(100, Math.max(0, Math.round(Number(item.value) || 0)));
              const palette = DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];
              const barColor = item.barColor || palette.bar;
              const textColor = item.textColor || palette.text;
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={`${item.label}-${idx}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  title={`${item.label}: ${val}%${item.subLabel ? ` (${item.subLabel})` : ""}`}
                  className="flex-1 flex flex-col items-center justify-end h-full min-w-0 relative group"
                >
                  <span className={`text-[10px] font-black mb-1 ${textColor}`}>
                    {val}%
                  </span>
                  <div
                    className={`w-full max-w-[56px] rounded-t-lg transition-all duration-700 ease-out ${barColor} ${
                      isHovered ? "brightness-110 shadow-md scale-[1.03]" : ""
                    }`}
                    style={{
                      height: `${val}%`,
                      minHeight: val > 0 ? "5px" : "2px",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* X-Axis Labels */}
      <div className="flex gap-2 sm:gap-3 pl-9">
        {data.map((item, idx) => {
          const palette = DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];
          const textColor = item.textColor || palette.text;
          return (
            <div key={`${item.label}-lbl-${idx}`} className="flex-1 text-center min-w-0">
              <p className={`text-[10px] font-bold truncate ${textColor}`}>{item.label}</p>
              {item.subLabel && (
                <p className="text-[9px] text-gray-500 truncate">{item.subLabel}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Responsive SVG area + line trend chart for chronological score progression.
 */
export function ScoreTrendChart({
  title = "Score Progression Over Time",
  subtitle,
  points = [],
  passingThreshold = 75,
  emptyMessage = "Complete at least 2 scored sessions to view your progression trend.",
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!Array.isArray(points) || points.length === 0) {
    return (
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 text-center text-xs text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  const width = 640;
  const height = 185;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const getX = (i) =>
    points.length === 1 ? padL + innerW / 2 : padL + (i / (points.length - 1)) * innerW;
  const getY = (score) => {
    const clamped = Math.min(100, Math.max(0, Number(score) || 0));
    return padT + innerH - (clamped / 100) * innerH;
  };

  const coords = points.map((p, i) => ({
    x: getX(i),
    y: getY(p.score),
    score: Math.round(Number(p.score) || 0),
    label: p.label,
    meta: p.meta,
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : "";

  const thresholdY = getY(passingThreshold);
  const activePoint = hoveredIdx != null ? coords[hoveredIdx] : coords[coords.length - 1];

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">{title}</h4>
          {subtitle && <p className="text-[11px] text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        {activePoint && (
          <div className="flex items-center gap-2 text-[11px] bg-white px-3 py-1 rounded-full border border-slate-200 shadow-2xs self-start sm:self-auto">
            <span className="font-semibold text-gray-600 truncate max-w-[160px]">
              {activePoint.meta || activePoint.label}:
            </span>
            <span className="font-extrabold text-blue-600">{activePoint.score}%</span>
          </div>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
          <defs>
            <linearGradient id="bpoScoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#94a3b8"
                  fontWeight="600"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Passing Threshold Line */}
          {passingThreshold != null && (
            <line
              x1={padL}
              y1={thresholdY}
              x2={width - padR}
              y2={thresholdY}
              stroke="#fb923c"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
          )}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill="url(#bpoScoreAreaGrad)" />}

          {/* Line Path */}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#2563eb"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points & X Labels */}
          {coords.map((c, idx) => {
            const isHovered = hoveredIdx === idx;
            const showLabel =
              coords.length <= 8 || idx === 0 || idx === coords.length - 1 || idx % 2 === 0;
            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 6 : 4}
                  fill={c.score >= passingThreshold ? "#10b981" : "#2563eb"}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <title>{`${c.meta || c.label}: ${c.score}%`}</title>
                {showLabel && (
                  <text
                    x={c.x}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#64748b"
                    fontWeight="600"
                  >
                    {c.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Shared visual bar chart for Reading & Pre-Assessment result pages (Accuracy, Fluency, Composite).
 */
export function ReadingCriteriaChart({
  criteria = [],
  compositeScore = 0,
  accWeight = 50,
  fluWeight = 50,
  passingThreshold = 76,
}) {
  const accItem = criteria.find(
    (c, idx) => (c.name || "").toLowerCase().includes("accura") || c.name === "Pronunciation" || idx === 0
  );
  const fluItem = criteria.find(
    (c, idx) => (c.name || "").toLowerCase().includes("fluenc") || idx === 1
  );

  const accVal = Math.round(Number(accItem?.value ?? 0));
  const fluVal = Math.round(Number(fluItem?.value ?? 0));
  const compVal = Math.round(Number(compositeScore ?? 0));

  return (
    <VerticalBarChart
      title="Speech Evaluation Breakdown Chart"
      subtitle="Criteria scores compared against the CEFR B2 hiring benchmark"
      passingThreshold={passingThreshold}
      thresholdLabel="Medium / Hiring Std"
      height={155}
      data={[
        {
          label: "Accuracy",
          value: accVal,
          subLabel: `Weight: ${accWeight}%`,
          barColor: "bg-blue-500",
          textColor: "text-blue-700",
        },
        {
          label: "Fluency",
          value: fluVal,
          subLabel: `Weight: ${fluWeight}%`,
          barColor: "bg-indigo-500",
          textColor: "text-indigo-700",
        },
        {
          label: "Composite",
          value: compVal,
          subLabel: compVal >= passingThreshold ? "Standard Met" : "Developing",
          barColor: compVal >= passingThreshold ? "bg-emerald-500" : "bg-amber-500",
          textColor: compVal >= passingThreshold ? "text-emerald-700" : "text-amber-700",
        },
      ]}
    />
  );
}
