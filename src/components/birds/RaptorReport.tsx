"use client";

import { ExternalLink } from "lucide-react";
import type { RaptorItem, SpeciesRecord } from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";

interface RaptorReportProps {
  raptors: RaptorItem[];
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function RaptorReport({
  raptors,
  speciesMap,
  onSelectSpecies,
}: RaptorReportProps) {
  const eagle = raptors.find((r) => r.name === "Bald Eagle");
  const eagleSp = eagle ? speciesMap.get(eagle.name) : undefined;
  const maxEagleMonth = eagle ? Math.max(...eagle.monthly, 1) : 1;

  // Show raptors with >= 3 detections in the seasonal calendar matrix
  const matrixRaptors = raptors.filter((r) => r.detections >= 3);

  return (
    <div className="space-y-8">
      {/* Bald Eagle Hero Feature */}
      {eagle && eagleSp && (
        <div className="overflow-hidden rounded-2xl border border-[#C8DCDD] bg-gradient-to-br from-[#F1F6F5] via-white to-[#E6F0F1] shadow-sm">
          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[240px_1fr]">
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onSelectSpecies(eagleSp.name)}
                className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#C8DCDD] bg-[#0A1D26] shadow-sm lg:aspect-square"
              >
                <img
                  src={eagleSp.imageUrl}
                  alt={eagleSp.name}
                  loading="lazy"
                  width={240}
                  height={240}
                  className="h-full w-full object-cover"
                />
              </button>
              {eagleSp.bestClip && (
                <AudioClipPlayer clip={eagleSp.bestClip} speciesName={eagleSp.name} compact />
              )}
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#FBF0EC] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#A8442C]">
                    Apex Resident of Nisqually Reach
                  </span>
                  {eagleSp.ebirdUrl && (
                    <a
                      href={eagleSp.ebirdUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3545] hover:text-[#D4664A] hover:underline"
                    >
                      View Bald Eagle on eBird
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <h3 className="birds-display mt-2 text-3xl font-semibold text-[#0A222E] sm:text-4xl">
                  Bald Eagles Were Heard on{" "}
                  <span className="text-[#D4664A]">{eagle.days} Days</span> This Year
                </h3>
                <p className="birds-editorial mt-2 text-sm leading-relaxed text-[#36525E] sm:text-base">
                  First detected just 16 minutes after the PUC was switched on Christmas Eve, Bald Eagles logged{" "}
                  <strong>{eagle.detections.toLocaleString()} detections</strong> — appearing on{" "}
                  <strong>86% of active days</strong> across every single month of the year.
                </p>
              </div>

              {/* Bald Eagle 12-month bar chart */}
              <div className="mt-5 rounded-xl border border-[#DCE8E9] bg-white p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#45606C]">
                  <span className="font-semibold uppercase tracking-wider text-[#0A222E]">
                    Bald Eagle Calls by Month
                  </span>
                  <span className="birds-mono">Peaks in summer fledging &amp; autumn salmon runs</span>
                </div>
                <div
                  className="flex h-24 items-end gap-1.5"
                  role="img"
                  aria-label="Bald Eagle detections by month across the full year"
                >
                  {eagle.monthly.map((val, idx) => {
                    const pct = val > 0 ? Math.max(8, (val / maxEagleMonth) * 100) : 0;
                    return (
                      <div key={MONTHS[idx]} className="flex flex-1 flex-col items-center gap-1">
                        <span className="birds-mono text-[9px] text-[#55707C]">
                          {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                        </span>
                        <div className="flex h-16 w-full items-end">
                          <div
                            className="w-full rounded-t bg-[#C78D3E]"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="birds-mono text-[10px] font-medium text-[#36525E]">
                          {MONTHS[idx]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 12-Month Raptor Calendar Matrix */}
      <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5">
          <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
            Seasonal Raptor Patrol Calendar
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            Who owns the airspace each month? Notice how summer <strong>Ospreys</strong> (294 calls, peaking in July) visit through salmon season, <strong>Red-tailed Hawks</strong> share airspace with resident Bald Eagles (confirmed by ear!), and falcons patrol year-round.
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            {/* Header row */}
            <div className="mb-2 grid grid-cols-[220px_repeat(12,minmax(0,1fr))_70px] items-center gap-1 text-center">
              <div className="text-left text-[11px] font-bold uppercase tracking-wider text-[#45606C]">
                Raptor Species
              </div>
              {MONTHS.map((m) => (
                <div key={m} className="birds-mono text-[11px] font-semibold text-[#45606C]">
                  {m}
                </div>
              ))}
              <div className="text-right text-[11px] font-bold uppercase tracking-wider text-[#45606C]">
                Total
              </div>
            </div>

            <div className="divide-y divide-[#E4EFF0]">
              {matrixRaptors.map((r) => {
                const sp = speciesMap.get(r.name);
                const rowMax = Math.max(...r.monthly, 1);
                return (
                  <div
                    key={r.name}
                    className="grid grid-cols-[220px_repeat(12,minmax(0,1fr))_70px] items-center gap-1 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 pr-2">
                      {sp && (
                        <button
                          type="button"
                          onClick={() => onSelectSpecies(sp.name)}
                          className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#C8DCDD]"
                        >
                          <img
                            src={sp.thumbUrl || sp.imageUrl}
                            alt={sp.name}
                            loading="lazy"
                            width={36}
                            height={36}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectSpecies(r.name)}
                            className="block truncate text-left text-xs font-semibold text-[#0A222E] hover:text-[#D4664A]"
                          >
                            {r.name}
                          </button>
                          {sp?.verificationStatus === "uncertain" && (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-900">
                              Unconfirmed
                            </span>
                          )}
                        </div>
                        {sp?.ebirdUrl && (
                          <a
                            href={sp.ebirdUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#1C6573] hover:underline"
                            aria-label={`View ${r.name} on eBird`}
                          >
                            eBird
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>

                    {r.monthly.map((val, mIdx) => {
                      const intensity = val > 0 ? 0.22 + 0.78 * Math.pow(val / rowMax, 0.55) : 0;
                      return (
                        <div
                          key={MONTHS[mIdx]}
                          className="birds-mono flex h-7 items-center justify-center rounded-md text-[10px]"
                          style={{
                            backgroundColor:
                              val > 0 ? `rgba(199, 141, 62, ${intensity.toFixed(2)})` : "#EFF5F5",
                            color: intensity > 0.62 ? "#FFFFFF" : val > 0 ? "#4E3410" : "#AFC4C8",
                          }}
                          title={`${r.name} in ${MONTHS[mIdx]}: ${val.toLocaleString()} detections`}
                        >
                          {val > 0 ? (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val) : "·"}
                        </div>
                      );
                    })}

                    <div className="birds-mono text-right text-xs font-semibold text-[#0A222E]">
                      {r.detections.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <figcaption className="mt-4 text-xs text-[#55707C]">
          Cell shading is normalized per species to highlight each raptor&apos;s peak months. Hover any cell for exact counts.
        </figcaption>
      </figure>
    </div>
  );
}
