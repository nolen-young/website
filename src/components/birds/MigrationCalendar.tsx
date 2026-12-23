"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { MigrationGroup, SpeciesRecord } from "@/types/birds";

interface MigrationCalendarProps {
  groups: MigrationGroup[];
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

const MONTH_AXIS = ["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function buildRidgelinePath(weekly: number[], maxVal: number, width: number, height: number): { line: string; area: string } {
  const n = weekly.length;
  const pts = weekly.map((v, i) => {
    const x = (i / Math.max(n - 1, 1)) * width;
    const y = height - (v / Math.max(maxVal, 1)) * (height - 4) - 2;
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width.toFixed(1)},${height} L0,${height} Z`;
  return { line, area };
}

export function MigrationCalendar({
  groups,
  speciesMap,
  onSelectSpecies,
}: MigrationCalendarProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id ?? "");

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? groups[0];

  return (
    <div className="space-y-6">
      {/* Lifestyle Selector Pills */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by migration pattern">
        {groups.map((grp) => {
          const isActive = grp.id === activeGroup.id;
          return (
            <button
              key={grp.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setSelectedGroupId(grp.id)}
              className={`birds-touch-target inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                isActive
                  ? "border-[#0F3545] bg-[#0F3545] text-[#EFF5F4] shadow-sm"
                  : "border-[#C8DCDD] bg-white text-[#2C4752] hover:border-[#0F3545] hover:bg-[#E6F0F1]"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: isActive ? "#C78D3E" : grp.accent }}
                aria-hidden="true"
              />
              {grp.title}
            </button>
          );
        })}
      </div>

      {/* Active Migration Group Card */}
      {activeGroup && (
        <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex flex-col justify-between gap-2 border-b border-[#DFECEC] pb-4 sm:flex-row sm:items-end">
            <div>
              <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
                {activeGroup.title}
              </h3>
              <p className="mt-1 text-sm text-[#45606C]">{activeGroup.subtitle}</p>
            </div>
            <span className="birds-mono text-xs text-[#55707C]">
              Normalized 52-week presence (Dec ’25 → Dec ’26)
            </span>
          </div>

          {/* Shared Month Axis Header (desktop) */}
          <div className="mb-2 hidden items-center gap-4 md:grid md:grid-cols-[240px_1fr]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#55707C]">
              Species
            </span>
            <div className="birds-mono flex justify-between text-[10px] text-[#55707C]">
              {MONTH_AXIS.map((m, i) => (
                <span key={`${m}-${i}`}>{m}</span>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#E4EFF0]">
            {activeGroup.species.map((item) => {
              const sp = speciesMap.get(item.name);
              const sparkW = 460;
              const sparkH = 44;
              const { line, area } = buildRidgelinePath(item.weekly, item.weeklyMax, sparkW, sparkH);

              return (
                <div
                  key={item.name}
                  className="grid gap-3 py-4 md:grid-cols-[240px_1fr] md:items-center md:gap-4"
                >
                  {/* Species identity + photo */}
                  <div className="flex items-center gap-3">
                    {sp && (
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(sp.name)}
                        className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#C8DCDD] bg-[#E6F0F1]"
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
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(item.name)}
                        className="block truncate text-left text-sm font-semibold text-[#0A222E] hover:text-[#D4664A]"
                      >
                        {item.name}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#45606C]">
                        <span className="birds-mono font-medium">
                          {item.detections.toLocaleString()} calls
                        </span>
                        <span>·</span>
                        <span className="birds-mono">{item.days}d</span>
                        {sp?.ebirdUrl && (
                          <a
                            href={sp.ebirdUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-semibold text-[#1C6573] hover:underline"
                            aria-label={`View ${item.name} on eBird`}
                          >
                            eBird
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Ridgeline sparkline + natural history takeaway */}
                  <div>
                    <svg
                      viewBox={`0 0 ${sparkW} ${sparkH}`}
                      role="img"
                      aria-label={`Weekly detection curve for ${item.name} from December 2025 to December 2026`}
                      className="h-11 w-full rounded-lg bg-[#EFF5F5]"
                      preserveAspectRatio="none"
                    >
                      <path d={area} fill={activeGroup.accent} opacity={0.26} />
                      <path
                        d={line}
                        fill="none"
                        stroke={activeGroup.accent}
                        strokeWidth={2}
                        strokeLinejoin="round"
                      />
                    </svg>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#36525E]">
                      {item.note}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <figcaption className="sr-only">
            52-week seasonal activity curves grouped by migratory lifestyle for birds detected at PUC-20014.
          </figcaption>
        </figure>
      )}
    </div>
  );
}
