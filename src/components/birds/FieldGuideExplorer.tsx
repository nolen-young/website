"use client";

import { useId, useMemo, useState } from "react";
import { ExternalLink, Search, ShieldCheck } from "lucide-react";
import type { SpeciesRecord } from "@/types/birds";

interface FieldGuideExplorerProps {
  species: SpeciesRecord[];
  onSelectSpecies: (name: string) => void;
}

type SortKey = "name" | "detections" | "days" | "maxConf" | "medProb" | "firstDate";
type SortDir = "ascending" | "descending";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export function FieldGuideExplorer({
  species,
  onSelectSpecies,
}: FieldGuideExplorerProps) {
  const [query, setQuery] = useState("");
  const [guildFilter, setGuildFilter] = useState<string>("All");
  const [qualityFilter, setQualityFilter] = useState<"all" | "high" | "rare">("all");
  const [sortKey, setSortKey] = useState<SortKey>("detections");
  const [sortDir, setSortDir] = useState<SortDir>("descending");
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  const searchId = useId();
  const captionId = useId();

  const guilds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of species) {
      counts.set(s.guild, (counts.get(s.guild) ?? 0) + 1);
    }
    return ["All", ...Array.from(counts.keys()).sort()];
  }, [species]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = species.filter((s) => {
      if (guildFilter !== "All" && s.guild !== guildFilter) return false;
      if (qualityFilter === "high" && (s.highConfDetections < 1 || s.aiWarning)) return false;
      if (qualityFilter === "rare" && (s.medProb > 0.085 || s.maxConf < 0.7)) return false;
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          s.sci.toLowerCase().includes(q) ||
          s.guild.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const factor = sortDir === "ascending" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return factor * collator.compare(a.name, b.name);
        case "firstDate":
          return factor * collator.compare(a.firstDate, b.firstDate);
        case "detections":
          return factor * (a.detections - b.detections);
        case "days":
          return factor * (a.days - b.days);
        case "maxConf":
          return factor * (a.maxConf - b.maxConf);
        case "medProb":
          return factor * (a.medProb - b.medProb);
        default:
          return 0;
      }
    });
  }, [species, query, guildFilter, qualityFilter, sortKey, sortDir]);

  const handleSort = (key: SortKey, label: string) => {
    const nextDir: SortDir =
      sortKey === key ? (sortDir === "ascending" ? "descending" : "ascending") : key === "name" || key === "firstDate" || key === "medProb" ? "ascending" : "descending";
    setSortKey(key);
    setSortDir(nextDir);
    setSortAnnouncement(`Sorted by ${label}, ${nextDir}, ${filteredAndSorted.length} species`);
  };

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="rounded-2xl border border-[#C8DCDD] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          {/* Search input with explicit accessible label */}
          <div className="w-full lg:max-w-sm">
            <label
              htmlFor={searchId}
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#36525E]"
            >
              Search Species or Family
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55707C]"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Owl, Warbler, Bald Eagle, Wigeon..."
                className="min-h-11 w-full rounded-xl border border-[#C8DCDD] bg-[#F1F6F5] py-2 pl-9 pr-3 text-sm text-[#0A222E] placeholder:text-[#55707C]"
              />
            </div>
          </div>

          {/* Quality filter */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by detection confidence">
            {[
              { id: "all" as const, label: `All (${species.length})` },
              {
                id: "high" as const,
                label: `High Confidence (${species.filter((s) => s.highConfDetections >= 1 && !s.aiWarning).length})`,
              },
              {
                id: "rare" as const,
                label: "Rare & Unusual",
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={qualityFilter === opt.id}
                onClick={() => setQualityFilter(opt.id)}
                className={`birds-touch-target rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  qualityFilter === opt.id
                    ? "border-[#0F3545] bg-[#0F3545] text-white"
                    : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#0F3545]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Guild filter chips */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#DCE8E8] pt-3" role="group" aria-label="Filter by bird family">
          {guilds.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={guildFilter === g}
              onClick={() => setGuildFilter(g)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                guildFilter === g
                  ? "bg-[#D4664A] text-white"
                  : "bg-[#E6F0F1] text-[#36525E] hover:bg-[#D5E7E7] hover:text-[#0A222E]"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Live region for sort announcements (per Modern Web Guidance) */}
      <div role="status" className="visually-hidden">
        {sortAnnouncement}
      </div>

      <div className="flex items-center justify-between text-xs text-[#45606C]">
        <span>
          Showing <strong className="birds-mono text-[#0A222E]">{filteredAndSorted.length}</strong>{" "}
          of {species.length} species. Click any bird name for its full Field Card, photo, and audio clip.
        </span>
      </div>

      {/* Accessible, keyboard-scrollable sortable data table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="birds-table-wrapper max-h-[34rem] overflow-y-auto shadow-sm"
      >
        <table className="birds-table">
          <caption id={captionId} className="visually-hidden">
            Complete Nisqually Reach Field Guide of all bird species detected at PUC-20014 over the past year
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={sortKey === "name" ? sortDir : undefined}>
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("name", "Species")}
                >
                  Species
                  <span className="sort-indicator ml-auto text-[10px]" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" aria-sort={sortKey === "detections" ? sortDir : undefined}>
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("detections", "Detections")}
                >
                  Calls
                  <span className="sort-indicator ml-auto text-[10px]" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" aria-sort={sortKey === "days" ? sortDir : undefined}>
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("days", "Days Heard")}
                >
                  Days
                  <span className="sort-indicator ml-auto text-[10px]" aria-hidden="true" />
                </button>
              </th>
              <th scope="col">Year Sparkline</th>
              <th scope="col" aria-sort={sortKey === "maxConf" ? sortDir : undefined}>
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("maxConf", "Max Confidence")}
                >
                  Max Conf
                  <span className="sort-indicator ml-auto text-[10px]" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" aria-sort={sortKey === "medProb" ? sortDir : undefined}>
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("medProb", "Regional Probability")}
                >
                  Local Prob
                  <span className="sort-indicator ml-auto text-[10px]" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" aria-sort={sortKey === "firstDate" ? sortDir : undefined}>
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("firstDate", "First Seen")}
                >
                  First Heard
                  <span className="sort-indicator ml-auto text-[10px]" aria-hidden="true" />
                </button>
              </th>
              <th scope="col">eBird</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E3EEEE] text-sm">
            {filteredAndSorted.map((s) => {
              const mMax = Math.max(...s.monthly, 1);
              return (
                <tr
                  key={s.id}
                  className="transition-colors hover:bg-[#F1F6F5]"
                >
                  <th scope="row" className="px-3.5 py-2.5 text-left font-normal">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectSpecies(s.name)}
                          className="text-left font-semibold text-[#0A222E] hover:text-[#D4664A] hover:underline"
                        >
                          {s.name}
                        </button>
                        {s.verificationStatus === "confirmed" && (
                          <ShieldCheck
                            className="h-3.5 w-3.5 shrink-0 text-[#2A8C78]"
                            aria-label="Verified by ear"
                          />
                        )}
                        {s.aiWarning && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            Audit
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#55707C]">
                        <span className="birds-editorial italic">{s.sci}</span> · {s.guild}
                      </span>
                    </div>
                  </th>

                  <td className="birds-mono px-3.5 py-2.5 text-xs font-semibold text-[#0A222E]">
                    {s.detections.toLocaleString()}
                  </td>

                  <td className="birds-mono px-3.5 py-2.5 text-xs text-[#36525E]">
                    {s.days}
                  </td>

                  <td className="px-3.5 py-2.5">
                    {(() => {
                      const barPath = s.monthly
                        .map((v, idx) => {
                          if (v <= 0) return "";
                          const h = Math.max(2.5, (v / mMax) * 15);
                          const y = 16 - h;
                          return `M${idx * 3},${y.toFixed(1)}h2.2v${h.toFixed(1)}h-2.2z`;
                        })
                        .join("");
                      let peakIdx = 0;
                      for (let i = 1; i < s.monthly.length; i++) {
                        if (s.monthly[i] > s.monthly[peakIdx]) peakIdx = i;
                      }
                      const summary = `${s.name} monthly activity (peak: ${MONTHS[peakIdx]}, ${s.monthly[peakIdx].toLocaleString()})`;
                      return (
                        <svg
                          viewBox="0 0 36 16"
                          className="h-6 w-24"
                          role="img"
                          aria-label={summary}
                        >
                          <title>{summary}</title>
                          <rect x="0" y="14.5" width="36" height="1.5" rx="0.5" fill="#DCE8E8" />
                          {barPath && <path fill="#2A8C78" fillOpacity={0.9} d={barPath} />}
                        </svg>
                      );
                    })()}
                  </td>

                  <td className="birds-mono px-3.5 py-2.5 text-xs text-[#36525E]">
                    {Math.round(s.maxConf * 100)}%
                  </td>

                  <td className="birds-mono px-3.5 py-2.5 text-xs text-[#36525E]">
                    {(s.medProb * 100).toFixed(1)}%
                  </td>

                  <td className="birds-mono px-3.5 py-2.5 text-xs text-[#45606C]">
                    <time dateTime={s.firstDate}>{s.firstDate}</time>
                  </td>

                  <td className="px-3.5 py-2.5">
                    {s.ebirdUrl && (
                      <a
                        href={s.ebirdUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#B5CECF] bg-[#E4F1F0] px-2.5 py-1 text-[11px] font-semibold text-[#0F3545] hover:bg-[#0F3545] hover:text-white"
                        aria-label={`View ${s.name} on eBird`}
                      >
                        eBird
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
