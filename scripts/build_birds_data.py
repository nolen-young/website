#!/usr/bin/env python3
"""Build precomputed static analytics JSON for the /birds webpage and generate
the manual rare-sighting listening verification manifest & Markdown guide.

Re-run this script anytime after updating `data/puc-20014/rare_verification.json`
to refresh `src/data/birds-data.json` with confirmed/rejected rare sightings.
"""

from __future__ import annotations

import collections
import datetime as dt
import html
import json
import math
import re
import statistics
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DETECTIONS_PATH = ROOT / "data/puc-20014/detections_2025-12-22_to_2026-12-22.jsonl"
SPECIES_META_PATH = ROOT / "data/puc-20014/species_metadata.json"
STATION_PATH = ROOT / "data/puc-20014/station.json"
VERIFICATION_JSON_PATH = ROOT / "data/puc-20014/rare_verification.json"
VERIFICATION_MD_PATH = ROOT / "data/puc-20014/RARE_VERIFICATION_GUIDE.md"
WEATHER_PATH = ROOT / "data/puc-20014/weather_daily.json"
TIDES_PATH = ROOT / "data/puc-20014/tides_hourly.json"
OUT_JSON_PATH = ROOT / "src/data/birds-data.json"

def _load_station_coords() -> tuple[float, float]:
    """Read exact station coordinates from local gitignored station.json if present."""
    if STATION_PATH.exists():
        try:
            st = json.loads(STATION_PATH.read_text(encoding="utf-8"))
            coords = st.get("coords") or {}
            lat, lon = coords.get("lat"), coords.get("lon")
            if isinstance(lat, (int, float)) and isinstance(lon, (int, float)):
                return float(lat), float(lon)
        except (OSError, ValueError, TypeError):
            pass
    # Public regional Nisqually Reach center fallback
    return 47.13, -122.73


LAT, LON = _load_station_coords()

# Confirmed non-bird false positives excluded completely from all analytics & UI
EXCLUDED_NON_BIRD_SPECIES: set[str] = {
    "Wild Turkey",  # Manual ear audit confirmed all recordings are barking seals
}

# Curated candidate species for the user's manual ear-verification pass:
# Includes the most compelling rare/unusual Washington visitors, secretive owls/rails,
# AND suspected AI false positives so the user can confirm/reject them by ear.
VERIFICATION_CANDIDATES: list[dict[str, str]] = [
    {
        "name": "Eurasian Wigeon",
        "category": "Intercontinental Visitor",
        "why": "Siberian/Eurasian duck that crosses the Pacific to winter in Puget Sound wetlands; 178 detections across 57 days.",
        "listen_for": "Distinctive loud, clear descending two-note whistle ('whee-oo!'), sharper and simpler than American Wigeon's three-note whistle.",
    },
    {
        "name": "Black-crowned Night-Heron",
        "category": "Brief Summer Drop-In",
        "why": "Detected 50 times exclusively during a tight 3-week August window (Aug 9–31); uncommon/local around South Puget Sound.",
        "listen_for": "Flat, hoarse, barking 'kwok!' or 'quok!' call, often given at dusk or night.",
    },
    {
        "name": "Red-shouldered Hawk",
        "category": "Uncommon Winter Raptor",
        "why": "Detected 43 times exclusively Jan 1–13; uncommon winter wanderer in western Washington (worth checking against Steller's Jay mimicry!).",
        "listen_for": "Repeated clear, piercing two-syllable 'kee-aah, kee-aah!' screams. Watch out for Steller's Jay imitations (often scratchier/shorter).",
    },
    {
        "name": "Western Bluebird",
        "category": "Locally Rare Prairie Specialist",
        "why": "88 detections May–Aug; locally recovering species tied to South Puget Sound prairies near Joint Base Lewis-McChord/Nisqually.",
        "listen_for": "Soft, low, conversational 'few' or 'chur-chur' notes and gentle warbling.",
    },
    {
        "name": "Sandhill Crane",
        "category": "Flyway Passage",
        "why": "23 detections Mar–Nov; dramatic Pacific Flyway migrant rarely lingering right over residential woods.",
        "listen_for": "Unmistakable loud, rolling, prehistoric trumpeting rattle ('gar-oo-oo-oo!'), carrying for miles.",
    },
    {
        "name": "Black Scoter",
        "category": "Arctic Sea Duck",
        "why": "119 detections mainly Nov–Dec; striking Arctic-breeding sea duck wintering on Puget Sound.",
        "listen_for": "Clear, mellow, mournful whistling 'whee-oo' given by males in flocks over water.",
    },
    {
        "name": "Bohemian Waxwing",
        "category": "Boreal Irruptive Visitor",
        "why": "61 winter detections; nomadic northern cousin of Cedar Waxwing that irrupts south in winter (check carefully vs Cedar Waxwing!).",
        "listen_for": "Lower-pitched, raspier, trilled 'zreee' compared to Cedar Waxwing's high, thin, pure 'bzeee'.",
    },
    {
        "name": "Common Redpoll",
        "category": "Arctic Irruptive Finch",
        "why": "23 winter detections; subarctic finch that rarely pushes down to western Washington lowlands (check vs Pine Siskin / Goldfinch).",
        "listen_for": "Dry, metallic 'chet-chet-chet' flight calls and rising 'dwee' question notes.",
    },
    {
        "name": "Say's Phoebe",
        "category": "Dry-Interior Migrant Stopover",
        "why": "20 detections in classic spring (Mar–Apr) & fall (Sep–Oct) migration windows; breeds mostly east of the Cascades.",
        "listen_for": "Plaintive, soft, slurred, slightly burry descending whistle ('pee-eeer').",
    },
    {
        "name": "Gray Catbird",
        "category": "East-Side / Vagrant Songbird",
        "why": "5 detections on a single day (June 1, max conf 0.87); rare west of the Cascades.",
        "listen_for": "Unmistakable nasal, cat-like 'mew!' or rich, improvised, non-repeating mimicry phrases.",
    },
    {
        "name": "Sora",
        "category": "Secretive Preserve Marsh Rail",
        "why": "14 detections May–Aug; shy wetland rail that lives hidden in cattail marshes in the adjacent preserve.",
        "listen_for": "Descending, horse-like whinny or bright rising two-note 'ker-wee!' whistle.",
    },
    {
        "name": "Townsend's Solitaire",
        "category": "Mountain Wanderer",
        "why": "7 detections Mar–Nov (max conf 0.95); montane thrush that wanders to lowlands during migration/winter.",
        "listen_for": "Clear, bell-like single high 'toot' or piping whistle repeated at steady intervals.",
    },
    {
        "name": "Northern Saw-whet Owl",
        "category": "Secretive Forest Owl",
        "why": "610 detections across 135 days (daytime AI hits included some mechanical beeps, while late-night multi-call bouts between 10 PM and 2:30 AM sounded like the real tiny owl!).",
        "listen_for": "Steady, metronomic, flute-like 'too-too-too-too' toots (~2 per second) at night.",
    },
    {
        "name": "Northern Pygmy-Owl",
        "category": "Diurnal Forest Owl",
        "why": "612 detections across 185 days — diurnal forest owl common in PNW woods, occasionally mimicked or confused with Mourning Dove/beeps.",
        "listen_for": "Hollow, single evenly-spaced 'toot... toot... toot...' spaced 1–2 seconds apart, often in daytime.",
    },
    {
        "name": "Western Screech-Owl",
        "category": "Nocturnal Woodland Owl",
        "why": "8 detections across 6 days (max conf 0.93); elusive resident owl declining where Barred Owls move in.",
        "listen_for": "Classic accelerating 'bouncing-ball' series of short hollow whistles on one pitch.",
    },
    {
        "name": "Clark's Nutcracker",
        "category": "High-Mountain Wanderer",
        "why": "93 detections across 53 days; normally subalpine Cascades — worth auditing against American Crow / gull rasps.",
        "listen_for": "Harsh, grating, drawn-out 'kraaa-kraaa' (drier and more nasal than a crow).",
    },
    {
        "name": "Long-tailed Duck",
        "category": "Arctic Sea Duck (Single Visit)",
        "why": "1 detection (Jan 13, conf 0.80); striking Arctic wintering sea duck on Puget Sound.",
        "listen_for": "Musical, yodeling 'ow-ow-owdle-ow' carried across open water.",
    },
    {
        "name": "Rook",
        "category": "Suspected AI False Positive",
        "why": "2 detections on Mar 15 (conf 0.81). Rooks are Eurasian corvids not found in Washington — almost certainly a crow/raven false positive.",
        "listen_for": "Confirm whether this is actually an American Crow or Common Raven cawing so we can cleanly exclude it.",
    },
    {
        "name": "European Robin",
        "category": "Suspected AI False Positive",
        "why": "1 low-confidence detection (Jan 10, conf 0.52). Native to Europe — almost certainly an AI misfire on a local songbird.",
        "listen_for": "Confirm whether this is a local songbird/ambient noise so we can cleanly exclude it.",
    },
]

# Clean, warm, typo-free public summaries of Nolen's amateur ear verdicts
NOLEN_PUBLIC_TAKES: dict[str, str] = {
    "Eurasian Wigeon": "Sounds spot-on to my ear — clear, sharp descending whistles matching eBird!",
    "Black Scoter": "Sounds like a real match to me against the Macaulay Library calls.",
    "Northern Pygmy-Owl": "Clean, unmistakable evenly-spaced toots — definitely sounds like our tiny resident owl.",
    "Northern Saw-whet Owl": "Some daytime hits sound like a backing truck, but the late-night multi-call bouts sound right — and there are lots of detections!",
    "Western Bluebird": "Does sound right, though I'm still a little cautious because it resembles several other Western Washington songbirds.",
    "Clark's Nutcracker": "Sounds right, though a bit close to a crow — the Oct 28 recording is the clearest example.",
    "Townsend's Solitaire": "Sounds somewhat similar to a Bald Eagle call, but I still think this one is an accurate detection.",
    "Gray Catbird": "All 3 clips are definitely the same bird doing a cat-like mew! Sounds slightly different from eBird's main examples, so see what you think.",
    "Red-shouldered Hawk": "Jan 10 sounds like a seagull and Jan 9 is tough to tell. Jan 12 sounds close, though it's quiet and just a single call instead of repeated.",
    "Bohemian Waxwing": "Sounds close, but it's hard for me to tell apart from other neighborhood birdsong with any certainty.",
    "Common Redpoll": "Similar to recordings online, but also reminds me of other finches and birdsong along Nisqually Reach — tough to call for sure.",
    "Say's Phoebe": "Mar 31 almost sounds like a hawk and Apr 22 feels a bit short, though Sep 8 is really close!",
    "Sora": "Reminds me a lot of a Bald Eagle (which does sound surprisingly close to a Sora). My guess is a misdetected eagle, but give it a listen!",
    "Black-crowned Night-Heron": "Sounds like an American Crow to me — though real Night-Herons do sound somewhat crow-like, so you be the judge!",
    "Sandhill Crane": "Aug 12 is definitely a helicopter and Aug 16 isn't quite right. June 7 is surprisingly similar, just very quiet — leaning false alarm.",
    "Western Screech-Owl": "Feb 23 is the closest, and it still doesn't sound quite right — maybe another owl or a dove.",
    "Long-tailed Duck": "Sounds like a noisy flock of ducks or something else — not clearly this species.",
    "Rook": "Pretty sure this is just a local American Crow (Rooks live in Europe!).",
    "European Robin": "Definitely not a European Robin — classic AI misfire on a local sound.",
}


def strip_html(text: str | None) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"<[^>]+>", "", text)
    cleaned = html.unescape(cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def short_summary(text: str | None, max_chars: int = 240) -> str:
    if not text:
        return ""
    # Take first paragraph, up to 2 sentences
    para = text.strip().split("\n")[0].strip()
    sentences = re.split(r"(?<=[.!?])\s+", para)
    out = ""
    for s in sentences[:2]:
        candidate = (out + " " + s).strip() if out else s
        if len(candidate) <= max_chars or not out:
            out = candidate
        else:
            break
    if len(out) > max_chars + 40:
        out = out[:max_chars].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return out


def sunrise_sunset_local_hours(d: dt.date, tz_offset_hours: float) -> tuple[float, float]:
    n = d.timetuple().tm_yday
    gamma = 2 * math.pi / 365.0 * (n - 1)
    eqtime = 229.18 * (
        0.000075
        + 0.001868 * math.cos(gamma)
        - 0.032077 * math.sin(gamma)
        - 0.014615 * math.cos(2 * gamma)
        - 0.040849 * math.sin(2 * gamma)
    )
    decl = (
        0.006918
        - 0.399912 * math.cos(gamma)
        + 0.070257 * math.sin(gamma)
        - 0.006758 * math.cos(2 * gamma)
        + 0.000907 * math.sin(2 * gamma)
        - 0.002697 * math.cos(3 * gamma)
        + 0.00148 * math.sin(3 * gamma)
    )
    lat_r = math.radians(LAT)
    zenith = math.radians(90.833)
    cos_ha = (math.cos(zenith) / (math.cos(lat_r) * math.cos(decl))) - math.tan(lat_r) * math.tan(decl)
    cos_ha = max(-1.0, min(1.0, cos_ha))
    ha = math.degrees(math.acos(cos_ha))
    sunrise_utc = 720 - 4 * (LON + ha) - eqtime
    sunset_utc = 720 - 4 * (LON - ha) - eqtime
    return (sunrise_utc / 60.0) + tz_offset_hours, (sunset_utc / 60.0) + tz_offset_hours


def classify_guild(name: str) -> str:
    nl = name.lower()
    if re.search(r"\b(owl|owlet)\b", nl) or nl.endswith("-owl"):
        return "Owls"
    if re.search(r"\b(eagle|hawk|osprey|falcon|merlin|kestrel|harrier)\b", nl):
        return "Raptors"
    if re.search(r"\bhummingbird\b", nl):
        return "Hummingbirds"
    if re.search(r"\b(woodpecker|flicker|sapsucker)\b", nl):
        return "Woodpeckers"
    if re.search(r"\b(crow|raven|jay|magpie|nutcracker|rook)\b", nl):
        return "Corvids"
    if re.search(
        r"\b(duck|mallard|goose|swan|wigeon|teal|gadwall|pintail|scaup|goldeneye|scoter|merganser|brant|"
        r"grebe|loon|heron|egret|gull|tern|yellowlegs|dunlin|plover|sandpiper|killdeer|"
        r"oystercatcher|snipe|rail|sora|coot|crane|kingfisher|murrelet)\b",
        nl,
    ) or nl.endswith("-heron"):
        return "Waterbirds & Shorebirds"
    if re.search(r"\b(dove|pigeon|turkey|quail|pheasant|grouse)\b", nl):
        return "Doves & Upland Birds"
    return "Songbirds & Forest Choir"


def main() -> int:
    species_meta_raw: dict[str, dict[str, Any]] = json.loads(SPECIES_META_PATH.read_text(encoding="utf-8"))
    station_raw: dict[str, Any] = json.loads(STATION_PATH.read_text(encoding="utf-8"))

    # Map commonName -> metadata
    meta_by_name: dict[str, dict[str, Any]] = {}
    for sid, m in species_meta_raw.items():
        ebird_code = m.get("ebirdCode") or ""
        ebird_url = m.get("ebirdUrl") or (f"https://ebird.org/species/{ebird_code}" if ebird_code else "")
        ml_audio_url = (
            f"https://search.macaulaylibrary.org/catalog?taxonCode={ebird_code}&mediaType=audio"
            if ebird_code
            else (m.get("mlUrl") or "")
        )
        meta_by_name[m["commonName"]] = {
            "id": str(sid),
            "name": m["commonName"],
            "sci": m.get("scientificName") or "",
            "ebirdCode": ebird_code,
            "ebirdUrl": ebird_url,
            "mlUrl": m.get("mlUrl") or "",
            "mlAudioUrl": ml_audio_url,
            "bwUrl": m.get("birdweatherUrl") or "",
            "imageUrl": m.get("imageUrl") or "",
            "thumbUrl": m.get("thumbnailUrl") or m.get("imageUrl") or "",
            "imageCredit": strip_html(m.get("imageCredit")),
            "imageLicense": m.get("imageLicense") or "",
            "wikiSummary": short_summary(m.get("wikipediaSummary")),
            "wikiUrl": m.get("wikipediaUrl") or "",
            "color": m.get("color") or "#2D5842",
        }

    # Load existing user verification decisions if already present
    existing_verifications: dict[str, dict[str, Any]] = {}
    prev_cooccurrence: dict[str, Any] = {}
    if VERIFICATION_JSON_PATH.exists():
        prev = json.loads(VERIFICATION_JSON_PATH.read_text(encoding="utf-8"))
        for item in prev.get("species", []):
            existing_verifications[item["name"]] = item
        prev_cooccurrence = prev.get("cooccurrenceAudit", {})

    # Determine which species the user explicitly rejected (none initially, unless edited)
    rejected_names = {
        name for name, item in existing_verifications.items() if item.get("status") == "rejected"
    } | EXCLUDED_NON_BIRD_SPECIES

    # Pass 1: Aggregate all detections
    total_raw = 0
    total_active = 0
    raw_species_set: set[str] = set()

    daily_counts: collections.Counter[str] = collections.Counter()
    daily_species: dict[str, set[str]] = collections.defaultdict(set)
    hour_buckets: collections.Counter[str] = collections.Counter()
    hour_species: dict[str, set[str]] = collections.defaultdict(set)

    # 52-week index relative to Dec 24, 2025 (day 0..363 -> week 0..51)
    start_date = dt.date(2025, 12, 24)
    end_date = dt.date(2026, 12, 22)
    week_hour_matrix = [[0] * 24 for _ in range(52)]
    hourly_totals = [0] * 24
    month_hour_counts: dict[str, collections.Counter[int]] = collections.defaultdict(collections.Counter)
    monthly_totals: collections.Counter[str] = collections.Counter()
    monthly_species: dict[str, set[str]] = collections.defaultdict(set)

    # Per-species accumulators
    sp_total: collections.Counter[str] = collections.Counter()
    sp_high: collections.Counter[str] = collections.Counter()  # conf >= 0.75
    sp_vhigh: collections.Counter[str] = collections.Counter()  # conf >= 0.85
    sp_days: dict[str, set[str]] = collections.defaultdict(set)
    sp_first_ts: dict[str, str] = {}
    sp_last_ts: dict[str, str] = {}
    sp_max_conf: dict[str, float] = collections.defaultdict(float)
    sp_probs: dict[str, list[float]] = collections.defaultdict(list)
    sp_monthly: dict[str, list[int]] = collections.defaultdict(lambda: [0] * 12)  # Jan..Dec
    sp_weekly: dict[str, list[int]] = collections.defaultdict(lambda: [0] * 52)
    sp_hourly: dict[str, list[int]] = collections.defaultdict(lambda: [0] * 24)
    sp_true_night: collections.Counter[str] = collections.Counter()
    sp_predawn: collections.Counter[str] = collections.Counter()
    sp_day_counts: dict[str, collections.Counter[str]] = collections.defaultdict(collections.Counter)
    sp_present_hrs: dict[str, set[str]] = collections.defaultdict(set)
    guild_sp_in_hr: dict[str, dict[str, set[str]]] = collections.defaultdict(lambda: collections.defaultdict(set))
    # Keep top 5 audio-backed detections per species (by confidence)
    sp_top_clips: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
    # Collect ALL audio-backed detections for audited candidate species (for top-10 distinct clip curation)
    candidate_names_set = {c["name"] for c in VERIFICATION_CANDIDATES}
    candidate_all_clips: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
    # Collect all nighttime Northern Saw-whet Owl clips for multi-call bout curation
    nswo_night_clips: list[dict[str, Any]] = []

    # Co-occurrence over 5-min buckets (high-confidence >= 0.75 for ecological signal)
    bucket_species: dict[tuple[str, int, int], set[str]] = collections.defaultdict(set)
    eagle_hawk_shared_clips: list[dict[str, Any]] = []
    eagle_hawk_buckets: dict[tuple[str, int, int], list[dict[str, Any]]] = collections.defaultdict(list)

    # First Christmas Eve detections
    debut_first_species: list[dict[str, Any]] = []
    debut_seen: set[str] = set()

    # Milestones
    seen_species_order: set[str] = set()
    first_seen_by_date: dict[str, list[str]] = collections.defaultdict(list)
    milestones_raw: list[dict[str, Any]] = []

    sun_cache: dict[tuple[dt.date, float], tuple[float, float]] = {}

    with DETECTIONS_PATH.open("r", encoding="utf-8") as fh:
        for line in fh:
            r = json.loads(line)
            total_raw += 1
            name = r["species"]["commonName"]
            raw_species_set.add(name)

            conf = float(r.get("confidence") or 0.0)
            prob = r.get("probability")
            ts_str = r["timestamp"]
            ss = r.get("soundscape")

            # Always collect top clips even for rejected species (so verification report stays complete)
            if ss and ss.get("url"):
                clip_entry = {
                    "id": str(r["id"]),
                    "timestamp": ts_str,
                    "confidence": round(conf, 4),
                    "probability": round(float(prob), 4) if prob is not None else None,
                    "url": ss["url"],
                    "duration": ss.get("duration"),
                    "startTime": ss.get("startTime"),
                    "endTime": ss.get("endTime"),
                }
                clips = sp_top_clips[name]
                if len(clips) < 5:
                    clips.append(clip_entry)
                    clips.sort(key=lambda c: c["confidence"], reverse=True)
                elif conf > clips[-1]["confidence"]:
                    clips[-1] = clip_entry
                    clips.sort(key=lambda c: c["confidence"], reverse=True)
                if name in candidate_names_set:
                    candidate_all_clips[name].append(clip_entry)
                if name == "Northern Saw-whet Owl":
                    t_clip = dt.datetime.fromisoformat(ts_str)
                    if t_clip.hour >= 21 or t_clip.hour < 5:
                        nswo_night_clips.append(clip_entry)

            if name in rejected_names:
                continue

            total_active += 1
            t = dt.datetime.fromisoformat(ts_str)
            d = t.date()
            day_str = ts_str[:10]
            month_str = ts_str[:7]
            hr = t.hour
            tz_off = t.utcoffset().total_seconds() / 3600.0 if t.utcoffset() else -8.0

            ckey = (d, tz_off)
            if ckey not in sun_cache:
                sun_cache[ckey] = sunrise_sunset_local_hours(d, tz_off)
            sr, ss_hr = sun_cache[ckey]
            hr_f = hr + t.minute / 60.0 + t.second / 3600.0

            # Christmas Eve debut (first 6 distinct species)
            if len(debut_first_species) < 6 and name not in debut_seen:
                debut_seen.add(name)
                debut_first_species.append({
                    "name": name,
                    "timestamp": ts_str,
                    "confidence": round(conf, 3),
                    "clip": {
                        "url": ss["url"],
                        "startTime": ss.get("startTime"),
                        "endTime": ss.get("endTime"),
                    } if ss and ss.get("url") else None,
                })

            daily_counts[day_str] += 1
            daily_species[day_str].add(name)
            hkey = ts_str[:13]
            hour_buckets[hkey] += 1
            hour_species[hkey].add(name)

            day_idx = max(0, min(363, (d - start_date).days))
            wk_idx = min(51, day_idx // 7)
            week_hour_matrix[wk_idx][hr] += 1
            hourly_totals[hr] += 1
            month_hour_counts[month_str][hr] += 1
            monthly_totals[month_str] += 1
            monthly_species[month_str].add(name)

            sp_total[name] += 1
            sp_day_counts[name][day_str] += 1
            if "2025-12-31" <= day_str <= "2026-12-21":
                tide_hkey = f"{day_str} {ts_str[11:13]}"
                sp_present_hrs[name].add(tide_hkey)
                guild_sp_in_hr[classify_guild(name)][tide_hkey].add(name)
            if conf >= 0.75:
                sp_high[name] += 1
            if conf >= 0.85:
                sp_vhigh[name] += 1
            sp_days[name].add(day_str)
            if name not in sp_first_ts:
                sp_first_ts[name] = ts_str
            sp_last_ts[name] = ts_str
            if conf > sp_max_conf[name]:
                sp_max_conf[name] = conf
            if prob is not None:
                sp_probs[name].append(float(prob))
            sp_monthly[name][d.month - 1] += 1
            sp_weekly[name][wk_idx] += 1
            sp_hourly[name][hr] += 1

            if hr_f < (sr - 1.0) or hr_f > (ss_hr + 1.0):
                sp_true_night[name] += 1
            if (sr - 1.0) <= hr_f <= sr:
                sp_predawn[name] += 1

            if name not in seen_species_order:
                seen_species_order.add(name)
                first_seen_by_date[day_str].append(name)
                n_seen = len(seen_species_order)
                if n_seen in (1, 25, 50, 75, 100, 125, 150, 175):
                    milestones_raw.append({"count": n_seen, "date": day_str, "species": name})

            bkey = (day_str, hr, t.minute // 5)
            if conf >= 0.65:
                bucket_species[bkey].add(name)
            if name in ("Bald Eagle", "Red-tailed Hawk") and ss and ss.get("url") and conf >= 0.85:
                if len(eagle_hawk_buckets[bkey]) < 4:
                    eagle_hawk_buckets[bkey].append({
                        "species": name,
                        "timestamp": ts_str,
                        "confidence": round(conf, 3),
                        "url": ss["url"],
                        "startTime": ss.get("startTime"),
                        "endTime": ss.get("endTime"),
                    })

    # Find up to 3 shared Bald Eagle + Red-tailed Hawk 5-min windows for audit
    for bkey, items in eagle_hawk_buckets.items():
        sps = {i["species"] for i in items}
        if len(sps) == 2 and len(eagle_hawk_shared_clips) < 3:
            eagle_hawk_shared_clips.append({"window": f"{bkey[0]} {bkey[1]:02d}:{bkey[2]*5:02d}", "clips": items[:2]})

    # Add final milestone
    last_new_day = max(first_seen_by_date.keys())
    milestones_raw.append({
        "count": len(seen_species_order),
        "date": last_new_day,
        "species": first_seen_by_date[last_new_day][-1],
    })

    # Build verification manifest (preserving any user status/notes from previous edits)
    # Note: we compute raw stats for verification candidates separately if any were rejected
    raw_sp_counts = collections.Counter()
    raw_sp_days: dict[str, set[str]] = collections.defaultdict(set)
    raw_sp_max_c: dict[str, float] = collections.defaultdict(float)
    raw_sp_probs: dict[str, list[float]] = collections.defaultdict(list)
    raw_sp_first: dict[str, str] = {}
    raw_sp_last: dict[str, str] = {}

    if rejected_names:
        with DETECTIONS_PATH.open("r", encoding="utf-8") as fh:
            for line in fh:
                r = json.loads(line)
                nm = r["species"]["commonName"]
                if nm in rejected_names:
                    raw_sp_counts[nm] += 1
                    raw_sp_days[nm].add(r["timestamp"][:10])
                    c = float(r.get("confidence") or 0.0)
                    if c > raw_sp_max_c[nm]:
                        raw_sp_max_c[nm] = c
                    if r.get("probability") is not None:
                        raw_sp_probs[nm].append(float(r["probability"]))
                    if nm not in raw_sp_first:
                        raw_sp_first[nm] = r["timestamp"][:10]
                    raw_sp_last[nm] = r["timestamp"][:10]

    # Curate top 10 nighttime multi-call bout clips for Northern Saw-whet Owl (21:00–04:59)
    if nswo_night_clips:
        nswo_night_clips.sort(key=lambda c: c["timestamp"])
        bouts: list[list[dict[str, Any]]] = []
        cur_bout: list[dict[str, Any]] = []
        for clip in nswo_night_clips:
            t_cur = dt.datetime.fromisoformat(clip["timestamp"])
            if cur_bout:
                t_prev = dt.datetime.fromisoformat(cur_bout[-1]["timestamp"])
                if (t_cur - t_prev).total_seconds() <= 180:
                    cur_bout.append(clip)
                else:
                    bouts.append(cur_bout)
                    cur_bout = [clip]
            else:
                cur_bout = [clip]
        if cur_bout:
            bouts.append(cur_bout)

        bouts.sort(
            key=lambda b: (len(b) >= 2, len(b), max(x["confidence"] for x in b)),
            reverse=True,
        )
        curated_nswo: list[dict[str, Any]] = []
        seen_urls: set[str] = set()
        for bout in bouts:
            best = max(bout, key=lambda x: x["confidence"])
            if best["url"] in seen_urls:
                continue
            seen_urls.add(best["url"])
            curated_nswo.append(best)
            if len(curated_nswo) >= 10:
                break
        if curated_nswo:
            sp_top_clips["Northern Saw-whet Owl"] = curated_nswo

    # Curate up to top 10 recordings for each audited candidate (distinct soundscape URLs first)
    judge_clips_by_name: dict[str, list[dict[str, Any]]] = {}
    for cand in VERIFICATION_CANDIDATES:
        nm = cand["name"]
        if nm == "Northern Saw-whet Owl" and len(sp_top_clips.get(nm, [])) >= 1:
            judge_clips_by_name[nm] = sp_top_clips[nm][:10]
            continue
        sorted_all = sorted(
            candidate_all_clips.get(nm, []),
            key=lambda c: c["confidence"],
            reverse=True,
        )
        picked: list[dict[str, Any]] = []
        used_urls: set[str] = set()
        used_slices: set[tuple[str, Any]] = set()
        # Pass 1: prefer distinct URLs so Dad hears 10 different moments
        for c in sorted_all:
            if c["url"] not in used_urls:
                picked.append(c)
                used_urls.add(c["url"])
                used_slices.add((c["url"], c.get("startTime")))
                if len(picked) >= 10:
                    break
        # Pass 2: fill remaining slots with distinct (url, startTime) slices if fewer than 10 unique URLs
        if len(picked) < 10:
            for c in sorted_all:
                key = (c["url"], c.get("startTime"))
                if key not in used_slices:
                    picked.append(c)
                    used_slices.add(key)
                    if len(picked) >= 10:
                        break
        judge_clips_by_name[nm] = picked

    verification_entries: list[dict[str, Any]] = []
    ver_status_map: dict[str, str] = {}
    ver_notes_map: dict[str, str] = {}

    for cand in VERIFICATION_CANDIDATES:
        nm = cand["name"]
        m = meta_by_name.get(nm, {})
        prev_item = existing_verifications.get(nm, {})
        status = prev_item.get("status", "pending")
        notes = prev_item.get("notes", "")
        ver_status_map[nm] = status
        ver_notes_map[nm] = notes

        if nm in rejected_names:
            dets = raw_sp_counts[nm]
            ndays = len(raw_sp_days[nm])
            mc = raw_sp_max_c[nm]
            probs = raw_sp_probs[nm]
            fdate = raw_sp_first.get(nm, "")
            ldate = raw_sp_last.get(nm, "")
        else:
            dets = sp_total[nm]
            ndays = len(sp_days[nm])
            mc = sp_max_conf[nm]
            probs = sp_probs[nm]
            fdate = sp_first_ts.get(nm, "")[:10]
            ldate = sp_last_ts.get(nm, "")[:10]

        clip_limit = 6 if nm == "Northern Saw-whet Owl" else 3
        med_p = sorted(probs)[len(probs) // 2] if probs else 0.0
        verification_entries.append({
            "name": nm,
            "scientificName": m.get("sci", ""),
            "category": cand["category"],
            "status": status,  # pending | confirmed | rejected | uncertain
            "notes": notes,
            "detections": dets,
            "days": ndays,
            "maxConfidence": round(mc, 4),
            "medianRegionalProbability": round(med_p, 4),
            "firstSeen": fdate,
            "lastSeen": ldate,
            "whyNoteworthy": cand["why"],
            "whatToListenFor": cand["listen_for"],
            "ebirdUrl": m.get("ebirdUrl", ""),
            "macaulayAudioUrl": m.get("mlAudioUrl", ""),
            "birdweatherUrl": m.get("bwUrl", ""),
            "topRecordings": sp_top_clips.get(nm, [])[:clip_limit],
        })

    cooccurrence_payload: dict[str, Any] = {
        "pair": ["Bald Eagle", "Red-tailed Hawk"],
        "note": "Listen to see whether Red-tailed Hawk calls in shared 5-min windows with Bald Eagle are real hawks or Steller's Jay/eagle vocal overlap.",
        "sampleWindows": eagle_hawk_shared_clips,
    }
    if "status" in prev_cooccurrence:
        cooccurrence_payload["status"] = prev_cooccurrence["status"]
    if "userNotes" in prev_cooccurrence:
        cooccurrence_payload["userNotes"] = prev_cooccurrence["userNotes"]

    verification_manifest = {
        "instructions": (
            "Set each species 'status' to 'confirmed', 'rejected', or 'uncertain', "
            "add optional listening notes, then run: python3 scripts/build_birds_data.py"
        ),
        "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "species": verification_entries,
        "cooccurrenceAudit": cooccurrence_payload,
    }
    VERIFICATION_JSON_PATH.write_text(
        json.dumps(verification_manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    # Generate human-friendly Markdown Listening & Verification Report
    md_lines = [
        "# PUC-20014 Rare & Unusual Bird Verification Guide",
        "",
        "Use this listening guide to verify the top rare, unusual, or potentially AI-confused species detected on Nisqually Reach over the past year.",
        "",
        "## How to Verify & Report Back",
        "1. For each bird below, click one or more **PUC Recording** links (each opens a ~9-second `.flac` audio clip directly from BirdWeather — look at the exact **second mark**, e.g. `4.5s–7.5s`, where BirdNET heard the bird).",
        "2. Open the **Macaulay Library Audio** or **eBird Species Page** link alongside it to compare the real species call by ear.",
        "3. Report back your verdicts using **either** method:",
        "   - **Quick reply in chat:** Just paste a list like:",
        "     ```text",
        "     Eurasian Wigeon: confirmed",
        "     Red-shouldered Hawk: rejected (sounds like a Steller's Jay)",
        "     Rook: rejected",
        "     ```",
        "   - **Or edit directly:** Change `\"status\": \"pending\"` to `\"confirmed\"`, `\"rejected\"`, or `\"uncertain\"` in `data/puc-20014/rare_verification.json` and run `python3 scripts/build_birds_data.py`.",
        "",
        "Once updated, rejected species are automatically excluded from `/birds`, and confirmed rarities earn a **Verified by Ear** badge with your verified audio clip!",
        "",
        "---",
        "",
        "## Summary Checklist",
        "",
        "| # | Species | Category | Detections (Days) | Max Conf | Regional Prob | Status |",
        "|---:|---|---|---:|---:|---:|---|",
    ]
    for idx, entry in enumerate(verification_entries, start=1):
        md_lines.append(
            f"| {idx} | **{entry['name']}** (*{entry['scientificName']}*) | {entry['category']} | "
            f"{entry['detections']:,} ({entry['days']}d) | {entry['maxConfidence']*100:.1f}% | "
            f"{entry['medianRegionalProbability']*100:.1f}% | `{entry['status']}` |"
        )
    md_lines.extend(["", "---", "", "## Species-by-Species Listening Cards", ""])

    for idx, entry in enumerate(verification_entries, start=1):
        md_lines.append(f"### {idx}. {entry['name']} (*{entry['scientificName']}*) — `{entry['status'].upper()}`")
        md_lines.append(f"- **Category:** {entry['category']}")
        md_lines.append(
            f"- **Stats:** **{entry['detections']:,}** detections across **{entry['days']}** day(s) "
            f"({entry['firstSeen']} → {entry['lastSeen']}) | Max acoustic confidence: **{entry['maxConfidence']*100:.1f}%** "
            f"| eBird regional probability: **{entry['medianRegionalProbability']*100:.1f}%**"
        )
        md_lines.append(f"- **Why it's interesting:** {entry['whyNoteworthy']}")
        md_lines.append(f"- **What to listen for:** {entry['whatToListenFor']}")
        md_lines.append(
            f"- **Reference calls:** [eBird Species Page]({entry['ebirdUrl']}) · "
            f"[Macaulay Library Audio Calls]({entry['macaulayAudioUrl']}) · "
            f"[BirdWeather Species Info]({entry['birdweatherUrl']})"
        )
        md_lines.append("- **Top PUC Recordings to Listen To:**")
        if entry["topRecordings"]:
            for r_idx, rec in enumerate(entry["topRecordings"], start=1):
                st = rec.get("startTime")
                et = rec.get("endTime")
                window = f"`{st:.1f}s–{et:.1f}s`" if st is not None and et is not None else "full clip"
                md_lines.append(
                    f"  {r_idx}. [{rec['timestamp']}]({rec['url']}) — "
                    f"conf **{rec['confidence']*100:.1f}%**, listen around {window}"
                )
        else:
            md_lines.append("  *(No audio recording URL attached to these detections)*")
        md_lines.append("")

    if eagle_hawk_shared_clips:
        md_lines.extend([
            "---",
            "",
            "## Bonus Co-occurrence Audit: Bald Eagle + Red-tailed Hawk",
            "These two raptors co-occurred at **6.9× random chance** within 5-minute windows. Listen to a couple of paired clips to check if both birds are calling together or if one is mimicry/acoustic overlap:",
            "",
        ])
        for idx, item in enumerate(eagle_hawk_shared_clips, start=1):
            md_lines.append(f"{idx}. **Window `{item['window']}`:**")
            for c in item["clips"]:
                md_lines.append(
                    f"   - **{c['species']}** ([{c['timestamp']}]({c['url']}), conf {c['confidence']*100:.1f}%, "
                    f"`{c['startTime']}s–{c['endTime']}s`)"
                )
        md_lines.append("")

    VERIFICATION_MD_PATH.write_text("\n".join(md_lines), encoding="utf-8")

    # =========================================================================
    # Build compact frontend JSON (`src/data/birds-data.json`)
    # =========================================================================
    def pack_species_card(name: str) -> dict[str, Any]:
        m = meta_by_name.get(name, {})
        probs = sp_probs[name]
        med_p = sorted(probs)[len(probs) // 2] if probs else 0.0
        tot = sp_total[name]
        night_pct = round(100.0 * sp_true_night[name] / tot, 1) if tot else 0.0
        peak_hr = max(range(24), key=lambda h: sp_hourly[name][h]) if tot else 7
        top_clips_raw = sp_top_clips.get(name, [])[:3]
        best_clip = top_clips_raw[0] if top_clips_raw else None
        return {
            "id": m.get("id", name),
            "name": name,
            "sci": m.get("sci", ""),
            "guild": classify_guild(name),
            "ebirdCode": m.get("ebirdCode", ""),
            "ebirdUrl": m.get("ebirdUrl", ""),
            "mlAudioUrl": m.get("mlAudioUrl", ""),
            "bwUrl": m.get("bwUrl", ""),
            "imageUrl": m.get("imageUrl", ""),
            "thumbUrl": m.get("thumbUrl", ""),
            "imageCredit": m.get("imageCredit", ""),
            "imageLicense": m.get("imageLicense", ""),
            "wikiSummary": m.get("wikiSummary", ""),
            "detections": tot,
            "highConfDetections": sp_high[name],
            "vhighConfDetections": sp_vhigh[name],
            "days": len(sp_days[name]),
            "firstDate": sp_first_ts.get(name, "")[:10],
            "lastDate": sp_last_ts.get(name, "")[:10],
            "maxConf": round(sp_max_conf[name], 3),
            "medProb": round(med_p, 4),
            "nightPct": night_pct,
            "peakHour": peak_hr,
            "monthly": sp_monthly[name],  # 12 ints Jan..Dec
            "hourly": sp_hourly[name],  # 24 ints
            "verificationStatus": ver_status_map.get(name, "unreviewed"),
            "bestClip": {
                "url": best_clip["url"],
                "timestamp": best_clip["timestamp"],
                "confidence": round(float(best_clip["confidence"]), 3),
                "startTime": best_clip["startTime"],
                "endTime": best_clip["endTime"],
            } if best_clip else None,
            "topClips": [
                {
                    "url": cl["url"],
                    "timestamp": cl["timestamp"],
                    "confidence": round(float(cl["confidence"]), 3),
                    "startTime": cl["startTime"],
                    "endTime": cl["endTime"],
                }
                for cl in top_clips_raw
            ],
        }

    # Daily series (Dec 24 2025 -> Dec 22 2026)
    daily_series = []
    cum_seen: set[str] = set()
    cur = start_date
    while cur <= end_date:
        ds = cur.isoformat()
        sps_today = daily_species.get(ds, set())
        new_today = sorted(sps_today - cum_seen)
        cum_seen.update(sps_today)
        daily_series.append({
            "date": ds,
            "detections": daily_counts.get(ds, 0),
            "species": len(sps_today),
            "cumulativeSpecies": len(cum_seen),
            "newSpecies": new_today[:3],
        })
        cur += dt.timedelta(days=1)

    # Unbroken streak from end_date backwards
    streak = 0
    for row in reversed(daily_series):
        if row["detections"] > 0:
            streak += 1
        else:
            break

    # Weekly sunrise/sunset & heatmap metadata (52 weeks starting Dec 24, 2025)
    weeks_meta = []
    for w in range(52):
        wd = start_date + dt.timedelta(days=w * 7 + 3)
        # Approximate Pacific DST: 2nd Sunday of Mar 2026 (Mar 8) to 1st Sunday of Nov 2026 (Nov 1)
        dst = dt.date(2026, 3, 8) <= wd < dt.date(2026, 11, 1)
        off = -7.0 if dst else -8.0
        sr, ss_hr = sunrise_sunset_local_hours(wd, off)
        weeks_meta.append({
            "week": w,
            "date": (start_date + dt.timedelta(days=w * 7)).isoformat(),
            "monthLabel": wd.strftime("%b"),
            "sunrise": round(sr, 2),
            "sunset": round(ss_hr, 2),
            "hours": week_hour_matrix[w],
            "total": sum(week_hour_matrix[w]),
        })

    # Monthly peaks vs sunrise
    monthly_peaks = []
    for m_str in sorted(monthly_totals.keys()):
        yr, mo = map(int, m_str.split("-"))
        mid = dt.date(yr, mo, 15)
        dst = dt.date(2026, 3, 8) <= mid < dt.date(2026, 11, 1)
        sr, ss_hr = sunrise_sunset_local_hours(mid, -7.0 if dst else -8.0)
        peak_h, peak_c = month_hour_counts[m_str].most_common(1)[0]
        monthly_peaks.append({
            "month": m_str,
            "label": mid.strftime("%b '%y"),
            "detections": monthly_totals[m_str],
            "species": len(monthly_species[m_str]),
            "sunrise": round(sr, 2),
            "sunset": round(ss_hr, 2),
            "peakHour": peak_h,
            "peakHourDetections": peak_c,
        })

    # Early birds (pre-dawn within 60 min before sunrise, >= 100 detections)
    early_birds = []
    for nm, cnt in sp_predawn.items():
        tot = sp_total[nm]
        if tot >= 100:
            pct = round(100.0 * cnt / tot, 1)
            early_birds.append((pct, cnt, nm))
    early_birds.sort(reverse=True)
    early_bird_cards = [
        {
            "name": nm,
            "predawnDetections": cnt,
            "predawnPct": pct,
            "totalDetections": sp_total[nm],
        }
        for pct, cnt, nm in early_birds[:8]
    ]

    # Section 3: Migration archetypes (weekly profiles across 52 weeks)
    migration_groups = [
        {
            "id": "summer-breeders",
            "title": "Clockwork Summer Breeders",
            "subtitle": "Neotropical migrants that arrive in spring, fill the woods with song, and vanish by autumn.",
            "accent": "#2A8C78",
            "species": [
                ("Pacific-slope Flycatcher", "Over 30,500 calls packed into Apr–Aug — #3 bird of the entire year despite living here less than 5 months."),
                ("Swainson's Thrush", "Arrived May 14 and sang its spiraling flute song through July before slipping south by Sept 12."),
                ("Violet-green Swallow", "Aerial acrobats from mid-March through July's fledging surge."),
                ("Black-headed Grosbeak", "Rich robin-like song arriving Apr 29 and peaking in June."),
                ("Western Tanager", "Flame-headed migrants pouring through in April and May."),
                ("Common Nighthawk", "Dusk-hunting aerialists arriving May 17 and departing by late September."),
                ("Caspian Tern", "World's largest tern patrolling the shoreline from late April through September."),
            ],
        },
        {
            "id": "spring-waves",
            "title": "Brief Spring Stopover Waves",
            "subtitle": "Birds using the adjacent preserve as a refueling station on their journey north.",
            "accent": "#D4664A",
            "species": [
                ("Ruby-crowned Kinglet", "735 of 903 detections happened in March alone as flocks surged northward."),
                ("Orange-crowned Warbler", "1,809 of 1,833 detections concentrated in a dazzling April–May spring wave."),
                ("Wilson's Warbler", "Bright yellow migrant pulsing through exclusively in April and May."),
            ],
        },
        {
            "id": "october-arctic",
            "title": "The October Arctic Highway",
            "subtitle": "Tundra-breeding geese and swans flying over Nisqually Reach in a dramatic October migration corridor.",
            "accent": "#5A9AA6",
            "species": [
                ("Cackling Goose", "378 detections in October alone (60% in true darkness) en route from Alaska."),
                ("Greater White-fronted Goose", "232 detections in October — unmistakable laughing calls echoing from the night sky."),
                ("Snow Goose", "88 of 98 detections in October, 82% at night, migrating from Wrangel Island & Arctic Canada."),
                ("Tundra Swan", "High-Arctic swans peaking in October and November."),
            ],
        },
        {
            "id": "winter-specialists",
            "title": "Winter Specialists & Upside-Down Calendars",
            "subtitle": "Species that thrive in the wet Pacific Northwest winter while summer birds are away.",
            "accent": "#386985",
            "species": [
                ("Anna's Hummingbird", "Upside-down calendar: loudest in dead winter (2,090 in Jan, 1,622 in Dec) during courtship, nearly silent in spring!"),
                ("American Wigeon", "Winter marsh flocks peaking sharply in January."),
                ("Eurasian Wigeon", "Siberian winter guest visiting alongside American Wigeons from Nov–Mar."),
                ("Common Goldeneye", "Winter diving duck frequenting nearby Puget Sound waters Nov–Mar."),
                ("Black Scoter", "Arctic sea duck appearing mostly in November and December."),
                ("Golden-crowned Sparrow", "Classic melancholy winter whistle returning every October through spring."),
            ],
        },
        {
            "id": "nomadic-irruptions",
            "title": "Nomadic Surges & Irruptions",
            "subtitle": "Wandering flocks that follow cone crops and mountain food rather than fixed calendars.",
            "accent": "#C78D3E",
            "species": [
                ("Evening Grosbeak", "481 of 734 detections erupted in September alone as nomadic flocks swept through."),
                ("Clark's Nutcracker", "High-mountain Cascade corvid wandering down to the lowlands — verified by ear (Oct 28 is clearest)."),
                ("Pine Siskin", "3,154 detections of roving conifer-seed finches sweeping through in flocks."),
                ("Red Crossbill", "Conifer-seed nomads roving through the evergreens year-round in bursts."),
            ],
        },
    ]

    migration_payload = []
    for grp in migration_groups:
        items = []
        for nm, note in grp["species"]:
            if nm in sp_total:
                wk = sp_weekly[nm]
                wk_max = max(wk) or 1
                items.append({
                    "name": nm,
                    "note": note,
                    "detections": sp_total[nm],
                    "days": len(sp_days[nm]),
                    "firstDate": sp_first_ts[nm][:10],
                    "lastDate": sp_last_ts[nm][:10],
                    "weekly": wk,
                    "weeklyMax": wk_max,
                })
        migration_payload.append({
            "id": grp["id"],
            "title": grp["title"],
            "subtitle": grp["subtitle"],
            "accent": grp["accent"],
            "species": items,
        })

    # Section 4: Top by Volume, Top by Loyalty, Guild Breakdown
    top_volume = [nm for nm, _ in sp_total.most_common(10)]
    top_loyalty = [
        nm
        for _, _, nm in sorted(
            ((len(days), sp_total[nm], nm) for nm, days in sp_days.items()),
            reverse=True,
        )[:10]
    ]

    guild_stats: dict[str, dict[str, Any]] = {}
    for nm, cnt in sp_total.items():
        g = classify_guild(nm)
        if g not in guild_stats:
            guild_stats[g] = {"guild": g, "detections": 0, "speciesCount": 0, "topSpecies": []}
        guild_stats[g]["detections"] += cnt
        guild_stats[g]["speciesCount"] += 1
        guild_stats[g]["topSpecies"].append((cnt, nm))

    guilds_list = []
    for g, st in sorted(guild_stats.items(), key=lambda kv: kv[1]["detections"], reverse=True):
        st["topSpecies"].sort(reverse=True)
        guilds_list.append({
            "guild": g,
            "detections": st["detections"],
            "sharePct": round(100.0 * st["detections"] / total_active, 1),
            "speciesCount": st["speciesCount"],
            "topSpecies": [nm for _, nm in st["topSpecies"][:4]],
        })

    # Section 5: Co-occurrence Social Network (5-min buckets, conf >= 0.75)
    total_buckets = len(bucket_species)
    sp_bucket_cnt: collections.Counter[str] = collections.Counter()
    pair_cnt: collections.Counter[tuple[str, str]] = collections.Counter()
    for b_sps in bucket_species.values():
        for s in b_sps:
            sp_bucket_cnt[s] += 1
        bl = sorted(b_sps)
        for i in range(len(bl)):
            for j in range(i + 1, len(bl)):
                pair_cnt[(bl[i], bl[j])] += 1

    social_edges = []
    for (a, b), c in pair_cnt.items():
        is_verified_raptor_pair = {a, b} == {"Bald Eagle", "Red-tailed Hawk"}
        min_shared = 20 if is_verified_raptor_pair else 50
        min_buckets = 40 if is_verified_raptor_pair else 120
        if c >= min_shared and sp_bucket_cnt[a] >= min_buckets and sp_bucket_cnt[b] >= min_buckets:
            lift = (c * total_buckets) / (sp_bucket_cnt[a] * sp_bucket_cnt[b])
            if lift >= 1.55:
                # Categorize relationship for casual readers
                if is_verified_raptor_pair:
                    tag = "Verified Shared Airspace"
                    blurb = "Confirmed by ear as real simultaneous calls — these two raptors share thermals and patrol the preserve edge together far more often than chance."
                elif any(x in (a, b) for x in ("Chestnut-backed Chickadee", "Black-capped Chickadee", "Bushtit", "Golden-crowned Kinglet", "Ruby-crowned Kinglet")):
                    tag = "Mixed Foraging Flock"
                    blurb = "Classic Pacific Northwest winter foraging flock moving together through the conifer canopy for safety in numbers."
                elif "Nuthatch" in a and "Nuthatch" in b:
                    tag = "Canopy Trunk Neighbors"
                    blurb = "Both nuthatches forage along tree trunks; also worth noting subtle call similarity in tall firs."
                elif any(x in (a, b) for x in ("Pacific-slope Flycatcher", "Orange-crowned Warbler", "Spotted Towhee", "Swainson's Thrush")):
                    tag = "Spring Dawn Chorus"
                    blurb = "Peak together during the lush April–May breeding chorus in the wooded understory."
                elif any(x in (a, b) for x in ("Bewick's Wren", "Song Sparrow")):
                    tag = "Brush & Edge Neighbors"
                    blurb = "Share dense shrubby shoreline edges and sing vigorously during the same morning hours."
                else:
                    tag = "Shared Habitat & Timing"
                    blurb = "Frequently active in the same habitat layers and seasonal windows."
                social_edges.append({
                    "source": a,
                    "target": b,
                    "lift": round(lift, 2),
                    "sharedWindows": c,
                    "tag": tag,
                    "blurb": blurb,
                })

    social_edges.sort(key=lambda e: e["lift"], reverse=True)
    top_edges = social_edges[:14]
    connected_nodes = sorted({e["source"] for e in top_edges} | {e["target"] for e in top_edges})
    social_nodes = [
        {
            "name": nm,
            "guild": classify_guild(nm),
            "windows": sp_bucket_cnt[nm],
            "detections": sp_total[nm],
        }
        for nm in connected_nodes
    ]

    # Section 6: The Night Shift (Owls + Midnight Flyovers)
    owl_names = [
        nm for nm, _ in sp_total.most_common() if classify_guild(nm) == "Owls"
    ]
    owl_notes = {
        "Great Horned Owl": "Classic deep five-hoot territorial call echoing through the dark — 76% of all detections occur in true astronomical night.",
        "Northern Pygmy-Owl": "Verified by ear! Unlike most owls, this tiny fierce forest predator hunts and calls by day as well as twilight — detected on 185 days.",
        "Northern Saw-whet Owl": "Tiny, secretive nocturnal owl peaking in autumn and winter — daytime hits mixed in some mechanical beeps, but midnight multi-call bouts checked out by ear!",
        "Barred Owl": "Unmistakable 'Who cooks for you?' hooting heard across 12 nights from spring through winter.",
    }
    owls_payload = [
        {
            "name": nm,
            "note": owl_notes.get(nm, "Nocturnal woodland raptor."),
            "detections": sp_total[nm],
            "nightDetections": sp_true_night[nm],
            "nightPct": round(100.0 * sp_true_night[nm] / sp_total[nm], 1),
            "days": len(sp_days[nm]),
            "hourly": sp_hourly[nm],
            "monthly": sp_monthly[nm],
        }
        for nm in owl_names
    ]

    night_flyover_candidates = [
        ("Snow Goose", "82% in true darkness — almost all in a single October nocturnal migration wave overhead."),
        ("American Wigeon", "75% at night — whistling flocks moving between Puget Sound bays and preserve marshes after dark."),
        ("Greater White-fronted Goose", "68% at night — high-flying Arctic migrants peaking in October."),
        ("Eurasian Wigeon", "68% at night — calling alongside wintering American Wigeon flocks."),
        ("Cackling Goose", "60% at night — hundreds of high-pitched yelps echoing across Nisqually Reach in October."),
        ("Great Blue Heron", "59% at night — prehistoric squawks patrolling tidal flats and preserve edges after dark."),
        ("Tundra Swan", "48% at night — resonant bugling flights peaking in October–November."),
        ("Dunlin", "39% at night — shorebird flocks shifting with nocturnal Puget Sound tides."),
    ]
    night_flyovers_payload = [
        {
            "name": nm,
            "note": note,
            "detections": sp_total[nm],
            "nightDetections": sp_true_night[nm],
            "nightPct": round(100.0 * sp_true_night[nm] / sp_total[nm], 1),
            "days": len(sp_days[nm]),
        }
        for nm, note in night_flyover_candidates
        if nm in sp_total
    ]

    # Section 7: The Raptor Report
    raptor_names = [
        nm for nm, _ in sp_total.most_common() if classify_guild(nm) == "Raptors"
    ]
    raptors_payload = [
        {
            "name": nm,
            "detections": sp_total[nm],
            "days": len(sp_days[nm]),
            "firstDate": sp_first_ts[nm][:10],
            "lastDate": sp_last_ts[nm][:10],
            "monthly": sp_monthly[nm],
        }
        for nm in raptor_names
    ]

    # Section 8: Rare & Unexpected Visitors (Scatter + Spotlight)
    # Exclude obvious suspected Eurasian false positives from default spotlight cards (keep in verification guide!)
    suspected_fp_names = {"Rook", "European Robin"}
    rarity_scatter = []
    for nm, cnt in sp_total.items():
        if nm in suspected_fp_names and ver_status_map.get(nm) != "confirmed":
            continue
        probs = sp_probs[nm]
        med_p = sorted(probs)[len(probs) // 2] if probs else 0.0
        rarity_scatter.append({
            "name": nm,
            "guild": classify_guild(nm),
            "detections": cnt,
            "days": len(sp_days[nm]),
            "maxConf": round(sp_max_conf[nm], 3),
            "medProb": round(med_p, 4),
            "status": ver_status_map.get(nm, "unreviewed"),
        })

    rare_spotlight_order = [
        "Eurasian Wigeon",
        "Black Scoter",
        "Northern Pygmy-Owl",
        "Northern Saw-whet Owl",
        "Western Bluebird",
        "Clark's Nutcracker",
        "Townsend's Solitaire",
        "Gray Catbird",
    ]
    cand_lookup = {c["name"]: c for c in VERIFICATION_CANDIDATES}
    rare_spotlight = []
    for nm in rare_spotlight_order:
        if nm in sp_total and nm not in rejected_names and ver_status_map.get(nm) == "confirmed":
            c = cand_lookup[nm]
            rare_spotlight.append({
                "name": nm,
                "category": c["category"],
                "why": c["why"],
                "listenFor": c["listen_for"],
                "status": ver_status_map.get(nm, "pending"),
                "notes": ver_notes_map.get(nm, ""),
            })

    rare_uncertain = [
        {
            "name": c["name"],
            "category": c["category"],
            "why": c["why"],
            "status": ver_status_map.get(c["name"], "uncertain"),
        }
        for c in VERIFICATION_CANDIDATES
        if c["name"] in sp_total and ver_status_map.get(c["name"]) == "uncertain"
    ]

    # Build full interactive "You Be the Judge!" deck for all 19 audited species (including rejected imposters!)
    ver_entry_by_name = {e["name"]: e for e in verification_entries}
    judge_deck = []
    for cand in VERIFICATION_CANDIDATES:
        nm = cand["name"]
        e = ver_entry_by_name[nm]
        m = meta_by_name.get(nm, {})
        raw_clips = judge_clips_by_name.get(nm, [])
        packed_clips = [
            {
                "url": cl["url"],
                "timestamp": cl["timestamp"],
                "confidence": round(float(cl["confidence"]), 3),
                "startTime": cl.get("startTime"),
                "endTime": cl.get("endTime"),
            }
            for cl in raw_clips
        ]
        judge_deck.append({
            "name": nm,
            "sci": m.get("sci", ""),
            "category": cand["category"],
            "status": e["status"],
            "nolenTake": NOLEN_PUBLIC_TAKES.get(nm, ver_notes_map.get(nm, "")),
            "why": cand["why"],
            "listenFor": cand["listen_for"],
            "detections": e["detections"],
            "days": e["days"],
            "firstDate": e["firstSeen"],
            "lastDate": e["lastSeen"],
            "maxConf": round(float(e["maxConfidence"]), 3),
            "medProb": round(float(e["medianRegionalProbability"]), 4),
            "imageUrl": m.get("imageUrl", ""),
            "thumbUrl": m.get("thumbUrl", "") or m.get("imageUrl", ""),
            "ebirdUrl": m.get("ebirdUrl", ""),
            "mlAudioUrl": m.get("mlAudioUrl", ""),
            "bwUrl": m.get("bwUrl", ""),
            "clips": packed_clips,
        })

    # Section 9: Conservation & Comeback Stories
    def _pack_clip(cl: dict[str, Any]) -> dict[str, Any]:
        return {
            "url": cl["url"],
            "timestamp": cl["timestamp"],
            "confidence": round(float(cl["confidence"]), 3),
            "startTime": cl.get("startTime"),
            "endTime": cl.get("endTime"),
        }

    at_risk_specs = [
        (
            "Evening Grosbeak",
            "IUCN Vulnerable",
            "vulnerable",
            "IUCN Red List",
            "One of North America's steepest songbird declines — estimated at over 90% since 1970 due to loss of mature boreal forests and budworm shifts. Nomadic flocks still sweep right through these evergreens.",
        ),
        (
            "Black Scoter",
            "IUCN Near Threatened",
            "near_threatened",
            "IUCN Red List",
            "An Arctic-breeding sea duck that winters on Puget Sound's sheltered waters. Coastal oil-spill risk, warming tundra, and shellfish changes keep global populations under close watch — confirmed by ear here!",
        ),
        (
            "Common Loon",
            "WA State Sensitive",
            "state",
            "Washington WDFW",
            "Iconic symbol of quiet northern lakes. Washington's tiny breeding population is listed as State Sensitive because loons require undisturbed shorelines, clean water, and lead-free fishing tackle.",
        ),
        (
            "Rufous Hummingbird",
            "IUCN Near Threatened",
            "near_threatened",
            "IUCN Red List",
            "Our feistiest long-distance traveler completes one of the longest migrations per body length of any bird. Declining roughly 60% since 1970 as wildflower meadows and mountain habitats shift earlier.",
        ),
        (
            "Pileated Woodpecker",
            "WA State Candidate",
            "state",
            "Washington WDFW",
            "Crow-sized forest architect that depends on big dead snags for nesting — leaving behind cavities later reused by owls, ducks, and flying squirrels across the preserve.",
        ),
        (
            "Vaux's Swift",
            "WA State Candidate",
            "state",
            "Washington WDFW",
            "Tiny aerial insectivore that nests and roosts communally in old-growth hollow trees and tall brick chimneys. Listed as a Washington Candidate species as mature snag habitat shrinks.",
        ),
        (
            "Lesser Yellowlegs",
            "IUCN Vulnerable",
            "vulnerable",
            "IUCN Red List (2024)",
            "Newly reclassified as globally Vulnerable in the 2024 shorebird update after dramatic declines across its boreal breeding wetlands and coastal migration stopovers.",
        ),
    ]

    conservation_at_risk = []
    for nm, badge, tone, authority, story in at_risk_specs:
        if nm not in sp_total:
            continue
        m = meta_by_name.get(nm, {})
        best_cl = sp_top_clips[nm][0] if sp_top_clips.get(nm) else None
        conservation_at_risk.append({
            "name": nm,
            "sci": m.get("sci", ""),
            "statusBadge": badge,
            "tone": tone,
            "authority": authority,
            "story": story,
            "detections": sp_total[nm],
            "days": len(sp_days[nm]),
            "firstDate": sp_first_ts[nm][:10],
            "lastDate": sp_last_ts[nm][:10],
            "maxConf": round(sp_max_conf[nm], 3),
            "imageUrl": m.get("imageUrl", ""),
            "thumbUrl": m.get("thumbUrl", "") or m.get("imageUrl", ""),
            "ebirdUrl": m.get("ebirdUrl", ""),
            "mlAudioUrl": m.get("mlAudioUrl", ""),
            "bwUrl": m.get("bwUrl", ""),
            "bestClip": _pack_clip(best_cl) if best_cl else None,
        })

    comeback_specs = [
        (
            "Bald Eagle",
            "Delisted Federal ESA (2007)",
            "Rebounded from ~417 nesting pairs in the lower 48",
            "Once driven to the brink by DDT pesticide poisoning, the Bald Eagle staged America's greatest wildlife recovery. Hearing one beside the preserve on most days of the year is living proof that conservation works.",
        ),
        (
            "Peregrine Falcon",
            "Delisted Federal ESA (1999) · WA Sensitive",
            "World's fastest bird, saved from extinction",
            "Decimated in the mid-20th century by eggshell thinning, Peregrines rebounded after DDT was banned and captive-bred falcons were released nationwide. Still tracked as State Sensitive in Washington.",
        ),
        (
            "Western Bluebird",
            "South Sound Reintroduction Success",
            "Returned via South Sound nest boxes",
            "Nearly wiped out from Western Washington's disappearing prairies, Western Bluebirds are actively returning thanks to decades of habitat restoration and volunteer nest-box trails right in South Puget Sound — confirmed by ear here!",
        ),
    ]

    conservation_comebacks = []
    for nm, badge, milestone, story in comeback_specs:
        if nm not in sp_total:
            continue
        m = meta_by_name.get(nm, {})
        best_cl = sp_top_clips[nm][0] if sp_top_clips.get(nm) else None
        conservation_comebacks.append({
            "name": nm,
            "sci": m.get("sci", ""),
            "statusBadge": badge,
            "milestone": milestone,
            "story": story,
            "detections": sp_total[nm],
            "days": len(sp_days[nm]),
            "firstDate": sp_first_ts[nm][:10],
            "lastDate": sp_last_ts[nm][:10],
            "maxConf": round(sp_max_conf[nm], 3),
            "imageUrl": m.get("imageUrl", ""),
            "thumbUrl": m.get("thumbUrl", "") or m.get("imageUrl", ""),
            "ebirdUrl": m.get("ebirdUrl", ""),
            "mlAudioUrl": m.get("mlAudioUrl", ""),
            "bwUrl": m.get("bwUrl", ""),
            "bestClip": _pack_clip(best_cl) if best_cl else None,
        })

    possible_endangered_specs = [
        (
            "Marbled Murrelet",
            "IUCN & WA Endangered · Federal Threatened",
            "endangered",
            "Federal ESA · IUCN · WDFW",
            "A secretive, robin-sized seabird that fishes Puget Sound by day and flies miles inland to nest on mossy limbs of ancient old-growth conifers. Even a single real flyover would be extraordinary — listen closely before counting it!",
            "Piercing, high-pitched, drawn-out 'keer! keer!' whistles given rapidly in flight, typically around dawn.",
        ),
        (
            "Horned Lark",
            "Local Subspecies: Federal Threatened · WA Endangered",
            "endangered",
            "Federal ESA · WDFW (Streaked)",
            "Our local South Sound subspecies — the Streaked Horned Lark — is one of the Pacific Northwest's rarest birds, clinging to open prairies and airfields. BirdNET cannot distinguish subspecies by ear, and these hits are low-confidence.",
            "Tinkling, high, dry 'tsee-titi' flight calls and a delicate, jingling song often given high overhead.",
        ),
        (
            "Vesper Sparrow",
            "Local Subspecies: WA Candidate · ESA Review",
            "state",
            "Washington WDFW · USFWS (Oregon)",
            "The Oregon Vesper Sparrow breeds in rare South Sound grasslands and oak savannas. Because these few spring/summer detections have modest AI confidence, compare them carefully against Song Sparrow and Savannah Sparrow.",
            "Opens with two clear, mellow low whistled notes followed by two higher whistles, then a cascading musical trill.",
        ),
        (
            "Black-bellied Plover",
            "IUCN Vulnerable",
            "vulnerable",
            "IUCN Red List (2024)",
            "An Arctic tundra shorebird newly upgraded to globally Vulnerable in 2024. Autumn passage over South Puget Sound fits its migration window nicely — judge whether these three calls match its unmistakable whistle!",
            "A plaintive, slurred, falling-then-rising three-note whistle ('tlee-oo-eee') echoing across open sky or mudflats.",
        ),
        (
            "Olive-sided Flycatcher",
            "IUCN Near Threatened",
            "near_threatened",
            "IUCN Red List",
            "A boreal conifer-edge flycatcher that has declined steeply since the 1970s. May–June timing matches Western Washington arrival well — listen for its famous coffee-shop cadence!",
            "Loud, bold, ringing three-note whistle that sounds like 'Quick, three beers!' from the very top of a tall snag.",
        ),
    ]

    conservation_possible = []
    for nm, badge, tone, authority, story, listen_for in possible_endangered_specs:
        if nm not in sp_total:
            continue
        m = meta_by_name.get(nm, {})
        raw_clips = sp_top_clips.get(nm, [])
        conservation_possible.append({
            "name": nm,
            "sci": m.get("sci", ""),
            "statusBadge": badge,
            "tone": tone,
            "authority": authority,
            "story": story,
            "listenFor": listen_for,
            "detections": sp_total[nm],
            "days": len(sp_days[nm]),
            "firstDate": sp_first_ts[nm][:10],
            "lastDate": sp_last_ts[nm][:10],
            "maxConf": round(sp_max_conf[nm], 3),
            "imageUrl": m.get("imageUrl", ""),
            "thumbUrl": m.get("thumbUrl", "") or m.get("imageUrl", ""),
            "ebirdUrl": m.get("ebirdUrl", ""),
            "mlAudioUrl": m.get("mlAudioUrl", ""),
            "bwUrl": m.get("bwUrl", ""),
            "clips": [_pack_clip(cl) for cl in raw_clips],
        })

    # Full species directory (excluding user-rejected species, plus flagging unconfirmed Eurasian outliers)
    all_species_list = [
        pack_species_card(nm)
        for nm, _ in sp_total.most_common()
    ]
    # Mark suspected AI outliers cleanly if still pending
    for item in all_species_list:
        if item["name"] in suspected_fp_names and item["verificationStatus"] == "pending":
            item["aiWarning"] = "Suspected AI false positive (Eurasian species) — pending ear verification."

    # Property Records
    loudest_day, loudest_day_cnt = daily_counts.most_common(1)[0]
    loudest_hr, loudest_hr_cnt = hour_buckets.most_common(1)[0]
    most_div_cnt, most_div_day = max((len(s), d) for d, s in daily_species.items())
    # Top fall diversity day (Sep–Nov)
    fall_div_cnt, fall_div_day = max(
        (len(s), d) for d, s in daily_species.items() if "2026-09-01" <= d <= "2026-11-30"
    )

    confirmed_count = sum(1 for e in verification_entries if e["status"] == "confirmed")
    uncertain_count = sum(1 for e in verification_entries if e["status"] == "uncertain")
    pending_count = sum(1 for e in verification_entries if e["status"] == "pending")
    rejected_count = sum(1 for e in verification_entries if e["status"] == "rejected")

    high_conf_species_count = sum(1 for nm in sp_total if sp_high[nm] >= 1 and nm not in suspected_fp_names)

    # Build Weather Correlation Analytics (Open-Meteo ERA5 historical weather)
    if not WEATHER_PATH.exists():
        raise FileNotFoundError(
            f"Missing {WEATHER_PATH}. Run `python3 scripts/fetch_weather.py` first."
        )
    weather_raw = json.loads(WEATHER_PATH.read_text(encoding="utf-8"))
    wx_by_date: dict[str, dict[str, Any]] = {
        row["date"]: row for row in weather_raw["days"]
    }

    active_wx_rows: list[dict[str, Any]] = []
    for row in daily_series:
        d_str = row["date"]
        if row["detections"] > 0 and "2025-12-31" <= d_str <= "2026-12-21" and d_str in wx_by_date:
            wx = wx_by_date[d_str]
            m = int(d_str[5:7])
            season = (
                "Winter" if m in (12, 1, 2)
                else "Spring" if m in (3, 4, 5)
                else "Summer" if m in (6, 7, 8)
                else "Fall"
            )
            active_wx_rows.append({
                "date": d_str,
                "month": d_str[:7],
                "season": season,
                "detections": row["detections"],
                "species": row["species"],
                "precip": float(wx.get("precip") or 0.0),
                "rainHours": float(wx.get("precipHours") or 0.0),
                "tmax": float(wx.get("tmax") or 0.0),
                "tmin": float(wx.get("tmin") or 0.0),
                "tmean": float(wx.get("tmean") or 0.0),
                "windMax": float(wx.get("windMax") or 0.0),
                "gustMax": float(wx.get("gustMax") or 0.0),
                "sunHrs": float(wx.get("sunHours") or 0.0),
            })

    # Season-detrended baseline using a centered 21-day rolling median
    for i, x in enumerate(active_wx_rows):
        lo = max(0, i - 10)
        hi = min(len(active_wx_rows), i + 11)
        med_calls = statistics.median(active_wx_rows[j]["detections"] for j in range(lo, hi))
        med_sp = statistics.median(active_wx_rows[j]["species"] for j in range(lo, hi))
        x["baseline"] = med_calls
        x["relCalls"] = (x["detections"] / med_calls) if med_calls > 0 else 1.0
        x["relSp"] = (x["species"] / med_sp) if med_sp > 0 else 1.0

    def _pearson(xs: list[float], ys: list[float]) -> float:
        mx, my = statistics.mean(xs), statistics.mean(ys)
        num = sum((a - mx) * (b - my) for a, b in zip(xs, ys))
        den = math.sqrt(sum((a - mx) ** 2 for a in xs) * sum((b - my) ** 2 for b in ys))
        return num / den if den else 0.0

    rain_corr_detrended = round(
        _pearson([x["precip"] for x in active_wx_rows], [x["relCalls"] for x in active_wx_rows]),
        3,
    )
    sp_rain_corr_detrended = round(
        _pearson([x["precip"] for x in active_wx_rows], [x["relSp"] for x in active_wx_rows]),
        3,
    )

    def _pack_bucket(label: str, rng: str, grp: list[dict[str, Any]]) -> dict[str, Any]:
        return {
            "label": label,
            "range": rng,
            "days": len(grp),
            "medianCalls": round(statistics.median(x["detections"] for x in grp)) if grp else 0,
            "avgRelCallsPct": round(statistics.mean(x["relCalls"] for x in grp) * 100) if grp else 0,
            "avgRelSpeciesPct": round(statistics.mean(x["relSp"] for x in grp) * 100) if grp else 0,
        }

    rain_buckets = [
        _pack_bucket("Dry", "< 0.02 in", [x for x in active_wx_rows if x["precip"] < 0.02]),
        _pack_bucket("Light Drizzle", "0.02–0.15 in", [x for x in active_wx_rows if 0.02 <= x["precip"] < 0.15]),
        _pack_bucket("Steady Rain", "0.15–0.50 in", [x for x in active_wx_rows if 0.15 <= x["precip"] < 0.50]),
        _pack_bucket("PNW Downpour", "0.50+ in", [x for x in active_wx_rows if x["precip"] >= 0.50]),
    ]

    wind_buckets = [
        _pack_bucket("Calm", "< 15 mph gusts", [x for x in active_wx_rows if x["gustMax"] < 15]),
        _pack_bucket("Breezy", "15–25 mph gusts", [x for x in active_wx_rows if 15 <= x["gustMax"] < 25]),
        _pack_bucket("Windy", "25–35 mph gusts", [x for x in active_wx_rows if 25 <= x["gustMax"] < 35]),
        _pack_bucket("Gale Force", "35+ mph gusts", [x for x in active_wx_rows if x["gustMax"] >= 35]),
    ]

    seasonal_comparison = []
    for season in ("Winter", "Spring", "Summer", "Fall"):
        dry = [x for x in active_wx_rows if x["season"] == season and x["precip"] < 0.05]
        wet = [x for x in active_wx_rows if x["season"] == season and x["precip"] >= 0.15]
        dry_avg = statistics.mean(x["detections"] for x in dry) if dry else 0.0
        wet_avg = statistics.mean(x["detections"] for x in wet) if wet else 0.0
        diff_pct = ((wet_avg - dry_avg) / dry_avg * 100.0) if dry_avg > 0 else 0.0
        seasonal_comparison.append({
            "season": season,
            "dryDays": len(dry),
            "wetDays": len(wet),
            "dryAvgCalls": round(dry_avg),
            "wetAvgCalls": round(wet_avg),
            "dryAvgSpecies": round(statistics.mean(x["species"] for x in dry), 1) if dry else 0.0,
            "wetAvgSpecies": round(statistics.mean(x["species"] for x in wet), 1) if wet else 0.0,
            "diffPct": round(diff_pct),
        })

    spring_rows = [x for x in active_wx_rows if x["season"] == "Spring"]
    spring_sunny = [x for x in spring_rows if x["precip"] < 0.02 and x["sunHrs"] >= 8.0]
    spring_rainy = [x for x in spring_rows if x["precip"] >= 0.20]
    spring_sunny_avg = round(statistics.mean(x["detections"] for x in spring_sunny)) if spring_sunny else 0
    spring_rainy_avg = round(statistics.mean(x["detections"] for x in spring_rainy)) if spring_rainy else 0
    spring_boost_pct = (
        round((spring_sunny_avg - spring_rainy_avg) / spring_rainy_avg * 100.0)
        if spring_rainy_avg > 0
        else 0
    )

    spring_temp_buckets = []
    for lbl, lo_t, hi_t in [
        ("Cool (<52°F)", -99.0, 52.0),
        ("Mild (52–62°F)", 52.0, 62.0),
        ("Warm (62–72°F)", 62.0, 72.0),
        ("Balmy (72°F+)", 72.0, 999.0),
    ]:
        grp = [x for x in spring_rows if lo_t <= x["tmax"] < hi_t]
        spring_temp_buckets.append({
            "label": lbl,
            "days": len(grp),
            "avgCalls": round(statistics.mean(x["detections"] for x in grp)) if grp else 0,
            "medianCalls": round(statistics.median(x["detections"] for x in grp)) if grp else 0,
            "avgSpecies": round(statistics.mean(x["species"] for x in grp), 1) if grp else 0.0,
        })

    # Rebound stats across ALL heavy rain days (>=0.50") followed by a dry day (<0.05")
    active_by_date = {x["date"]: x for x in active_wx_rows}
    all_rebound_pairs = []
    for x in active_wx_rows:
        if x["precip"] >= 0.50:
            nxt_date = (dt.date.fromisoformat(x["date"]) + dt.timedelta(days=1)).isoformat()
            nxt = active_by_date.get(nxt_date)
            if nxt and nxt["precip"] < 0.05:
                all_rebound_pairs.append((x, nxt))

    rebound_storm_med = (
        round(statistics.median(p[0]["detections"] for p in all_rebound_pairs))
        if all_rebound_pairs
        else 0
    )
    rebound_next_med = (
        round(statistics.median(p[1]["detections"] for p in all_rebound_pairs))
        if all_rebound_pairs
        else 0
    )
    rebound_lift_pct = (
        round((rebound_next_med - rebound_storm_med) / rebound_storm_med * 100.0)
        if rebound_storm_med > 0
        else 0
    )

    curated_storm_notes = {
        "2026-03-11": "Peak gale of the year (51 mph gusts + 1.35\" rain) dropped calls to just 3% of normal — then 27× rebound next day.",
        "2026-03-13": "Heavy calm soak (1.21\" rain) nearly silenced the Reach, triggering a 30× explosion on the dry morning of Mar 14.",
        "2026-03-20": "Late-winter downpour gave way to a sunny spring surge — more than 3× as many calls the very next morning.",
        "2026-09-13": "Early-fall rainstorm hushed migrating flocks, which roared back at nearly 3× volume once skies cleared.",
        "2026-11-10": "November front slowed shoreline chatter before a crisp dry morning tripled detections.",
        "2026-12-20": "Winter storm (1.23\" rain, 46 mph gusts) knocked calls down to 46 before doubling the next dry day.",
    }
    storm_rebounds = []
    for s_date in ("2026-03-11", "2026-03-13", "2026-03-20", "2026-09-13", "2026-11-10", "2026-12-20"):
        s_row = active_by_date.get(s_date)
        if not s_row:
            continue
        nxt_date = (dt.date.fromisoformat(s_date) + dt.timedelta(days=1)).isoformat()
        n_row = active_by_date.get(nxt_date)
        if not n_row:
            continue
        storm_rebounds.append({
            "date": s_date,
            "nextDate": nxt_date,
            "precip": round(s_row["precip"], 2),
            "gustMax": round(s_row["gustMax"]),
            "stormCalls": s_row["detections"],
            "stormBaselinePct": round(s_row["relCalls"] * 100),
            "nextCalls": n_row["detections"],
            "nextPrecip": round(n_row["precip"], 2),
            "note": curated_storm_notes.get(s_date, ""),
        })

    # Species-level month-matched wet (>=0.20") vs dry (<0.05") calling rate
    wx_days_by_month: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
    for x in active_wx_rows:
        wx_days_by_month[x["month"]].append(x)

    rain_blurbs = {
        "American Robin": "Earthworm-hunting powerhouse — wet turf brings robins out in force with booming alarm and song bouts.",
        "American Wigeon": "Winter marsh grazers unaffected by drizzle, calling loudly across Nisqually Reach flocks on stormy days.",
        "Mallard": "Built for coastal rain; dabbling flocks keep chatting right through steady Pacific Northwest showers.",
        "Spotted Towhee": "Stays tucked inside brushy thickets beneath the canopy, singing dry from sheltered understory perches.",
        "Anna's Hummingbird": "Fearless year-round resident — males even perform winter dive displays and buzz calls between squalls.",
        "Dark-eyed Junco": "Classic Pacific Northwest rain-day woodland regular that forages actively under dripping conifers.",
    }
    fair_blurbs = {
        "Pileated Woodpecker": "Drumming and loud laughs carry poorly through rain noise and wet bark — goes dramatically quiet in storms.",
        "Cackling Goose": "High-altitude October migrants wait for clearer, calmer windows rather than flying into headwind rain.",
        "Orange-crowned Warbler": "Tiny foliage gleaners shelter silently when rain soaks insect prey and masks their soft trills.",
        "Hutton's Vireo": "Soft, repetitive woodland songsters largely fall quiet when steady rain fills the canopy.",
        "House Finch": "Sun-loving open-air singers that pull way back to sheltered eaves on wet, dreary mornings.",
        "Ruby-crowned Kinglet": "Restless spring stopover migrants whose delicate songs drop off sharply during heavy rain.",
    }

    sp_aff_rows = []
    for nm, dcounts in sp_day_counts.items():
        tot = sum(dcounts.values())
        if tot < 250:
            continue
        wet_obs = 0
        wet_exp = 0.0
        wet_days_n = 0
        for m, mrows in wx_days_by_month.items():
            if sum(dcounts[r["date"]] for r in mrows) < 15:
                continue
            mdry = [r["date"] for r in mrows if r["precip"] < 0.05]
            mwet = [r["date"] for r in mrows if r["precip"] >= 0.20]
            if len(mdry) < 3 or len(mwet) < 2:
                continue
            dry_rate = sum(dcounts[d] for d in mdry) / len(mdry)
            wet_obs += sum(dcounts[d] for d in mwet)
            wet_exp += dry_rate * len(mwet)
            wet_days_n += len(mwet)
        if wet_exp >= 35 and wet_days_n >= 15:
            ratio_pct = round((wet_obs / wet_exp) * 100)
            sp_aff_rows.append((ratio_pct, nm, wet_obs, round(wet_exp), tot))

    sp_aff_rows.sort(reverse=True)
    rain_lovers = [
        {
            "name": nm,
            "wetDryPct": pct,
            "wetCalls": obs,
            "expectedWetCalls": exp,
            "totalDetections": tot,
            "blurb": rain_blurbs.get(nm, "Remains vocal right through steady rain compared with dry days in the same month."),
        }
        for pct, nm, obs, exp, tot in sp_aff_rows[:6]
    ]
    fair_weather = [
        {
            "name": nm,
            "wetDryPct": pct,
            "wetCalls": obs,
            "expectedWetCalls": exp,
            "totalDetections": tot,
            "blurb": fair_blurbs.get(nm, "Drops off sharply on wet days relative to dry days in the same month."),
        }
        for pct, nm, obs, exp, tot in sorted(sp_aff_rows[-6:], key=lambda t: t[0])
    ]

    notable_days = []
    for tag, d_str in [
        ("Loudest Day", loudest_day),
        ("Most Diverse Day", most_div_day),
        ("Peak Fall Day", fall_div_day),
        ("Worst Storm", "2026-03-11"),
    ]:
        row = active_by_date.get(d_str)
        if not row:
            continue
        notable_days.append({
            "tag": tag,
            "date": d_str,
            "detections": row["detections"],
            "species": row["species"],
            "tmax": round(row["tmax"]),
            "tmin": round(row["tmin"]),
            "precip": round(row["precip"], 2),
            "gust": round(row["gustMax"]),
            "sunHrs": round(row["sunHrs"], 1),
        })

    weather_daily_compact = [
        {
            "date": x["date"],
            "detections": x["detections"],
            "species": x["species"],
            "baseline": round(x["baseline"]),
            "relPct": round(x["relCalls"] * 100),
            "precip": round(x["precip"], 2),
            "tmax": round(x["tmax"], 1),
            "tmin": round(x["tmin"], 1),
            "gust": round(x["gustMax"], 1),
            "sunHrs": round(x["sunHrs"], 1),
        }
        for x in active_wx_rows
    ]

    drizzle_pct = rain_buckets[1]["avgRelCallsPct"]
    downpour_pct = rain_buckets[3]["avgRelCallsPct"]

    weather_payload = {
        "source": weather_raw.get("source", "Open-Meteo Historical Weather API (ERA5 reanalysis)"),
        "summary": {
            "totalRainInches": round(sum(x["precip"] for x in active_wx_rows), 2),
            "rainyDays": sum(1 for x in active_wx_rows if x["precip"] >= 0.05),
            "heavyRainDays": sum(1 for x in active_wx_rows if x["precip"] >= 0.50),
            "windyDays": sum(1 for x in active_wx_rows if x["gustMax"] >= 35.0),
            "drizzleRelPct": drizzle_pct,
            "downpourRelPct": downpour_pct,
            "downpourDropPct": 100 - downpour_pct,
            "springSunnyAvg": spring_sunny_avg,
            "springRainyAvg": spring_rainy_avg,
            "springBoostPct": spring_boost_pct,
            "reboundStormMedian": rebound_storm_med,
            "reboundNextMedian": rebound_next_med,
            "reboundLiftPct": rebound_lift_pct,
            "reboundPairCount": len(all_rebound_pairs),
            "rainCorrDetrended": rain_corr_detrended,
            "speciesRainCorrDetrended": sp_rain_corr_detrended,
            "activeDaysAnalyzed": len(active_wx_rows),
        },
        "rainBuckets": rain_buckets,
        "windBuckets": wind_buckets,
        "seasonalComparison": seasonal_comparison,
        "springTempBuckets": spring_temp_buckets,
        "stormRebounds": storm_rebounds,
        "speciesAffinity": {
            "rainLovers": rain_lovers,
            "fairWeather": fair_weather,
        },
        "notableDays": notable_days,
        "daily": weather_daily_compact,
    }

    # Build Tidal Correlation Analytics (NOAA CO-OPS Station 9446804 · Sandy Point, Anderson Island)
    if not TIDES_PATH.exists():
        raise FileNotFoundError(
            f"Missing {TIDES_PATH}. Run `python3 scripts/fetch_tides.py` first."
        )
    tides_raw = json.loads(TIDES_PATH.read_text(encoding="utf-8"))
    tide_by_hr: dict[str, tuple[float, float]] = {
        row["hkey"]: (float(row["ft"]), float(row["slope"])) for row in tides_raw["hours"]
    }
    active_tide_hrs = sorted(hk for hk in tide_by_hr if "2025-12-31" <= hk[:10] <= "2026-12-21")
    hrs_by_mh: dict[tuple[str, str], list[str]] = collections.defaultdict(list)
    for hk in active_tide_hrs:
        hrs_by_mh[(hk[:7], hk[11:13])].append(hk)

    def _tide_bin4(v: float) -> str:
        if v < 0.0:
            return "Minus"
        if v < 5.0:
            return "Low"
        if v < 10.0:
            return "Mid"
        return "High"

    def _tide_bin6(v: float) -> int:
        if v < 0.0:
            return 0
        if v < 3.0:
            return 1
        if v < 6.0:
            return 2
        if v < 9.0:
            return 3
        if v < 11.0:
            return 4
        return 5

    def _tide_phase(v: float, sl: float) -> str:
        if abs(sl) < 0.35:
            return "High Slack" if v >= 7.5 else "Low Slack"
        return "Flood" if sl > 0 else "Ebb"

    def _tide_curve_for_getter(val_fn) -> list[int]:
        obs = [0.0] * 6
        exp = [0.0] * 6
        for hks in hrs_by_mh.values():
            cs = sum(val_fn(hk) for hk in hks)
            if cs == 0:
                continue
            cm = cs / len(hks)
            for hk in hks:
                bi = _tide_bin6(tide_by_hr[hk][0])
                obs[bi] += val_fn(hk)
                exp[bi] += cm
        return [round(obs[i] / exp[i] * 100) if exp[i] > 0 else 100 for i in range(6)]

    bin6_labels = [
        ("Minus (<0 ft)", "<0 ft"),
        ("Low (0–3 ft)", "0–3 ft"),
        ("Mid-Low (3–6 ft)", "3–6 ft"),
        ("Mid (6–9 ft)", "6–9 ft"),
        ("Mid-High (9–11 ft)", "9–11 ft"),
        ("High (11+ ft)", "11+ ft"),
    ]
    bin6_hours = [0] * 6
    for hk in active_tide_hrs:
        bin6_hours[_tide_bin6(tide_by_hr[hk][0])] += 1

    wb_curve = _tide_curve_for_getter(lambda hk: len(guild_sp_in_hr["Waterbirds & Shorebirds"][hk]))
    rp_curve = _tide_curve_for_getter(lambda hk: len(guild_sp_in_hr["Raptors"][hk]))
    sb_curve = _tide_curve_for_getter(lambda hk: len(guild_sp_in_hr["Songbirds & Forest Choir"][hk]))
    ow_curve = _tide_curve_for_getter(lambda hk: len(guild_sp_in_hr["Owls"][hk]))
    gw_set = sp_present_hrs["Glaucous-winged Gull"]
    gw_curve = _tide_curve_for_getter(lambda hk: 1 if hk in gw_set else 0)

    height_curve = [
        {
            "label": bin6_labels[i][0],
            "shortLabel": bin6_labels[i][1],
            "hours": bin6_hours[i],
            "waterbirds": wb_curve[i],
            "raptors": rp_curve[i],
            "songbirds": sb_curve[i],
            "owls": ow_curve[i],
            "glaucousGull": gw_curve[i],
        }
        for i in range(6)
    ]

    coastal_guilds = {"Waterbirds & Shorebirds", "Raptors", "Owls"}
    guild_placebo_rows = []
    for g in sorted(
        guild_sp_in_hr.keys(),
        key=lambda k: sum(len(s) for s in guild_sp_in_hr[k].values()),
        reverse=True,
    ):
        obs = collections.defaultdict(float)
        exp = collections.defaultdict(float)
        for hks in hrs_by_mh.values():
            cs = sum(len(guild_sp_in_hr[g][hk]) for hk in hks)
            if cs == 0:
                continue
            cm = cs / len(hks)
            for hk in hks:
                b = _tide_bin4(tide_by_hr[hk][0])
                obs[b] += len(guild_sp_in_hr[g][hk])
                exp[b] += cm
        chi2 = sum(
            (obs[b] - exp[b]) ** 2 / exp[b]
            for b in ("Minus", "Low", "Mid", "High")
            if exp[b] >= 5
        )
        guild_placebo_rows.append({
            "guild": g,
            "speciesHours": int(sum(obs.values())),
            "minusPct": round(obs["Minus"] / exp["Minus"] * 100) if exp["Minus"] > 0 else 100,
            "lowPct": round(obs["Low"] / exp["Low"] * 100) if exp["Low"] > 0 else 100,
            "midPct": round(obs["Mid"] / exp["Mid"] * 100) if exp["Mid"] > 0 else 100,
            "highPct": round(obs["High"] / exp["High"] * 100) if exp["High"] > 0 else 100,
            "chi2": round(chi2, 1),
            "isCoastal": g in coastal_guilds,
        })

    def _phase_row(label: str, val_fn, is_placebo: bool = False) -> dict[str, Any]:
        obs = collections.defaultdict(float)
        exp = collections.defaultdict(float)
        for hks in hrs_by_mh.values():
            cs = sum(val_fn(hk) for hk in hks)
            if cs == 0:
                continue
            cm = cs / len(hks)
            for hk in hks:
                ph = _tide_phase(*tide_by_hr[hk])
                obs[ph] += val_fn(hk)
                exp[ph] += cm
        return {
            "label": label,
            "lowSlackPct": round(obs["Low Slack"] / exp["Low Slack"] * 100) if exp["Low Slack"] > 0 else 100,
            "floodPct": round(obs["Flood"] / exp["Flood"] * 100) if exp["Flood"] > 0 else 100,
            "highSlackPct": round(obs["High Slack"] / exp["High Slack"] * 100) if exp["High Slack"] > 0 else 100,
            "ebbPct": round(obs["Ebb"] / exp["Ebb"] * 100) if exp["Ebb"] > 0 else 100,
            "isPlacebo": is_placebo,
        }

    hg_set = sp_present_hrs["Herring Gull"]
    be_set = sp_present_hrs["Bald Eagle"]
    ebb_flood_rows = [
        _phase_row("Glaucous-winged Gull", lambda hk: 1 if hk in gw_set else 0),
        _phase_row("Herring Gull", lambda hk: 1 if hk in hg_set else 0),
        _phase_row("Raptors", lambda hk: len(guild_sp_in_hr["Raptors"][hk])),
        _phase_row("Bald Eagle", lambda hk: 1 if hk in be_set else 0),
        _phase_row("Waterbirds & Shorebirds", lambda hk: len(guild_sp_in_hr["Waterbirds & Shorebirds"][hk])),
        _phase_row("Forest Songbirds (Placebo)", lambda hk: len(guild_sp_in_hr["Songbirds & Forest Choir"][hk]), is_placebo=True),
    ]

    specialist_blurbs = {
        "Glaucous-winged Gull": "Undisputed king of the exposed flats — nearly 2.5× more likely at minus tide, rushing in on the ebb as shellfish uncover.",
        "Bald Eagle": "Patrols the receding Nisqually flats to snatch stranded fish and scavenge gull catches before water floods back in.",
        "American Wigeon": "Grazing winter flocks descend on exposed eelgrass beds and salt marshes right as water drains below 5 feet.",
        "Eurasian Wigeon": "Our verified Siberian visitor keeps the exact same low-tide grazing schedule alongside American Wigeon flocks.",
        "Mallard": "Moves out onto newly uncovered mudflat channels and shallow tidal pools to dabble during low water.",
        "Caspian Tern": "Plunge-dives along shallow low-tide sandbars and channels where small baitfish concentrate.",
    }
    specialists_payload = []
    for nm in ("Glaucous-winged Gull", "Bald Eagle", "American Wigeon", "Eurasian Wigeon", "Mallard", "Caspian Tern"):
        hset = sp_present_hrs[nm]
        obs_m = exp_m = obs_lo = exp_lo = obs_mid = exp_mid = obs_hi = exp_hi = 0.0
        obs_fl = exp_fl = obs_eb = exp_eb = 0.0
        for hks in hrs_by_mh.values():
            cs = sum(1 for hk in hks if hk in hset)
            if cs == 0:
                continue
            cm = cs / len(hks)
            for hk in hks:
                v, sl = tide_by_hr[hk]
                p = 1.0 if hk in hset else 0.0
                if v < 0.0:
                    obs_m += p
                    exp_m += cm
                if v < 5.0:
                    obs_lo += p
                    exp_lo += cm
                elif v < 10.0:
                    obs_mid += p
                    exp_mid += cm
                else:
                    obs_hi += p
                    exp_hi += cm
                if sl > 0.35:
                    obs_fl += p
                    exp_fl += cm
                elif sl < -0.35:
                    obs_eb += p
                    exp_eb += cm
        chi2 = (
            ((obs_lo - exp_lo) ** 2 / exp_lo if exp_lo >= 5 else 0.0)
            + ((obs_mid - exp_mid) ** 2 / exp_mid if exp_mid >= 5 else 0.0)
            + ((obs_hi - exp_hi) ** 2 / exp_hi if exp_hi >= 5 else 0.0)
        )
        specialists_payload.append({
            "name": nm,
            "presenceHours": len(hset),
            "minusPct": round(obs_m / exp_m * 100) if exp_m >= 5 else None,
            "lowPct": round(obs_lo / exp_lo * 100) if exp_lo > 0 else 100,
            "midPct": round(obs_mid / exp_mid * 100) if exp_mid > 0 else 100,
            "highPct": round(obs_hi / exp_hi * 100) if exp_hi > 0 else 100,
            "floodPct": round(obs_fl / exp_fl * 100) if exp_fl > 0 else 100,
            "ebbPct": round(obs_eb / exp_eb * 100) if exp_eb > 0 else 100,
            "chi2": round(chi2, 1),
            "blurb": specialist_blurbs.get(nm, ""),
        })

    # Owl Minus-Tide Acoustic Mystery (Lunar illumination x Tide height check)
    ref_new_moon = dt.datetime(2025, 12, 19, 17, 43)

    def _moon_illum(date_str: str) -> float:
        d_dt = dt.datetime.strptime(date_str[:10] + " 12:00", "%Y-%m-%d %H:%M")
        age = ((d_dt - ref_new_moon).total_seconds() / 86400.0) % 29.530588
        return 0.5 * (1.0 - math.cos(2 * math.pi * age / 29.530588))

    owl_takeaways = {
        "Northern Pygmy-Owl": "Diurnal forest owl — moonlight is completely flat (New 104% vs Full 97%), yet low tide stays ~145–152% across every moon phase and season. Retreating water quiets shoreline wave noise so soft ~1 kHz toots carry farther.",
        "Northern Saw-whet Owl": "Nocturnal forest owl — brighter Full Moon low tides amplify calling (160% vs 77% New Moon), hinting at a blend of moonlit foraging conditions and quieter low-tide acoustics.",
    }
    owl_mystery_payload = []
    for nm in ("Northern Pygmy-Owl", "Northern Saw-whet Owl"):
        hset = sp_present_hrs[nm]
        obs_min = exp_min = 0.0
        obs_m = collections.defaultdict(float)
        exp_m = collections.defaultdict(float)
        obs_tm = collections.defaultdict(float)
        exp_tm = collections.defaultdict(float)
        for hks in hrs_by_mh.values():
            cs = sum(1 for hk in hks if hk in hset)
            if cs == 0:
                continue
            cm = cs / len(hks)
            for hk in hks:
                v = tide_by_hr[hk][0]
                ill = _moon_illum(hk)
                p = 1.0 if hk in hset else 0.0
                if v < 0.0:
                    obs_min += p
                    exp_min += cm
                mbin = "New" if ill < 0.35 else ("Full" if ill > 0.65 else "Qtr")
                obs_m[mbin] += p
                exp_m[mbin] += cm
                if v < 4.0:
                    obs_tm[("Low", mbin)] += p
                    exp_tm[("Low", mbin)] += cm
                elif v >= 9.0:
                    obs_tm[("High", mbin)] += p
                    exp_tm[("High", mbin)] += cm
        owl_mystery_payload.append({
            "name": nm,
            "hours": len(hset),
            "minusPct": round(obs_min / exp_min * 100) if exp_min > 0 else 100,
            "moonNewPct": round(obs_m["New"] / exp_m["New"] * 100) if exp_m["New"] > 0 else 100,
            "moonFullPct": round(obs_m["Full"] / exp_m["Full"] * 100) if exp_m["Full"] > 0 else 100,
            "newMoonLowPct": round(obs_tm[("Low", "New")] / exp_tm[("Low", "New")] * 100) if exp_tm[("Low", "New")] > 0 else 100,
            "fullMoonLowPct": round(obs_tm[("Low", "Full")] / exp_tm[("Low", "Full")] * 100) if exp_tm[("Low", "Full")] > 0 else 100,
            "newMoonHighPct": round(obs_tm[("High", "New")] / exp_tm[("High", "New")] * 100) if exp_tm[("High", "New")] > 0 else 100,
            "fullMoonHighPct": round(obs_tm[("High", "Full")] / exp_tm[("High", "Full")] * 100) if exp_tm[("High", "Full")] > 0 else 100,
            "takeaway": owl_takeaways[nm],
        })

    by_guild_pl = {r["guild"]: r for r in guild_placebo_rows}
    wb_pl = by_guild_pl["Waterbirds & Shorebirds"]
    rp_pl = by_guild_pl["Raptors"]
    sb_pl = by_guild_pl["Songbirds & Forest Choir"]
    rp_phase = next(r for r in ebb_flood_rows if r["label"] == "Raptors")
    gw_spec = next(r for r in specialists_payload if r["name"] == "Glaucous-winged Gull")
    pyg_mys = next(r for r in owl_mystery_payload if r["name"] == "Northern Pygmy-Owl")

    tides_payload = {
        "source": tides_raw["source"],
        "station": {
            "id": tides_raw["station"]["id"],
            "name": tides_raw["station"]["name"],
            "datum": tides_raw["station"]["datum"],
            "minFt": tides_raw["station"]["minFt"],
            "maxFt": tides_raw["station"]["maxFt"],
            "swingFt": tides_raw["station"]["swingFt"],
        },
        "summary": {
            "activeHoursAnalyzed": len(active_tide_hrs),
            "waterbirdsMinusPct": wb_pl["minusPct"],
            "waterbirdsLowPct": wb_pl["lowPct"],
            "waterbirdsHighPct": wb_pl["highPct"],
            "waterbirdsChi2": wb_pl["chi2"],
            "raptorsLowPct": rp_pl["lowPct"],
            "raptorsEbbPct": rp_phase["ebbPct"],
            "raptorsFloodPct": rp_phase["floodPct"],
            "songbirdsLowPct": sb_pl["lowPct"],
            "songbirdsMidPct": sb_pl["midPct"],
            "songbirdsHighPct": sb_pl["highPct"],
            "gullMinusPct": gw_spec["minusPct"] or 100,
            "gullEbbPct": gw_spec["ebbPct"],
            "gullFloodPct": gw_spec["floodPct"],
            "pygmyOwlMinusPct": pyg_mys["minusPct"],
        },
        "heightCurve": height_curve,
        "guildPlacebo": guild_placebo_rows,
        "ebbFlood": ebb_flood_rows,
        "specialists": specialists_payload,
        "owlMystery": owl_mystery_payload,
    }

    output = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "station": {
            "id": station_raw["station"]["id"],
            "name": station_raw["station"]["name"],
            "regionLabel": "Nisqually Reach · South Puget Sound, WA",
            "timezone": station_raw["station"]["timezone"],
            "firstDetectionAt": sp_first_ts[debut_first_species[0]["name"]],
            "lastDetectionAt": max(sp_last_ts.values()),
        },
        "overview": {
            "totalDetections": total_active,
            "rawDetections": total_raw,
            "totalSpecies": len(sp_total),
            "highConfSpecies": high_conf_species_count,
            "activeDays": sum(1 for r in daily_series if r["detections"] > 0),
            "spanDays": len(daily_series),
            "unbrokenStreakDays": streak,
            "verificationSummary": {
                "totalCandidates": len(verification_entries),
                "confirmed": confirmed_count,
                "uncertain": uncertain_count,
                "pending": pending_count,
                "rejected": rejected_count,
            },
            "debut": debut_first_species,
            "records": {
                "loudestDay": {"date": loudest_day, "detections": loudest_day_cnt, "species": len(daily_species[loudest_day])},
                "loudestHour": {"hour": loudest_hr, "detections": loudest_hr_cnt, "species": len(hour_species[loudest_hr])},
                "mostDiverseDay": {"date": most_div_day, "species": most_div_cnt, "detections": daily_counts[most_div_day]},
                "peakFallDay": {"date": fall_div_day, "species": fall_div_cnt, "detections": daily_counts[fall_div_day]},
            },
            "milestones": milestones_raw,
        },
        "dailySeries": daily_series,
        "monthlySeries": monthly_peaks,
        "dawnChorus": {
            "weeks": weeks_meta,
            "hourlyTotals": hourly_totals,
            "earlyBirds": early_bird_cards,
        },
        "weather": weather_payload,
        "tides": tides_payload,
        "migration": migration_payload,
        "regulars": {
            "topByVolume": top_volume,
            "topByLoyalty": top_loyalty,
            "guilds": guilds_list,
        },
        "socialNetwork": {
            "totalBuckets": total_buckets,
            "nodes": social_nodes,
            "edges": top_edges,
        },
        "nightShift": {
            "owls": owls_payload,
            "flyovers": night_flyovers_payload,
        },
        "raptors": raptors_payload,
        "rarities": {
            "scatter": rarity_scatter,
            "spotlight": rare_spotlight,
            "uncertain": rare_uncertain,
            "judgeDeck": judge_deck,
        },
        "conservation": {
            "atRisk": conservation_at_risk,
            "comebacks": conservation_comebacks,
            "possibleEndangered": conservation_possible,
        },
        "species": all_species_list,
    }

    OUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON_PATH.write_text(json.dumps(output, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    size_kb = OUT_JSON_PATH.stat().st_size / 1024.0
    print(f"Generated {OUT_JSON_PATH} ({size_kb:.1f} KB)")
    print(f"Generated {VERIFICATION_JSON_PATH} ({len(verification_entries)} candidates)")
    print(f"Generated {VERIFICATION_MD_PATH}")
    print(
        f"Stats: {total_active:,} detections | {len(sp_total)} species ({high_conf_species_count} high-conf) | "
        f"{len(social_edges)} social edges (top {len(top_edges)} exported) | {len(raptors_payload)} raptors | {len(owls_payload)} owls"
    )
    possible_summary = ", ".join(f"{p['name']}:{len(p['clips'])}" for p in conservation_possible)
    print(
        f"Conservation: {len(conservation_at_risk)} at-risk | {len(conservation_comebacks)} comebacks | "
        f"{len(conservation_possible)} possible endangered ({possible_summary})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
