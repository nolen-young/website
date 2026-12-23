"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Gavel,
  Headphones,
  HelpCircle,
  XCircle,
} from "lucide-react";
import type { JudgeBirdItem } from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";

export type JudgeTab = "uncertain" | "rejected" | "confirmed";
type DadVote = "real" | "unsure" | "imposter";

const STORAGE_KEY = "birds_dad_votes_v1";
const EMPTY_VOTES: Record<string, DadVote> = {};

let cachedRaw: string | null = null;
let cachedVotes: Record<string, DadVote> = EMPTY_VOTES;
const voteListeners = new Set<() => void>();

function subscribeVotes(callback: () => void): () => void {
  voteListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    voteListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getVotesSnapshot(): Record<string, DadVote> {
  if (typeof window === "undefined") return EMPTY_VOTES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedVotes;
    cachedRaw = raw;
    if (!raw) {
      cachedVotes = EMPTY_VOTES;
      return cachedVotes;
    }
    const parsed = JSON.parse(raw);
    cachedVotes = parsed && typeof parsed === "object" ? (parsed as Record<string, DadVote>) : EMPTY_VOTES;
    return cachedVotes;
  } catch {
    return EMPTY_VOTES;
  }
}

function getServerVotesSnapshot(): Record<string, DadVote> {
  return EMPTY_VOTES;
}

function setDadVote(speciesName: string, vote: DadVote | null) {
  if (typeof window === "undefined") return;
  const current = getVotesSnapshot();
  const next: Record<string, DadVote> = { ...current };
  if (vote === null || next[speciesName] === vote) {
    delete next[speciesName];
  } else {
    next[speciesName] = vote;
  }
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedVotes = next;
  } catch {
    // Ignore storage quota errors
    cachedVotes = next;
  }
  voteListeners.forEach((cb) => cb());
}

function formatClipTimestamp(iso?: string): string {
  if (!iso) return "Nisqually Reach recording";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const TAB_CONFIG: {
  id: JudgeTab;
  label: string;
  shortDesc: string;
  dotColor: string;
  activeClass: string;
}[] = [
  {
    id: "uncertain",
    label: "Too Close to Call",
    shortDesc: "Genuinely tough ones where Nolen couldn't say for sure.",
    dotColor: "#D99A2B",
    activeClass: "border-[#B57B13] bg-[#FEF4DF] text-[#7A4B00]",
  },
  {
    id: "rejected",
    label: "Likely Imposters",
    shortDesc: "Nolen thought these were crows, helicopters, or AI misfires — see if you agree!",
    dotColor: "#C85A4A",
    activeClass: "border-[#C85A4A] bg-[#FCECE9] text-[#8F2A1C]",
  },
  {
    id: "confirmed",
    label: "Nolen's Picks: Likely Real",
    shortDesc: "The ones that sounded right to Nolen's amateur ear against eBird.",
    dotColor: "#2A8C78",
    activeClass: "border-[#2A8C78] bg-[#E4F1F0] text-[#0F3545]",
  },
];

const NOLEN_TAKE_STYLES: Record<
  JudgeTab,
  { wrap: string; heading: string; headingText: string }
> = {
  confirmed: {
    wrap: "border-emerald-200 bg-emerald-50/75 text-emerald-950",
    heading: "text-emerald-800",
    headingText: "Nolen's Amateur Take · Likely Real",
  },
  uncertain: {
    wrap: "border-amber-200 bg-amber-50/80 text-amber-950",
    heading: "text-amber-800",
    headingText: "Nolen's Amateur Take · Too Close to Call",
  },
  rejected: {
    wrap: "border-rose-200 bg-rose-50/80 text-rose-950",
    heading: "text-rose-800",
    headingText: "Nolen's Amateur Take · Probably an Imposter",
  },
};

const VOTE_BADGE: Record<DadVote, { label: string; cls: string }> = {
  real: { label: "Your vote: Real", cls: "bg-emerald-100 text-emerald-900" },
  unsure: { label: "Your vote: Not Sure", cls: "bg-amber-100 text-amber-900" },
  imposter: { label: "Your vote: Imposter", cls: "bg-rose-100 text-rose-900" },
};

interface YouBeTheJudgeDeckProps {
  judgeDeck: JudgeBirdItem[];
  activeTab: JudgeTab;
  selectedName: string;
  onTabChange: (tab: JudgeTab) => void;
  onSelectBird: (name: string) => void;
  onOpenFieldCard?: (name: string) => void;
}

export function YouBeTheJudgeDeck({
  judgeDeck,
  activeTab,
  selectedName,
  onTabChange,
  onSelectBird,
  onOpenFieldCard,
}: YouBeTheJudgeDeckProps) {
  const votes = useSyncExternalStore(
    subscribeVotes,
    getVotesSnapshot,
    getServerVotesSnapshot
  );

  const counts = useMemo(() => {
    let uncertain = 0;
    let rejected = 0;
    let confirmed = 0;
    for (const item of judgeDeck) {
      if (item.status === "uncertain") uncertain++;
      else if (item.status === "rejected") rejected++;
      else confirmed++;
    }
    return { uncertain, rejected, confirmed };
  }, [judgeDeck]);

  const tabItems = useMemo(
    () => judgeDeck.filter((item) => item.status === activeTab),
    [judgeDeck, activeTab]
  );

  const activeBird =
    tabItems.find((item) => item.name === selectedName) ?? tabItems[0] ?? null;

  const votedCount = useMemo(
    () => Object.keys(votes).length,
    [votes]
  );

  const activeTabMeta = TAB_CONFIG.find((t) => t.id === activeTab) ?? TAB_CONFIG[0];

  return (
    <div
      id="judge-deck"
      className="scroll-mt-20 rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-sm sm:p-7"
    >
      {/* Header */}
      <div className="mb-5 flex flex-col justify-between gap-3 border-b border-[#DCE8E8] pb-5 md:flex-row md:items-end">
        <div>
          <div className="birds-mono inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#B84F36]">
            <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Listening Studio
          </div>
          <h3 className="birds-display mt-1 text-3xl font-semibold text-[#0A222E] sm:text-4xl">
            You Be the Judge!
          </h3>
          <p className="birds-editorial mt-1.5 max-w-2xl text-sm leading-relaxed text-[#36525E]">
            Nolen took a very amateur first pass at the AI&apos;s 19 trickiest detections — now it&apos;s your turn! Pick any bird below to hear up to its <strong>top 10 boosted Nisqually Reach recordings</strong>, compare them directly against eBird&apos;s Macaulay Library calls, and cast your own verdict.
          </p>
        </div>

        <div className="birds-mono shrink-0 rounded-full border border-[#C8DCDD] bg-[#F1F6F5] px-3.5 py-1.5 text-xs text-[#36525E]">
          Your votes saved locally:{" "}
          <strong className="text-[#0A222E]">
            {votedCount} / {judgeDeck.length}
          </strong>
        </div>
      </div>

      {/* 3 Category Tabs */}
      <div
        className="mb-4 flex flex-wrap gap-2"
        role="tablist"
        aria-label="Filter audited birds by Nolen's verdict"
      >
        {TAB_CONFIG.map((tab) => {
          const isActive = tab.id === activeTab;
          const count = counts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onTabChange(tab.id);
                const firstInTab = judgeDeck.find((b) => b.status === tab.id);
                if (firstInTab) onSelectBird(firstInTab.name);
              }}
              className={`birds-touch-target inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                isActive
                  ? `${tab.activeClass} shadow-xs`
                  : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#0F3545] hover:bg-[#E4F1F0]"
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: tab.dotColor }}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
              <span className="birds-mono rounded-full bg-black/8 px-2 py-0.5 text-[11px]">
                {count}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mb-5 text-xs text-[#45606C]">{activeTabMeta.shortDesc}</p>

      {/* Master-Detail Studio */}
      {activeBird && (
        <div className="grid gap-5 lg:grid-cols-[290px_1fr] lg:items-start">
          {/* Left Species Picker */}
          <div
            className="flex gap-2 overflow-x-auto pb-2 lg:max-h-[40rem] lg:flex-col lg:overflow-y-auto lg:pb-0 lg:pr-1"
            role="listbox"
            aria-label={`Select a bird in ${activeTabMeta.label}`}
          >
            {tabItems.map((bird) => {
              const isSelected = bird.name === activeBird.name;
              const userVote = votes[bird.name];
              const dotColor =
                bird.status === "confirmed"
                  ? "#2A8C78"
                  : bird.status === "rejected"
                    ? "#C85A4A"
                    : "#D99A2B";
              return (
                <button
                  key={bird.name}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => onSelectBird(bird.name)}
                  className={`flex min-w-[215px] shrink-0 items-center gap-3 rounded-xl border p-2.5 text-left transition-colors lg:min-w-0 lg:w-full ${
                    isSelected
                      ? "border-[#0F3545] bg-[#E4F1F0] shadow-xs"
                      : "border-[#DCE8E8] bg-[#F1F6F5] hover:border-[#8AB0B4] hover:bg-white"
                  }`}
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#C8DCDD] bg-[#0A1D26]">
                    <img
                      src={bird.thumbUrl || bird.imageUrl}
                      alt={bird.name}
                      loading="lazy"
                      width={48}
                      height={48}
                      className="h-full w-full object-cover object-[50%_22%]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-semibold text-[#0A222E]">
                        {bird.name}
                      </span>
                    </div>
                    <div className="birds-mono mt-0.5 text-[11px] text-[#45606C]">
                      {bird.clips.length} {bird.clips.length === 1 ? "clip" : "clips"} · max{" "}
                      {Math.round(bird.maxConf * 100)}%
                    </div>
                    {userVote && (
                      <span
                        className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${VOTE_BADGE[userVote].cls}`}
                      >
                        {VOTE_BADGE[userVote].label}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Listening Detail Panel */}
          <div className="rounded-2xl border border-[#C8DCDD] bg-[#F1F6F5] p-4 sm:p-6">
            {/* Species Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="h-28 w-36 shrink-0 overflow-hidden rounded-xl border border-[#C8DCDD] bg-[#0A1D26] shadow-xs sm:h-28 sm:w-40">
                <img
                  src={activeBird.imageUrl || activeBird.thumbUrl}
                  alt={activeBird.name}
                  width={160}
                  height={112}
                  className="h-full w-full object-cover object-[50%_22%]"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#0A1D26] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E8C178]">
                    {activeBird.category}
                  </span>
                  {activeBird.status === "rejected" && (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-900">
                      Excluded from main totals
                    </span>
                  )}
                </div>

                <h4 className="birds-display mt-1.5 text-3xl font-semibold leading-tight text-[#0A222E]">
                  {activeBird.name}
                </h4>
                <p className="birds-editorial text-sm italic text-[#45606C]">
                  {activeBird.sci}
                </p>

                <div className="birds-mono mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#45606C]">
                  <span>
                    <strong className="text-[#0A222E]">
                      {activeBird.detections.toLocaleString()}
                    </strong>{" "}
                    calls
                  </span>
                  <span>
                    <strong className="text-[#0A222E]">{activeBird.days}</strong>{" "}
                    {activeBird.days === 1 ? "day" : "days"}
                  </span>
                  <span>
                    {activeBird.firstDate} → {activeBird.lastDate}
                  </span>
                  <span>
                    Max conf{" "}
                    <strong className="text-[#0A222E]">
                      {Math.round(activeBird.maxConf * 100)}%
                    </strong>
                  </span>
                  <span>
                    Local prob{" "}
                    <strong className="text-[#0A222E]">
                      {(activeBird.medProb * 100).toFixed(1)}%
                    </strong>
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {activeBird.mlAudioUrl && (
                    <a
                      href={activeBird.mlAudioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3545] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1C6573]"
                    >
                      <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                      Compare on eBird / Macaulay Audio
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {activeBird.ebirdUrl && (
                    <a
                      href={activeBird.ebirdUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#B5CECF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0A222E] transition-colors hover:border-[#0F3545] hover:bg-[#E4F1F0]"
                    >
                      eBird Species Page
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  {onOpenFieldCard && activeBird.status !== "rejected" && (
                    <button
                      type="button"
                      onClick={() => onOpenFieldCard(activeBird.name)}
                      className="rounded-full border border-[#C8DCDD] px-3 py-1.5 text-xs font-semibold text-[#B84F36] hover:bg-white hover:underline"
                    >
                      Open Field Card →
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Nolen's Amateur Take + What to Listen For */}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div
                className={`rounded-xl border p-3.5 text-xs leading-relaxed ${NOLEN_TAKE_STYLES[activeBird.status].wrap}`}
              >
                <div
                  className={`mb-1 text-[10.5px] font-bold uppercase tracking-wider ${NOLEN_TAKE_STYLES[activeBird.status].heading}`}
                >
                  {NOLEN_TAKE_STYLES[activeBird.status].headingText}
                </div>
                <p>{activeBird.nolenTake}</p>
              </div>

              <div className="rounded-xl border border-[#DCE8E8] bg-white p-3.5 text-xs leading-relaxed text-[#36525E]">
                <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#B84F36]">
                  What to Listen For
                </div>
                <p>{activeBird.listenFor}</p>
              </div>
            </div>

            {/* Dad's Local Verdict Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8DCDD] bg-white px-4 py-3">
              <span className="text-xs font-bold text-[#0A222E]">
                Cast your vote <span className="font-normal text-[#55707C]">(saved in your browser):</span>
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label={`Cast your verdict for ${activeBird.name}`}>
                {[
                  {
                    vote: "real" as DadVote,
                    label: "Sounds Real!",
                    icon: CheckCircle2,
                    activeCls: "border-[#2A8C78] bg-[#2A8C78] text-white",
                  },
                  {
                    vote: "unsure" as DadVote,
                    label: "Not Sure",
                    icon: HelpCircle,
                    activeCls: "border-amber-600 bg-amber-600 text-white",
                  },
                  {
                    vote: "imposter" as DadVote,
                    label: "Imposter!",
                    icon: XCircle,
                    activeCls: "border-rose-700 bg-rose-700 text-white",
                  },
                ].map(({ vote, label, icon: Icon, activeCls }) => {
                  const isActive = votes[activeBird.name] === vote;
                  return (
                    <button
                      key={vote}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setDadVote(activeBird.name, vote)}
                      className={`birds-touch-target inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? activeCls
                          : "border-[#C8DCDD] bg-[#F1F6F5] text-[#36525E] hover:border-[#0F3545] hover:bg-[#E4F1F0]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Top N Boosted Nisqually Reach Recordings */}
            <div className="mt-5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0A222E]">
                  Top {activeBird.clips.length} Nisqually Reach{" "}
                  {activeBird.clips.length === 1 ? "Recording" : "Recordings"}
                  {activeBird.name === "Northern Saw-whet Owl"
                    ? " (Nighttime Multi-Call Bouts)"
                    : ""}
                </span>
                <span className="text-[11px] text-[#45606C]">
                  Boosted with compression &amp; limiting — click <strong>Boost</strong> for <strong>Max</strong> or <strong>Raw</strong>
                </span>
              </div>

              <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">
                {activeBird.clips.map((clip, idx) => (
                  <div
                    key={`${activeBird.name}-${clip.url}-${clip.startTime ?? idx}`}
                    className="rounded-xl border border-[#DCE8E8] bg-white p-2.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2 px-1 text-[11px]">
                      <span className="birds-mono font-semibold text-[#0A222E]">
                        #{idx + 1} · {formatClipTimestamp(clip.timestamp)}
                      </span>
                      {clip.confidence != null && (
                        <span className="birds-mono text-[#45606C]">
                          AI conf {(clip.confidence * 100).toFixed(1)}%
                        </span>
                      )}
                    </div>
                    <AudioClipPlayer
                      clip={clip}
                      speciesName={`${activeBird.name} clip ${idx + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
