"use client";

import { useState } from "react";
import { ExternalLink, Sunrise, Sunset } from "lucide-react";
import type { EarlyBirdItem, MonthlyPoint, SpeciesRecord, WeekHeatmapRow } from "@/types/birds";

interface DawnChorusHeatmapProps {
  weeks: WeekHeatmapRow[];
  monthlySeries: MonthlyPoint[];
  earlyBirds: EarlyBirdItem[];
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

function formatHourClock(h: number): string {
  const hr = Math.floor(h);
  const mins = Math.round((h - hr) * 60);
  const ampm = hr >= 12 ? "PM" : "AM";
  const hr12 = hr % 12 === 0 ? 12 : hr % 12;
  return `${hr12}:${mins.toString().padStart(2, "0")} ${ampm}`;
}

function heatColor(val: number, maxVal: number): string {
  if (val <= 0) return "#0B202B";
  const t = Math.pow(Math.min(1, val / maxVal), 0.52);
  if (t < 0.22) return "#143B4D";
  if (t < 0.42) return "#206377";
  if (t < 0.62) return "#3FA88C";
  if (t < 0.8) return "#C78D3E";
  return "#D4664A";
}

export function DawnChorusHeatmap({
  weeks,
  monthlySeries,
  earlyBirds,
  speciesMap,
  onSelectSpecies,
}: DawnChorusHeatmapProps) {
  const [hovered, setHovered] = useState<{ w: number; h: number } | null>(null);

  const maxCell = Math.max(
    ...weeks.flatMap((w) => w.hours),
    1
  );

  const cellW = 14.5;
  const cellH = 11.5;
  const padLeft = 48;
  const padTop = 26;
  const padRight = 18;
  const padBottom = 30;
  const width = padLeft + weeks.length * cellW + padRight;
  const height = padTop + 24 * cellH + padBottom;

  // Build smooth SVG polyline for sunrise and sunset
  const sunrisePath = weeks
    .map((w, i) => {
      const x = padLeft + i * cellW + cellW / 2;
      const y = padTop + w.sunrise * cellH;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const sunsetPath = weeks
    .map((w, i) => {
      const x = padLeft + i * cellW + cellW / 2;
      const y = padTop + w.sunset * cellH;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  // Month markers (when monthLabel changes, enforcing >=3 weeks spacing so Dec/Jan don't collide)
  const monthMarkers: { idx: number; label: string }[] = [];
  weeks.forEach((w, idx) => {
    const prevLabel = idx > 0 ? weeks[idx - 1].monthLabel : null;
    if (w.monthLabel !== prevLabel) {
      if (monthMarkers.length === 0) {
        // Skip 1-week trailing December stub at idx 0 if Jan starts right at idx 1
        if (idx === 0 && weeks[1]?.monthLabel === "Jan") return;
        monthMarkers.push({ idx, label: w.monthLabel });
      } else if (idx - monthMarkers[monthMarkers.length - 1].idx >= 3) {
        monthMarkers.push({ idx, label: w.monthLabel });
      }
    }
  });

  const hoveredWeek = hovered ? weeks[hovered.w] : null;
  const hoveredVal = hovered && hoveredWeek ? hoveredWeek.hours[hovered.h] : 0;

  return (
    <div className="space-y-8">
      {/* Main Heatmap Figure */}
      <figure className="overflow-hidden rounded-2xl border border-[#2C5A68]/70 bg-[#07161E] p-5 text-[#EFF5F4] shadow-lg sm:p-7">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#EFF5F4] sm:text-3xl">
              52 Weeks × 24 Hours Acoustic Heatmap
            </h3>
            <p className="mt-1 text-sm text-[#BBD5D8]">
              Every cell shows bird calls detected during that hour of the day. Watch the bright morning chorus bend nearly 3 hours earlier to track actual sunrise at 47.1°N.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#D2E4E6]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 bg-[#F4C465]" aria-hidden="true" />
              <Sunrise className="h-3.5 w-3.5 text-[#F4C465]" aria-hidden="true" />
              Sunrise
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#7AB3BA]" aria-hidden="true" />
              <Sunset className="h-3.5 w-3.5 text-[#7AB3BA]" aria-hidden="true" />
              Sunset
            </span>
          </div>
        </div>

        {/* Live hover readout */}
        <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0F2B38]/80 px-3.5 py-1.5 text-xs text-[#D2E4E6]">
          {hovered && hoveredWeek ? (
            <>
              <span>
                Week of <strong className="text-[#EFF5F4]">{hoveredWeek.date}</strong> ·{" "}
                <strong className="text-[#F4C465]">{formatHourClock(hovered.h)}</strong>
              </span>
              <span className="birds-mono flex flex-wrap gap-4">
                <strong className="text-[#EFF5F4]">{hoveredVal.toLocaleString()} calls</strong>
                <span>Sunrise {formatHourClock(hoveredWeek.sunrise)}</span>
                <span>Sunset {formatHourClock(hoveredWeek.sunset)}</span>
              </span>
            </>
          ) : (
            <span>Hover or tap any square to inspect exact weekly hourly detections and sunrise time.</span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Heatmap showing 52 weeks across the horizontal axis and 24 hours vertically. Bird activity tightly hugs the astronomical sunrise curve, peaking at 8 AM in January and shifting earlier to 5 AM in May and June."
            className="h-auto w-full min-w-[660px]"
            onMouseLeave={() => setHovered(null)}
          >
            {/* Hour Y-axis labels */}
            {[0, 3, 6, 9, 12, 15, 18, 21].map((hr) => (
              <text
                key={hr}
                x={padLeft - 8}
                y={padTop + hr * cellH + 8}
                textAnchor="end"
                className="birds-mono fill-white/60 text-[9.5px]"
              >
                {hr === 0 ? "12a" : hr === 12 ? "12p" : hr < 12 ? `${hr}a` : `${hr - 12}p`}
              </text>
            ))}

            {/* Month X-axis labels */}
            {monthMarkers.map((m) => (
              <text
                key={`${m.idx}-${m.label}`}
                x={padLeft + m.idx * cellW + 2}
                y={height - 10}
                className="birds-mono fill-white/65 text-[9.5px]"
              >
                {m.label}
              </text>
            ))}

            {/* Cells */}
            <g className="cursor-pointer">
              {weeks.map((w, wi) =>
                w.hours.map((val, hi) => {
                  const isHovered = hovered?.w === wi && hovered?.h === hi;
                  return (
                    <rect
                      key={`${wi}-${hi}`}
                      x={Number((padLeft + wi * cellW).toFixed(1))}
                      y={Number((padTop + hi * cellH).toFixed(1))}
                      width={Number((cellW - 1).toFixed(1))}
                      height={Number((cellH - 1).toFixed(1))}
                      rx={1.5}
                      fill={heatColor(val, maxCell)}
                      stroke={isHovered ? "#FFFFFF" : undefined}
                      strokeWidth={isHovered ? 1.2 : undefined}
                      onMouseEnter={() => setHovered({ w: wi, h: hi })}
                      onClick={() => setHovered({ w: wi, h: hi })}
                    />
                  );
                })
              )}
            </g>

            {/* Astronomical Sunrise & Sunset curves */}
            <path
              d={sunrisePath}
              fill="none"
              stroke="#F4C465"
              strokeWidth={2.2}
              strokeLinecap="round"
              pointerEvents="none"
            />
            <path
              d={sunsetPath}
              fill="none"
              stroke="#7AB3BA"
              strokeWidth={1.9}
              strokeDasharray="5 4"
              strokeLinecap="round"
              pointerEvents="none"
            />
          </svg>
        </div>

        {/* Color legend + seasonal shift callout */}
        <figcaption className="mt-4 flex flex-col justify-between gap-3 border-t border-[#7AB3BA]/20 pt-4 text-xs text-[#BBD5D8] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span>Quiet</span>
            <div className="flex gap-1" aria-hidden="true">
              {["#0B202B", "#143B4D", "#206377", "#3FA88C", "#C78D3E", "#D4664A"].map((c) => (
                <span key={c} className="h-3 w-5 rounded-sm" style={{ backgroundColor: c }} />
              ))}
            </div>
            <span>Chorus Peak ({maxCell.toLocaleString()}/wk-hr)</span>
          </div>
          <div className="birds-mono text-[11px] text-[#F4C465]">
            Jan peak: 8 AM (sunrise 7:54 AM) → May peak: 5 AM (sunrise 5:35 AM)
          </div>
        </figcaption>
      </figure>

      {/* Seasonal Peak Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {monthlySeries
          .filter((m) => ["2026-01", "2026-05", "2026-08", "2026-10"].includes(m.month))
          .map((m) => (
            <div
              key={m.month}
              className="rounded-xl border border-[#C8DCDD] bg-white p-4 shadow-xs"
            >
              <div className="birds-mono text-xs font-semibold uppercase tracking-wider text-[#B84F36]">
                {m.label}
              </div>
              <div className="birds-mono mt-1 text-2xl font-semibold text-[#0A222E]">
                {m.peakHour === 0 ? "12 AM" : m.peakHour === 12 ? "12 PM" : m.peakHour < 12 ? `${m.peakHour} AM` : `${m.peakHour - 12} PM`}
              </div>
              <p className="mt-1 text-xs text-[#45606C]">
                Peak hour ({m.peakHourDetections.toLocaleString()} calls) · Sunrise ~{formatHourClock(m.sunrise)}
              </p>
            </div>
          ))}
      </div>

      {/* Early Bird Pre-Dawn Leaderboard */}
      <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4">
          <h3 className="birds-display text-2xl font-semibold text-[#0A222E]">
            The Pre-Dawn Early Birds
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            Species that consistently start singing in the twilight hour <em>before</em> the sun clears the horizon (minimum 100 detections).
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {earlyBirds.slice(0, 8).map((item) => {
            const sp = speciesMap.get(item.name);
            if (!sp) return null;
            return (
              <div
                key={item.name}
                className="birds-card-lift flex flex-col justify-between rounded-xl border border-[#C8DCDD] bg-[#F1F6F5] p-3.5"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectSpecies(sp.name)}
                    className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#C8DCDD] bg-[#DCEBEC]"
                  >
                    <img
                      src={sp.thumbUrl || sp.imageUrl}
                      alt={sp.name}
                      loading="lazy"
                      width={48}
                      height={48}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp.name)}
                      title={sp.name}
                      className="block w-full truncate text-left text-sm font-semibold text-[#0A222E] hover:text-[#D4664A]"
                    >
                      {sp.name}
                    </button>
                    <div className="birds-mono text-xs font-semibold text-[#B84F36]">
                      {item.predawnPct}% pre-dawn
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#D2E4E5] pt-2 text-[11px] text-[#45606C]">
                  <span className="birds-mono">
                    {item.predawnDetections.toLocaleString()} pre-dawn calls
                  </span>
                  {sp.ebirdUrl && (
                    <a
                      href={sp.ebirdUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[#1C6573] hover:underline"
                      aria-label={`View ${sp.name} on eBird`}
                    >
                      eBird
                      <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
