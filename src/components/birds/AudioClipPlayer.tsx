"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";
import type { AudioClip } from "@/types/birds";

interface AudioClipPlayerProps {
  clip: AudioClip;
  speciesName: string;
  variant?: "light" | "dark";
  compact?: boolean;
}

type BoostMode = "boost" | "max" | "raw";

interface MasteringChain {
  ctx: AudioContext;
  hpf: BiquadFilterNode;
  preGain: GainNode;
  compressor: DynamicsCompressorNode;
  makeupGain: GainNode;
  limiter: DynamicsCompressorNode;
}

let sharedAudioCtx: AudioContext | null = null;
let activeAudioElement: HTMLAudioElement | null = null;
const connectedChains = new WeakMap<HTMLAudioElement, MasteringChain>();

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function applyBoostSettings(chain: MasteringChain, mode: BoostMode) {
  const now = chain.ctx.currentTime;
  if (mode === "raw") {
    // Transparent bypass: keep subtle 20 Hz DC cut & brickwall safety only
    chain.hpf.frequency.setTargetAtTime(20, now, 0.02);
    chain.preGain.gain.setTargetAtTime(1.0, now, 0.02);
    chain.compressor.threshold.setTargetAtTime(0, now, 0.02);
    chain.compressor.ratio.setTargetAtTime(1, now, 0.02);
    chain.makeupGain.gain.setTargetAtTime(1.0, now, 0.02);
    return;
  }

  if (mode === "max") {
    // High-gain mode (+28 dB effective lift) for very distant owls/geese
    chain.hpf.frequency.setTargetAtTime(120, now, 0.02);
    chain.preGain.gain.setTargetAtTime(9.0, now, 0.02); // ~+19 dB
    chain.compressor.threshold.setTargetAtTime(-26, now, 0.02);
    chain.compressor.knee.setTargetAtTime(12, now, 0.02);
    chain.compressor.ratio.setTargetAtTime(8, now, 0.02);
    chain.makeupGain.gain.setTargetAtTime(2.8, now, 0.02); // ~+9 dB
    return;
  }

  // Default "boost" mode (~+21 dB quiet-call lift, leveled & brickwall-limited)
  chain.hpf.frequency.setTargetAtTime(100, now, 0.02);
  chain.preGain.gain.setTargetAtTime(5.0, now, 0.02); // ~+14 dB
  chain.compressor.threshold.setTargetAtTime(-22, now, 0.02);
  chain.compressor.knee.setTargetAtTime(14, now, 0.02);
  chain.compressor.ratio.setTargetAtTime(6, now, 0.02);
  chain.makeupGain.gain.setTargetAtTime(2.2, now, 0.02); // ~+6.8 dB
}

function ensureMasteringChain(audio: HTMLAudioElement, mode: BoostMode): MasteringChain | null {
  const existing = connectedChains.get(audio);
  if (existing) {
    applyBoostSettings(existing, mode);
    return existing;
  }

  const ctx = getAudioContext();
  if (!ctx) return null;

  try {
    const source = ctx.createMediaElementSource(audio);

    // 1. High-pass filter strips low wind/traffic rumble (<100 Hz) so it doesn't pump the compressor
    // while preserving Great Horned Owl & Mourning Dove fundamentals (~220-350 Hz).
    const hpf = ctx.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = 100;
    hpf.Q.value = 0.707;

    // 2. Input pre-gain lifts quiet distant calls into the compressor sweet spot
    const preGain = ctx.createGain();
    preGain.gain.value = 5.0;

    // 3. Leveling compressor evens out quiet vs nearby calls
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 14;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    // 4. Makeup gain brings leveled calls up to clear browser volume
    const makeupGain = ctx.createGain();
    makeupGain.gain.value = 2.2;

    // 5. Fast brickwall safety limiter prevents any sudden loud crow/hawk peak from clipping
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.06;

    source
      .connect(hpf)
      .connect(preGain)
      .connect(compressor)
      .connect(makeupGain)
      .connect(limiter)
      .connect(ctx.destination);

    const chain: MasteringChain = { ctx, hpf, preGain, compressor, makeupGain, limiter };
    applyBoostSettings(chain, mode);
    connectedChains.set(audio, chain);
    return chain;
  } catch {
    return null;
  }
}

const NEXT_MODE: Record<BoostMode, BoostMode> = {
  boost: "max",
  max: "raw",
  raw: "boost",
};

const MODE_LABEL: Record<BoostMode, string> = {
  boost: "Boost",
  max: "Max",
  raw: "Raw",
};

export function AudioClipPlayer({
  clip,
  speciesName,
  variant = "light",
  compact = false,
}: AudioClipPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(9);
  const [boostMode, setBoostMode] = useState<BoostMode>("boost");

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
        if (activeAudioElement === audio) {
          activeAudioElement = null;
        }
      }
    };
  }, []);

  const cycleBoostMode = () => {
    const next = NEXT_MODE[boostMode];
    setBoostMode(next);
    const audio = audioRef.current;
    if (audio) {
      const chain = connectedChains.get(audio);
      if (chain) {
        applyBoostSettings(chain, next);
      }
    }
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setHasError(false);

    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (activeAudioElement && activeAudioElement !== audio) {
      activeAudioElement.pause();
    }
    activeAudioElement = audio;

    // Attach Web Audio gain + compressor + limiter chain & resume AudioContext on user gesture
    const chain = ensureMasteringChain(audio, boostMode);
    if (chain && chain.ctx.state === "suspended") {
      try {
        await chain.ctx.resume();
      } catch {
        // Ignore resume failure and fall back to default playback
      }
    }

    try {
      if (audio.currentTime === 0 && clip.startTime != null && clip.startTime > 0.75) {
        audio.currentTime = Math.max(0, clip.startTime - 0.5);
      }
      await audio.play();
      setIsPlaying(true);
    } catch {
      setHasError(true);
      setIsPlaying(false);
    }
  };

  const windowLabel =
    clip.startTime != null && clip.endTime != null
      ? `${clip.startTime.toFixed(1)}–${clip.endTime.toFixed(1)}s`
      : "9s clip";

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const isDark = variant === "dark";

  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 ${
        isDark
          ? "border-[#7AB3BA]/30 bg-[#0F2B38]/80 text-[#EFF5F4]"
          : "border-[#C8DCDD] bg-[#F1F6F5] text-[#0A222E]"
      }`}
    >
      <audio
        ref={audioRef}
        src={clip.url}
        crossOrigin="anonymous"
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onError={() => {
          setHasError(true);
          setIsPlaying(false);
        }}
      />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={
          isPlaying
            ? `Pause ${speciesName} Nisqually Reach recording`
            : `Play ${speciesName} Nisqually Reach recording`
        }
        className={`birds-touch-target inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
          isDark
            ? "bg-[#C78D3E] text-[#07161E] hover:bg-[#d9a254]"
            : "bg-[#0F3545] text-[#EFF5F4] hover:bg-[#174B60]"
        }`}
      >
        {isPlaying ? (
          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Play className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1.5 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium">
            <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
            {!compact && <span className="truncate">Hear Reach call</span>}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="birds-mono text-[10.5px] opacity-75">
              {hasError ? "Open clip ↗" : windowLabel}
            </span>
            <button
              type="button"
              onClick={cycleBoostMode}
              title="Cycle audio gain: Boost (+21 dB compressed & limited), Max (+28 dB), or Raw original"
              aria-label={`Audio gain mode for ${speciesName}: ${MODE_LABEL[boostMode]}. Click to switch.`}
              className={`birds-mono min-h-6 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                boostMode === "raw"
                  ? isDark
                    ? "bg-white/10 text-[#A9C9CC] hover:bg-white/20"
                    : "bg-[#E2ECEE] text-[#45606C] hover:bg-[#D2E2E4]"
                  : boostMode === "max"
                    ? "bg-[#D4664A] text-white hover:bg-[#bf5539]"
                    : isDark
                      ? "bg-[#3FA88C]/25 text-[#8CE0C7] hover:bg-[#3FA88C]/35"
                      : "bg-[#DDF0EE] text-[#0F3545] hover:bg-[#c8e4e0]"
              }`}
            >
              {MODE_LABEL[boostMode]}
            </button>
          </div>
        </div>
        <div
          className={`mt-1 h-1.5 w-full overflow-hidden rounded-full ${
            isDark ? "bg-white/15" : "bg-[#D0E0E2]"
          }`}
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full ${isDark ? "bg-[#C78D3E]" : "bg-[#D4664A]"}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        {hasError && (
          <a
            href={clip.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-[11px] underline opacity-85"
          >
            Browser could not decode FLAC inline — open raw clip
          </a>
        )}
      </div>
    </div>
  );
}
