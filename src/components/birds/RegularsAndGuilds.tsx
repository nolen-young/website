"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { GuildSummary, SpeciesRecord } from "@/types/birds";

interface RegularsAndGuildsProps {
  topByVolume: string[];
  topByLoyalty: string[];
  guilds: GuildSummary[];
  activeDays: number;
  totalDetections: number;
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

const GUILD_COLORS: Record<string, string> = {
  "Songbirds & Forest Choir": "#2A8C78",
  Corvids: "#2C4E63",
  "Waterbirds & Shorebirds": "#1F6E8C",
  Woodpeckers: "#B85A42",
  Raptors: "#C78D3E",
  Hummingbirds: "#D4664A",
  "Doves & Upland Birds": "#6B7F86",
  Owls: "#384D6E",
};

export function RegularsAndGuilds({
  topByVolume,
  topByLoyalty,
  guilds,
  activeDays,
  totalDetections,
  speciesMap,
  onSelectSpecies,
}: RegularsAndGuildsProps) {
  const [rankingMode, setRankingMode] = useState<"volume" | "loyalty">("volume");

  const activeList = rankingMode === "volume" ? topByVolume : topByLoyalty;
  const maxVal =
    rankingMode === "volume"
      ? Math.max(...topByVolume.map((n) => speciesMap.get(n)?.detections ?? 0), 1)
      : activeDays;

  return (
    <div className="space-y-8">
      {/* Top 10 Leaderboard: Volume vs Loyalty */}
      <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
              {rankingMode === "volume"
                ? "Top 10 Loudest Voices (Total Calls)"
                : "Top 10 Most Loyal Neighbors (Unique Days Heard)"}
            </h3>
            <p className="mt-1 text-sm text-[#45606C]">
              {rankingMode === "volume"
                ? "Chatty songbirds and summer flycatchers rack up huge call counts — the top 5 alone make up nearly 58% of all detections."
                : "Measuring presence by unique days reveals the steadfast year-round residents — including Bald Eagles on 309 of 359 active days!"}
            </p>
          </div>

          <div
            className="inline-flex shrink-0 rounded-full border border-[#C8DCDD] bg-[#E6F0F1] p-1"
            role="group"
            aria-label="Rank Nisqually Reach regulars by volume or loyalty"
          >
            <button
              type="button"
              aria-pressed={rankingMode === "volume"}
              onClick={() => setRankingMode("volume")}
              className={`birds-touch-target rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                rankingMode === "volume"
                  ? "bg-[#0F3545] text-[#EFF5F4] shadow-sm"
                  : "text-[#36525E] hover:text-[#0A222E]"
              }`}
            >
              By Total Calls
            </button>
            <button
              type="button"
              aria-pressed={rankingMode === "loyalty"}
              onClick={() => setRankingMode("loyalty")}
              className={`birds-touch-target rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                rankingMode === "loyalty"
                  ? "bg-[#0F3545] text-[#EFF5F4] shadow-sm"
                  : "text-[#36525E] hover:text-[#0A222E]"
              }`}
            >
              By Days Present
            </button>
          </div>
        </div>

        <ol className="space-y-3">
          {activeList.map((name, idx) => {
            const sp = speciesMap.get(name);
            if (!sp) return null;
            const value = rankingMode === "volume" ? sp.detections : sp.days;
            const pct = (value / maxVal) * 100;
            const sharePct =
              rankingMode === "volume"
                ? `${((sp.detections / totalDetections) * 100).toFixed(1)}% of all calls`
                : `${Math.round((sp.days / activeDays) * 100)}% of active days`;

            const highlightEagle = rankingMode === "loyalty" && sp.name === "Bald Eagle";

            return (
              <li
                key={sp.name}
                className={`rounded-xl border p-3 transition-colors ${
                  highlightEagle
                    ? "border-[#C78D3E]/60 bg-[#FCF6EC]"
                    : "border-[#DCE8E9] bg-[#F1F6F5]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="birds-mono w-6 shrink-0 text-center text-sm font-bold text-[#55707C]">
                    {idx + 1}
                  </span>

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
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectSpecies(sp.name)}
                          className="text-left text-sm font-semibold text-[#0A222E] hover:text-[#D4664A] sm:text-base"
                        >
                          {sp.name}
                        </button>
                        <span className="birds-display hidden text-xs italic text-[#55707C] sm:inline">
                          {sp.sci}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="birds-mono text-sm font-semibold text-[#0A222E]">
                          {rankingMode === "volume"
                            ? sp.detections.toLocaleString()
                            : `${sp.days} days`}
                        </span>
                        {sp.ebirdUrl && (
                          <a
                            href={sp.ebirdUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#1C6573] hover:underline"
                            aria-label={`View ${sp.name} on eBird`}
                          >
                            eBird
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#DCE8E9]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            backgroundColor: highlightEagle ? "#C78D3E" : "#2A8C78",
                          }}
                        />
                      </div>
                      <span className="birds-mono shrink-0 text-[11px] text-[#45606C]">
                        {sharePct}
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Ecological Guilds / Shoreline Neighborhoods */}
      <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5">
          <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
            The Shoreline Neighborhoods
          </h3>
          <p className="mt-1 text-sm text-[#45606C]">
            Every species grouped by ecological family — showing how forest songbirds dominate volume while Nisqually Reach brings <strong>50+ species of waterbirds, shorebirds, raptors, and owls</strong>.
          </p>
        </div>

        {/* Stacked proportional bar */}
        <div
          className="mb-6 flex h-4 w-full overflow-hidden rounded-full bg-[#E2ECEE]"
          role="img"
          aria-label="Proportional breakdown of bird detections by ecological guild"
        >
          {guilds.map((g) => (
            <div
              key={g.guild}
              style={{
                width: `${Math.max(1.2, g.sharePct)}%`,
                backgroundColor: GUILD_COLORS[g.guild] ?? "#2A8C78",
              }}
              title={`${g.guild}: ${g.detections.toLocaleString()} calls (${g.sharePct}%)`}
            />
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {guilds.map((g) => {
            const color = GUILD_COLORS[g.guild] ?? "#2A8C78";
            const leadSp = speciesMap.get(g.topSpecies[0]);
            return (
              <div
                key={g.guild}
                className="flex flex-col justify-between rounded-xl border border-[#DCE8E9] bg-[#F1F6F5] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A222E]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      {g.guild}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="birds-mono text-2xl font-semibold text-[#0A222E]">
                      {g.speciesCount}
                    </span>
                    <span className="text-xs text-[#45606C]">
                      species · {g.detections.toLocaleString()} calls ({g.sharePct}%)
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[#D2E4E5] pt-3">
                  {leadSp && (
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(leadSp.name)}
                      className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#C8DCDD]"
                    >
                      <img
                        src={leadSp.thumbUrl || leadSp.imageUrl}
                        alt={leadSp.name}
                        loading="lazy"
                        width={40}
                        height={40}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  )}
                  <div className="min-w-0 text-[11px] leading-snug text-[#36525E]">
                    <span className="font-semibold text-[#0A222E]">Top: </span>
                    {g.topSpecies.slice(0, 3).map((nm, idx) => (
                      <span key={nm}>
                        {idx > 0 && ", "}
                        <button
                          type="button"
                          onClick={() => onSelectSpecies(nm)}
                          className="hover:text-[#D4664A] hover:underline"
                        >
                          {nm}
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
