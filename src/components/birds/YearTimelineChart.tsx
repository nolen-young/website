"use client";

import { useState } from "react";
import type { DailyPoint } from "@/types/birds";

interface YearTimelineChartProps {
  dailySeries: DailyPoint[];
  milestones: { count: number; date: string; species: string }[];
  onSelectSpecies: (name: string) => void;
}

function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function YearTimelineChart({
  dailySeries,
  milestones,
  onSelectSpecies,
}: YearTimelineChartProps) {
  const [mode, setMode] = useState<"daily" | "cumulative">("daily");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 920;
  const height = 300;
  const pad = { top: 28, right: 20, bottom: 36, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const n = dailySeries.length;
  const maxDaily = Math.max(...dailySeries.map((d) => d.detections), 1);
  const maxCum = Math.max(...dailySeries.map((d) => d.cumulativeSpecies), 1);

  const xFor = (i: number) => pad.left + (i / Math.max(n - 1, 1)) * plotW;
  const yDaily = (v: number) => pad.top + plotH - (v / maxDaily) * plotH;
  const yCum = (v: number) => pad.top + plotH - (v / maxCum) * plotH;

  // 7-day rolling average for smooth trend overlay
  const rollingAvg = dailySeries.map((_, i) => {
    const start = Math.max(0, i - 3);
    const end = Math.min(n, i + 4);
    let sum = 0;
    for (let j = start; j < end; j++) sum += dailySeries[j].detections;
    return sum / (end - start);
  });

  const rollingPath = rollingAvg
    .map((v, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yDaily(v).toFixed(1)}`)
    .join(" ");

  const cumLinePath = dailySeries
    .map((d, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yCum(d.cumulativeSpecies).toFixed(1)}`)
    .join(" ");

  const cumAreaPath = `${cumLinePath} L${xFor(n - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)} L${xFor(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

  // Month tick positions (1st of each month)
  const monthTicks: { idx: number; label: string }[] = [];
  dailySeries.forEach((d, idx) => {
    if (d.date.endsWith("-01")) {
      const [y, m] = d.date.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, 1));
      monthTicks.push({
        idx,
        label: dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
      });
    }
  });

  const dateToIdx = new Map(dailySeries.map((d, i) => [d.date, i]));
  const activePoint = hoverIdx != null ? dailySeries[hoverIdx] : null;
  const finalCount = milestones[milestones.length - 1]?.count ?? maxCum;

  return (
    <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
            {mode === "daily"
              ? "364 Days Along Nisqually Reach"
              : "The Nisqually Reach Life List Curve"}
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            {mode === "daily"
              ? "Daily detections with a 7-day rolling trend — showing the explosive spring chorus and dramatic October fall migration surge."
              : "Cumulative species discovered since Christmas Eve — passing 50 species in 10 days and 100 species by February 21."}
          </p>
        </div>

        <div
          className="inline-flex shrink-0 rounded-full border border-[#C8DCDD] bg-[#E6F0F1] p-1"
          role="group"
          aria-label="Choose timeline metric"
        >
          <button
            type="button"
            aria-pressed={mode === "daily"}
            onClick={() => setMode("daily")}
            className={`birds-touch-target rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === "daily"
                ? "bg-[#0F3545] text-[#EFF5F4] shadow-sm"
                : "text-[#36525E] hover:text-[#0A222E]"
            }`}
          >
            Daily Pulse
          </button>
          <button
            type="button"
            aria-pressed={mode === "cumulative"}
            onClick={() => setMode("cumulative")}
            className={`birds-touch-target rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === "cumulative"
                ? "bg-[#0F3545] text-[#EFF5F4] shadow-sm"
                : "text-[#36525E] hover:text-[#0A222E]"
            }`}
          >
            Species Life List
          </button>
        </div>
      </div>

      {/* Hover readout bar */}
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F1F6F5] px-3.5 py-1.5 text-xs text-[#36525E]">
        {activePoint ? (
          <>
            <span className="font-semibold text-[#0A222E]">
              {formatReadableDate(activePoint.date)}
            </span>
            <div className="birds-mono flex flex-wrap items-center gap-4">
              <span>{activePoint.detections.toLocaleString()} detections</span>
              <span>{activePoint.species} species that day</span>
              <span>{activePoint.cumulativeSpecies} cumulative</span>
            </div>
          </>
        ) : (
          <span>Hover or tap across the year to inspect any individual day.</span>
        )}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={
            mode === "daily"
              ? "Chart of daily bird detections from December 24, 2025 through December 22, 2026, peaking at 2,737 detections on May 2 and surging again in October."
              : `Cumulative species discovery chart rising from 1 species on December 24, 2025 to ${finalCount} species by December 2026.`
          }
          className="h-auto w-full min-w-[600px]"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = pad.top + plotH * (1 - frac);
            const val = Math.round((mode === "daily" ? maxDaily : maxCum) * frac);
            return (
              <g key={frac}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="#DCE8E9"
                  strokeDasharray={frac === 0 ? undefined : "3 4"}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="birds-mono fill-[#55707C] text-[10px]"
                >
                  {val.toLocaleString()}
                </text>
              </g>
            );
          })}

          {/* Month labels */}
          {monthTicks.map((t) => (
            <g key={t.idx}>
              <line
                x1={xFor(t.idx)}
                x2={xFor(t.idx)}
                y1={pad.top + plotH}
                y2={pad.top + plotH + 5}
                stroke="#B3CACB"
              />
              <text
                x={xFor(t.idx) + 4}
                y={height - 10}
                className="birds-mono fill-[#45606C] text-[10px]"
              >
                {t.label}
              </text>
            </g>
          ))}

          {mode === "daily" ? (
            <>
              {/* Daily bars */}
              {dailySeries.map((d, i) => {
                const barH = (d.detections / maxDaily) * plotH;
                const isPeak = d.date === "2026-05-02" || d.date === "2026-10-12";
                return (
                  <rect
                    key={d.date}
                    x={xFor(i) - 1}
                    y={pad.top + plotH - barH}
                    width={Math.max(1.8, plotW / n - 0.35)}
                    height={barH}
                    rx={0.7}
                    fill={hoverIdx === i ? "#D4664A" : isPeak ? "#D4664A" : "#5A9AA6"}
                    opacity={hoverIdx === i ? 1 : 0.78}
                  />
                );
              })}

              {/* 7-day rolling trend line */}
              <path
                d={rollingPath}
                fill="none"
                stroke="#0A222E"
                strokeWidth={2.2}
                strokeLinejoin="round"
              />

              {/* Peak annotations */}
              {dateToIdx.has("2026-05-02") && (
                <g>
                  <circle
                    cx={xFor(dateToIdx.get("2026-05-02")!)}
                    cy={yDaily(2737)}
                    r={4}
                    fill="#D4664A"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  <text
                    x={xFor(dateToIdx.get("2026-05-02")!) + 8}
                    y={yDaily(2737) + 4}
                    className="fill-[#0A222E] text-[10px] font-semibold"
                  >
                    Peak Spring: May 2 (2,737)
                  </text>
                </g>
              )}
              {dateToIdx.has("2026-10-12") && (
                <g>
                  <circle
                    cx={xFor(dateToIdx.get("2026-10-12")!)}
                    cy={yDaily(2430)}
                    r={4}
                    fill="#D4664A"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  <text
                    x={xFor(dateToIdx.get("2026-10-12")!) - 8}
                    y={yDaily(2430) - 6}
                    textAnchor="end"
                    className="fill-[#0A222E] text-[10px] font-semibold"
                  >
                    Fall Wave: Oct 12 (2,430)
                  </text>
                </g>
              )}
            </>
          ) : (
            <>
              <defs>
                <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2A8C78" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="#2A8C78" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={cumAreaPath} fill="url(#cumGrad)" />
              <path
                d={cumLinePath}
                fill="none"
                stroke="#0A222E"
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
              {milestones
                .filter((m) => [1, 50, 100, 150, finalCount].includes(m.count))
                .map((m) => {
                  const idx = dateToIdx.get(m.date);
                  if (idx == null) return null;
                  const cx = xFor(idx);
                  const cy = yCum(m.count);
                  const alignRight = idx > n * 0.72;
                  return (
                    <g key={m.count}>
                      <circle cx={cx} cy={cy} r={4.5} fill="#C78D3E" stroke="#FFFFFF" strokeWidth={1.5} />
                      <text
                        x={alignRight ? cx - 8 : cx + 8}
                        y={m.count === 1 ? cy - 8 : cy - 6}
                        textAnchor={alignRight ? "end" : "start"}
                        className="fill-[#0A222E] text-[10px] font-semibold"
                      >
                        #{m.count} {m.species}
                      </text>
                    </g>
                  );
                })}
            </>
          )}

          {/* Hover vertical hairline */}
          {hoverIdx != null && (
            <line
              x1={xFor(hoverIdx)}
              x2={xFor(hoverIdx)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="#C78D3E"
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />
          )}

          {/* Interactive overlay (mouse + touch/pointer scrub) */}
          <rect
            x={pad.left}
            y={pad.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const frac = (e.clientX - rect.left) / rect.width;
              const idx = Math.max(0, Math.min(n - 1, Math.round(frac * (n - 1))));
              setHoverIdx(idx);
            }}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const frac = (e.clientX - rect.left) / rect.width;
              const idx = Math.max(0, Math.min(n - 1, Math.round(frac * (n - 1))));
              setHoverIdx(idx);
            }}
          />
        </svg>
      </div>

      {/* Milestone pills */}
      <figcaption className="mt-5 border-t border-[#DFECEC] pt-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#45606C]">
          Species Discovery Milestones (click any bird to inspect)
        </div>
        <div className="flex flex-wrap gap-2">
          {milestones.map((m) => (
            <button
              key={m.count}
              type="button"
              onClick={() => onSelectSpecies(m.species)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DCDD] bg-[#F1F6F5] px-3 py-1 text-xs text-[#0A222E] transition-colors hover:border-[#0F3545] hover:bg-[#DCEBEC]"
            >
              <span className="birds-mono font-bold text-[#B84F36]">#{m.count}</span>
              <span className="font-medium">{m.species}</span>
              <span className="birds-mono text-[10px] text-[#55707C]">
                {m.date.slice(5)}
              </span>
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
