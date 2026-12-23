"use client";

import { useMemo, useRef, useState } from "react";
import {
  CloudDrizzle,
  CloudRain,
  Sun,
  ThermometerSun,
  Wind,
  Zap,
} from "lucide-react";
import type {
  SpeciesRecord,
  WeatherAnalytics,
  WeatherDailyPoint,
} from "@/types/birds";

interface WeatherCorrelationSectionProps {
  weather: WeatherAnalytics;
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

type ImpactMode = "rain" | "wind" | "season";
type OverlayMode = "rain" | "temp";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS_SHORT[m - 1]} ${d}`;
}

function formatDateFull(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
}

export function WeatherCorrelationSection({
  weather,
  speciesMap,
  onSelectSpecies,
}: WeatherCorrelationSectionProps) {
  const [impactMode, setImpactMode] = useState<ImpactMode>("rain");
  const [overlayMode, setOverlayMode] = useState<OverlayMode>("rain");
  const [selectedDate, setSelectedDate] = useState<string>("2026-03-11");
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { summary, daily } = weather;

  const selectedPoint: WeatherDailyPoint | null = useMemo(() => {
    if (!daily.length) return null;
    return daily.find((d) => d.date === selectedDate) ?? daily[0];
  }, [daily, selectedDate]);

  // SVG Timeline geometry
  const W = 920;
  const H = 290;
  const pad = { top: 24, right: 44, bottom: 32, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const {
    maxCalls,
    maxPrecip,
    minTemp,
    maxTemp,
    callsPath,
    callsAreaPath,
    tempPath,
    monthTicks,
  } = useMemo(() => {
    const n = Math.max(1, daily.length);
    const mc = Math.max(...daily.map((d) => d.detections), 1);
    const mp = Math.max(...daily.map((d) => d.precip), 0.5);
    const tMin = Math.floor((Math.min(...daily.map((d) => d.tmax), 35) - 4) / 5) * 5;
    const tMax = Math.ceil((Math.max(...daily.map((d) => d.tmax), 85) + 4) / 5) * 5;

    const xAt = (i: number) => pad.left + (i / Math.max(1, n - 1)) * plotW;
    const yCall = (v: number) => pad.top + plotH - (v / mc) * plotH;
    const yTemp = (t: number) => pad.top + plotH - ((t - tMin) / Math.max(1, tMax - tMin)) * plotH;

    const cPts = daily.map((d, i) => `${xAt(i).toFixed(1)},${yCall(d.detections).toFixed(1)}`);
    const cPath = cPts.length ? `M${cPts.join("L")}` : "";
    const cArea = cPts.length
      ? `M${xAt(0).toFixed(1)},${(pad.top + plotH).toFixed(1)}L${cPts.join("L")}L${xAt(n - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)}Z`
      : "";

    const tPts = daily.map((d, i) => `${xAt(i).toFixed(1)},${yTemp(d.tmax).toFixed(1)}`);
    const tPath = tPts.length ? `M${tPts.join("L")}` : "";

    const mTicks: { x: number; label: string }[] = [];
    let lastMonth = "";
    daily.forEach((d, i) => {
      const mKey = d.date.slice(0, 7);
      if (mKey !== lastMonth && d.date.slice(8, 10) <= "03") {
        lastMonth = mKey;
        mTicks.push({
          x: xAt(i),
          label: MONTHS_SHORT[Number(d.date.slice(5, 7)) - 1] ?? "",
        });
      }
    });

    return {
      maxCalls: mc,
      maxPrecip: mp,
      minTemp: tMin,
      maxTemp: tMax,
      callsPath: cPath,
      callsAreaPath: cArea,
      tempPath: tPath,
      monthTicks: mTicks,
    };
  }, [daily, plotH, plotW, pad.left, pad.top]);

  const xForIndex = (i: number) => pad.left + (i / Math.max(1, daily.length - 1)) * plotW;
  const yForCall = (v: number) => pad.top + plotH - (v / maxCalls) * plotH;
  const yForTemp = (t: number) =>
    pad.top + plotH - ((t - minTemp) / Math.max(1, maxTemp - minTemp)) * plotH;
  const selectedIndex = useMemo(() => {
    const idx = daily.findIndex((d) => d.date === selectedDate);
    return idx >= 0 ? idx : 0;
  }, [daily, selectedDate]);

  const updateFromPointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || !daily.length) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * W;
    const ratio = Math.max(0, Math.min(1, (svgX - pad.left) / plotW));
    const idx = Math.round(ratio * (daily.length - 1));
    const pt = daily[idx];
    if (pt) setSelectedDate(pt.date);
  };

  const maxSpringTempCalls = Math.max(...weather.springTempBuckets.map((b) => b.avgCalls), 1);
  const falloutDay = weather.notableDays.find((d) => d.tag === "Most Diverse Day");
  const rainMaxBar = Math.max(...weather.rainBuckets.map((b) => b.avgRelCallsPct), 125);
  const windMaxBar = Math.max(...weather.windBuckets.map((b) => b.avgRelCallsPct), 125);
  const seasonMaxCalls = Math.max(
    ...weather.seasonalComparison.flatMap((s) => [s.dryAvgCalls, s.wetAvgCalls]),
    1
  );
  const springFirst = weather.springTempBuckets[0]?.avgCalls ?? 1;
  const springLast = weather.springTempBuckets[weather.springTempBuckets.length - 1]?.avgCalls ?? 1;
  const springTempGainPct = springFirst > 0 ? Math.round(((springLast - springFirst) / springFirst) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#265D73]">
            <CloudRain className="h-4 w-4 shrink-0 text-[#3B82A6]" aria-hidden="true" />
            <span>Annual Rainfall</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            {summary.totalRainInches.toFixed(1)}&quot;
          </div>
          <p className="mt-1 text-xs text-[#45606C]">
            {summary.rainyDays} rainy days · {summary.heavyRainDays} downpours (0.50&quot;+)
          </p>
        </div>

        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1F7060]">
            <CloudDrizzle className="h-4 w-4 shrink-0 text-[#2A8C78]" aria-hidden="true" />
            <span>Drizzle vs. Storm</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            -{summary.downpourDropPct}%
          </div>
          <p className="mt-1 text-xs text-[#45606C]">
            Light drizzle stays at <strong>{summary.drizzleRelPct}%</strong>; 0.5&quot;+ drops to <strong>{summary.downpourRelPct}%</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B84F36]">
            <Sun className="h-4 w-4 shrink-0 text-[#C78D3E]" aria-hidden="true" />
            <span>Sunny Spring Surge</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            +{summary.springBoostPct}%
          </div>
          <p className="mt-1 text-xs text-[#45606C]">
            {summary.springSunnyAvg.toLocaleString()} avg calls sunny vs. {summary.springRainyAvg.toLocaleString()} rainy
          </p>
        </div>

        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F3545]">
            <Zap className="h-4 w-4 shrink-0 text-[#D4664A]" aria-hidden="true" />
            <span>Next-Day Rebound</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            +{summary.reboundLiftPct}%
          </div>
          <p className="mt-1 text-xs text-[#45606C]">
            Median {summary.reboundStormMedian} storm calls → {summary.reboundNextMedian} next dry day
          </p>
        </div>
      </div>

      {/* Season-Detrended Impact Panel */}
      <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
              Do Birds Actually Go Quiet in the Rain?
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-[#45606C]">
              <strong>Yes — but only in real downpours and gales.</strong> Comparing each day against its local 21-day seasonal baseline removes the spring migration curve so I can measure true weather impact across {summary.activeDaysAnalyzed} active days.
            </p>
          </div>

          <div
            className="flex shrink-0 flex-wrap gap-1.5"
            role="group"
            aria-label="Choose weather comparison view"
          >
            {[
              { id: "rain" as const, label: "Rain Intensity" },
              { id: "wind" as const, label: "Wind Gusts" },
              { id: "season" as const, label: "By Season" },
            ].map((tab) => {
              const active = impactMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setImpactMode(tab.id)}
                  className={`birds-touch-target rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#0F3545] bg-[#0F3545] text-[#EFF5F4]"
                      : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#0F3545]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {(impactMode === "rain" || impactMode === "wind") && (
          <div className="space-y-4">
            {(impactMode === "rain" ? weather.rainBuckets : weather.windBuckets).map((b, idx) => {
              const maxBar = impactMode === "rain" ? rainMaxBar : windMaxBar;
              const widthPct = Math.min(100, (b.avgRelCallsPct / maxBar) * 100);
              const basePct = Math.min(100, (100 / maxBar) * 100);
              const barColors =
                impactMode === "rain"
                  ? ["#2A8C78", "#5A9AA6", "#3B82A6", "#0F3545"]
                  : ["#2A8C78", "#5A9AA6", "#C78D3E", "#D4664A"];

              return (
                <div
                  key={b.label}
                  className="grid grid-cols-1 gap-1.5 sm:grid-cols-[185px_1fr_115px] sm:items-center sm:gap-4"
                >
                  <div>
                    <div className="text-sm font-bold text-[#0A222E]">{b.label}</div>
                    <div className="birds-mono text-[11px] text-[#55707C]">
                      {b.range} · n={b.days}d
                    </div>
                  </div>

                  <div className="relative h-8 w-full overflow-hidden rounded-lg bg-[#E6F0F1]">
                    <div
                      className="h-full rounded-lg transition-all duration-300"
                      style={{
                        width: `${widthPct.toFixed(1)}%`,
                        backgroundColor: barColors[idx] ?? "#2A8C78",
                      }}
                    />
                    {/* 100% baseline marker */}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-px border-l-2 border-dashed border-[#0A222E]/45"
                      style={{ left: `${basePct.toFixed(1)}%` }}
                      title="100% normal seasonal baseline"
                    />
                    <span
                      className="birds-mono pointer-events-none absolute inset-y-0 flex items-center text-[11px] font-bold"
                      style={{
                        left: widthPct > 28 ? "10px" : `calc(${widthPct.toFixed(1)}% + 8px)`,
                        color: widthPct > 28 ? "#FFFFFF" : "#0A222E",
                      }}
                    >
                      {b.avgRelCallsPct}% of normal
                    </span>
                  </div>

                  <div className="birds-mono flex justify-between text-xs text-[#45606C] sm:flex-col sm:items-end sm:gap-0.5">
                    <span className="font-semibold text-[#0A222E]">
                      {b.medianCalls.toLocaleString()} med
                    </span>
                    <span className="text-[11px] text-[#55707C]">
                      {b.avgRelSpeciesPct}% species
                    </span>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[#55707C]">
              <span>
                Dashed vertical line = <strong>100%</strong> local 21-day seasonal baseline. Detrended correlation with rainfall: <code className="birds-mono text-[#0A222E]">r = {summary.rainCorrDetrended}</code> (calls), <code className="birds-mono text-[#0A222E]">r = {summary.speciesRainCorrDetrended}</code> (species).
              </span>
            </div>
          </div>
        )}

        {impactMode === "season" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {weather.seasonalComparison.map((s) => (
              <div
                key={s.season}
                className="flex flex-col justify-between rounded-xl border border-[#C8DCDD] bg-[#F1F6F5] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="birds-display text-xl font-semibold text-[#0A222E]">
                    {s.season}
                  </span>
                  <span
                    className={`birds-mono rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      s.diffPct <= -35
                        ? "bg-[#FCECE8] text-[#B84F36]"
                        : s.diffPct <= -15
                          ? "bg-[#FBF3E2] text-[#8F6112]"
                          : "bg-[#E4F1F0] text-[#1F7060]"
                    }`}
                  >
                    {s.diffPct}% wet
                  </span>
                </div>

                <div className="mt-4 space-y-2.5 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between text-[#36525E]">
                      <span>Dry (&lt;0.05&quot;, n={s.dryDays})</span>
                      <span className="birds-mono font-bold text-[#0A222E]">
                        {s.dryAvgCalls.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-[#DCE8E8]">
                      <div
                        className="h-full rounded-full bg-[#C78D3E]"
                        style={{
                          width: `${((s.dryAvgCalls / seasonMaxCalls) * 100).toFixed(1)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[#36525E]">
                      <span>Rainy (0.15&quot;+, n={s.wetDays})</span>
                      <span className="birds-mono font-bold text-[#0A222E]">
                        {s.wetAvgCalls.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-[#DCE8E8]">
                      <div
                        className="h-full rounded-full bg-[#3B82A6]"
                        style={{
                          width: `${((s.wetAvgCalls / seasonMaxCalls) * 100).toFixed(1)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="birds-mono mt-3 border-t border-[#D2E4E5] pt-2 text-[11px] text-[#55707C]">
                  Species/day: {s.dryAvgSpecies} dry vs. {s.wetAvgSpecies} wet
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 rounded-xl border border-[#DCE8E8] bg-[#F1F6F5] px-3.5 py-2.5 text-xs leading-relaxed text-[#45606C]">
          <strong className="text-[#0A222E]">Acoustic honesty note:</strong> Heavy rain and wind gusts drop detections for two reasons at once — birds genuinely hunker down and vocalize less, <em>and</em> rain hitting branches plus wind noise mask quieter distant calls from the BirdWeather microphone.
        </p>
      </div>

      {/* Interactive 364-Day Calls vs. Weather Explorer SVG */}
      <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
              Calls vs. {overlayMode === "rain" ? "Rainfall" : "Daily High Temperature"}
            </h3>
            <p className="mt-1 text-sm text-[#45606C]">
              Drag or hover across the year to inspect any day&apos;s exact calls, rainfall, sunshine, temperature, and wind gusts.
            </p>
          </div>

          <div
            className="flex shrink-0 gap-1.5"
            role="group"
            aria-label="Toggle weather overlay"
          >
            <button
              type="button"
              aria-pressed={overlayMode === "rain"}
              onClick={() => setOverlayMode("rain")}
              className={`birds-touch-target inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                overlayMode === "rain"
                  ? "border-[#3B82A6] bg-[#3B82A6] text-white"
                  : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#3B82A6]"
              }`}
            >
              <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
              Rainfall
            </button>
            <button
              type="button"
              aria-pressed={overlayMode === "temp"}
              onClick={() => setOverlayMode("temp")}
              className={`birds-touch-target inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                overlayMode === "temp"
                  ? "border-[#D4664A] bg-[#D4664A] text-white"
                  : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#D4664A]"
              }`}
            >
              <ThermometerSun className="h-3.5 w-3.5" aria-hidden="true" />
              High Temp
            </button>
          </div>
        </div>

        {/* Preset spotlight buttons */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {[
            { date: "2026-03-11", label: "Mar 11 Gale (51 mph)" },
            { date: "2026-03-14", label: "Mar 14 Rebound (30×)" },
            { date: "2026-03-18", label: "Mar 18 Rain Fallout (48 sp)" },
            { date: "2026-05-02", label: "May 2 Peak (76°F)" },
            { date: "2026-10-16", label: "Oct 16 Fall Peak (74°F)" },
          ].map((preset) => {
            const isSel = selectedDate === preset.date;
            return (
              <button
                key={preset.date}
                type="button"
                onClick={() => setSelectedDate(preset.date)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isSel
                    ? "border-[#0F3545] bg-[#E4F1F0] text-[#0A222E]"
                    : "border-[#DCE8E8] bg-[#F7FAFA] text-[#45606C] hover:border-[#0F3545]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Live Inspector Strip */}
        {selectedPoint && (
          <div className="birds-mono mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-[#DCE8E8] bg-[#F1F6F5] px-3.5 py-2 text-xs text-[#36525E]">
            <span className="font-bold text-[#0A222E]">
              {formatDateFull(selectedPoint.date)}
            </span>
            <div className="flex flex-wrap gap-x-3.5 gap-y-1">
              <span>
                <strong className="text-[#2A8C78]">{selectedPoint.detections.toLocaleString()}</strong> calls ({selectedPoint.relPct}% base)
              </span>
              <span>
                <strong className="text-[#0A222E]">{selectedPoint.species}</strong> sp
              </span>
              <span>
                <strong className="text-[#3B82A6]">{selectedPoint.precip.toFixed(2)}&quot;</strong> rain
              </span>
              <span>
                <strong className="text-[#B84F36]">{Math.round(selectedPoint.tmax)}°</strong>/{Math.round(selectedPoint.tmin)}°F
              </span>
              <span>
                <strong className="text-[#8F6112]">{selectedPoint.sunHrs.toFixed(1)}h</strong> sun
              </span>
              <span>
                <strong className="text-[#0F3545]">{Math.round(selectedPoint.gust)}</strong> mph gusts
              </span>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Daily bird detections plotted alongside ${overlayMode === "rain" ? "daily rainfall" : "daily high temperature"} from December 31, 2025 through December 21, 2026 on Nisqually Reach.`}
            className="h-auto w-full min-w-[600px] touch-pan-y select-none"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse" || e.buttons > 0) {
                updateFromPointer(e.clientX);
              }
            }}
            onPointerDown={(e) => updateFromPointer(e.clientX)}
          >
            {/* Horizontal gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = pad.top + plotH - frac * plotH;
              const val = Math.round(frac * maxCalls);
              return (
                <g key={frac}>
                  <line
                    x1={pad.left}
                    x2={W - pad.right}
                    y1={y}
                    y2={y}
                    stroke="#DCE8E8"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="birds-mono fill-[#55707C] text-[9.5px]"
                  >
                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                  </text>
                </g>
              );
            })}

            {/* Rainfall inverted bars hanging from top */}
            {overlayMode === "rain" && (
              <g>
                {daily.map((d, i) => {
                  if (d.precip < 0.02) return null;
                  const h = Math.max(2, (d.precip / maxPrecip) * (plotH * 0.44));
                  const x = xForIndex(i);
                  return (
                    <rect
                      key={d.date}
                      x={Number((x - 1).toFixed(1))}
                      y={pad.top}
                      width={2.1}
                      height={Number(h.toFixed(1))}
                      fill={d.precip >= 0.5 ? "#0F3545" : "#3B82A6"}
                      fillOpacity={d.precip >= 0.5 ? 0.78 : 0.46}
                    />
                  );
                })}
                {[0.5, 1.0, 1.5].map((rVal) => {
                  if (rVal > maxPrecip + 0.15) return null;
                  const y = pad.top + (rVal / maxPrecip) * (plotH * 0.44);
                  return (
                    <text
                      key={rVal}
                      x={W - pad.right + 6}
                      y={Number((y + 3).toFixed(1))}
                      className="birds-mono fill-[#3B82A6] text-[9px]"
                    >
                      {rVal.toFixed(1)}&quot;
                    </text>
                  );
                })}
              </g>
            )}

            {/* Calls area + stroke */}
            <path d={callsAreaPath} fill="#2A8C78" fillOpacity={0.14} />
            <path
              d={callsPath}
              fill="none"
              stroke="#2A8C78"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />

            {/* High temp curve */}
            {overlayMode === "temp" && (
              <g>
                <path
                  d={tempPath}
                  fill="none"
                  stroke="#D4664A"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeOpacity={0.9}
                />
                {[40, 60, 80].map((tVal) => {
                  if (tVal < minTemp || tVal > maxTemp) return null;
                  const y = yForTemp(tVal);
                  return (
                    <text
                      key={tVal}
                      x={W - pad.right + 6}
                      y={Number((y + 3).toFixed(1))}
                      className="birds-mono fill-[#B84F36] text-[9px]"
                    >
                      {tVal}°F
                    </text>
                  );
                })}
              </g>
            )}

            {/* Month labels */}
            {monthTicks.map((t) => (
              <text
                key={`${t.label}-${t.x.toFixed(0)}`}
                x={Number(t.x.toFixed(1))}
                y={H - 10}
                textAnchor="middle"
                className="birds-mono fill-[#55707C] text-[10px]"
              >
                {t.label}
              </text>
            ))}

            {/* Selected day cursor */}
            {selectedPoint && (
              <g pointerEvents="none">
                <line
                  x1={Number(xForIndex(selectedIndex).toFixed(1))}
                  x2={Number(xForIndex(selectedIndex).toFixed(1))}
                  y1={pad.top}
                  y2={pad.top + plotH}
                  stroke="#0A222E"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
                <circle
                  cx={Number(xForIndex(selectedIndex).toFixed(1))}
                  cy={Number(yForCall(selectedPoint.detections).toFixed(1))}
                  r={4.5}
                  fill="#2A8C78"
                  stroke="#FFFFFF"
                  strokeWidth={1.8}
                />
                {overlayMode === "temp" && (
                  <circle
                    cx={Number(xForIndex(selectedIndex).toFixed(1))}
                    cy={Number(yForTemp(selectedPoint.tmax).toFixed(1))}
                    r={4}
                    fill="#D4664A"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                )}
              </g>
            )}
          </svg>
        </div>

        <figcaption className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#55707C]">
          <span>
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#2A8C78] align-middle" /> Daily calls{" "}
            {overlayMode === "rain" ? (
              <>
                · <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#3B82A6] align-middle" /> Rain (in, hanging from top) · <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#0F3545] align-middle" /> Downpour (0.50&quot;+)
              </>
            ) : (
              <>
                · <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#D4664A] align-middle" /> Daily high temp (°F)
              </>
            )}
          </span>
          <span className="birds-mono text-[11px]">
            Open-Meteo ERA5 · Nisqually Reach (47.1°N)
          </span>
        </figcaption>
      </figure>

      {/* 2-Column Deep Dive: Spring Temp Staircase + Biggest Storms & Rebounds */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Spring Temperature Staircase */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs sm:p-6">
          <div>
            <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#B84F36]">
              <ThermometerSun className="h-3.5 w-3.5" aria-hidden="true" />
              Spring Chorus Explosions (Mar–May)
            </div>
            <h3 className="birds-display mt-1 text-2xl font-semibold text-[#0A222E]">
              Every 10°F Warmer Woke Up More Birds
            </h3>
            <p className="mt-1 text-sm text-[#45606C]">
              Average daily detections climbed <strong>+{springTempGainPct}%</strong> from chilly mornings under 52°F to balmy 72°F+ spring afternoons.
            </p>

            <div className="mt-5 space-y-3">
              {weather.springTempBuckets.map((b, idx) => {
                const widthPct = (b.avgCalls / maxSpringTempCalls) * 100;
                const colors = ["#5A9AA6", "#2A8C78", "#C78D3E", "#D4664A"];
                return (
                  <div key={b.label}>
                    <div className="mb-1 flex items-baseline justify-between text-xs">
                      <span className="font-semibold text-[#0A222E]">
                        {b.label}{" "}
                        <span className="birds-mono font-normal text-[#55707C]">(n={b.days}d)</span>
                      </span>
                      <span className="birds-mono font-bold text-[#0A222E]">
                        {b.avgCalls.toLocaleString()} avg{" "}
                        <span className="font-normal text-[#55707C]">· {b.avgSpecies} sp</span>
                      </span>
                    </div>
                    <div className="h-5 w-full overflow-hidden rounded-lg bg-[#E6F0F1]">
                      <div
                        className="h-full rounded-lg"
                        style={{
                          width: `${widthPct.toFixed(1)}%`,
                          backgroundColor: colors[idx] ?? "#2A8C78",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {falloutDay && (
            <div className="mt-5 rounded-xl border border-[#2A8C78]/30 bg-[#E4F1F0] p-4 text-xs leading-relaxed text-[#36525E]">
              <div className="birds-mono mb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#1F7060]">
                Plot Twist · The March 18 Rainy Fallout
              </div>
              <p>
                The single <strong>most diverse day of the entire year ({falloutDay.species} species)</strong> wasn&apos;t sunny at all — it happened on{" "}
                <strong>{formatDateShort(falloutDay.date)}</strong> during a mild {falloutDay.tmax}°F morning with{" "}
                <strong>{falloutDay.precip.toFixed(2)}&quot; of rain</strong> and 0 hours of sun! Spring storms force migrating flocks down into Nisqually Reach&apos;s sheltered trees to wait out the weather.
              </p>
            </div>
          )}
        </div>

        {/* Right: Biggest Storms & Next-Day Rebounds */}
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs sm:p-6">
          <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#265D73]">
            <Wind className="h-3.5 w-3.5" aria-hidden="true" />
            After the Squall
          </div>
          <h3 className="birds-display mt-1 text-2xl font-semibold text-[#0A222E]">
            Biggest Storms &amp; Next-Day Rebounds
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            When major rain or wind fronts pass through, silence doesn&apos;t last — detections surge once the air calms.
          </p>

          <div className="mt-4 space-y-2.5">
            {weather.stormRebounds.map((s) => {
              const mult = s.stormCalls > 0 ? s.nextCalls / s.stormCalls : 0;
              return (
                <div
                  key={s.date}
                  className="rounded-xl border border-[#DCE8E8] bg-[#F1F6F5] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="birds-mono text-xs font-bold text-[#0A222E]">
                        {formatDateShort(s.date)}
                      </span>
                      <span className="birds-mono rounded-full bg-[#DCEBF2] px-2 py-0.5 text-[10.5px] font-semibold text-[#1D5473]">
                        {s.precip.toFixed(2)}&quot; · {s.gustMax} mph
                      </span>
                    </div>
                    <span className="birds-mono rounded-full bg-[#E4F1F0] px-2 py-0.5 text-[10.5px] font-bold text-[#1F7060]">
                      {mult >= 1.5 ? `${mult.toFixed(1)}× next day` : `+${Math.round((mult - 1) * 100)}%`}
                    </span>
                  </div>

                  <div className="birds-mono mt-1.5 text-[11px] text-[#36525E]">
                    Storm: <strong className="text-[#B84F36]">{s.stormCalls.toLocaleString()}</strong> calls ({s.stormBaselinePct}% of baseline) → {formatDateShort(s.nextDate)}: <strong className="text-[#1F7060]">{s.nextCalls.toLocaleString()}</strong> calls
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-[#45606C]">
                    {s.note}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Species-Level Weather Affinity */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Rain-Bravers */}
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4">
            <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#265D73]">
              <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
              Singing in the Rain
            </div>
            <h3 className="birds-display mt-1 text-2xl font-semibold text-[#0A222E]">
              Most Rain-Braving Species
            </h3>
            <p className="mt-1 text-xs text-[#45606C]">
              Calling rate on wet days (0.20&quot;+) compared with dry days in the exact same month (100% = unchanged).
            </p>
          </div>

          <div className="space-y-3">
            {weather.speciesAffinity.rainLovers.map((item) => {
              const sp = speciesMap.get(item.name);
              const barPct = Math.min(100, (item.wetDryPct / 240) * 100);
              return (
                <div
                  key={item.name}
                  className="flex items-start gap-3 rounded-xl border border-[#DCE8E8] bg-[#F1F6F5] p-3"
                >
                  {sp && (
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp.name)}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#C8DCDD] bg-[#0A1D26]"
                      aria-label={`Open Field Card for ${sp.name}`}
                    >
                      <img
                        src={sp.thumbUrl || sp.imageUrl}
                        alt={sp.name}
                        loading="lazy"
                        width={48}
                        height={48}
                        className="h-full w-full object-cover object-[50%_20%]"
                      />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(item.name)}
                        className="truncate text-left text-sm font-bold text-[#0A222E] hover:text-[#1C6573] hover:underline"
                      >
                        {item.name}
                      </button>
                      <span className="birds-mono shrink-0 rounded-full bg-[#DCEBF2] px-2 py-0.5 text-[11px] font-bold text-[#1D5473]">
                        {item.wetDryPct}% wet/dry
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#DCE8E8]">
                      <div
                        className="h-full rounded-full bg-[#3B82A6]"
                        style={{ width: `${barPct.toFixed(1)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-snug text-[#45606C]">
                      {item.blurb}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fair-Weather Singers */}
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4">
            <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#B84F36]">
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              Waiting Out the Storm
            </div>
            <h3 className="birds-display mt-1 text-2xl font-semibold text-[#0A222E]">
              Most Fair-Weather Species
            </h3>
            <p className="mt-1 text-xs text-[#45606C]">
              Species that fall quietest during steady rain relative to dry days in the exact same month (lower % = quieter).
            </p>
          </div>

          <div className="space-y-3">
            {weather.speciesAffinity.fairWeather.map((item) => {
              const sp = speciesMap.get(item.name);
              const barPct = Math.max(4, Math.min(100, item.wetDryPct));
              return (
                <div
                  key={item.name}
                  className="flex items-start gap-3 rounded-xl border border-[#DCE8E8] bg-[#F1F6F5] p-3"
                >
                  {sp && (
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp.name)}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#C8DCDD] bg-[#0A1D26]"
                      aria-label={`Open Field Card for ${sp.name}`}
                    >
                      <img
                        src={sp.thumbUrl || sp.imageUrl}
                        alt={sp.name}
                        loading="lazy"
                        width={48}
                        height={48}
                        className="h-full w-full object-cover object-[50%_20%]"
                      />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(item.name)}
                        className="truncate text-left text-sm font-bold text-[#0A222E] hover:text-[#B84F36] hover:underline"
                      >
                        {item.name}
                      </button>
                      <span className="birds-mono shrink-0 rounded-full bg-[#FCECE8] px-2 py-0.5 text-[11px] font-bold text-[#B84F36]">
                        {item.wetDryPct}% wet/dry
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#DCE8E8]">
                      <div
                        className="h-full rounded-full bg-[#D4664A]"
                        style={{ width: `${barPct.toFixed(1)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-snug text-[#45606C]">
                      {item.blurb}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
