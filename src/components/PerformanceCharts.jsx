import React, { useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

/**
 * Custom Chart.js plugin to draw a clean dashed benchmark line across the plot area
 * and position value labels inside/above bars cleanly without ever colliding with the line.
 */
const benchmarkAndLabelsPlugin = {
  id: "bpoBenchmarkAndLabels",
  afterDatasetsDraw(chart, args, pluginOptions) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales?.y) return;

    const threshold = pluginOptions?.passingThreshold;
    const thresholdLabel = pluginOptions?.thresholdLabel || "Benchmark";
    const showBarValues = Boolean(pluginOptions?.showBarValues);

    // 1. Draw benchmark dashed horizontal line
    if (threshold != null && !Number.isNaN(Number(threshold))) {
      const yPos = scales.y.getPixelForValue(Number(threshold));
      if (yPos >= chartArea.top && yPos <= chartArea.bottom) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#ea580c"; // Clean crisp orange
        ctx.moveTo(chartArea.left, yPos);
        ctx.lineTo(chartArea.right, yPos);
        ctx.stroke();

        // Label badge pinned cleanly to the top-right margin of the threshold line
        const tag = `${thresholdLabel} (${threshold}%)`;
        ctx.font = "600 10px Poppins, system-ui, sans-serif";
        const textWidth = ctx.measureText(tag).width;
        const padX = 6;
        const boxW = textWidth + padX * 2;
        const boxH = 16;
        const boxX = chartArea.right - boxW - 2;
        const boxY = Math.max(chartArea.top + 2, yPos - boxH - 4);

        ctx.fillStyle = "#fff7ed";
        ctx.strokeStyle = "#fed7aa";
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(boxX, boxY, boxW, boxH, 4);
        } else {
          ctx.rect(boxX, boxY, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#c2410c";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, boxX + boxW / 2, boxY + boxH / 2 + 0.5);
        ctx.restore();
      }
    }

    // 2. Draw bar value labels cleanly (inside top of bar if near threshold or tall enough, never crossing line)
    if (showBarValues && chart.config.type === "bar") {
      const meta = chart.getDatasetMeta(0);
      if (!meta?.data) return;
      const thresholdY =
        threshold != null ? scales.y.getPixelForValue(Number(threshold)) : null;

      ctx.save();
      ctx.font = "700 11px Poppins, system-ui, sans-serif";
      ctx.textAlign = "center";

      meta.data.forEach((bar, idx) => {
        const rawVal = chart.data.datasets[0]?.data?.[idx];
        if (rawVal == null) return;
        const label = `${Math.round(Number(rawVal))}%`;
        const barHeight = chartArea.bottom - bar.y;
        const nearThreshold =
          thresholdY != null && Math.abs(bar.y - thresholdY) < 18;

        // Place inside top of bar in white whenever bar is tall enough & near threshold, or very tall (>=88%)
        if (barHeight >= 28 && (nearThreshold || Number(rawVal) >= 88)) {
          ctx.fillStyle = "#ffffff";
          ctx.textBaseline = "top";
          ctx.fillText(label, bar.x, bar.y + 7);
        } else {
          // Place cleanly above the bar with tiny white pill background so nothing cuts across it
          const textW = ctx.measureText(label).width + 6;
          const labelY = Math.max(chartArea.top + 10, bar.y - 8);
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.fillRect(bar.x - textW / 2, labelY - 7, textW, 14);
          ctx.fillStyle = "#1e293b";
          ctx.textBaseline = "middle";
          ctx.fillText(label, bar.x, labelY);
        }
      });
      ctx.restore();
    }
  },
};

ChartJS.register(benchmarkAndLabelsPlugin);

/**
 * Industry-standard Chart.js Vertical Bar Chart with status-based coloring & benchmark line.
 */
export function VerticalBarChart({
  title,
  subtitle,
  data = [],
  previousData = null,
  passingThreshold = 75,
  thresholdLabel = "Target",
  height = 220,
  emptyMessage = "No chart data available yet.",
}) {
  const hasPrev =
    Array.isArray(previousData) &&
    previousData.length === data.length &&
    previousData.some((v) => v != null);

  const chartData = useMemo(() => {
    const values = data.map((d) =>
      Math.min(100, Math.max(0, Math.round(Number(d.value) || 0)))
    );

    const bgColors = values.map((val, idx) => {
      if (data[idx]?.barHex) return data[idx].barHex;
      if (passingThreshold != null) {
        return val >= passingThreshold ? "#2563eb" : "#f59e0b";
      }
      return "#2563eb";
    });

    const hoverColors = values.map((val, idx) => {
      if (data[idx]?.hoverHex) return data[idx].hoverHex;
      if (passingThreshold != null) {
        return val >= passingThreshold ? "#1d4ed8" : "#d97706";
      }
      return "#1d4ed8";
    });

    const datasets = [
      {
        label: hasPrev ? "Current Attempt" : "Score (%)",
        data: values,
        backgroundColor: bgColors,
        hoverBackgroundColor: hoverColors,
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: hasPrev ? 34 : 52,
      },
    ];

    if (hasPrev) {
      datasets.unshift({
        label: "Previous Attempt",
        data: previousData.map((v) =>
          v != null ? Math.min(100, Math.max(0, Math.round(Number(v)))) : 0
        ),
        backgroundColor: "#cbd5e1",
        hoverBackgroundColor: "#94a3b8",
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 34,
      });
    }

    return {
      labels: data.map((d) => (d.subLabel ? [d.label, d.subLabel] : d.label)),
      datasets,
    };
  }, [data, previousData, hasPrev, passingThreshold]);

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 550 },
      layout: { padding: { top: 18, right: 4, left: 0, bottom: 0 } },
      plugins: {
        legend: {
          display: hasPrev,
          position: "top",
          align: "end",
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: "circle",
            font: { size: 11, family: "Poppins, system-ui, sans-serif", weight: "600" },
            color: "#475569",
          },
        },
        tooltip: {
          backgroundColor: "#0f172a",
          titleColor: "#f8fafc",
          bodyColor: "#e2e8f0",
          padding: 10,
          cornerRadius: 8,
          titleFont: { size: 12, weight: "700", family: "Poppins, system-ui, sans-serif" },
          bodyFont: { size: 11, family: "Poppins, system-ui, sans-serif" },
          callbacks: {
            title(items) {
              const idx = items?.[0]?.dataIndex ?? 0;
              return data[idx]?.label || "";
            },
            label(ctx) {
              const idx = ctx.dataIndex;
              const val = ctx.parsed.y;
              if (hasPrev && ctx.datasetIndex === 0) {
                return ` Previous Attempt: ${val}%`;
              }
              const detail = data[idx]?.tooltipExtra || data[idx]?.subLabel;
              const status =
                passingThreshold != null
                  ? val >= passingThreshold
                    ? "Met Benchmark"
                    : `${passingThreshold - val} pts below target`
                  : "";
              return [
                ` Score: ${val}%${status ? ` (${status})` : ""}`,
                ...(detail ? [` ${detail}`] : []),
              ];
            },
          },
        },
        bpoBenchmarkAndLabels: {
          passingThreshold,
          thresholdLabel,
          showBarValues: !hasPrev,
        },
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          border: { display: true, color: "#cbd5e1" },
          grid: { color: "#e2e8f0", lineWidth: 1 },
          ticks: {
            stepSize: 25,
            callback: (val) => `${val}%`,
            color: "#64748b",
            font: { size: 10, weight: "600", family: "Poppins, system-ui, sans-serif" },
          },
        },
        x: {
          border: { display: true, color: "#cbd5e1" },
          grid: { display: false },
          ticks: {
            color: "#334155",
            font: { size: 11, weight: "600", family: "Poppins, system-ui, sans-serif" },
          },
        },
      },
    }),
    [data, hasPrev, passingThreshold, thresholdLabel]
  );

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 text-center text-xs text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3 shadow-2xs">
      {(title || subtitle) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
          <div>
            {title && (
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                {title}
              </h4>
            )}
            {subtitle && <p className="text-[11px] text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {passingThreshold != null && (
            <div className="flex items-center gap-3 text-[10px] font-semibold text-gray-500 self-start sm:self-auto">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                Met Standard
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                Needs Work
              </span>
            </div>
          )}
        </div>
      )}

      <div style={{ height: `${height}px` }}>
        <Bar data={chartData} options={options} />
      </div>
    </div>
  );
}

/**
 * Industry-standard Chart.js Area/Line Chart for chronological session score trends.
 */
export function ScoreTrendChart({
  title = "Score Progression Over Time",
  subtitle,
  points = [],
  passingThreshold = 75,
  thresholdLabel = "Target",
  height = 220,
  emptyMessage = "Complete at least 2 scored sessions to view your progression trend.",
}) {
  const chartData = useMemo(
    () => ({
      labels: points.map((p) => p.label),
      datasets: [
        {
          label: "Session Score",
          data: points.map((p) =>
            Math.min(100, Math.max(0, Math.round(Number(p.score) || 0)))
          ),
          borderColor: "#2563eb",
          backgroundColor: "rgba(37, 99, 235, 0.10)",
          fill: true,
          tension: 0.3,
          borderWidth: 2.5,
          pointRadius: 4.5,
          pointHoverRadius: 6.5,
          pointBackgroundColor: points.map((p) =>
            Number(p.score) >= passingThreshold ? "#10b981" : "#f59e0b"
          ),
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
        },
      ],
    }),
    [points, passingThreshold]
  );

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 550 },
      layout: { padding: { top: 16, right: 6, left: 0, bottom: 0 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#0f172a",
          titleColor: "#f8fafc",
          bodyColor: "#e2e8f0",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            title(items) {
              const idx = items?.[0]?.dataIndex ?? 0;
              return points[idx]?.meta || points[idx]?.label || "Session";
            },
            label(ctx) {
              const val = ctx.parsed.y;
              const dateStr = points[ctx.dataIndex]?.label;
              return [` Score: ${val}%`, ...(dateStr ? [` Date: ${dateStr}`] : [])];
            },
          },
        },
        bpoBenchmarkAndLabels: {
          passingThreshold,
          thresholdLabel,
          showBarValues: false,
        },
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          border: { display: true, color: "#cbd5e1" },
          grid: { color: "#e2e8f0", lineWidth: 1 },
          ticks: {
            stepSize: 25,
            callback: (val) => `${val}%`,
            color: "#64748b",
            font: { size: 10, weight: "600", family: "Poppins, system-ui, sans-serif" },
          },
        },
        x: {
          border: { display: true, color: "#cbd5e1" },
          grid: { display: false },
          ticks: {
            color: "#475569",
            font: { size: 10, weight: "600", family: "Poppins, system-ui, sans-serif" },
            maxRotation: 0,
          },
        },
      },
    }),
    [points, passingThreshold, thresholdLabel]
  );

  if (!Array.isArray(points) || points.length === 0) {
    return (
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 text-center text-xs text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
        <div>
          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">{title}</h4>
          {subtitle && <p className="text-[11px] text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        <span className="text-[11px] font-semibold text-gray-500">
          Latest: <strong className="text-blue-600">{Math.round(points[points.length - 1]?.score || 0)}%</strong>
        </span>
      </div>

      <div style={{ height: `${height}px` }}>
        <Line data={chartData} options={options} />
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
  previousValues = null,
}) {
  const accItem = criteria.find(
    (c, idx) =>
      (c.name || "").toLowerCase().includes("accura") ||
      c.name === "Pronunciation" ||
      idx === 0
  );
  const fluItem = criteria.find(
    (c, idx) => (c.name || "").toLowerCase().includes("fluenc") || idx === 1
  );

  const accVal = Math.round(Number(accItem?.value ?? 0));
  const fluVal = Math.round(Number(fluItem?.value ?? 0));
  const compVal = Math.round(Number(compositeScore ?? 0));

  return (
    <VerticalBarChart
      title="Speech Evaluation Breakdown"
      subtitle="Raw pillar scores vs CEFR B2 hiring standard (hover bars for weighted contribution)"
      passingThreshold={passingThreshold}
      thresholdLabel="Hiring Std"
      height={215}
      previousData={previousValues}
      data={[
        {
          label: "Accuracy",
          value: accVal,
          subLabel: `${accWeight}% wt`,
          tooltipExtra: `Weighted Contribution: ${((accVal * accWeight) / 100).toFixed(2)} pts`,
        },
        {
          label: "Fluency",
          value: fluVal,
          subLabel: `${fluWeight}% wt`,
          tooltipExtra: `Weighted Contribution: ${((fluVal * fluWeight) / 100).toFixed(2)} pts`,
        },
        {
          label: "Composite Score",
          value: compVal,
          subLabel: compVal >= passingThreshold ? "Passed" : "Below Target",
          tooltipExtra: `Overall Score: ${compVal}/100`,
        },
      ]}
    />
  );
}
