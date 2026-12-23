"use client";

import { useEffect, useId, useRef } from "react";
import { Calendar, Clock, ExternalLink, Headphones, ShieldCheck, X } from "lucide-react";
import type { SpeciesRecord } from "@/types/birds";
import { AudioClipPlayer } from "./AudioClipPlayer";

interface SpeciesDialogProps {
  species: SpeciesRecord | null;
  onClose: () => void;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatHour(h: number): string {
  if (h === 0) return "12 AM";
  if (h === 12) return "12 PM";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

function formatDateShort(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function formatTimestampNice(iso?: string): string {
  if (!iso) return "Recording";
  const datePart = iso.slice(0, 10);
  const timePart = iso.split("T")[1]?.slice(0, 5) ?? "";
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  if (!y || !m || !d) return iso;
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

export function SpeciesDialog({ species, onClose }: SpeciesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (species) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [species]);

  // Safari fallback for closedby="any" light-dismiss (per Modern Web Guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handleDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handleDown);
    dialog.addEventListener("pointerup", handleUp);
    return () => {
      dialog.removeEventListener("pointerdown", handleDown);
      dialog.removeEventListener("pointerup", handleUp);
    };
  }, []);

  const maxMonth = species ? Math.max(...species.monthly, 1) : 1;
  const maxHour = species ? Math.max(...species.hourly, 1) : 1;
  const clips = species
    ? species.topClips?.length
      ? species.topClips
      : species.bestClip
        ? [species.bestClip]
        : []
    : [];

  return (
    <dialog
      ref={dialogRef}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      {...({ closedby: "any" } as any)}
      aria-labelledby={titleId}
      className="birds-modal w-full"
      onClose={() => {
        const dialog = dialogRef.current;
        if (dialog) dialog.returnValue = "";
        onClose();
      }}
    >
      {species && (
        <div
          className="max-h-[88dvh] overflow-y-auto rounded-2xl border border-[#C8DCDD] text-[#0A222E] shadow-2xl"
          style={{ backgroundColor: "#F1F6F5" }}
        >
          {/* Header hero */}
          <div className="relative flex flex-col gap-5 bg-[#0A1D26] p-6 text-[#F1F6F5] sm:flex-row sm:items-end">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={`Close ${species.name} details`}
              autoFocus
              className="birds-touch-target absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="h-36 w-36 shrink-0 overflow-hidden rounded-xl border border-[#2C5A68]/70 bg-[#07161E] shadow-lg sm:h-40 sm:w-40">
              {species.imageUrl ? (
                <img
                  src={species.imageUrl}
                  alt={species.name}
                  width={160}
                  height={160}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-white/60">
                  No photo
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 pr-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#E8C178]">
                <span>{species.guild}</span>
                {species.verificationStatus === "confirmed" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#3FA88C]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#8CE0C6]">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Verified by Ear
                  </span>
                )}
                {species.verificationStatus === "uncertain" && (
                  <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                    Unconfirmed
                  </span>
                )}
                {species.verificationStatus === "pending" && (
                  <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                    Pending Ear Check
                  </span>
                )}
              </div>

              <h1 id={titleId} className="birds-display mt-1 text-3xl font-semibold leading-tight text-white sm:text-4xl">
                {species.name}
              </h1>
              <p className="birds-editorial mt-0.5 text-base italic text-[#97B4BA]">{species.sci}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                {species.ebirdUrl && (
                  <a
                    href={species.ebirdUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#D4664A] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#b84f36]"
                  >
                    View on eBird
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {species.mlAudioUrl && (
                  <a
                    href={species.mlAudioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#3B6D7C] bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    <Headphones className="h-3 w-3" aria-hidden="true" />
                    eBird / Macaulay Audio
                  </a>
                )}
                {species.bwUrl && (
                  <a
                    href={species.bwUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-medium text-[#D5E6E8] transition-colors hover:bg-white/10"
                  >
                    BirdWeather
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="space-y-6 bg-[#F1F6F5] p-6 pb-8">
            {species.aiWarning && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <strong>Data Hygiene Note:</strong> {species.aiWarning}
              </div>
            )}

            {/* Key stats row */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#C8DCDD] bg-white p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#45606C]">
                  Total Calls
                </div>
                <div className="birds-mono mt-1 text-xl font-semibold text-[#0A222E]">
                  {species.detections.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-[#C8DCDD] bg-white p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#45606C]">
                  Days Heard
                </div>
                <div className="birds-mono mt-1 text-xl font-semibold text-[#0A222E]">
                  {species.days} <span className="text-xs font-normal text-[#55707C]">/ 359</span>
                </div>
              </div>
              <div className="rounded-xl border border-[#C8DCDD] bg-white p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#45606C]">
                  Max AI Conf
                </div>
                <div className="birds-mono mt-1 text-xl font-semibold text-[#0A222E]">
                  {Math.round(species.maxConf * 100)}%
                </div>
              </div>
              <div className="rounded-xl border border-[#C8DCDD] bg-white p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#45606C]">
                  Peak Hour
                </div>
                <div className="birds-mono mt-1 text-xl font-semibold text-[#0A222E]">
                  {formatHour(species.peakHour)}
                </div>
              </div>
            </div>

            {species.wikiSummary && (
              <p className="birds-editorial text-sm leading-relaxed text-[#36525E]">
                {species.wikiSummary}
              </p>
            )}

            {/* Inline Nisqually Reach recordings (up to 3 highest-confidence) */}
            {clips.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-[#45606C]">
                  <span className="font-semibold uppercase tracking-wider">
                    {clips.length > 1
                      ? "Highest-Confidence Reach Recordings"
                      : "Highest-Confidence Reach Recording"}
                  </span>
                  {clips.length > 1 && (
                    <span className="birds-mono text-[11px] text-[#55707C]">
                      Top {clips.length} samples
                    </span>
                  )}
                </div>
                <div className="space-y-2.5">
                  {clips.map((clip, idx) => (
                    <div
                      key={`${species.name}-${clip.url}-${clip.startTime ?? "na"}-${idx}`}
                      className="rounded-xl border border-[#DCE8E8] bg-white p-2.5"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px]">
                        <span className="birds-mono font-semibold text-[#0A222E]">
                          Clip {idx + 1} · {formatTimestampNice(clip.timestamp)}
                        </span>
                        {clip.confidence != null && (
                          <span className="birds-mono rounded-full bg-[#F1F6F5] px-2 py-0.5 text-[10.5px] font-semibold text-[#45606C] ring-1 ring-[#C8DCDD]">
                            {Math.round(clip.confidence * 100)}% AI conf
                          </span>
                        )}
                      </div>
                      <AudioClipPlayer
                        clip={clip}
                        speciesName={`${species.name} clip ${idx + 1}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mini charts: Monthly + Hourly */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#C8DCDD] bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0A222E]">
                    <Calendar className="h-3.5 w-3.5 text-[#D4664A]" aria-hidden="true" />
                    Monthly Presence
                  </span>
                  <span className="birds-mono text-[11px] text-[#55707C]">
                    {formatDateShort(species.firstDate)} → {formatDateShort(species.lastDate)}
                  </span>
                </div>
                <div className="flex h-24 items-end gap-1" role="img" aria-label={`Monthly detections for ${species.name}`}>
                  {species.monthly.map((val, idx) => {
                    const pct = val > 0 ? Math.max(6, (val / maxMonth) * 100) : 0;
                    return (
                      <div key={MONTHS[idx]} className="flex flex-1 flex-col items-center gap-1">
                        <div className="flex h-20 w-full items-end">
                          <div
                            className="w-full rounded-t bg-[#2A8C78]"
                            style={{ height: `${pct}%`, opacity: val > 0 ? 0.92 : 0.1 }}
                            title={`${MONTHS[idx]}: ${val.toLocaleString()} detections`}
                          />
                        </div>
                        <span className="birds-mono text-[9px] text-[#55707C]">
                          {MONTHS[idx][0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#C8DCDD] bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0A222E]">
                    <Clock className="h-3.5 w-3.5 text-[#D4664A]" aria-hidden="true" />
                    24-Hour Rhythm
                  </span>
                  <span className="birds-mono text-[11px] text-[#55707C]">
                    {species.nightPct}% night
                  </span>
                </div>
                <div className="flex h-24 items-end gap-[2px]" role="img" aria-label={`Hourly detections for ${species.name}`}>
                  {species.hourly.map((val, hr) => {
                    const pct = val > 0 ? Math.max(6, (val / maxHour) * 100) : 0;
                    const isNight = hr < 6 || hr >= 20;
                    return (
                      <div key={hr} className="flex flex-1 flex-col items-center gap-1">
                        <div className="flex h-20 w-full items-end">
                          <div
                            className={`w-full rounded-t ${isNight ? "bg-[#0F3545]" : "bg-[#D4664A]"}`}
                            style={{ height: `${pct}%`, opacity: val > 0 ? 0.92 : 0.1 }}
                            title={`${formatHour(hr)}: ${val.toLocaleString()} detections`}
                          />
                        </div>
                        <span className="birds-mono text-[8px] text-[#55707C]">
                          {hr % 6 === 0 ? hr : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {species.imageCredit && (
              <p className="text-[11px] text-[#55707C]">
                Photo credit: {species.imageCredit}
                {species.imageLicense ? ` (${species.imageLicense})` : ""}
              </p>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
