"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  CloudRain,
  Compass,
  Copy,
  Database,
  ExternalLink,
  Feather,
  Flame,
  Moon,
  Sparkles,
  Sun,
  Users,
  Waves,
} from "lucide-react";
import birdsData from "@/data/birds-data.json";
import type { BirdsDataset, SpeciesRecord } from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";
import { ConservationSection } from "./ConservationSection";
import { DawnChorusHeatmap } from "./DawnChorusHeatmap";
import { FieldGuideExplorer } from "./FieldGuideExplorer";
import { MigrationCalendar } from "./MigrationCalendar";
import { NightShiftSection } from "./NightShiftSection";
import { NisquallyChartBackdrop, NisquallyMapSpriteDefs } from "./NisquallyChartBackdrop";
import { RaptorReport } from "./RaptorReport";
import { RareVisitorsSection } from "./RareVisitorsSection";
import { RegularsAndGuilds } from "./RegularsAndGuilds";
import { ScrollChoreography } from "./ScrollChoreography";
import { SocialNetworkChart } from "./SocialNetworkChart";
import { SpeciesDialog } from "./SpeciesDialog";
import { TidesSection } from "./TidesSection";
import { WeatherCorrelationSection } from "./WeatherCorrelationSection";
import { YearTimelineChart } from "./YearTimelineChart";

const DEFAULT_DATA = birdsData as unknown as BirdsDataset;

interface BirdsWrappedAppProps {
  data?: BirdsDataset;
}

const CHAPTERS = [
  { id: "overview", label: "Overview" },
  { id: "dawn-chorus", label: "Dawn Chorus" },
  { id: "weather", label: "Weather" },
  { id: "tides", label: "Tides" },
  { id: "migration", label: "Migration" },
  { id: "regulars", label: "Regulars" },
  { id: "social", label: "Flocks" },
  { id: "night-shift", label: "Night Shift" },
  { id: "raptors", label: "Raptors" },
  { id: "rarities", label: "Rare Guests" },
  { id: "conservation", label: "Conservation" },
  { id: "field-guide", label: "Field Guide" },
];

const CHAPTER_IDS = CHAPTERS.map((c) => c.id);

function formatHourStamp(isoHour: string): string {
  const [datePart, hrPart] = isoHour.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dateLabel = dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const h = Number(hrPart);
  const hrLabel = h === 0 ? "12 AM" : h === 12 ? "12 PM" : h < 12 ? `${h} AM` : `${h - 12} PM`;
  return `${dateLabel}, ${hrLabel}`;
}

function formatDateNice(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatTimeOnly(iso: string): string {
  const timePart = iso.split("T")[1]?.slice(0, 5) ?? "";
  const [hh, mm] = timePart.split(":").map(Number);
  const ampm = hh >= 12 ? "PM" : "AM";
  const hr12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hr12}:${String(mm).padStart(2, "0")} ${ampm}`;
}

function ChapterHeading({
  number,
  eyebrow,
  title,
  lead,
  dark = false,
}: {
  number: string;
  eyebrow: string;
  title: string;
  lead: string;
  dark?: boolean;
}) {
  return (
    <div className="mb-8 max-w-3xl sm:mb-10" data-reveal>
      <div
        className={`birds-mono inline-flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest ${
          dark ? "text-[#C78D3E]" : "text-[#B84F36]"
        }`}
      >
        <span>Chart {number}</span>
        <span aria-hidden="true">·</span>
        <span>{eyebrow}</span>
      </div>
      <h2
        className={`birds-display mt-2 text-3xl font-semibold leading-tight sm:text-5xl ${
          dark ? "text-[#EFF5F4]" : "text-[#0A222E]"
        }`}
      >
        {title}
      </h2>
      <p
        className={`birds-editorial mt-3 text-base leading-relaxed sm:text-lg ${
          dark ? "text-[#BBD5D8]" : "text-[#36525E]"
        }`}
      >
        {lead}
      </p>
    </div>
  );
}

export function BirdsWrappedApp({ data = DEFAULT_DATA }: BirdsWrappedAppProps) {
  const [selectedSpeciesName, setSelectedSpeciesName] = useState<string | null>(null);
  const [activeChapter, setActiveChapter] = useState<string>("overview");
  const [copiedStation, setCopiedStation] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  // Gently keep the active chapter pill visible inside the horizontal mobile nav
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth + 4) return;
    const activeLink = nav.querySelector<HTMLAnchorElement>('[aria-current="location"]');
    if (!activeLink) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    const targetLeft =
      nav.scrollLeft + (linkRect.left - navRect.left) - nav.clientWidth / 2 + linkRect.width / 2;
    nav.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  }, [activeChapter]);

  const handleCopyStation = async () => {
    try {
      await navigator.clipboard.writeText(data.station.name);
      setCopiedStation(true);
      window.setTimeout(() => setCopiedStation(false), 2000);
    } catch {
      // Clipboard API unavailable in insecure contexts; silently ignore
    }
  };

  const speciesMap = useMemo(() => {
    const map = new Map<string, SpeciesRecord>();
    for (const s of data.species) {
      map.set(s.name, s);
    }
    return map;
  }, [data.species]);

  const selectedSpecies = selectedSpeciesName
    ? speciesMap.get(selectedSpeciesName) ?? null
    : null;

  const { overview } = data;
  const debutFeatured = overview.debut.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F1F6F5] text-[#0A222E]">
      <NisquallyMapSpriteDefs />
      <ScrollChoreography
        chapterIds={CHAPTER_IDS}
        onActiveChapter={setActiveChapter}
      />

      <a href="#main-content" className="birds-skip-link visually-hidden">
        Skip to Nisqually Reach bird report content
      </a>

      {/* Sticky Frosted Sea-Fog Navigation Bar + Tide-Line Progress */}
      <header className="sticky top-0 z-40 border-b border-[#C8DCDD]/90 bg-[#F1F6F5]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <a
            href="#overview"
            className="flex shrink-0 items-center gap-2 text-sm font-bold text-[#0A222E]"
          >
            <Compass className="h-4.5 w-4.5 text-[#C78D3E]" aria-hidden="true" />
            <span className="birds-display text-lg font-semibold tracking-tight sm:text-xl">
              Nisqually Reach
            </span>
          </a>

          <nav ref={navRef} aria-label="Report chapters" className="nr-no-scrollbar relative min-w-0 overflow-x-auto pb-0.5 sm:pb-0">
            <ul className="flex items-center gap-1 text-xs font-medium text-[#36525E]">
              {CHAPTERS.map((ch) => {
                const isActive = activeChapter === ch.id;
                return (
                  <li key={ch.id} className="shrink-0">
                    <a
                      href={`#${ch.id}`}
                      aria-current={isActive ? "location" : undefined}
                      className={`inline-block whitespace-nowrap rounded-full px-2 py-1.5 transition-colors ${
                        isActive
                          ? "bg-[#0F3545] font-semibold text-[#EFF5F4]"
                          : "hover:bg-[#DCEBEC] hover:text-[#0A222E]"
                      }`}
                    >
                      {ch.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Tide-line scroll progress bar */}
        <div className="h-[3px] w-full overflow-hidden bg-[#D5E6E8]" aria-hidden="true">
          <div
            id="nr-scroll-progress"
            className="nr-scroll-progress h-full w-full origin-left bg-gradient-to-r from-[#3FA88C] via-[#7AB3BA] to-[#C78D3E]"
          />
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* ================================================================ */}
        {/* CHART 01 (HERO): SALISH NAUTICAL CHART & YEAR ON NISQUALLY REACH */}
        {/* ================================================================ */}
        <section
          id="overview"
          className="scroll-mt-14 relative overflow-hidden bg-[#07161E] text-[#EFF5F4]"
        >
          <NisquallyChartBackdrop variant="hero" />

          {/* Atmospheric legibility scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(7,22,30,0.92) 0%, rgba(7,22,30,0.72) 48%, rgba(7,22,30,0.24) 100%), linear-gradient(180deg, rgba(7,22,30,0.22) 0%, rgba(7,22,30,0.90) 100%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
            <div className="max-w-3xl">
              <div className="birds-mono inline-flex flex-wrap items-center gap-2 rounded-full border border-[#7AB3BA]/35 bg-[#0A1D26]/75 px-3.5 py-1 text-xs font-medium text-[#A9C9CC] backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-[#3FA88C]" aria-hidden="true" />
                <span>47°08′N · 122°44′W</span>
                <span aria-hidden="true">·</span>
                <span>Christmas 2025 → Christmas 2026</span>
              </div>

              <h1 className="birds-display mt-5 text-4xl font-semibold leading-[1.06] tracking-tight text-[#EFF5F4] sm:text-6xl lg:text-7xl">
                A Year on{" "}
                <span className="italic text-[#C78D3E]">Nisqually Reach</span>
              </h1>

              <p className="birds-editorial mt-5 text-base leading-relaxed text-[#D2E4E6] sm:text-xl">
                Last Christmas, a tiny acoustic sensor went up where the Nisqually Delta meets South Puget Sound — listening from dawn over Anderson Island through midnight rain and tide shifts. Here is the story of the{" "}
                <strong className="text-[#EFF5F4]">
                  {overview.totalDetections.toLocaleString()} bird calls
                </strong>{" "}
                it captured across its very first year.
              </p>

              {/* Explore All-Time Detections & Recordings Banner */}
              <div className="nr-glass-card mt-6 flex flex-col gap-3 rounded-2xl border border-[#C78D3E]/35 bg-[#0A1D26]/78 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#C78D3E]" aria-hidden="true" />
                  <div className="text-sm leading-snug text-[#D2E4E6]">
                    <div className="font-semibold text-[#EFF5F4]">
                      Explore All-Time Detections &amp; Recordings
                    </div>
                    <p className="mt-0.5 text-xs text-[#A9C9CC]">
                      Open the BirdWeather Data Explorer, filter by station{" "}
                      <code className="birds-mono rounded bg-black/35 px-1.5 py-0.5 font-semibold text-[#E8C07A]">
                        {data.station.name}
                      </code>
                      , then narrow further by any species to browse every detection and recording of all time.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
                  <button
                    type="button"
                    onClick={handleCopyStation}
                    className="birds-touch-target inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#7AB3BA]/35 bg-[#123443]/80 px-3 py-1.5 text-xs font-semibold text-[#EFF5F4] transition-colors hover:bg-[#1A4659]"
                  >
                    {copiedStation ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#8CE0C7]" aria-hidden="true" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy {data.station.name}
                      </>
                    )}
                  </button>
                  <a
                    href="https://app.birdweather.com/data"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="birds-touch-target inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#C78D3E] px-3.5 py-1.5 text-xs font-bold text-[#07161E] transition-colors hover:bg-[#d9a254]"
                  >
                    Open Data Explorer
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            {/* Sea-Glass Wrapped KPI Strip */}
            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5" data-reveal>
              <div className="nr-glass-card rounded-2xl border border-[#7AB3BA]/25 bg-[#0F2B38]/68 p-4 sm:p-5">
                <div className="birds-mono text-[11px] font-semibold uppercase tracking-wider text-[#7AB3BA]">
                  Calls Logged
                </div>
                <div className="birds-mono mt-2 text-2xl font-bold text-[#EFF5F4] sm:text-4xl">
                  {overview.totalDetections.toLocaleString()}
                </div>
                <p className="mt-1 text-xs text-[#A9C9CC]">
                  ~{Math.round(overview.totalDetections / overview.activeDays).toLocaleString()} calls per active day
                </p>
              </div>

              <div className="nr-glass-card rounded-2xl border border-[#7AB3BA]/25 bg-[#0F2B38]/68 p-4 sm:p-5">
                <div className="birds-mono text-[11px] font-semibold uppercase tracking-wider text-[#7AB3BA]">
                  Species Heard
                </div>
                <div className="birds-mono mt-2 text-2xl font-bold text-[#EFF5F4] sm:text-4xl">
                  {overview.totalSpecies}
                </div>
                <p className="mt-1 text-xs text-[#A9C9CC]">
                  {overview.highConfSpecies} high-confidence species
                </p>
              </div>

              <div className="nr-glass-card rounded-2xl border border-[#7AB3BA]/25 bg-[#0F2B38]/68 p-4 sm:p-5">
                <div className="birds-mono text-[11px] font-semibold uppercase tracking-wider text-[#C78D3E]">
                  Unbroken Streak
                </div>
                <div className="birds-mono mt-2 text-2xl font-bold text-[#EFF5F4] sm:text-4xl">
                  {overview.unbrokenStreakDays}d
                </div>
                <p className="mt-1 text-xs text-[#A9C9CC]">
                  Zero silent days since Dec 31
                </p>
              </div>

              <div className="nr-glass-card rounded-2xl border border-[#7AB3BA]/25 bg-[#0F2B38]/68 p-4 sm:p-5">
                <div className="birds-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4664A]">
                  Bald Eagle Days
                </div>
                <div className="birds-mono mt-2 text-2xl font-bold text-[#EFF5F4] sm:text-4xl">
                  {speciesMap.get("Bald Eagle")?.days ?? 309}
                </div>
                <p className="mt-1 text-xs text-[#A9C9CC]">
                  86% of active days featured an eagle
                </p>
              </div>
            </div>

            {/* Christmas Eve Debut Showcase (first 4 birds in 16 minutes!) */}
            <div
              className="nr-glass-card mt-12 rounded-2xl border border-[#7AB3BA]/25 bg-[#07161E]/62 p-5 sm:p-7"
              data-reveal
            >
              <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <span className="birds-mono text-xs font-semibold uppercase tracking-widest text-[#C78D3E]">
                    First Sounding · Dec 24, 2025
                  </span>
                  <h2 className="birds-display mt-1 text-2xl font-semibold text-[#EFF5F4] sm:text-3xl">
                    The First 16 Minutes on Christmas Eve
                  </h2>
                </div>
                <p className="text-xs text-[#A9C9CC]">
                  The very first four species heard after switching on the gift at 3:34 PM.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {debutFeatured.map((item, idx) => {
                  const sp = speciesMap.get(item.name);
                  if (!sp) return null;
                  return (
                    <div
                      key={item.name}
                      className="flex flex-col overflow-hidden rounded-xl border border-[#7AB3BA]/22 bg-[#0F2B38]/75"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSpeciesName(sp.name)}
                        className="relative aspect-[16/10] w-full overflow-hidden bg-[#0A1D26]"
                      >
                        <img
                          src={sp.imageUrl}
                          alt={sp.name}
                          width={360}
                          height={225}
                          fetchPriority={idx < 2 ? "high" : undefined}
                          className="h-full w-full object-cover object-[50%_20%]"
                        />
                        <span className="birds-mono absolute bottom-2 left-2 rounded-full bg-[#07161E]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#E8C07A] backdrop-blur-xs">
                          #{idx + 1} · {formatTimeOnly(item.timestamp)}
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-3.5">
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedSpeciesName(sp.name)}
                            className="text-left text-sm font-bold text-[#EFF5F4] hover:text-[#C78D3E]"
                          >
                            {sp.name}
                          </button>
                          <p className="birds-display text-xs italic text-[#A9C9CC]">{sp.sci}</p>
                        </div>

                        <div className="mt-3 space-y-2">
                          {item.clip && (
                            <AudioClipPlayer
                              clip={item.clip}
                              speciesName={sp.name}
                              variant="dark"
                              compact
                            />
                          )}
                          {sp.ebirdUrl && (
                            <a
                              href={sp.ebirdUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7AB3BA] hover:text-[#EFF5F4] hover:underline"
                              aria-label={`View ${sp.name} on eBird`}
                            >
                              View on eBird
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Nisqually Reach Records + Interactive 364-Day Timeline */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div
            className="mb-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
            data-reveal
          >
            <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B84F36]">
                <Flame className="h-4 w-4 text-[#D4664A]" aria-hidden="true" />
                Loudest Single Day
              </div>
              <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E]">
                {overview.records.loudestDay.detections.toLocaleString()} calls
              </div>
              <p className="mt-1 text-xs text-[#45606C]">
                {formatDateNice(overview.records.loudestDay.date)} · {overview.records.loudestDay.species} species
              </p>
            </div>

            <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B84F36]">
                <Award className="h-4 w-4 text-[#C78D3E]" aria-hidden="true" />
                Loudest Single Hour
              </div>
              <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E]">
                {overview.records.loudestHour.detections} calls
              </div>
              <p className="mt-1 text-xs text-[#45606C]">
                {formatHourStamp(overview.records.loudestHour.hour)} (~8 calls/min!)
              </p>
            </div>

            <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1F7060]">
                <Sparkles className="h-4 w-4 text-[#2A8C78]" aria-hidden="true" />
                Most Diverse Spring Day
              </div>
              <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E]">
                {overview.records.mostDiverseDay.species} species
              </div>
              <p className="mt-1 text-xs text-[#45606C]">
                {formatDateNice(overview.records.mostDiverseDay.date)} ({overview.records.mostDiverseDay.detections.toLocaleString()} calls)
              </p>
            </div>

            <div className="rounded-2xl border border-[#C8DCDD] bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#265D73]">
                <Calendar className="h-4 w-4 text-[#5A9AA6]" aria-hidden="true" />
                Peak Fall Migration Day
              </div>
              <div className="birds-mono mt-2 text-2xl font-bold text-[#0A222E]">
                {overview.records.peakFallDay.species} species
              </div>
              <p className="mt-1 text-xs text-[#45606C]">
                {formatDateNice(overview.records.peakFallDay.date)} ({overview.records.peakFallDay.detections.toLocaleString()} calls)
              </p>
            </div>
          </div>

          <div data-reveal>
            <YearTimelineChart
              dailySeries={data.dailySeries}
              milestones={overview.milestones}
              onSelectSpecies={setSelectedSpeciesName}
            />
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 02: DAWN OVER ANDERSON ISLAND (24-HOUR ACOUSTIC HEATMAP)   */}
        {/* ================================================================ */}
        <section
          id="dawn-chorus"
          className="scroll-mt-14 border-y border-[#C8DCDD] bg-[#E6F0F1] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="02"
              eyebrow="Tidal & Solar Rhythm"
              title="Dawn Over Anderson Island: The Chorus Clock"
              lead="At 47.1°N on Nisqually Reach, sunrise swings nearly three hours between winter solstice and summer solstice — and the morning chorus bends right along with the Earth's tilt."
            />

            <div data-reveal>
              <DawnChorusHeatmap
                weeks={data.dawnChorus.weeks}
                monthlySeries={data.monthlySeries}
                earlyBirds={data.dawnChorus.earlyBirds}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 03: WEATHER & BIRDSONG ON NISQUALLY REACH                  */}
        {/* ================================================================ */}
        <section
          id="weather"
          className="scroll-mt-14 border-b border-[#C8DCDD] bg-[#F7FAFA] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="03"
              eyebrow="PNW Climate & Acoustics"
              title="Rain, Wind & Sunshine on Nisqually Reach"
              lead="Pairing a full year of historical South Puget Sound weather with daily detections answers the classic Pacific Northwest question: do birds actually go quiet in the rain — and who keeps singing right through it?"
            />

            <div data-reveal>
              <WeatherCorrelationSection
                weather={data.weather}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 04: TIDES & TIDAL FLATS ON NISQUALLY REACH                 */}
        {/* ================================================================ */}
        <section
          id="tides"
          className="scroll-mt-14 border-b border-[#C8DCDD] bg-[#E6F0F1] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="04"
              eyebrow="Estuary & Tidal Flats"
              title="Tides of Nisqually Reach: Low Water, Loud Flats"
              lead="Across a 17.5-foot Puget Sound tidal swing, estuary birds come alive as the Nisqually flats drain — while forest songbirds serve as the perfect flat placebo proving the signal is genuinely tidal."
            />

            <div data-reveal>
              <TidesSection
                tides={data.tides}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 05: THE GREAT MIGRATION CALENDAR                           */}
        {/* ================================================================ */}
        <section
          id="migration"
          className="scroll-mt-14 relative overflow-hidden bg-[#F1F6F5] py-16 sm:py-20"
        >
          <NisquallyChartBackdrop variant="waterline" />
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="05"
              eyebrow="Seasonal Turnover"
              title="The Nisqually Reach Migration Calendar"
              lead="Where the Nisqually Delta opens into South Puget Sound, the shoreline becomes a seasonal crossroads — summer breeders pouring in from the tropics, brief spring stopover waves, October's Arctic highway, and hummingbirds that flip the calendar upside down."
            />

            <div data-reveal>
              <MigrationCalendar
                groups={data.migration}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 06: THE REGULARS & LOYAL NEIGHBORS                         */}
        {/* ================================================================ */}
        <section
          id="regulars"
          className="scroll-mt-14 border-t border-[#C8DCDD] bg-[#F7FAFA] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="06"
              eyebrow="Shoreline Cast"
              title="The Regulars & The Loyal Neighbors"
              lead="Who talks the most — and who shows up every single week across the Reach? Comparing raw call volume against unique days present separates the loudest songbirds from the most steadfast coastal residents."
            />

            <div data-reveal>
              <RegularsAndGuilds
                topByVolume={data.regulars.topByVolume}
                topByLoyalty={data.regulars.topByLoyalty}
                guilds={data.regulars.guilds}
                activeDays={overview.activeDays}
                totalDetections={overview.totalDetections}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 07: WHO HANGS OUT TOGETHER? (SOCIAL NETWORK)               */}
        {/* ================================================================ */}
        <section
          id="social"
          className="scroll-mt-14 border-y border-[#C8DCDD] bg-[#E6F0F1] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="07"
              eyebrow="Flock Ecology"
              title="Who Hangs Out Together?"
              lead="Measuring which birds appear inside the exact same 5-minute window far more often than random chance reveals classic South Puget Sound mixed-species foraging flocks moving through the shoreline conifers."
            />

            <div data-reveal>
              <SocialNetworkChart
                nodes={data.socialNetwork.nodes}
                edges={data.socialNetwork.edges}
                totalBuckets={data.socialNetwork.totalBuckets}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 08: THE NIGHT SHIFT (ABYSSAL NIGHT WATCH)                  */}
        {/* ================================================================ */}
        <section
          id="night-shift"
          className="scroll-mt-14 relative overflow-hidden bg-[#07161E] py-16 text-[#EFF5F4] sm:py-20"
        >
          <NisquallyChartBackdrop variant="night-radar" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07161E]/75 via-[#07161E]/55 to-[#07161E]/85"
          />
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="08"
              eyebrow="Night Watch"
              title="The Night Shift: Owls & Midnight Migrations"
              lead={`Long after the daytime chorus falls silent, a second shift takes over Nisqually Reach — ${data.nightShift.owls.length} owl species calling from the shoreline woods, and Arctic geese, swans, and ducks crossing the dark water overhead.`}
              dark
            />

            <div data-reveal>
              <NightShiftSection
                owls={data.nightShift.owls}
                flyovers={data.nightShift.flyovers}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 09: THE RAPTOR REPORT                                      */}
        {/* ================================================================ */}
        <section
          id="raptors"
          className="scroll-mt-14 relative overflow-hidden border-b border-[#C8DCDD] bg-[#F1F6F5] py-16 sm:py-20"
        >
          <NisquallyChartBackdrop variant="waterline" />
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="09"
              eyebrow="Birds of Prey"
              title="The Raptor Report: Who Rules Nisqually Reach?"
              lead={`${data.raptors.length} diurnal raptor species patrolled the shoreline skies this year — anchored by resident Bald Eagles heard nearly every day, summer Ospreys diving into the Reach, and swift falcons riding coastal thermals.`}
            />

            <div data-reveal>
              <RaptorReport
                raptors={data.raptors}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 10: RARE, STRANGE & UNEXPECTED VISITORS                    */}
        {/* ================================================================ */}
        <section
          id="rarities"
          className="scroll-mt-14 border-b border-[#C8DCDD] bg-[#E6F0F1] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="10"
              eyebrow="Delta Stopover Spotlight"
              title="Rare, Strange & Unexpected Visitors"
              lead="The magic of listening beside the Nisqually Delta is never knowing who will stop to rest — from Siberian Eurasian Wigeons and Arctic Black Scoters to tiny resident owls and a surprise June Gray Catbird. Listen to up to 10 clips of every mystery call and decide for yourself!"
            />

            <div data-reveal>
              <RareVisitorsSection
                scatter={data.rarities.scatter}
                spotlight={data.rarities.spotlight}
                judgeDeck={data.rarities.judgeDeck}
                verificationSummary={overview.verificationSummary}
                speciesMap={speciesMap}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 11: CONSERVATION & ENDANGERED COMEBACK STORIES             */}
        {/* ================================================================ */}
        <section
          id="conservation"
          className="scroll-mt-14 relative overflow-hidden border-b border-[#C8DCDD] bg-[#F1F6F5] py-16 sm:py-20"
        >
          <NisquallyChartBackdrop variant="waterline" />
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="11"
              eyebrow="Conservation & Recovery"
              title="At-Risk Visitors & Endangered Comeback Stories"
              lead="Listening alongside the protected waters of Nisqually Reach reveals birds facing real conservation pressure — alongside three remarkable species that fought their way back from the brink. Plus, hear every clip of five low-confidence threatened and endangered cameos and judge for yourself."
            />

            <div data-reveal>
              <ConservationSection
                atRisk={data.conservation.atRisk}
                comebacks={data.conservation.comebacks}
                possibleEndangered={data.conservation.possibleEndangered}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* CHART 12: INTERACTIVE NISQUALLY REACH FIELD GUIDE                */}
        {/* ================================================================ */}
        <section
          id="field-guide"
          className="scroll-mt-14 bg-[#F7FAFA] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ChapterHeading
              number="12"
              eyebrow="Complete Index"
              title="The Nisqually Reach Field Guide"
              lead="Every bird detected across the entire year — searchable, sortable, and linked directly to eBird. Select any species to open its photo, seasonal curve, 24-hour clock, and top 3 highest-confidence recordings."
            />

            <div data-reveal>
              <FieldGuideExplorer
                species={data.species}
                onSelectSpecies={setSelectedSpeciesName}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Footer & Data Methodology */}
      <footer className="border-t border-[#1D4353] bg-[#07161E] py-12 text-[#A9C9CC]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2">
            <div>
              <div className="flex items-center gap-2 text-[#EFF5F4]">
                <Feather className="h-4 w-4 text-[#C78D3E]" aria-hidden="true" />
                <span className="birds-display text-2xl font-semibold">
                  Merry Christmas, Dad!
                </span>
              </div>
              <p className="birds-editorial mt-2 max-w-md text-sm leading-relaxed text-[#BBD5D8]">
                A full year of listening along Nisqually Reach — captured continuously by BirdWeather station{" "}
                <span className="birds-mono text-[#EFF5F4]">{data.station.name}</span> from{" "}
                {formatDateNice(data.station.firstDetectionAt.slice(0, 10))} through{" "}
                {formatDateNice(data.station.lastDetectionAt.slice(0, 10))}.
              </p>
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-[#9ABAC0]">
              <div className="birds-mono font-semibold uppercase tracking-wider text-[#C78D3E]">
                Data Sources &amp; Cartography
              </div>
              <p>
                Acoustic classifications generated by{" "}
                <strong className="text-[#EFF5F4]">BirdWeather &amp; BirdNET</strong> (
                {overview.totalDetections.toLocaleString()} detections). Species links, regional
                occurrence probabilities, and reference recordings connect to{" "}
                <strong className="text-[#EFF5F4]">eBird &amp; the Macaulay Library</strong> at
                the Cornell Lab of Ornithology.
              </p>
              <p>
                Nisqually Reach coastline and island vectors sourced from the{" "}
                <strong className="text-[#EFF5F4]">U.S. Census TIGERweb Hydro</strong> dataset.
                Historical daily weather sourced from{" "}
                <strong className="text-[#EFF5F4]">Open-Meteo (ERA5 reanalysis)</strong>. Hourly
                harmonic tide predictions sourced from{" "}
                <strong className="text-[#EFF5F4]">NOAA CO-OPS (Station 9446804 · Sandy Point, Anderson Island)</strong>.
                Astronomical sunrise and sunset curves computed for 47.1°N. Species photographs
                attributed on each Field Card; exact home coordinates omitted for privacy.
              </p>
              <div className="flex flex-wrap gap-4 pt-2 text-[11px] text-[#D2E4E6]">
                <span className="inline-flex items-center gap-1">
                  <Sun className="h-3.5 w-3.5 text-[#C78D3E]" aria-hidden="true" />
                  Dawn Chorus
                </span>
                <span className="inline-flex items-center gap-1">
                  <CloudRain className="h-3.5 w-3.5 text-[#5A9AA6]" aria-hidden="true" />
                  Weather Archive
                </span>
                <span className="inline-flex items-center gap-1">
                  <Waves className="h-3.5 w-3.5 text-[#7AB3BA]" aria-hidden="true" />
                  NOAA Tides
                </span>
                <span className="inline-flex items-center gap-1">
                  <Moon className="h-3.5 w-3.5 text-[#7AB3BA]" aria-hidden="true" />
                  {data.nightShift.owls.length} Owls
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#3FA88C]" aria-hidden="true" />
                  Mixed Flocks
                </span>
                <span className="inline-flex items-center gap-1">
                  <Compass className="h-3.5 w-3.5 text-[#C78D3E]" aria-hidden="true" />
                  Nisqually Reach
                </span>
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-[#7AB3BA]" aria-hidden="true" />
                  {overview.totalSpecies} Species
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Shared Native <dialog> Species Field Card Modal */}
      <SpeciesDialog
        species={selectedSpecies}
        onClose={() => setSelectedSpeciesName(null)}
      />
    </div>
  );
}
