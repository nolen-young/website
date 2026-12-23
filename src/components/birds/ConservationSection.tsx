"use client";

import {
  AlertTriangle,
  ExternalLink,
  Headphones,
  Leaf,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  ConservationAtRiskItem,
  ConservationBadgeTone,
  ConservationComebackItem,
  ConservationPossibleItem,
} from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";

interface ConservationSectionProps {
  atRisk: ConservationAtRiskItem[];
  comebacks: ConservationComebackItem[];
  possibleEndangered: ConservationPossibleItem[];
  onSelectSpecies: (name: string) => void;
}

const BIRDWEATHER_EXPLORER_URL = "https://app.birdweather.com/data";

const TONE_BADGE_STYLES: Record<ConservationBadgeTone, string> = {
  endangered: "bg-[#8A2C22] text-white border-[#8A2C22]",
  vulnerable: "bg-[#FCECE8] text-[#B84F36] border-[#E8C0B4]",
  near_threatened: "bg-[#FBF3E2] text-[#8F6112] border-[#E4C98C]",
  state: "bg-[#E4F1F0] text-[#0F3545] border-[#B5CECF]",
};

function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatTimestampNice(iso?: string): string {
  if (!iso) return "Recording";
  const datePart = iso.slice(0, 10);
  const timePart = iso.split("T")[1]?.slice(0, 5) ?? "";
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dateStr = dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  if (Number.isNaN(hh) || Number.isNaN(mm)) return dateStr;
  const ampm = hh >= 12 ? "PM" : "AM";
  const hr12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${dateStr} · ${hr12}:${String(mm).padStart(2, "0")} ${ampm}`;
}

export function ConservationSection({
  atRisk,
  comebacks,
  possibleEndangered,
  onSelectSpecies,
}: ConservationSectionProps) {
  return (
    <div className="space-y-14">
      {/* Quick Summary Pills */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B84F36]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            At-Risk Regulars &amp; Visitors
          </div>
          <div className="birds-mono mt-2 text-3xl font-bold text-[#0A222E]">
            {atRisk.length}
          </div>
          <p className="mt-1 text-xs text-[#45606C]">
            High-confidence IUCN Vulnerable / Near Threatened &amp; WA State-listed species
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A8C78]/30 bg-[#E4F1F0] p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1C6573]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Comeback Stories
          </div>
          <div className="birds-mono mt-2 text-3xl font-bold text-[#0A222E]">
            {comebacks.length}
          </div>
          <p className="mt-1 text-xs text-[#36525E]">
            Former endangered &amp; locally reintroduced species thriving along Nisqually Reach
          </p>
        </div>

        <div className="rounded-2xl border border-[#DFC896] bg-[#FBF6EA] p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8F6112]">
            <Headphones className="h-4 w-4" aria-hidden="true" />
            Possible Cameos to Judge
          </div>
          <div className="birds-mono mt-2 text-3xl font-bold text-[#0A222E]">
            {possibleEndangered.length}
          </div>
          <p className="mt-1 text-xs text-[#6B5A3A]">
            Low-count threatened/endangered AI hits with every clip ready for your ear
          </p>
        </div>
      </div>

      {/* PART I: 7 HIGH-CONFIDENCE AT-RISK SPECIES */}
      <div>
        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#B84F36]">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
              Part I · Verified Habitat Stewards
            </span>
            <h3 className="birds-display mt-1 text-3xl font-semibold text-[#0A222E]">
              At-Risk Species Relying on Nisqually Reach
            </h3>
          </div>
          <p className="max-w-md text-xs text-[#45606C]">
            Cross-referenced against the IUCN Red List (including 2024 shorebird updates) and
            Washington Department of Fish &amp; Wildlife conservation statuses.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {atRisk.map((sp) => (
            <article
              key={sp.name}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#C8DCDD] bg-white shadow-xs transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onSelectSpecies(sp.name)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-[#0A1D26] text-left"
              >
                {sp.imageUrl && (
                  <img
                    src={sp.imageUrl}
                    alt={sp.name}
                    width={480}
                    height={300}
                    loading="lazy"
                    className="h-full w-full object-cover object-[50%_22%]"
                  />
                )}
                <span
                  className={`birds-mono absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold shadow-xs ${TONE_BADGE_STYLES[sp.tone]}`}
                >
                  {sp.statusBadge}
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(sp.name)}
                        className="text-left text-lg font-bold leading-snug text-[#0A222E] hover:text-[#1C6573] hover:underline"
                      >
                        {sp.name}
                      </button>
                      <p className="birds-editorial text-xs italic text-[#55707C]">{sp.sci}</p>
                    </div>
                    <span className="birds-mono shrink-0 whitespace-nowrap rounded-full bg-[#E6F0F1] px-2 py-0.5 text-[11px] font-semibold text-[#0A222E]">
                      {Math.round(sp.maxConf * 100)}% conf
                    </span>
                  </div>

                  <div className="birds-mono mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#45606C]">
                    <span>
                      <strong className="text-[#0A222E]">{sp.detections.toLocaleString()}</strong> calls
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#0A222E]">{sp.days}</strong> days
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{sp.authority}</span>
                  </div>

                  <p className="birds-editorial mt-3 text-sm leading-relaxed text-[#36525E]">
                    {sp.story}
                  </p>
                </div>

                <div className="mt-4 space-y-2.5 pt-2">
                  {sp.bestClip && (
                    <AudioClipPlayer clip={sp.bestClip} speciesName={sp.name} compact />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <div className="flex items-center gap-3">
                      {sp.ebirdUrl && (
                        <a
                          href={sp.ebirdUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1C6573] hover:underline"
                        >
                          eBird
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp.name)}
                      className="text-[#B84F36] hover:underline"
                    >
                      Field Card →
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* PART II: 3 ENDANGERED SPECIES COMEBACK STORIES */}
      <div className="rounded-3xl border border-[#2C5A68]/60 bg-[#0A1D26] p-6 text-[#F1F6F5] shadow-md sm:p-8">
        <div className="mb-6 max-w-2xl">
          <span className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#E8C178]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Part II · Reasons for Hope
          </span>
          <h3 className="birds-display mt-1 text-3xl font-semibold text-white sm:text-4xl">
            Endangered Species Comeback Stories
          </h3>
          <p className="birds-editorial mt-2 text-sm leading-relaxed text-[#BBD0D4] sm:text-base">
            The best news hidden in this year&apos;s recordings: three iconic birds that once faced
            extinction or local disappearance are now calling from the shoreline woods and sky over Nisqually Reach.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {comebacks.map((sp) => (
            <article
              key={sp.name}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#2C5A68]/60 bg-[#0F2A36]/75 backdrop-blur-xs"
            >
              <button
                type="button"
                onClick={() => onSelectSpecies(sp.name)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-[#07161E]"
              >
                {sp.imageUrl && (
                  <img
                    src={sp.imageUrl}
                    alt={sp.name}
                    width={480}
                    height={300}
                    loading="lazy"
                    className="h-full w-full object-cover object-[50%_20%]"
                  />
                )}
                <span className="birds-mono absolute bottom-2.5 left-2.5 rounded-full border border-[#C78D3E]/40 bg-[#07161E]/90 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#E8C178] backdrop-blur-xs">
                  {sp.statusBadge}
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectSpecies(sp.name)}
                    className="text-left text-xl font-bold text-white hover:text-[#E8C178] hover:underline"
                  >
                    {sp.name}
                  </button>
                  <p className="birds-editorial text-xs italic text-[#97B4BA]">{sp.sci}</p>

                  <div className="mt-3 inline-block whitespace-nowrap rounded-lg border border-[#C78D3E]/40 bg-[#C78D3E]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F0D39A]">
                    {sp.milestone}
                  </div>

                  <div className="birds-mono mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#BBD0D4]">
                    <span>
                      <strong className="text-white">{sp.detections.toLocaleString()}</strong> calls
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-white">{sp.days}</strong> days
                    </span>
                  </div>

                  <p className="birds-editorial mt-3 text-sm leading-relaxed text-[#C9DBDE]">
                    {sp.story}
                  </p>
                </div>

                <div className="mt-4 space-y-2.5 pt-2">
                  {sp.bestClip && (
                    <AudioClipPlayer
                      clip={sp.bestClip}
                      speciesName={sp.name}
                      variant="dark"
                      compact
                    />
                  )}
                  <div className="flex items-center justify-between text-xs font-semibold">
                    {sp.ebirdUrl ? (
                      <a
                        href={sp.ebirdUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#7AB3BA] hover:text-white hover:underline"
                      >
                        eBird
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp.name)}
                      className="text-[#E8C178] hover:underline"
                    >
                      Field Card →
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* PART III: 5 POSSIBLE ENDANGERED & THREATENED CAMEOS — LISTEN & DECIDE */}
      <div>
        <div className="mb-5">
          <span className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#B84F36]">
            <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
            Part III · Unverified AI Hits
          </span>
          <h3 className="birds-display mt-1 text-3xl font-semibold text-[#0A222E]">
            Possible Endangered &amp; Threatened Cameos — Listen &amp; Decide!
          </h3>
        </div>

        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-[#DFC896] bg-[#FBF6EA] p-4 text-sm text-[#5C4924]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C78D3E]" aria-hidden="true" />
          <p className="birds-editorial leading-relaxed">
            <strong className="font-semibold text-[#3F3116]">A quick honesty note:</strong> Each
            of these five threatened or endangered species triggered only 1–3 low-to-moderate
            confidence AI detections all year. Rare-bird audio models can mistake distant gulls,
            sparrows, or background noise for listed species — so instead of claiming them as
            confirmed, we included <strong>every single recording</strong> below with boosted audio
            and reference links so you can listen and decide for yourself!
          </p>
        </div>

        <div className="space-y-5">
          {possibleEndangered.map((sp) => (
            <article
              key={sp.name}
              className="overflow-hidden rounded-2xl border border-[#C8DCDD] bg-white shadow-xs"
            >
              <div className="grid gap-0 lg:grid-cols-12">
                {/* Left photo & metadata column */}
                <div className="flex flex-col lg:col-span-4 lg:border-r lg:border-[#C8DCDD]">
                  <button
                    type="button"
                    onClick={() => onSelectSpecies(sp.name)}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-[#0A1D26] lg:aspect-auto lg:h-52"
                  >
                    {sp.imageUrl && (
                      <img
                        src={sp.imageUrl}
                        alt={sp.name}
                        width={480}
                        height={300}
                        loading="lazy"
                        className="h-full w-full object-cover object-[50%_22%]"
                      />
                    )}
                    <span
                      className={`birds-mono absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-full border px-2.5 py-0.5 text-[10px] font-semibold leading-snug shadow-xs ${TONE_BADGE_STYLES[sp.tone]}`}
                    >
                      {sp.statusBadge}
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => onSelectSpecies(sp.name)}
                            className="text-left text-xl font-bold text-[#0A222E] hover:text-[#1C6573] hover:underline"
                          >
                            {sp.name}
                          </button>
                          <p className="birds-editorial text-xs italic text-[#55707C]">{sp.sci}</p>
                        </div>
                        <span className="birds-mono shrink-0 whitespace-nowrap rounded-full bg-[#FBF3E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#8F6112]">
                          max {Math.round(sp.maxConf * 100)}%
                        </span>
                      </div>

                      <div className="birds-mono mt-2.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-[#45606C]">
                        <span>
                          <strong className="text-[#0A222E]">{sp.detections}</strong>{" "}
                          {sp.detections === 1 ? "detection" : "detections"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {sp.firstDate === sp.lastDate
                            ? formatDateShort(sp.firstDate)
                            : `${formatDateShort(sp.firstDate)} – ${formatDateShort(sp.lastDate)}`}
                        </span>
                      </div>

                      <p className="mt-1 text-[11px] text-[#55707C]">{sp.authority}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-2 border-t border-[#DCE8E8] pt-3 text-xs font-semibold">
                      {sp.mlAudioUrl && (
                        <a
                          href={sp.mlAudioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1C6573] hover:underline"
                        >
                          Macaulay Audio
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {sp.ebirdUrl && (
                        <a
                          href={sp.ebirdUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1C6573] hover:underline"
                        >
                          eBird Species
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      <a
                        href={BIRDWEATHER_EXPLORER_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#B84F36] hover:underline"
                      >
                        BirdWeather Data
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Right context + ALL audio clips */}
                <div className="flex flex-col justify-between p-4 sm:p-5 lg:col-span-8">
                  <div className="space-y-3">
                    <p className="birds-editorial text-sm leading-relaxed text-[#36525E]">
                      {sp.story}
                    </p>
                    <div className="rounded-xl border border-[#DCE8E8] bg-[#E6F0F1] px-3.5 py-2.5 text-xs leading-relaxed text-[#36525E]">
                      <strong className="font-semibold text-[#0A222E]">What to listen for: </strong>
                      {sp.listenFor}
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="birds-mono mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#55707C]">
                      All {sp.clips.length}{" "}
                      {sp.clips.length === 1 ? "Recorded Clip" : "Recorded Clips"} (boosted audio)
                    </div>

                    {sp.clips.length > 0 ? (
                      <div className="space-y-2.5">
                        {sp.clips.map((clip, idx) => (
                          <div
                            key={`${sp.name}-${clip.timestamp ?? idx}`}
                            className="rounded-xl border border-[#DCE8E8] bg-[#F1F6F5] p-2.5"
                          >
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px]">
                              <span className="birds-mono font-semibold text-[#0A222E]">
                                Clip {idx + 1} · {formatTimestampNice(clip.timestamp)}
                              </span>
                              <span className="birds-mono rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#45606C] ring-1 ring-[#C8DCDD]">
                                AI conf {Math.round((clip.confidence ?? 0) * 100)}%
                              </span>
                            </div>
                            <AudioClipPlayer clip={clip} speciesName={`${sp.name} clip ${idx + 1}`} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs italic text-[#55707C]">
                        No audio files were attached to these detections — check BirdWeather Data
                        Explorer for station PUC-20014.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
