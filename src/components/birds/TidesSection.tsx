"use client";

import { useState } from "react";
import {
  Anchor,
  Compass,
  Moon,
  TrendingDown,
  TrendingUp,
  Waves,
} from "lucide-react";
import type { SpeciesRecord, TideAnalytics } from "@/types/birds";

interface TidesSectionProps {
  tides: TideAnalytics;
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

type SeriesKey = "waterbirds" | "raptors" | "glaucousGull" | "owls";

const SERIES_META: Record<
  SeriesKey,
  { label: string; short: string; color: string; desc: string }
> = {
  waterbirds: {
    label: "Waterbirds & Shorebirds",
    short: "Waterbirds",
    color: "#2A8C78",
    desc: "Gulls, ducks, wigeons, herons, terns, and shorebirds surge sharply whenever the flats uncover below 5 ft.",
  },
  raptors: {
    label: "Raptors",
    short: "Raptors",
    color: "#C78D3E",
    desc: "Eagles and hawks ramp up around low tide and receding water to patrol exposed fish and prey.",
  },
  glaucousGull: {
    label: "Glaucous-winged Gull",
    short: "Glaucous Gull",
    color: "#D4664A",
    desc: "The undisputed king of the mudflats — nearly 2.5× more likely at minus tide than at mid or high water.",
  },
  owls: {
    label: "Owls (Mystery)",
    short: "Owls",
    color: "#3B82A6",
    desc: "Surprising low-tide spike — likely quieter shoreline wave acoustics letting soft toots carry farther.",
  },
};

export function TidesSection({
  tides,
  speciesMap,
  onSelectSpecies,
}: TidesSectionProps) {
  const [seriesKey, setSeriesKey] = useState<SeriesKey>("waterbirds");
  const { summary, station, heightCurve, guildPlacebo, ebbFlood, specialists, owlMystery } = tides;
  const activeMeta = SERIES_META[seriesKey];

  // Height Curve SVG geometry
  const W = 860;
  const H = 270;
  const pad = { top: 30, right: 32, bottom: 44, left: 50 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const focusValues = heightCurve.map((b) => b[seriesKey]);
  const songbirdValues = heightCurve.map((b) => b.songbirds);
  const yMax = Math.ceil(Math.max(...focusValues, ...songbirdValues, 130) / 25) * 25;
  const yMin = Math.min(50, Math.floor((Math.min(...focusValues, ...songbirdValues, 70) - 5) / 10) * 10);

  const xAt = (i: number) => pad.left + (i / Math.max(1, heightCurve.length - 1)) * plotW;
  const yAt = (v: number) => pad.top + plotH - ((v - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const focusLinePath = heightCurve
    .map((b, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(b[seriesKey]).toFixed(1)}`)
    .join("");
  const songbirdLinePath = heightCurve
    .map((b, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(b.songbirds).toFixed(1)}`)
    .join("");

  // Rising water wedge backdrop (flat exposed on left -> deep tide on right)
  const waterWedgePath = `M${pad.left},${pad.top + plotH} L${W - pad.right},${pad.top + plotH} L${W - pad.right},${pad.top + plotH * 0.56} Q${pad.left + plotW * 0.52},${pad.top + plotH * 0.80} ${pad.left},${pad.top + plotH - 6} Z`;

  const yTicks = [50, 100, 150, 200, 250, 300].filter((t) => t >= yMin && t <= yMax);

  return (
    <div className="space-y-8">
      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#265D73]">
            <Waves className="h-4 w-4 shrink-0 text-[#3B82A6]" aria-hidden="true" />
            <span>Tidal Swing</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            {station.swingFt.toFixed(1)} ft
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#45606C]">
            Swings from {station.minFt.toFixed(1)} ft minus tides (exposed tidal flats) to +{station.maxFt.toFixed(1)} ft high water.
          </p>
        </div>

        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1F7060]">
            <TrendingDown className="h-4 w-4 shrink-0 text-[#2A8C78]" aria-hidden="true" />
            <span>Waterbirds · Minus Tide</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            {summary.waterbirdsMinusPct}%
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#45606C]">
            of average-tide activity when minus tides (&lt;0 ft) expose the flats — vs. <strong>{summary.waterbirdsHighPct}%</strong> at high tide.
          </p>
        </div>

        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B84F36]">
            <Anchor className="h-4 w-4 shrink-0 text-[#D4664A]" aria-hidden="true" />
            <span>Glaucous Gull · Minus Tide</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            {summary.gullMinusPct}%
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#45606C]">
            of average-tide activity at minus tide (~2.5× normal) — and 2× more active on falling ebb (<strong>{summary.gullEbbPct}%</strong>) vs. flood (<strong>{summary.gullFloodPct}%</strong>).
          </p>
        </div>

        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F3545]">
            <Compass className="h-4 w-4 shrink-0 text-[#5A9AA6]" aria-hidden="true" />
            <span>Forest Songbirds · Control</span>
          </div>
          <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E] sm:text-3xl">
            {summary.songbirdsLowPct}%
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#45606C]">
            of average-tide activity at low tide ({summary.songbirdsMidPct}% mid, {summary.songbirdsHighPct}% high) — forest birds ignore the tide.
          </p>
        </div>
      </div>

      {/* Interactive Chart 1: Tide Height vs. Activity (Estuary vs. Forest Placebo) */}
      <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
              Tide Height vs. Bird Activity
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-[#45606C]">
              {activeMeta.desc} Overlaid against the flat dashed <strong>Forest Songbirds placebo</strong> curve (controlled for both month and hour of day).
            </p>
          </div>

          <div
            className="flex shrink-0 flex-wrap gap-1.5"
            role="group"
            aria-label="Choose bird group to compare against tide height"
          >
            {(Object.keys(SERIES_META) as SeriesKey[]).map((key) => {
              const meta = SERIES_META[key];
              const active = seriesKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeriesKey(key)}
                  className={`birds-touch-target inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#0F3545] bg-[#0F3545] text-[#EFF5F4]"
                      : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#0F3545]"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? meta.color : meta.color }}
                    aria-hidden="true"
                  />
                  {meta.short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Line chart showing ${activeMeta.label} relative presence-hour activity across 6 MLLW tide height bins from minus tide below 0 feet to high tide above 11 feet, compared to the flat Forest Songbirds placebo baseline.`}
            className="h-auto w-full min-w-[560px]"
          >
            <defs>
              <linearGradient id="nr-tide-wedge" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#C78D3E" stopOpacity="0.10" />
                <stop offset="45%" stopColor="#5A9AA6" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#0F3545" stopOpacity="0.22" />
              </linearGradient>
            </defs>

            {/* Subtle rising tide-depth silhouette */}
            <path d={waterWedgePath} fill="url(#nr-tide-wedge)" />

            {/* Gridlines */}
            {yTicks.map((tick) => {
              const y = yAt(tick);
              const isBase = tick === 100;
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    x2={W - pad.right}
                    y1={Number(y.toFixed(1))}
                    y2={Number(y.toFixed(1))}
                    stroke={isBase ? "#0A222E" : "#DCE8E8"}
                    strokeWidth={isBase ? 1.2 : 1}
                    strokeOpacity={isBase ? 0.4 : 1}
                    strokeDasharray={isBase ? "5 4" : "3 4"}
                  />
                  <text
                    x={pad.left - 8}
                    y={Number((y + 3.5).toFixed(1))}
                    textAnchor="end"
                    className={`birds-mono text-[9.5px] ${isBase ? "fill-[#0A222E] font-bold" : "fill-[#55707C]"}`}
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Top-right baseline legend (clear of all data lines) */}
            <text
              x={W - pad.right - 2}
              y={pad.top - 12}
              textAnchor="end"
              className="birds-mono fill-[#45606C] text-[9.5px] font-semibold"
            >
              Dashed line: 100% normal for same month &amp; hour · Forest Songbirds placebo
            </text>

            {/* Forest Songbirds Placebo Line */}
            <path
              d={songbirdLinePath}
              fill="none"
              stroke="#6A858E"
              strokeWidth={2}
              strokeDasharray="6 5"
              strokeLinejoin="round"
            />
            {heightCurve.map((b, i) => (
              <circle
                key={`sb-${b.shortLabel}`}
                cx={Number(xAt(i).toFixed(1))}
                cy={Number(yAt(b.songbirds).toFixed(1))}
                r={3.2}
                fill="#FFFFFF"
                stroke="#6A858E"
                strokeWidth={1.6}
              />
            ))}

            {/* Active Coastal Series Line */}
            <path
              d={focusLinePath}
              fill="none"
              stroke={activeMeta.color}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {heightCurve.map((b, i) => {
              const val = b[seriesKey];
              const cx = xAt(i);
              const cy = yAt(val);
              return (
                <g key={`pt-${b.shortLabel}`}>
                  <circle
                    cx={Number(cx.toFixed(1))}
                    cy={Number(cy.toFixed(1))}
                    r={5.2}
                    fill={activeMeta.color}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  <text
                    x={Number(cx.toFixed(1))}
                    y={Number((cy - 10).toFixed(1))}
                    textAnchor="middle"
                    paintOrder="stroke"
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    className="birds-mono fill-[#0A222E] text-[10.5px] font-bold"
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* X-axis labels */}
            {heightCurve.map((b, i) => (
              <g key={`xl-${b.shortLabel}`}>
                <text
                  x={Number(xAt(i).toFixed(1))}
                  y={H - 22}
                  textAnchor="middle"
                  className="birds-mono fill-[#0A222E] text-[10px] font-semibold"
                >
                  {b.shortLabel}
                </text>
                <text
                  x={Number(xAt(i).toFixed(1))}
                  y={H - 8}
                  textAnchor="middle"
                  className="birds-mono fill-[#55707C] text-[8.5px]"
                >
                  n={b.hours.toLocaleString()}h
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Guild Placebo Comparison Strip */}
        <div className="mt-5 border-t border-[#DCE8E8] pt-4">
          <div className="birds-mono mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#45606C]">
            <span>Sanity Check · Coastal Guilds vs. Forest Land-Bird Placebos</span>
            <span>Low (&lt;5 ft) vs. High (10+ ft)</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {guildPlacebo.map((g) => {
              const delta = g.lowPct - g.highPct;
              return (
                <div
                  key={g.guild}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    g.isCoastal
                      ? "border-[#2A8C78]/35 bg-[#E4F1F0]"
                      : "border-[#DCE8E8] bg-[#F7FAFA]"
                  }`}
                >
                  <div className="truncate font-bold text-[#0A222E]" title={g.guild}>
                    {g.guild.replace(" & Forest Choir", "").replace(" & Shorebirds", "").replace(" & Upland Birds", "")}
                  </div>
                  <div className="birds-mono mt-0.5 flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-[#36525E]">
                      {g.lowPct}% → {g.highPct}%
                    </span>
                    <span
                      className={`font-bold ${
                        g.isCoastal ? "text-[#1F7060]" : "text-[#55707C]"
                      }`}
                    >
                      {delta >= 0 ? `+${delta}` : delta}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </figure>

      {/* 2-Column Deep Dive: Ebb vs Flood + Owl Minus-Tide Acoustic Mystery */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Ebb vs Flood */}
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs sm:p-6">
          <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#265D73]">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            Tidal Flow Direction
          </div>
          <h3 className="birds-display mt-1 text-2xl font-semibold text-[#0A222E]">
            The Falling-Tide Feeding Rush
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            Gulls, raptors, and waterbirds are noticeably more active on the <strong>ebb (falling)</strong> than the <strong>flood (rising)</strong> tide as fresh mudflats expose food.
          </p>

          <div className="mt-5 space-y-3.5">
            {ebbFlood.map((row) => (
              <div key={row.label} className={row.isPlacebo ? "border-t border-[#DCE8E8] pt-3" : ""}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className={`font-bold ${row.isPlacebo ? "text-[#55707C]" : "text-[#0A222E]"}`}>
                    {row.label}
                  </span>
                  <span className="birds-mono text-[11px] text-[#45606C]">
                    <span className="font-bold text-[#B84F36]">Ebb {row.ebbPct}%</span> ·{" "}
                    <span className="font-semibold text-[#3B82A6]">Flood {row.floodPct}%</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex h-3.5 items-center justify-end overflow-hidden rounded-l-md bg-[#E6F0F1]">
                    <div
                      className="h-full rounded-l-md"
                      style={{
                        width: `${Math.min(100, (row.ebbPct / 155) * 100).toFixed(1)}%`,
                        backgroundColor: row.isPlacebo ? "#8CA3AA" : "#D4664A",
                      }}
                    />
                  </div>
                  <div className="flex h-3.5 items-center overflow-hidden rounded-r-md bg-[#E6F0F1]">
                    <div
                      className="h-full rounded-r-md"
                      style={{
                        width: `${Math.min(100, (row.floodPct / 155) * 100).toFixed(1)}%`,
                        backgroundColor: row.isPlacebo ? "#A9BDC3" : "#3B82A6",
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-center gap-5 text-[11px] text-[#55707C]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingDown className="h-3.5 w-3.5 text-[#D4664A]" aria-hidden="true" />
              Falling / Ebb (uncovering flats)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[#3B82A6]" aria-hidden="true" />
              Rising / Flood (water returning)
            </span>
          </div>
        </div>

        {/* Right: Dark Card — Owl Minus-Tide Acoustic Mystery */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#2C5A68]/60 bg-[#0A1D26] p-5 text-[#EFF5F4] shadow-md sm:p-6">
          <div>
            <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#E8C178]">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              Plot Twist · Coastal Acoustics
            </div>
            <h3 className="birds-display mt-1 text-2xl font-semibold text-white">
              Why Do Owls Spike at Minus Tide?
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#BBD0D4]">
              Two woodland owls — including the <em>daytime</em> Northern Pygmy-Owl — show huge minus-tide detection spikes. Testing against moon phase points straight to shoreline wave noise: at high tide, water laps near the bluff and masks soft ~1 kHz toots; at minus tide, the Reach recedes into a quiet acoustic amphitheater.
            </p>

            <div className="mt-5 space-y-3.5">
              {owlMystery.map((owl) => {
                const sp = speciesMap.get(owl.name);
                return (
                  <div
                    key={owl.name}
                    className="rounded-xl border border-[#2C5A68]/60 bg-[#0F2A36]/80 p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      {sp && (
                        <button
                          type="button"
                          onClick={() => onSelectSpecies(sp.name)}
                          className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#3B6D7C] bg-[#07161E]"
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
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectSpecies(owl.name)}
                            className="text-left text-sm font-bold text-white hover:text-[#E8C178] hover:underline"
                          >
                            {owl.name}
                          </button>
                          <span className="birds-mono rounded-full border border-[#C78D3E]/40 bg-[#C78D3E]/15 px-2 py-0.5 text-[11px] font-bold text-[#F0D39A]">
                            {owl.minusPct}% at minus tide
                          </span>
                        </div>
                        <div className="birds-mono mt-1.5 grid grid-cols-2 gap-2 text-[11px] text-[#BBD0D4]">
                          <div className="rounded bg-[#07161E]/70 px-2 py-1">
                            New Moon Low: <strong className="text-white">{owl.newMoonLowPct}%</strong>
                          </div>
                          <div className="rounded bg-[#07161E]/70 px-2 py-1">
                            Full Moon Low: <strong className="text-white">{owl.fullMoonLowPct}%</strong>
                          </div>
                        </div>
                        <p className="mt-2 text-xs leading-snug text-[#9FC0C6]">
                          {owl.takeaway}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 6 Standout Tidal Specialists */}
      <div>
        <div className="mb-4">
          <div className="birds-mono text-xs font-semibold uppercase tracking-widest text-[#1F7060]">
            Tidal-Flat Regulars
          </div>
          <h3 className="birds-display mt-1 text-2xl font-semibold text-[#0A222E] sm:text-3xl">
            Standout Tidal Specialists
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            Burst-free presence-hour profiles (at most 1 count per hour) across the four tide bands — click any species to open its Field Card and recordings.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {specialists.map((item) => {
            const sp = speciesMap.get(item.name);
            const bars = [
              { k: "Min", v: item.minusPct },
              { k: "Low", v: item.lowPct },
              { k: "Mid", v: item.midPct },
              { k: "High", v: item.highPct },
            ];
            const barMax = Math.max(...bars.map((b) => b.v ?? 0), 150);

            return (
              <article
                key={item.name}
                className="birds-card-lift flex flex-col justify-between rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-start gap-3">
                    {sp && (
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(sp.name)}
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#C8DCDD] bg-[#0A1D26]"
                        aria-label={`Open Field Card for ${sp.name}`}
                      >
                        <img
                          src={sp.thumbUrl || sp.imageUrl}
                          alt={sp.name}
                          loading="lazy"
                          width={56}
                          height={56}
                          className="h-full w-full object-cover object-[50%_20%]"
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(item.name)}
                        className="block truncate text-left text-base font-bold text-[#0A222E] hover:text-[#1C6573] hover:underline"
                      >
                        {item.name}
                      </button>
                      <div className="birds-mono mt-0.5 text-[11px] text-[#55707C]">
                        {item.presenceHours.toLocaleString()} active hrs · χ²={item.chi2}
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#E4F1F0] px-2 py-0.5 text-[10.5px] font-semibold text-[#1F7060]">
                        <span>Ebb {item.ebbPct}%</span>
                        <span aria-hidden="true">·</span>
                        <span>Flood {item.floodPct}%</span>
                      </div>
                    </div>
                  </div>

                  {/* 4-bar mini height profile */}
                  <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-[#F1F6F5] p-2.5">
                    {bars.map((b) => {
                      const val = b.v;
                      const hPct = val != null ? Math.max(10, Math.min(100, (val / barMax) * 100)) : 8;
                      const isPeak = val != null && val >= 120;
                      return (
                        <div key={b.k} className="flex flex-col items-center">
                          <span className="birds-mono mb-1 text-[10px] font-bold text-[#0A222E]">
                            {val != null ? `${val}%` : "n/a"}
                          </span>
                          <div className="flex h-12 w-full items-end rounded bg-[#DCE8E8]/60 px-1.5">
                            <div
                              className="w-full rounded-t"
                              style={{
                                height: `${hPct.toFixed(0)}%`,
                                backgroundColor:
                                  val == null ? "#B5CECF" : isPeak ? "#2A8C78" : "#5A9AA6",
                              }}
                            />
                          </div>
                          <span className="birds-mono mt-1 text-[9.5px] text-[#55707C]">
                            {b.k}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#45606C]">
                  {item.blurb}
                </p>
              </article>
            );
          })}
        </div>
      </div>

      {/* Methodology Footnote */}
      <p className="rounded-xl border border-[#C8DCDD] bg-white/80 px-4 py-3 text-xs leading-relaxed text-[#45606C]">
        <strong className="text-[#0A222E]">How we avoided fake tidal correlations:</strong> In Puget Sound, summer low tides fall during daytime and winter low tides fall at night. Every percentage above compares <strong>binary presence-hours</strong> (max 1 count per species per hour, eliminating single-flock burst spikes) strictly against the average for that <strong>exact same month and hour of day</strong> across {summary.activeHoursAnalyzed.toLocaleString()} hours using{" "}
        <strong>NOAA CO-OPS Station {station.id} ({station.name})</strong>.
      </p>
    </div>
  );
}
