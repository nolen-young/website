"use client";

import { ExternalLink, Moon, ShieldCheck, Sparkles } from "lucide-react";
import type { NightFlyoverItem, OwlItem, SpeciesRecord } from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";

interface NightShiftSectionProps {
  owls: OwlItem[];
  flyovers: NightFlyoverItem[];
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

export function NightShiftSection({
  owls,
  flyovers,
  speciesMap,
  onSelectSpecies,
}: NightShiftSectionProps) {
  return (
    <div className="space-y-10">
      {/* Part A: Resident & Audited Owls */}
      <div>
        <div className="birds-mono mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C78D3E]">
          <Moon className="h-4 w-4" aria-hidden="true" />
          Part I · The {owls.length} Owls of the Shoreline Woods
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {owls.map((owl) => {
            const sp = speciesMap.get(owl.name);
            const maxHr = Math.max(...owl.hourly, 1);

            return (
              <article
                key={owl.name}
                className="nr-glass-card flex flex-col justify-between rounded-2xl border border-[#7AB3BA]/25 bg-[#0F2B38]/72 p-5"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    {sp && (
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(sp.name)}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-white/10"
                      >
                        <img
                          src={sp.imageUrl || sp.thumbUrl}
                          alt={sp.name}
                          loading="lazy"
                          width={64}
                          height={64}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(owl.name)}
                        className="birds-display text-left text-2xl font-semibold leading-tight text-[#EFF5F4] hover:text-[#C78D3E]"
                      >
                        {owl.name}
                      </button>
                      <div className="birds-mono mt-1 flex flex-wrap gap-2 text-xs text-[#BBD5D8]">
                        <span>{owl.detections.toLocaleString()} calls</span>
                        <span>·</span>
                        <span>{owl.days} days</span>
                        <span>·</span>
                        <span className="text-[#C78D3E]">{owl.nightPct}% night</span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#BBD5D8]">{owl.note}</p>

                  {/* Mini 24-hour clock bar (night hours highlighted in kelp brass) */}
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-[#9ABAC0]">
                      <span>24-Hour Calling Schedule</span>
                      <span className="birds-mono text-[#C78D3E]">Brass = Dark Hours</span>
                    </div>
                    <div
                      className="flex h-12 items-end gap-[2px] rounded-lg bg-[#07161E]/60 p-1.5"
                      role="img"
                      aria-label={`24-hour calling pattern for ${owl.name}, ${owl.nightPct}% during astronomical night`}
                    >
                      {owl.hourly.map((v, hr) => {
                        const pct = v > 0 ? Math.max(8, (v / maxHr) * 100) : 0;
                        const isNight = hr < 6 || hr >= 20;
                        return (
                          <div
                            key={hr}
                            className="flex-1 rounded-t"
                            style={{
                              height: `${pct}%`,
                              backgroundColor: isNight ? "#C78D3E" : "#7AB3BA",
                              opacity: v > 0 ? 0.92 : 0.14,
                            }}
                            title={`${hr}:00 — ${v} detections`}
                          />
                        );
                      })}
                    </div>
                    <div className="birds-mono mt-1 flex justify-between text-[9px] text-[#9ABAC0]">
                      <span>12a</span>
                      <span>6a</span>
                      <span>12p</span>
                      <span>6p</span>
                      <span>11p</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-[#7AB3BA]/20 pt-3">
                  {sp?.bestClip && (
                    <AudioClipPlayer
                      clip={sp.bestClip}
                      speciesName={owl.name}
                      variant="dark"
                      compact
                    />
                  )}
                  <div className="flex items-center justify-between text-xs">
                    {sp?.verificationStatus === "confirmed" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#3FA88C]/40 bg-[#3FA88C]/18 px-2.5 py-0.5 text-[11px] font-semibold text-[#8CE0C7]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Verified by Ear
                      </span>
                    ) : sp?.verificationStatus === "uncertain" ? (
                      <span className="rounded-full bg-[#C78D3E]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#F2CA85]">
                        Unconfirmed · Auditing Night Clips
                      </span>
                    ) : sp?.verificationStatus === "pending" ? (
                      <span className="rounded-full bg-[#C78D3E]/18 px-2.5 py-0.5 text-[11px] font-medium text-[#F2CA85]">
                        On ear-check list
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#9ABAC0]">Click photo for details</span>
                    )}
                    {sp?.ebirdUrl && (
                      <a
                        href={sp.ebirdUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#7AB3BA] hover:text-[#EFF5F4] hover:underline"
                        aria-label={`View ${owl.name} on eBird`}
                      >
                        eBird
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Part B: Nocturnal Flight Calls */}
      <div className="nr-glass-card rounded-2xl border border-[#7AB3BA]/25 bg-[#0A1D26]/78 p-5 sm:p-7">
        <div className="mb-5">
          <div className="birds-mono flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#7AB3BA]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Part II · Invisible Midnight Migrations
          </div>
          <h3 className="birds-display mt-1 text-2xl font-semibold text-[#EFF5F4] sm:text-3xl">
            Who Flies Over the Reach While Everyone Sleeps?
          </h3>
          <p className="mt-1 text-sm text-[#BBD5D8]">
            Percentage of calls occurring in <strong>true astronomical darkness</strong> (more than an hour after sunset or before sunrise). Geese, swans, and ducks cross Nisqually Reach at night to avoid predators and catch calmer air.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {flyovers.map((item) => {
            const sp = speciesMap.get(item.name);
            return (
              <div
                key={item.name}
                className="rounded-xl border border-[#7AB3BA]/20 bg-[#0F2B38]/75 p-4"
              >
                <div className="flex items-center gap-3">
                  {sp && (
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp.name)}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#7AB3BA]/30"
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
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(item.name)}
                        className="truncate text-left text-sm font-semibold text-[#EFF5F4] hover:text-[#C78D3E]"
                      >
                        {item.name}
                      </button>
                      <span className="birds-mono shrink-0 text-sm font-bold text-[#C78D3E]">
                        {item.nightPct}% night
                      </span>
                    </div>

                    {/* Split night vs daylight bar */}
                    <div
                      className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-white/12"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full bg-[#C78D3E]"
                        style={{ width: `${item.nightPct}%` }}
                      />
                      <div
                        className="h-full bg-[#7AB3BA]/45"
                        style={{ width: `${100 - item.nightPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[#BBD5D8]">{item.note}</p>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#9ABAC0]">
                  <span className="birds-mono">
                    {item.nightDetections.toLocaleString()} night / {item.detections.toLocaleString()} total
                  </span>
                  {sp?.ebirdUrl && (
                    <a
                      href={sp.ebirdUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[#7AB3BA] hover:text-[#EFF5F4] hover:underline"
                      aria-label={`View ${item.name} on eBird`}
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
