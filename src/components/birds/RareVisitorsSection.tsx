"use client";

import { useState } from "react";
import { Compass, ExternalLink, Headphones, ShieldCheck } from "lucide-react";
import type {
  JudgeBirdItem,
  RareSpotlightItem,
  RarityScatterPoint,
  SpeciesRecord,
} from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";
import { YouBeTheJudgeDeck, type JudgeTab } from "./YouBeTheJudgeDeck";

interface RareVisitorsSectionProps {
  scatter: RarityScatterPoint[];
  spotlight: RareSpotlightItem[];
  judgeDeck: JudgeBirdItem[];
  verificationSummary: {
    totalCandidates: number;
    confirmed: number;
    uncertain: number;
    pending: number;
    rejected: number;
  };
  speciesMap: Map<string, SpeciesRecord>;
  onSelectSpecies: (name: string) => void;
}

export function RareVisitorsSection({
  scatter,
  spotlight,
  judgeDeck,
  verificationSummary,
  speciesMap,
  onSelectSpecies,
}: RareVisitorsSectionProps) {
  const [hovered, setHovered] = useState<RarityScatterPoint | null>(null);
  const [judgeTab, setJudgeTab] = useState<JudgeTab>("uncertain");
  const [judgeSelectedName, setJudgeSelectedName] = useState<string>(
    () => judgeDeck.find((b) => b.status === "uncertain")?.name ?? judgeDeck[0]?.name ?? ""
  );

  const jumpToJudgeBird = (name: string, tab: JudgeTab) => {
    setJudgeTab(tab);
    setJudgeSelectedName(name);
    const el = document.getElementById("judge-deck");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Scatter plot: X = log10(regional eBird probability) from 0.03 (rarest) to 1.0 (very common)
  // Y = max acoustic confidence (0.50 to 1.00)
  const width = 880;
  const height = 360;
  const pad = { top: 38, right: 32, bottom: 44, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const minLogP = Math.log10(0.03);
  const maxLogP = Math.log10(1.0);
  const xForProb = (p: number) => {
    const clamped = Math.max(0.03, Math.min(1.0, p));
    return pad.left + ((Math.log10(clamped) - minLogP) / (maxLogP - minLogP)) * plotW;
  };
  const yForConf = (c: number) => {
    const clamped = Math.max(0.48, Math.min(1.01, c));
    return pad.top + plotH - ((clamped - 0.48) / (1.01 - 0.48)) * plotH;
  };

  const rareZoneRightX = xForProb(0.085);
  const rareZoneBottomY = yForConf(0.85);
  const spotlightSet = new Set(spotlight.map((s) => s.name));

  // Hand-placed, collision-free callout positions with leader lines for all 8 likely-real rare visitors
  const calloutPlacements: Record<string, { dx: number; dy: number }> = {
    "Eurasian Wigeon": { dx: 128, dy: -13 },
    "Northern Pygmy-Owl": { dx: 120, dy: 0 },
    "Northern Saw-whet Owl": { dx: 174, dy: 14 },
    "Black Scoter": { dx: 164, dy: 26 },
    "Clark's Nutcracker": { dx: 110, dy: 27 },
    "Townsend's Solitaire": { dx: 53, dy: 37 },
    "Western Bluebird": { dx: 196, dy: 50 },
    "Gray Catbird": { dx: 125, dy: 25 },
  };

  return (
    <div className="space-y-8">
      {/* Transparent Data Hygiene & Amateur Ear-Audit Callout */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2A8C78]/30 bg-[#E4F1F0] p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0F3545]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-[#0A222E]">
              Audited by Ear Against eBird &amp; Macaulay Library
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[#36525E]">
              Nolen listened through the AI&apos;s rarest calls alongside eBird&apos;s Macaulay Library recordings — based on his very amateur ear! Scroll down to{" "}
              <a href="#judge-deck" className="font-bold text-[#1C6573] underline hover:text-[#0A222E]">
                You Be the Judge
              </a>{" "}
              to listen to up to 10 boosted recordings for any bird and decide for yourself.
            </p>
          </div>
        </div>
        <div className="birds-mono flex shrink-0 flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white px-3 py-1 font-semibold text-emerald-800 shadow-xs">
            {verificationSummary.confirmed} Likely Real
          </span>
          <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-900">
            {verificationSummary.uncertain} Too Close to Call
          </span>
          <span className="rounded-full bg-white/85 px-3 py-1 font-semibold text-rose-800">
            {verificationSummary.rejected} Likely Imposters
          </span>
        </div>
      </div>

      {/* Rarity vs Acoustic Confidence Quadrant Plot */}
      <figure className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h3 className="birds-display text-2xl font-semibold text-[#0A222E] sm:text-3xl">
              The Rarity vs. Confidence Radar
            </h3>
            <p className="mt-1 text-sm text-[#45606C]">
              Plotting every species by how <strong>unusual</strong> it is for South Puget Sound (left = rarest on eBird) against how <strong>clearly</strong> the PUC heard it (top = 100% confidence). Click any dot to open its Field Card.
            </p>
          </div>
        </div>

        <div className="mb-3 flex min-h-8 items-center justify-between rounded-lg bg-[#F1F6F5] px-3.5 py-1.5 text-xs text-[#36525E]">
          {hovered ? (
            <>
              <span className="font-semibold text-[#0A222E]">
                {hovered.name}{" "}
                <span className="font-normal text-[#55707C]">({hovered.guild})</span>
              </span>
              <span className="birds-mono flex flex-wrap gap-3">
                <span>Max Conf: {(hovered.maxConf * 100).toFixed(1)}%</span>
                <span>Regional Prob: {(hovered.medProb * 100).toFixed(1)}%</span>
                <span>{hovered.detections.toLocaleString()} calls ({hovered.days}d)</span>
              </span>
            </>
          ) : (
            <span>Hover any circle to inspect a species; highlighted upper-left zone holds the rarest high-confidence visitors.</span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Scatter chart plotting eBird regional probability horizontally against maximum acoustic confidence vertically, highlighting Nolen's 8 likely-real rare visitors: Eurasian Wigeon, Northern Pygmy-Owl, Northern Saw-whet Owl, Black Scoter, Clark's Nutcracker, Townsend's Solitaire, Western Bluebird, and Gray Catbird."
            className="h-auto w-full min-w-[600px]"
            onMouseLeave={() => setHovered(null)}
          >
            {/* Upper-left rare highlight zone */}
            <rect
              x={pad.left}
              y={pad.top}
              width={rareZoneRightX - pad.left}
              height={rareZoneBottomY - pad.top}
              fill="#FCECE8"
              opacity={0.85}
              rx={6}
            />
            <text
              x={pad.left + 4}
              y={pad.top - 10}
              className="fill-[#B84F36] text-[10px] font-bold uppercase tracking-wider"
            >
              ★ Rare &amp; High-Confidence Zone
            </text>

            {/* Gridlines */}
            {[0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map((c) => {
              const y = yForConf(c);
              return (
                <g key={c}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y}
                    y2={y}
                    stroke="#DCE8E8"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="birds-mono fill-[#55707C] text-[10px]"
                  >
                    {Math.round(c * 100)}%
                  </text>
                </g>
              );
            })}

            {[0.035, 0.05, 0.1, 0.25, 0.5, 1.0].map((p) => {
              const x = xForProb(p);
              return (
                <g key={p}>
                  <line
                    x1={x}
                    x2={x}
                    y1={pad.top}
                    y2={pad.top + plotH}
                    stroke="#DCE8E8"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={x}
                    y={height - 20}
                    textAnchor="middle"
                    className="birds-mono fill-[#55707C] text-[10px]"
                  >
                    {(p * 100).toFixed(p < 0.05 ? 1 : 0)}%
                  </text>
                </g>
              );
            })}

            <text
              x={pad.left + plotW / 2}
              y={height - 4}
              textAnchor="middle"
              className="fill-[#36525E] text-[10.5px] font-semibold"
            >
              ← Rarer in South Puget Sound · eBird Regional Probability (log scale) · More Common →
            </text>
            <text
              x={14}
              y={pad.top + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
              className="fill-[#36525E] text-[10.5px] font-semibold"
            >
              Max Acoustic Confidence
            </text>

            {/* Points */}
            {scatter.map((pt) => {
              const cx = xForProb(pt.medProb);
              const cy = yForConf(pt.maxConf);
              const isSpotlight = spotlightSet.has(pt.name);
              const r = Math.max(3.5, Math.min(11, 2.5 + Math.log10(pt.detections + 1) * 2.1));
              const isHover = hovered?.name === pt.name;

              return (
                <circle
                  key={pt.name}
                  cx={cx}
                  cy={cy}
                  r={isHover ? r + 2.5 : r}
                  fill={isSpotlight ? "#D4664A" : "#2A8C78"}
                  fillOpacity={isHover ? 0.98 : isSpotlight ? 0.9 : 0.38}
                  stroke={isHover ? "#0F3545" : isSpotlight ? "#FFFFFF" : "none"}
                  strokeWidth={isHover ? 2 : 1.2}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(pt)}
                  onClick={() => onSelectSpecies(pt.name)}
                />
              );
            })}

            {/* Collision-free leader-line callouts rendered on top of circles */}
            {scatter
              .filter((pt) => pt.name in calloutPlacements)
              .map((pt) => {
                const cx = xForProb(pt.medProb);
                const cy = yForConf(pt.maxConf);
                const { dx, dy } = calloutPlacements[pt.name];
                const lx = cx + dx;
                const ly = cy + dy;
                return (
                  <g key={`label-${pt.name}`} className="pointer-events-none">
                    <line
                      x1={cx}
                      y1={cy}
                      x2={lx - 3}
                      y2={ly - 2}
                      stroke="#B84F36"
                      strokeWidth={0.9}
                      strokeOpacity={0.68}
                    />
                    <text
                      x={lx}
                      y={ly}
                      paintOrder="stroke"
                      stroke="#FFFFFF"
                      strokeWidth={3.5}
                      strokeLinejoin="round"
                      className="fill-[#0A222E] text-[9.5px] font-semibold"
                    >
                      {pt.name}
                    </text>
                  </g>
                );
              })}

            {/* Dynamic hover label for any hovered dot */}
            {hovered && !(hovered.name in calloutPlacements) && (
              <g className="pointer-events-none">
                <text
                  x={xForProb(hovered.medProb) + 10}
                  y={yForConf(hovered.maxConf) - 8}
                  textAnchor={xForProb(hovered.medProb) > width - 190 ? "end" : "start"}
                  paintOrder="stroke"
                  stroke="#FFFFFF"
                  strokeWidth={4}
                  strokeLinejoin="round"
                  className="fill-[#0A222E] text-[10.5px] font-bold"
                >
                  {hovered.name} ({Math.round(hovered.maxConf * 100)}%)
                </text>
              </g>
            )}
          </svg>
        </div>

        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#55707C]">
          <span>Circle size reflects total detections. Madrone-coral circles mark featured Nisqually Reach spotlight visitors.</span>
          <span className="inline-flex items-center gap-1 font-medium text-[#0A222E]">
            <Compass className="h-3.5 w-3.5 text-[#D4664A]" aria-hidden="true" />
            Click any dot for full field notes &amp; audio
          </span>
        </figcaption>
      </figure>

      {/* Featured Rare Visitor Photo Cards */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {spotlight.map((item) => {
          const sp = speciesMap.get(item.name);
          if (!sp) return null;

          return (
            <article
              key={item.name}
              className="birds-card-lift flex flex-col overflow-hidden rounded-2xl border border-[#C8DCDD] bg-white shadow-sm"
            >
              {/* Photo banner */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0A1D26]">
                <button
                  type="button"
                  onClick={() => onSelectSpecies(sp.name)}
                  className="block h-full w-full text-left"
                  aria-label={`Open full profile for ${sp.name}`}
                >
                  <img
                    src={sp.imageUrl}
                    alt={sp.name}
                    loading="lazy"
                    width={480}
                    height={300}
                    className="h-full w-full object-cover object-[50%_22%]"
                  />
                </button>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#07161E]/80 to-transparent" />

                <span className="absolute left-3 top-3 rounded-full border border-[#C78D3E]/40 bg-[#0A1D26]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8C178] backdrop-blur-xs">
                  {item.category}
                </span>

                {item.status === "confirmed" ? (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#2A8C78]/95 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Nolen&apos;s Pick
                  </span>
                ) : (
                  <span className="absolute right-3 top-3 rounded-full bg-amber-100/95 px-2.5 py-1 text-[10px] font-semibold text-amber-950">
                    Pending Ear Check
                  </span>
                )}

                <div className="pointer-events-none absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <h3 className="birds-display text-2xl font-semibold leading-none drop-shadow-sm">
                      {sp.name}
                    </h3>
                    <p className="birds-editorial text-xs italic text-white/85">{sp.sci}</p>
                  </div>
                  <span className="birds-mono shrink-0 whitespace-nowrap rounded bg-[#07161E]/70 px-2 py-0.5 text-[11px] font-semibold text-[#F1F6F5]">
                    {Math.round(sp.maxConf * 100)}% conf
                  </span>
                </div>
              </div>

              {/* Card details */}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="birds-mono mb-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#45606C]">
                    <span>
                      <strong className="text-[#0A222E]">{sp.detections}</strong> calls
                    </span>
                    <span>
                      <strong className="text-[#0A222E]">{sp.days}</strong> {sp.days === 1 ? "day" : "days"}
                    </span>
                    <span>
                      {sp.firstDate.slice(5)} → {sp.lastDate.slice(5)}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#36525E]">{item.why}</p>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-[#DCE8E8] pt-3">
                  {sp.bestClip && (
                    <AudioClipPlayer clip={sp.bestClip} speciesName={sp.name} compact />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      {sp.ebirdUrl && (
                        <a
                          href={sp.ebirdUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#0A222E] hover:text-[#D4664A] hover:underline"
                          aria-label={`View ${sp.name} on eBird`}
                        >
                          eBird
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {sp.mlAudioUrl && (
                        <a
                          href={sp.mlAudioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1C6573] hover:underline"
                          aria-label={`Compare ${sp.name} calls on Macaulay Library`}
                        >
                          <Headphones className="h-3 w-3" aria-hidden="true" />
                          Compare
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => jumpToJudgeBird(sp.name, "confirmed")}
                        className="font-semibold text-[#1C6573] hover:underline"
                      >
                        Top 10 Clips ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(sp.name)}
                        className="font-semibold text-[#B84F36] hover:underline"
                      >
                        Field Card →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Interactive "You Be the Judge!" Listening Deck (all 19 audited species, up to 10 clips each) */}
      <YouBeTheJudgeDeck
        judgeDeck={judgeDeck}
        activeTab={judgeTab}
        selectedName={judgeSelectedName}
        onTabChange={setJudgeTab}
        onSelectBird={setJudgeSelectedName}
        onOpenFieldCard={onSelectSpecies}
      />
    </div>
  );
}
