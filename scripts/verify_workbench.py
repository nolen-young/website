#!/usr/bin/env python3
"""Local interactive Rare Bird Listening & Verification Workbench.

Serves a standalone web app at http://127.0.0.1:3457/ where every PUC-20014
recording plays through a boosted Web Audio mastering chain (high-pass filter,
pre-gain, leveling compressor, makeup gain, and brickwall safety limiter) right
beside eBird & Macaulay Library reference links. Verdicts and notes auto-save
atomically to data/puc-20014/rare_verification.json.

Usage:
    python3 scripts/verify_workbench.py --port 3457
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import tempfile
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
VERIFICATION_PATH = ROOT / "data/puc-20014/rare_verification.json"
SPECIES_META_PATH = ROOT / "data/puc-20014/species_metadata.json"

ALLOWED_STATUSES = {"pending", "confirmed", "rejected", "uncertain"}
_FILE_LOCK = threading.Lock()

HTML_PAGE = r"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Rare Bird Listening Workbench | PUC-20014</title>
  <style>
    :root {
      --bg: #FDFBF7;
      --surface: #FFFFFF;
      --surface-soft: #F5F0E9;
      --ink: #2E3834;
      --ink-strong: #1B3B2B;
      --ink-muted: #5A6B63;
      --forest: #142B20;
      --forest-mid: #2D5842;
      --forest-soft: #EBF2ED;
      --coral: #C87A68;
      --coral-dark: #A25545;
      --amber: #E2B96F;
      --amber-soft: #FEF4DF;
      --amber-ink: #7A4B00;
      --border: #E2D9CE;
      --border-strong: #CFC3B4;
      --confirm-bg: #E6F4EC;
      --confirm-ink: #165B38;
      --confirm-border: #86C5A2;
      --reject-bg: #FCECE9;
      --reject-ink: #992B1D;
      --reject-border: #E4A298;
      --uncertain-bg: #FEF4DF;
      --uncertain-ink: #7C5200;
      --uncertain-border: #E3BE73;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      --serif: Georgia, "Iowan Old Style", "Palatino Linotype", serif;
      --sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--sans);
      line-height: 1.45;
      -webkit-font-smoothing: antialiased;
    }

    /* Header */
    .hero {
      background: var(--forest);
      color: #FDFBF7;
      padding: 1.6rem 1.25rem 1.35rem;
      border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .hero-inner {
      max-width: 1120px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 1rem;
    }
    .eyebrow {
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--amber);
      font-weight: 600;
    }
    h1 {
      margin: 0.25rem 0 0.35rem;
      font-family: var(--serif);
      font-size: clamp(1.65rem, 3.2vw, 2.35rem);
      font-weight: 600;
      line-height: 1.12;
      color: #FFFFFF;
    }
    .hero-sub {
      margin: 0;
      max-width: 68ch;
      font-size: 0.92rem;
      color: rgba(253,251,247,0.8);
    }
    .hero-links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .hero-link {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.45rem 0.85rem;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.22);
      background: rgba(255,255,255,0.08);
      color: #FDFBF7;
      font-size: 0.8rem;
      font-weight: 600;
      text-decoration: none;
    }
    .hero-link:hover { background: rgba(255,255,255,0.16); }

    /* Sticky control toolbar */
    .toolbar-wrap {
      position: sticky;
      top: 0;
      z-index: 40;
      background: rgba(253,251,247,0.96);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--border);
      box-shadow: 0 2px 10px rgba(20,43,32,0.06);
    }
    .toolbar {
      max-width: 1120px;
      margin: 0 auto;
      padding: 0.7rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }
    .toolbar-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.6rem;
    }
    .tally {
      font-family: var(--mono);
      font-size: 0.78rem;
      color: var(--ink-strong);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.55rem;
    }
    .tally strong { font-weight: 700; }
    .dot-sep { color: var(--border-strong); }
    .pill-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.3rem;
    }
    .group-label {
      font-family: var(--mono);
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--ink-muted);
      margin-right: 0.2rem;
      font-weight: 600;
    }
    button.pill {
      appearance: none;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--ink);
      font-family: var(--sans);
      font-size: 0.76rem;
      font-weight: 600;
      padding: 0.32rem 0.68rem;
      border-radius: 999px;
      cursor: pointer;
      transition: background 0.14s, color 0.14s, border-color 0.14s;
    }
    button.pill:hover {
      border-color: var(--ink-strong);
      background: var(--forest-soft);
    }
    button.pill.active {
      background: var(--ink-strong);
      border-color: var(--ink-strong);
      color: #FFFFFF;
    }
    button.pill.gain-ultra.active {
      background: var(--coral-dark);
      border-color: var(--coral-dark);
    }
    button.pill.gain-max.active {
      background: var(--coral);
      border-color: var(--coral);
    }
    button.pill.gain-raw.active {
      background: #617069;
      border-color: #617069;
    }
    button.pill.wind-on {
      background: #2C5E7A;
      border-color: #2C5E7A;
      color: #FFFFFF;
    }
    button.copy-btn {
      appearance: none;
      border: 1px solid var(--coral);
      background: var(--coral);
      color: #FFFFFF;
      font-size: 0.76rem;
      font-weight: 700;
      padding: 0.35rem 0.85rem;
      border-radius: 999px;
      cursor: pointer;
    }
    button.copy-btn:hover { background: var(--coral-dark); border-color: var(--coral-dark); }
    button.copy-btn.copied { background: var(--confirm-ink); border-color: var(--confirm-ink); }

    /* Main list */
    main {
      max-width: 1120px;
      margin: 0 auto;
      padding: 1.25rem 1.25rem 3.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }

    .dsp-hint {
      font-size: 0.78rem;
      color: var(--ink-muted);
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 0.55rem 0.85rem;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .dsp-hint code {
      font-family: var(--mono);
      font-size: 0.74rem;
      color: var(--ink-strong);
      background: rgba(255,255,255,0.65);
      padding: 0.08rem 0.35rem;
      border-radius: 4px;
    }

    /* Species card */
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 1px 4px rgba(20,43,32,0.04);
      transition: border-color 0.15s;
    }
    .card.status-confirmed { border-color: var(--confirm-border); }
    .card.status-rejected { border-color: var(--reject-border); }
    .card.status-uncertain { border-color: var(--uncertain-border); }

    .card-head {
      display: grid;
      grid-template-columns: 116px 1fr;
      gap: 1rem;
      padding: 1rem 1.15rem;
      background: linear-gradient(180deg, #FAF7F2 0%, #FFFFFF 100%);
      border-bottom: 1px solid #EFEAE2;
    }
    @media (max-width: 600px) {
      .card-head { grid-template-columns: 82px 1fr; gap: 0.75rem; }
    }
    .thumb-wrap {
      width: 116px;
      height: 92px;
      border-radius: 11px;
      overflow: hidden;
      background: var(--forest);
      border: 1px solid var(--border);
    }
    @media (max-width: 600px) {
      .thumb-wrap { width: 82px; height: 72px; }
    }
    .thumb-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: 50% 22%;
      display: block;
    }
    .card-title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.45rem;
    }
    .card-title-left {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.45rem;
    }
    .num-badge {
      font-family: var(--mono);
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--coral-dark);
    }
    .card h2 {
      margin: 0;
      font-family: var(--serif);
      font-size: 1.45rem;
      font-weight: 600;
      color: var(--ink-strong);
      line-height: 1.15;
    }
    .sci {
      font-family: var(--serif);
      font-style: italic;
      font-size: 0.92rem;
      color: var(--ink-muted);
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      align-items: center;
    }
    .cat-pill {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      background: var(--surface-soft);
      color: var(--ink-strong);
      border: 1px solid var(--border);
    }
    .status-pill {
      font-family: var(--mono);
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: #F4EFEA;
      color: var(--ink-muted);
    }
    .status-pill.confirmed {
      background: var(--confirm-bg);
      color: var(--confirm-ink);
      border-color: var(--confirm-border);
    }
    .status-pill.rejected {
      background: var(--reject-bg);
      color: var(--reject-ink);
      border-color: var(--reject-border);
    }
    .status-pill.uncertain {
      background: var(--uncertain-bg);
      color: var(--uncertain-ink);
      border-color: var(--uncertain-border);
    }

    .stats-strip {
      margin-top: 0.45rem;
      font-family: var(--mono);
      font-size: 0.74rem;
      color: var(--ink-muted);
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem 0.95rem;
    }
    .stats-strip strong { color: var(--ink-strong); }

    .ref-links {
      margin-top: 0.6rem;
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
    }
    .ref-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.74rem;
      font-weight: 600;
      padding: 0.28rem 0.68rem;
      border-radius: 999px;
      text-decoration: none;
      border: 1px solid var(--border-strong);
      color: var(--ink-strong);
      background: var(--surface);
    }
    .ref-btn:hover { background: var(--forest-soft); border-color: var(--ink-strong); }
    .ref-btn.primary {
      background: var(--ink-strong);
      border-color: var(--ink-strong);
      color: #FFFFFF;
    }
    .ref-btn.primary:hover { background: var(--forest-mid); }

    /* Card body */
    .card-body {
      padding: 0.95rem 1.15rem 1.05rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .guidance-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 0.65rem;
    }
    .guidance-box {
      background: #FAF8F4;
      border: 1px solid #ECE5DC;
      border-radius: 10px;
      padding: 0.6rem 0.8rem;
      font-size: 0.82rem;
    }
    .guidance-box strong {
      display: block;
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--coral-dark);
      margin-bottom: 0.15rem;
    }

    /* Recording player rows */
    .clips-section-title {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: var(--ink-muted);
      margin-bottom: 0.35rem;
    }
    .clips-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .clip-row {
      display: grid;
      grid-template-columns: 38px 1fr auto;
      gap: 0.75rem;
      align-items: center;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 0.55rem 0.75rem;
    }
    .clip-row.playing {
      border-color: var(--forest-mid);
      background: #F4F9F5;
    }
    @media (max-width: 680px) {
      .clip-row { grid-template-columns: 38px 1fr; }
      .clip-actions { grid-column: 1 / -1; justify-content: flex-start; }
    }
    .play-btn {
      width: 38px;
      height: 38px;
      border-radius: 999px;
      border: 0;
      background: var(--ink-strong);
      color: #FFFFFF;
      font-size: 0.9rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .play-btn:hover { background: var(--forest-mid); }
    .clip-row.playing .play-btn { background: var(--coral-dark); }

    .clip-main { min-width: 0; }
    .clip-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.35rem 0.75rem;
      font-size: 0.76rem;
      margin-bottom: 0.35rem;
    }
    .clip-ts {
      font-family: var(--mono);
      font-weight: 600;
      color: var(--ink-strong);
    }
    .clip-conf {
      font-family: var(--mono);
      font-size: 0.72rem;
      color: var(--ink-muted);
    }
    .clip-species-tag {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      background: var(--amber-soft);
      color: var(--amber-ink);
      margin-right: 0.4rem;
    }

    /* Interactive scrub bar with amber detection bracket */
    .scrub-track {
      position: relative;
      height: 16px;
      background: #E6DFD6;
      border-radius: 999px;
      cursor: pointer;
      overflow: hidden;
      user-select: none;
    }
    .scrub-window {
      position: absolute;
      top: 0;
      bottom: 0;
      background: rgba(226, 185, 111, 0.55);
      border-left: 2px solid #B57B13;
      border-right: 2px solid #B57B13;
      pointer-events: none;
    }
    .scrub-fill {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 0%;
      background: rgba(27, 59, 43, 0.38);
      pointer-events: none;
    }
    .scrub-head {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0%;
      width: 3px;
      background: var(--ink-strong);
      border-radius: 2px;
      transform: translateX(-50%);
      pointer-events: none;
    }
    .clip-time-row {
      margin-top: 0.22rem;
      display: flex;
      justify-content: space-between;
      font-family: var(--mono);
      font-size: 0.67rem;
      color: var(--ink-muted);
    }
    .window-note { color: var(--amber-ink); font-weight: 600; }

    .clip-actions {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      justify-content: flex-end;
    }
    .loop-btn {
      appearance: none;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--ink-strong);
      font-family: var(--mono);
      font-size: 0.7rem;
      font-weight: 600;
      padding: 0.32rem 0.6rem;
      border-radius: 8px;
      cursor: pointer;
      white-space: nowrap;
    }
    .loop-btn:hover { background: var(--amber-soft); border-color: #C7922E; }
    .loop-btn.active {
      background: #B57B13;
      border-color: #B57B13;
      color: #FFFFFF;
    }
    .raw-link {
      font-family: var(--mono);
      font-size: 0.68rem;
      color: var(--ink-muted);
      text-decoration: none;
      padding: 0.3rem 0.45rem;
      border-radius: 6px;
    }
    .raw-link:hover { text-decoration: underline; color: var(--ink-strong); }
    .clip-err {
      margin-top: 0.25rem;
      font-size: 0.72rem;
      color: var(--reject-ink);
      display: none;
    }

    /* Verdict bar */
    .verdict-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      padding-top: 0.75rem;
      border-top: 1px solid #EFEAE2;
    }
    .verdict-btns {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
    }
    .v-btn {
      appearance: none;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--ink);
      font-size: 0.76rem;
      font-weight: 700;
      padding: 0.38rem 0.72rem;
      border-radius: 8px;
      cursor: pointer;
    }
    .v-btn:hover { background: var(--surface-soft); }
    .v-btn.confirmed.active {
      background: var(--confirm-ink);
      border-color: var(--confirm-ink);
      color: #FFFFFF;
    }
    .v-btn.rejected.active {
      background: var(--reject-ink);
      border-color: var(--reject-ink);
      color: #FFFFFF;
    }
    .v-btn.uncertain.active {
      background: #A96B00;
      border-color: #A96B00;
      color: #FFFFFF;
    }
    .v-btn.reset {
      font-weight: 600;
      color: var(--ink-muted);
      border-color: var(--border);
    }
    .notes-input {
      flex: 1 1 240px;
      min-height: 36px;
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 0.38rem 0.65rem;
      font-family: var(--sans);
      font-size: 0.82rem;
      color: var(--ink-strong);
      background: #FDFBF7;
    }
    .notes-input:focus {
      outline: 2px solid var(--coral);
      outline-offset: 1px;
      background: #FFFFFF;
    }
    .save-status {
      font-family: var(--mono);
      font-size: 0.7rem;
      color: var(--confirm-ink);
      min-width: 78px;
      text-align: right;
    }
    .save-status.error { color: var(--reject-ink); }

    /* Empty state */
    .empty-state {
      text-align: center;
      padding: 2.5rem 1rem;
      background: var(--surface);
      border: 1px dashed var(--border-strong);
      border-radius: 14px;
      color: var(--ink-muted);
      font-size: 0.92rem;
    }

    /* Co-occurrence audit card */
    .audit-card {
      background: #F6F8F6;
      border: 1px solid #C8D6CD;
      border-radius: 16px;
      padding: 1.15rem;
    }
    .audit-card h2 {
      margin: 0.15rem 0 0.25rem;
      font-family: var(--serif);
      font-size: 1.4rem;
      color: var(--ink-strong);
    }
    .audit-window {
      margin-top: 0.85rem;
      padding: 0.75rem;
      background: #FFFFFF;
      border: 1px solid #D9E2DC;
      border-radius: 12px;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .audit-window-title {
      font-family: var(--mono);
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--ink-strong);
    }
    :where(a, button, input):focus-visible {
      outline: 2px solid var(--coral);
      outline-offset: 2px;
    }
  </style>
</head>
<body>
  <header class="hero">
    <div class="hero-inner">
      <div>
        <div class="eyebrow">PUC-20014 · Local Audio Verification Workbench</div>
        <h1>Rare Bird Listening &amp; Verification</h1>
        <p class="hero-sub">
          Every recording plays through a live Web Audio mastering chain (high-pass wind filter, gain, leveling compressor, and brickwall limiter) so distant calls pop right out. Compare against eBird / Macaulay Library and click a verdict — everything auto-saves to <code>rare_verification.json</code>.
        </p>
      </div>
      <div class="hero-links">
        <a class="hero-link" href="http://localhost:3456/birds.html" target="_blank" rel="noopener noreferrer">Open /birds Preview ↗</a>
      </div>
    </div>
  </header>

  <div class="toolbar-wrap">
    <div class="toolbar">
      <div class="toolbar-row">
        <div id="tally" class="tally">Loading manifest…</div>
        <button type="button" id="copyBtn" class="copy-btn">Copy Summary for Chat</button>
      </div>

      <div class="toolbar-row">
        <div class="pill-group" role="group" aria-label="Filter candidates by verdict status">
          <span class="group-label">Filter:</span>
          <button type="button" class="pill active" data-filter="all">All</button>
          <button type="button" class="pill" data-filter="pending">Pending</button>
          <button type="button" class="pill" data-filter="confirmed">Confirmed</button>
          <button type="button" class="pill" data-filter="rejected">Rejected</button>
          <button type="button" class="pill" data-filter="uncertain">Uncertain</button>
        </div>

        <div class="pill-group" role="group" aria-label="Global audio gain preset">
          <span class="group-label">Gain:</span>
          <button type="button" class="pill active" data-gain="boost" title="~+21 dB quiet lift, 6:1 compressor, -1.5 dBFS brickwall limiter">Boost (+21 dB)</button>
          <button type="button" class="pill gain-max" data-gain="max" title="~+28 dB lift, 8:1 compressor, -1.5 dBFS brickwall limiter">Max (+28 dB)</button>
          <button type="button" class="pill gain-ultra" data-gain="ultra" title="~+35 dB extreme lift, 10:1 compressor, -1.5 dBFS limiter for whisper-quiet distant calls">Ultra (+35 dB)</button>
          <button type="button" class="pill gain-raw" data-gain="raw" title="Transparent bypass (unity gain + safety limiter only)">Raw (0 dB)</button>
          <button type="button" class="pill" id="windCutBtn" aria-pressed="false" title="Cuts low rumble below 300 Hz (great for songbirds, waxwings, finches, bluebirds). Keep OFF for owls, cranes, herons, or doves.">Wind Cut (300 Hz)</button>
        </div>
      </div>
    </div>
  </div>

  <main>
    <div class="dsp-hint">
      <span><strong>Active Signal Chain:</strong> <code id="chainReadout">HPF 100 Hz → Pre +14 dB → Comp 6:1 (-22 dB) → Makeup +6.8 dB → Limiter -1.5 dBFS</code></span>
      <span>Tip: Switch gain live while a clip is looping. Keep <strong>Wind Cut OFF</strong> for owls &amp; cranes.</span>
    </div>

    <div id="cards" style="display:flex;flex-direction:column;gap:1.15rem;"></div>
    <div id="cooccurrenceMount"></div>
  </main>

  <script>
  (function() {
    "use strict";

    // ---------------- Web Audio DSP Engine ----------------
    const PRESETS = {
      boost: { label: "Boost (+21 dB)", hpf: 100, pre: 5.0,  preDb: "+14 dB", thresh: -22, knee: 14, ratio: 6,  makeup: 2.2, makeupDb: "+6.8 dB" },
      max:   { label: "Max (+28 dB)",   hpf: 120, pre: 9.0,  preDb: "+19 dB", thresh: -26, knee: 12, ratio: 8,  makeup: 2.8, makeupDb: "+8.9 dB" },
      ultra: { label: "Ultra (+35 dB)", hpf: 160, pre: 16.0, preDb: "+24 dB", thresh: -30, knee: 10, ratio: 10, makeup: 3.5, makeupDb: "+10.9 dB" },
      raw:   { label: "Raw (0 dB)",     hpf: 20,  pre: 1.0,  preDb: "0 dB",   thresh: 0,   knee: 0,  ratio: 1,  makeup: 1.0, makeupDb: "0 dB" }
    };

    let currentGain = "boost";
    let windCutOn = false;
    let currentFilter = "all";
    let manifestData = null;

    let audioCtx = null;
    const chains = new WeakMap();
    const allChains = new Set();
    let activeAudio = null;
    let activeRow = null;

    function getAudioCtx() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      return audioCtx;
    }

    function applyPreset(chain) {
      const p = PRESETS[currentGain];
      const now = chain.ctx.currentTime;
      const hpfFreq = windCutOn ? Math.max(p.hpf, 300) : p.hpf;
      chain.hpf.frequency.setTargetAtTime(hpfFreq, now, 0.02);
      chain.preGain.gain.setTargetAtTime(p.pre, now, 0.02);
      chain.compressor.threshold.setTargetAtTime(p.thresh, now, 0.02);
      chain.compressor.knee.setTargetAtTime(p.knee, now, 0.02);
      chain.compressor.ratio.setTargetAtTime(p.ratio, now, 0.02);
      chain.makeupGain.gain.setTargetAtTime(p.makeup, now, 0.02);
    }

    function updateChainReadout() {
      const p = PRESETS[currentGain];
      const hpfFreq = windCutOn ? Math.max(p.hpf, 300) : p.hpf;
      const el = document.getElementById("chainReadout");
      if (!el) return;
      if (currentGain === "raw" && !windCutOn) {
        el.textContent = "HPF 20 Hz → Unity 0 dB → Bypass Comp → Limiter -1.5 dBFS";
      } else {
        el.textContent = `HPF ${hpfFreq} Hz → Pre ${p.preDb} → Comp ${p.ratio}:1 (${p.thresh} dB) → Makeup ${p.makeupDb} → Limiter -1.5 dBFS`;
      }
    }

    function ensureChain(audio) {
      if (chains.has(audio)) {
        const existing = chains.get(audio);
        applyPreset(existing);
        return existing;
      }
      const ctx = getAudioCtx();
      if (!ctx) return null;
      try {
        const source = ctx.createMediaElementSource(audio);
        const hpf = ctx.createBiquadFilter();
        hpf.type = "highpass";
        hpf.Q.value = 0.707;

        const preGain = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();
        compressor.attack.value = 0.008;
        compressor.release.value = 0.18;

        const makeupGain = ctx.createGain();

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

        const chain = { ctx, hpf, preGain, compressor, makeupGain, limiter };
        applyPreset(chain);
        chains.set(audio, chain);
        allChains.add(chain);
        return chain;
      } catch (err) {
        console.warn("Web Audio chain fallback:", err);
        return null;
      }
    }

    function esc(str) {
      return String(str == null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function formatTs(iso) {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit"
      });
    }

    function fmtSec(s) {
      return Number.isFinite(s) ? s.toFixed(1) + "s" : "0.0s";
    }

    // ---------------- Audio Row Factory ----------------
    function createClipRow(clip, opts) {
      opts = opts || {};
      const row = document.createElement("div");
      row.className = "clip-row";

      const st = clip.startTime != null ? Number(clip.startTime) : 0;
      const et = clip.endTime != null ? Number(clip.endTime) : (clip.duration || 9);
      let dur = clip.duration && Number(clip.duration) > 0 ? Number(clip.duration) : 9;
      let looping = false;

      const audio = document.createElement("audio");
      audio.src = clip.url;
      audio.crossOrigin = "anonymous";
      audio.preload = "none";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "play-btn";
      playBtn.textContent = "▶";
      playBtn.setAttribute("aria-label", `Play recording for ${opts.label || "clip"}`);

      const main = document.createElement("div");
      main.className = "clip-main";

      const meta = document.createElement("div");
      meta.className = "clip-meta";
      const leftMeta = document.createElement("span");
      if (opts.speciesTag) {
        const tag = document.createElement("span");
        tag.className = "clip-species-tag";
        tag.textContent = opts.speciesTag;
        leftMeta.appendChild(tag);
      }
      const tsSpan = document.createElement("span");
      tsSpan.className = "clip-ts";
      tsSpan.textContent = formatTs(clip.timestamp);
      leftMeta.appendChild(tsSpan);

      const confSpan = document.createElement("span");
      confSpan.className = "clip-conf";
      confSpan.textContent = clip.confidence != null
        ? `AI conf ${(Number(clip.confidence) * 100).toFixed(1)}%`
        : "";
      meta.appendChild(leftMeta);
      meta.appendChild(confSpan);

      const track = document.createElement("div");
      track.className = "scrub-track";
      track.setAttribute("role", "slider");
      track.setAttribute("tabindex", "0");
      track.setAttribute("aria-label", "Seek position in clip");
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", String(dur));
      track.setAttribute("aria-valuenow", "0");

      const winEl = document.createElement("div");
      winEl.className = "scrub-window";
      const fillEl = document.createElement("div");
      fillEl.className = "scrub-fill";
      const headEl = document.createElement("div");
      headEl.className = "scrub-head";
      track.appendChild(winEl);
      track.appendChild(fillEl);
      track.appendChild(headEl);

      function updateWindowBracket() {
        const safeDur = dur > 0 ? dur : 9;
        const leftPct = Math.max(0, Math.min(100, (st / safeDur) * 100));
        const widthPct = Math.max(2, Math.min(100 - leftPct, ((et - st) / safeDur) * 100));
        winEl.style.left = leftPct + "%";
        winEl.style.width = widthPct + "%";
        track.setAttribute("aria-valuemax", safeDur.toFixed(1));
      }
      updateWindowBracket();

      const timeRow = document.createElement("div");
      timeRow.className = "clip-time-row";
      const curTimeSpan = document.createElement("span");
      curTimeSpan.textContent = `0.0s / ${dur.toFixed(1)}s`;
      const winNote = document.createElement("span");
      winNote.className = "window-note";
      winNote.textContent = `Detection bracket: ${fmtSec(st)}–${fmtSec(et)}`;
      timeRow.appendChild(curTimeSpan);
      timeRow.appendChild(winNote);

      const errEl = document.createElement("div");
      errEl.className = "clip-err";
      const errLink = document.createElement("a");
      errLink.href = clip.url;
      errLink.target = "_blank";
      errLink.rel = "noopener noreferrer";
      errLink.textContent = "Playback failed inline — open raw FLAC clip ↗";
      errEl.appendChild(errLink);

      main.appendChild(meta);
      main.appendChild(track);
      main.appendChild(timeRow);
      main.appendChild(errEl);

      const actions = document.createElement("div");
      actions.className = "clip-actions";

      const loopBtn = document.createElement("button");
      loopBtn.type = "button";
      loopBtn.className = "loop-btn";
      loopBtn.setAttribute("aria-pressed", "false");
      loopBtn.textContent = `⟳ Loop ${fmtSec(st)}–${fmtSec(et)}`;
      loopBtn.title = "Loop seamlessly across the detection window (±0.4s padding)";

      const rawLink = document.createElement("a");
      rawLink.className = "raw-link";
      rawLink.href = clip.url;
      rawLink.target = "_blank";
      rawLink.rel = "noopener noreferrer";
      rawLink.textContent = "FLAC ↗";
      rawLink.title = "Open raw audio file in a new tab";

      actions.appendChild(loopBtn);
      actions.appendChild(rawLink);

      row.appendChild(audio);
      row.appendChild(playBtn);
      row.appendChild(main);
      row.appendChild(actions);

      function getLoopBounds() {
        const safeDur = dur > 0 ? dur : 9;
        return {
          start: Math.max(0, st - 0.4),
          end: Math.min(safeDur, et + 0.4)
        };
      }

      async function startPlayback(jumpToWindow) {
        errEl.style.display = "none";
        if (activeAudio && activeAudio !== audio) {
          activeAudio.pause();
        }
        activeAudio = audio;
        activeRow = row;

        const chain = ensureChain(audio);
        if (chain && chain.ctx.state === "suspended") {
          try { await chain.ctx.resume(); } catch (_) {}
        }

        const bounds = getLoopBounds();
        if (jumpToWindow || (audio.currentTime === 0 && st > 0.5)) {
          try {
            audio.currentTime = bounds.start;
          } catch (_) {}
        }

        try {
          await audio.play();
        } catch (err) {
          console.error("Audio playback failed:", err);
          errEl.style.display = "block";
        }
      }

      playBtn.addEventListener("click", () => {
        if (!audio.paused) {
          audio.pause();
        } else {
          startPlayback(false);
        }
      });

      loopBtn.addEventListener("click", () => {
        looping = !looping;
        loopBtn.classList.toggle("active", looping);
        loopBtn.setAttribute("aria-pressed", String(looping));
        if (looping && audio.paused) {
          startPlayback(true);
        }
      });

      track.addEventListener("click", (e) => {
        const rect = track.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const target = frac * (dur || 9);
        try { audio.currentTime = target; } catch (_) {}
        fillEl.style.width = (frac * 100) + "%";
        headEl.style.left = (frac * 100) + "%";
        curTimeSpan.textContent = `${target.toFixed(1)}s / ${(dur || 9).toFixed(1)}s`;
        if (audio.paused) {
          startPlayback(false);
        }
      });

      track.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          audio.currentTime = Math.min(dur || 9, audio.currentTime + 0.5);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          audio.currentTime = Math.max(0, audio.currentTime - 0.5);
        } else if (e.key === " ") {
          e.preventDefault();
          playBtn.click();
        }
      });

      audio.addEventListener("loadedmetadata", () => {
        if (audio.duration && Number.isFinite(audio.duration)) {
          dur = audio.duration;
          updateWindowBracket();
          curTimeSpan.textContent = `${audio.currentTime.toFixed(1)}s / ${dur.toFixed(1)}s`;
        }
      });

      audio.addEventListener("play", () => {
        row.classList.add("playing");
        playBtn.textContent = "❚❚";
        playBtn.setAttribute("aria-label", `Pause recording for ${opts.label || "clip"}`);
      });

      audio.addEventListener("pause", () => {
        row.classList.remove("playing");
        playBtn.textContent = "▶";
        playBtn.setAttribute("aria-label", `Play recording for ${opts.label || "clip"}`);
      });

      audio.addEventListener("ended", () => {
        if (looping) {
          const bounds = getLoopBounds();
          audio.currentTime = bounds.start;
          audio.play().catch(() => {});
          return;
        }
        row.classList.remove("playing");
        playBtn.textContent = "▶";
        fillEl.style.width = "0%";
        headEl.style.left = "0%";
      });

      audio.addEventListener("timeupdate", () => {
        const cur = audio.currentTime || 0;
        const safeDur = dur > 0 ? dur : 9;
        if (looping) {
          const bounds = getLoopBounds();
          if (cur >= bounds.end || cur < bounds.start - 0.15) {
            audio.currentTime = bounds.start;
            return;
          }
        }
        const pct = Math.max(0, Math.min(100, (cur / safeDur) * 100));
        fillEl.style.width = pct + "%";
        headEl.style.left = pct + "%";
        track.setAttribute("aria-valuenow", cur.toFixed(1));
        curTimeSpan.textContent = `${cur.toFixed(1)}s / ${safeDur.toFixed(1)}s`;
      });

      audio.addEventListener("error", () => {
        errEl.style.display = "block";
        row.classList.remove("playing");
        playBtn.textContent = "▶";
      });

      return row;
    }

    // ---------------- Persistence ----------------
    async function saveVerdict(payload, statusEl) {
      statusEl.className = "save-status";
      statusEl.textContent = "Saving…";
      try {
        const res = await fetch("/api/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Save failed");
        }
        statusEl.textContent = "Saved ✓";
        updateTally();
      } catch (err) {
        statusEl.className = "save-status error";
        statusEl.textContent = "Save failed";
        console.error(err);
      }
    }

    function updateTally() {
      if (!manifestData) return;
      const list = manifestData.species || [];
      let confirmed = 0, rejected = 0, uncertain = 0, pending = 0;
      for (const s of list) {
        if (s.status === "confirmed") confirmed++;
        else if (s.status === "rejected") rejected++;
        else if (s.status === "uncertain") uncertain++;
        else pending++;
      }
      const reviewed = list.length - pending;
      const tallyEl = document.getElementById("tally");
      tallyEl.innerHTML =
        `<span><strong>${reviewed} / ${list.length}</strong> reviewed</span>` +
        `<span class="dot-sep">·</span>` +
        `<span style="color:var(--confirm-ink)"><strong>${confirmed}</strong> Confirmed</span>` +
        `<span class="dot-sep">·</span>` +
        `<span style="color:var(--reject-ink)"><strong>${rejected}</strong> Rejected</span>` +
        `<span class="dot-sep">·</span>` +
        `<span style="color:var(--uncertain-ink)"><strong>${uncertain}</strong> Uncertain</span>`;
    }

    // ---------------- Render Cards ----------------
    function renderCards() {
      const container = document.getElementById("cards");
      // Stop active playback when re-filtering to avoid invisible audio
      if (activeAudio && !activeAudio.paused) {
        activeAudio.pause();
      }
      container.innerHTML = "";

      const list = (manifestData.species || []);
      const filtered = list.filter((s) => currentFilter === "all" || s.status === currentFilter);

      if (filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = `No species currently marked "${currentFilter}".`;
        container.appendChild(empty);
        return;
      }

      filtered.forEach((sp) => {
        const idx = list.indexOf(sp) + 1;
        const card = document.createElement("article");
        card.className = `card status-${esc(sp.status)}`;
        card.dataset.name = sp.name;

        // Head
        const head = document.createElement("div");
        head.className = "card-head";

        const thumbWrap = document.createElement("div");
        thumbWrap.className = "thumb-wrap";
        if (sp.thumbUrl || sp.imageUrl) {
          const img = document.createElement("img");
          img.src = sp.thumbUrl || sp.imageUrl;
          img.alt = sp.name;
          img.loading = "lazy";
          thumbWrap.appendChild(img);
        }

        const headInfo = document.createElement("div");
        const titleRow = document.createElement("div");
        titleRow.className = "card-title-row";

        const titleLeft = document.createElement("div");
        titleLeft.className = "card-title-left";
        titleLeft.innerHTML =
          `<span class="num-badge">#${idx}</span>` +
          `<h2>${esc(sp.name)}</h2>` +
          `<span class="sci">${esc(sp.scientificName)}</span>`;

        const badges = document.createElement("div");
        badges.className = "badges";
        const catPill = document.createElement("span");
        catPill.className = "cat-pill";
        catPill.textContent = sp.category;
        const statusPill = document.createElement("span");
        statusPill.className = `status-pill ${esc(sp.status)}`;
        statusPill.textContent = sp.status;
        badges.appendChild(catPill);
        badges.appendChild(statusPill);

        titleRow.appendChild(titleLeft);
        titleRow.appendChild(badges);

        const stats = document.createElement("div");
        stats.className = "stats-strip";
        stats.innerHTML =
          `<span><strong>${Number(sp.detections).toLocaleString()}</strong> dets</span>` +
          `<span><strong>${sp.days}</strong> ${sp.days === 1 ? "day" : "days"}</span>` +
          `<span>${esc(sp.firstSeen)} → ${esc(sp.lastSeen)}</span>` +
          `<span>Max conf <strong>${(Number(sp.maxConfidence) * 100).toFixed(1)}%</strong></span>` +
          `<span>Local prob <strong>${(Number(sp.medianRegionalProbability) * 100).toFixed(1)}%</strong></span>`;

        const refs = document.createElement("div");
        refs.className = "ref-links";
        if (sp.macaulayAudioUrl) {
          const a = document.createElement("a");
          a.className = "ref-btn primary";
          a.href = sp.macaulayAudioUrl;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = "Macaulay Library Audio ↗";
          refs.appendChild(a);
        }
        if (sp.ebirdUrl) {
          const a = document.createElement("a");
          a.className = "ref-btn";
          a.href = sp.ebirdUrl;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = "eBird Species Page ↗";
          refs.appendChild(a);
        }
        if (sp.birdweatherUrl) {
          const a = document.createElement("a");
          a.className = "ref-btn";
          a.href = sp.birdweatherUrl;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = "BirdWeather ↗";
          refs.appendChild(a);
        }

        headInfo.appendChild(titleRow);
        headInfo.appendChild(stats);
        headInfo.appendChild(refs);
        head.appendChild(thumbWrap);
        head.appendChild(headInfo);

        // Body
        const body = document.createElement("div");
        body.className = "card-body";

        const gGrid = document.createElement("div");
        gGrid.className = "guidance-grid";
        const whyBox = document.createElement("div");
        whyBox.className = "guidance-box";
        whyBox.innerHTML = `<strong>Why it's noteworthy</strong>${esc(sp.whyNoteworthy)}`;
        const listenBox = document.createElement("div");
        listenBox.className = "guidance-box";
        listenBox.innerHTML = `<strong>What to listen for</strong>${esc(sp.whatToListenFor)}`;
        gGrid.appendChild(whyBox);
        gGrid.appendChild(listenBox);
        body.appendChild(gGrid);

        // Top recordings
        const clipsWrap = document.createElement("div");
        const clipsTitle = document.createElement("div");
        clipsTitle.className = "clips-section-title";
        clipsTitle.textContent = `Top ${(sp.topRecordings || []).length} PUC-20014 Recordings (Boosted Inline)`;
        clipsWrap.appendChild(clipsTitle);

        const clipsList = document.createElement("div");
        clipsList.className = "clips-list";
        (sp.topRecordings || []).forEach((rec) => {
          clipsList.appendChild(createClipRow(rec, { label: sp.name }));
        });
        clipsWrap.appendChild(clipsList);
        body.appendChild(clipsWrap);

        // Verdict row
        const vRow = document.createElement("div");
        vRow.className = "verdict-row";

        const vBtns = document.createElement("div");
        vBtns.className = "verdict-btns";
        const notesInput = document.createElement("input");
        notesInput.type = "text";
        notesInput.className = "notes-input";
        notesInput.placeholder = "Optional listening notes (e.g., 'clear whistle' or 'sounds like Steller's Jay')";
        notesInput.value = sp.notes || "";
        notesInput.setAttribute("aria-label", `Listening notes for ${sp.name}`);

        const saveStatus = document.createElement("span");
        saveStatus.className = "save-status";

        function setCardStatusVisual(newStatus) {
          card.className = `card status-${newStatus}`;
          statusPill.className = `status-pill ${newStatus}`;
          statusPill.textContent = newStatus;
          vBtns.querySelectorAll("button").forEach((b) => {
            b.classList.toggle("active", b.dataset.status === newStatus && newStatus !== "pending");
          });
        }

        const btnSpecs = [
          { status: "confirmed", label: "✓ Confirmed", cls: "v-btn confirmed" },
          { status: "rejected",  label: "✕ Rejected",  cls: "v-btn rejected" },
          { status: "uncertain", label: "? Uncertain", cls: "v-btn uncertain" },
          { status: "pending",   label: "Reset",       cls: "v-btn reset" }
        ];
        btnSpecs.forEach((spec) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = spec.cls + (sp.status === spec.status && spec.status !== "pending" ? " active" : "");
          btn.dataset.status = spec.status;
          btn.textContent = spec.label;
          btn.addEventListener("click", async () => {
            sp.status = spec.status;
            sp.notes = notesInput.value.trim();
            setCardStatusVisual(spec.status);
            await saveVerdict({ name: sp.name, status: sp.status, notes: sp.notes }, saveStatus);
            if (currentFilter !== "all" && sp.status !== currentFilter) {
              renderCards();
            }
          });
          vBtns.appendChild(btn);
        });

        let lastSavedNote = sp.notes || "";
        async function commitNotes() {
          const next = notesInput.value.trim();
          if (next === lastSavedNote) return;
          lastSavedNote = next;
          sp.notes = next;
          await saveVerdict({ name: sp.name, status: sp.status, notes: sp.notes }, saveStatus);
        }
        notesInput.addEventListener("blur", commitNotes);
        notesInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            notesInput.blur();
          }
        });

        vRow.appendChild(vBtns);
        vRow.appendChild(notesInput);
        vRow.appendChild(saveStatus);
        body.appendChild(vRow);

        card.appendChild(head);
        card.appendChild(body);
        container.appendChild(card);
      });
    }

    function renderCooccurrenceAudit() {
      const mount = document.getElementById("cooccurrenceMount");
      mount.innerHTML = "";
      const audit = manifestData && manifestData.cooccurrenceAudit;
      if (!audit || !audit.sampleWindows || !audit.sampleWindows.length) return;

      const card = document.createElement("section");
      card.className = "audit-card";

      const head = document.createElement("div");
      head.innerHTML =
        `<div class="eyebrow" style="color:var(--forest-mid)">Bonus Co-occurrence Audit</div>` +
        `<h2>${esc((audit.pair || []).join(" + "))}</h2>` +
        `<p style="margin:0;font-size:0.86rem;color:var(--ink-muted);">${esc(audit.note || "")}</p>`;
      card.appendChild(head);

      audit.sampleWindows.forEach((win) => {
        const wBox = document.createElement("div");
        wBox.className = "audit-window";
        const wTitle = document.createElement("div");
        wTitle.className = "audit-window-title";
        wTitle.textContent = `5-Minute Window: ${win.window}`;
        wBox.appendChild(wTitle);

        (win.clips || []).forEach((c) => {
          wBox.appendChild(createClipRow(c, { label: c.species, speciesTag: c.species }));
        });
        card.appendChild(wBox);
      });

      const vRow = document.createElement("div");
      vRow.className = "verdict-row";
      vRow.style.marginTop = "0.85rem";
      const notesInput = document.createElement("input");
      notesInput.type = "text";
      notesInput.className = "notes-input";
      notesInput.placeholder = "Audit notes (e.g., 'Both real calls' or 'Hawk sounds like a jay')";
      notesInput.value = audit.userNotes || "";
      const saveStatus = document.createElement("span");
      saveStatus.className = "save-status";

      let lastSaved = notesInput.value;
      async function saveAuditNotes() {
        const next = notesInput.value.trim();
        if (next === lastSaved) return;
        lastSaved = next;
        audit.userNotes = next;
        await saveVerdict({ type: "cooccurrence", status: audit.status || "pending", notes: next }, saveStatus);
      }
      notesInput.addEventListener("blur", saveAuditNotes);
      notesInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); notesInput.blur(); }
      });

      const labelSpan = document.createElement("span");
      labelSpan.style.fontSize = "0.76rem";
      labelSpan.style.fontWeight = "700";
      labelSpan.style.color = "var(--ink-strong)";
      labelSpan.textContent = "Audit Notes:";

      vRow.appendChild(labelSpan);
      vRow.appendChild(notesInput);
      vRow.appendChild(saveStatus);
      card.appendChild(vRow);

      mount.appendChild(card);
    }

    // ---------------- Toolbar Wiring ----------------
    document.querySelectorAll("button[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.dataset.filter;
        document.querySelectorAll("button[data-filter]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderCards();
      });
    });

    document.querySelectorAll("button[data-gain]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentGain = btn.dataset.gain;
        document.querySelectorAll("button[data-gain]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        allChains.forEach((chain) => applyPreset(chain));
        updateChainReadout();
      });
    });

    const windBtn = document.getElementById("windCutBtn");
    windBtn.addEventListener("click", () => {
      windCutOn = !windCutOn;
      windBtn.classList.toggle("wind-on", windCutOn);
      windBtn.setAttribute("aria-pressed", String(windCutOn));
      allChains.forEach((chain) => applyPreset(chain));
      updateChainReadout();
    });

    const copyBtn = document.getElementById("copyBtn");
    copyBtn.addEventListener("click", async () => {
      if (!manifestData) return;
      const lines = (manifestData.species || [])
        .filter((s) => s.status !== "pending" || (s.notes && s.notes.trim()))
        .map((s) => s.notes ? `${s.name}: ${s.status} (${s.notes})` : `${s.name}: ${s.status}`);
      if (manifestData.cooccurrenceAudit && manifestData.cooccurrenceAudit.userNotes) {
        lines.push(`Bald Eagle + Red-tailed Hawk audit: ${manifestData.cooccurrenceAudit.userNotes}`);
      }
      const text = lines.length
        ? lines.join("\n")
        : "No verdicts recorded yet — mark species Confirmed / Rejected / Uncertain first.";
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "Copied!";
        copyBtn.classList.add("copied");
        setTimeout(() => {
          copyBtn.textContent = "Copy Summary for Chat";
          copyBtn.classList.remove("copied");
        }, 1800);
      } catch (_) {
        window.prompt("Copy your verdicts summary:", text);
      }
    });

    // ---------------- Load Data ----------------
    async function init() {
      updateChainReadout();
      try {
        const res = await fetch("/api/data");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        manifestData = await res.json();
        updateTally();
        renderCards();
        renderCooccurrenceAudit();
      } catch (err) {
        document.getElementById("cards").innerHTML =
          `<div class="empty-state">Failed to load verification manifest: ${esc(err.message)}</div>`;
      }
    }

    init();
  })();
  </script>
</body>
</html>
"""


def load_enriched_manifest() -> dict[str, Any]:
    with _FILE_LOCK:
        manifest = json.loads(VERIFICATION_PATH.read_text(encoding="utf-8"))
    meta_by_name: dict[str, dict[str, Any]] = {}
    if SPECIES_META_PATH.exists():
        raw_meta = json.loads(SPECIES_META_PATH.read_text(encoding="utf-8"))
        for info in raw_meta.values():
            nm = info.get("commonName")
            if nm:
                meta_by_name[nm] = info

    for sp in manifest.get("species", []):
        m = meta_by_name.get(sp.get("name", ""))
        if m:
            sp["imageUrl"] = m.get("imageUrl") or ""
            sp["thumbUrl"] = m.get("thumbnailUrl") or m.get("imageUrl") or ""
    return manifest


def atomic_write_json(path: Path, data: dict[str, Any]) -> None:
    payload = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    fd, tmp_name = tempfile.mkstemp(prefix=".rare_ver_", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(payload)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


class WorkbenchHandler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, obj: dict[str, Any]) -> None:
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        if path == "/":
            raw = HTML_PAGE.encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(raw)
            return

        if path == "/api/data":
            try:
                data = load_enriched_manifest()
                self._send_json(HTTPStatus.OK, data)
            except Exception as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        self.send_error(HTTPStatus.NOT_FOUND, "Not Found")

    def do_POST(self) -> None:
        path = self.path.split("?", 1)[0]
        if path != "/api/save":
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return

        try:
            length = int(self.headers.get("Content-Length") or "0")
            body = self.rfile.read(length) if length > 0 else b"{}"
            payload = json.loads(body.decode("utf-8"))
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": f"Invalid JSON: {exc}"})
            return

        status = str(payload.get("status", "pending")).strip().lower()
        notes = str(payload.get("notes", ""))
        if status not in ALLOWED_STATUSES:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": f"Invalid status: {status}"})
            return

        now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
        with _FILE_LOCK:
            manifest = json.loads(VERIFICATION_PATH.read_text(encoding="utf-8"))
            if payload.get("type") == "cooccurrence":
                audit = manifest.setdefault("cooccurrenceAudit", {})
                audit["status"] = status
                audit["userNotes"] = notes
            else:
                name = str(payload.get("name", "")).strip()
                matched = None
                for sp in manifest.get("species", []):
                    if sp.get("name") == name:
                        matched = sp
                        break
                if matched is None:
                    self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": f"Species not found: {name}"})
                    return
                matched["status"] = status
                matched["notes"] = notes

            manifest["updatedAt"] = now_iso
            atomic_write_json(VERIFICATION_PATH, manifest)

        self._send_json(HTTPStatus.OK, {"ok": True, "updatedAt": now_iso})

    def log_message(self, format: str, *args: Any) -> None:
        # Keep daemon logs concise
        print(f"[workbench] {self.address_string()} - {format % args}", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve local Rare Bird Listening & Verification Workbench.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=3457, help="Bind port (default: 3457)")
    args = parser.parse_args()

    if not VERIFICATION_PATH.exists():
        raise SystemExit(f"ERROR: {VERIFICATION_PATH} not found. Run scripts/build_birds_data.py first.")

    server = ThreadingHTTPServer((args.host, args.port), WorkbenchHandler)
    print(f"Listening on http://{args.host}:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
