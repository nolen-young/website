#!/usr/bin/env python3
"""Download BirdWeather station detection metadata (without audio recordings) via GraphQL API.

Splits the requested date range into non-overlapping monthly chunks, fetches up to
500 detections per page using keyset cursor pagination, checkpoints each completed
month, and merges into deduplicated JSONL + CSV + summary files.
"""

from __future__ import annotations

import argparse
import calendar
import collections
import concurrent.futures
import csv
import datetime as dt
import http.client
import json
import os
import sys
import threading
import time
from pathlib import Path
from typing import Any

HOST = "app.birdweather.com"
ENDPOINT = "/graphql"
USER_AGENT = "BirdWeatherDetectionExporter/1.0"
PAGE_SIZE = 500

STATION_QUERY = """
query StationInfo($stationId: ID!, $period: InputDuration!) {
  station(id: $stationId) {
    id
    name
    type
    edition
    timezone
    country
    state
    continent
    location
    locationPrivacy
    locationPrivacyRadius
    minConfidence
    minProbability
    minScore
    hasProbabilities
    earliestDetectionAt
    latestDetectionAt
    coords {
      lat
      lon
    }
    counts(period: $period) {
      detections
      species
    }
  }
}
"""

DETECTIONS_FIRST_PAGE_QUERY = """
query DetectionsFirstPage($stationIds: [ID!], $period: InputDuration!, $first: Int!) {
  detections(stationIds: $stationIds, period: $period, first: $first) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      id
      timestamp
      confidence
      probability
      score
      certainty
      mode
      behavior
      behaviorCode
      behaviorConfidence
      ref
      coords {
        lat
        lon
      }
      speciesId
      species {
        id
        commonName
        scientificName
        classification
        ebirdCode
        alpha
        alpha6
      }
      soundscape {
        id
        url
        duration
        startTime
        endTime
      }
    }
  }
}
"""

DETECTIONS_NEXT_PAGE_QUERY = """
query DetectionsNextPage($stationIds: [ID!], $period: InputDuration!, $first: Int!, $after: String!) {
  detections(stationIds: $stationIds, period: $period, first: $first, after: $after) {
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      id
      timestamp
      confidence
      probability
      score
      certainty
      mode
      behavior
      behaviorCode
      behaviorConfidence
      ref
      coords {
        lat
        lon
      }
      speciesId
      species {
        id
        commonName
        scientificName
        classification
        ebirdCode
        alpha
        alpha6
      }
      soundscape {
        id
        url
        duration
        startTime
        endTime
      }
    }
  }
}
"""

CSV_COLUMNS = [
    "id",
    "timestamp",
    "species_id",
    "common_name",
    "scientific_name",
    "classification",
    "ebird_code",
    "alpha",
    "alpha6",
    "confidence",
    "probability",
    "score",
    "certainty",
    "mode",
    "behavior",
    "behavior_code",
    "behavior_confidence",
    "lat",
    "lon",
    "ref",
    "soundscape_id",
    "soundscape_url",
    "soundscape_duration",
    "soundscape_start_time",
    "soundscape_end_time",
]

_thread_local = threading.local()
_print_lock = threading.Lock()


def log(msg: str) -> None:
    with _print_lock:
        print(msg, flush=True)


def get_conn() -> http.client.HTTPSConnection:
    conn = getattr(_thread_local, "conn", None)
    if conn is None:
        conn = http.client.HTTPSConnection(HOST, timeout=45)
        _thread_local.conn = conn
    return conn


def reset_conn() -> None:
    conn = getattr(_thread_local, "conn", None)
    if conn is not None:
        try:
            conn.close()
        except Exception:
            pass
    _thread_local.conn = None


def gql_request(query: str, variables: dict[str, Any], max_retries: int = 8) -> dict[str, Any]:
    body = json.dumps({"query": query, "variables": variables}).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": USER_AGENT,
        "Connection": "keep-alive",
    }
    for attempt in range(1, max_retries + 1):
        try:
            conn = get_conn()
            conn.request("POST", ENDPOINT, body=body, headers=headers)
            resp = conn.getresponse()
            raw = resp.read()
            status = resp.status

            if status == 200:
                payload = json.loads(raw.decode("utf-8"))
                if payload.get("errors"):
                    raise RuntimeError(f"GraphQL errors: {payload['errors']}")
                return payload["data"]

            if status in (429, 500, 502, 503, 504):
                retry_after = resp.getheader("Retry-After")
                if retry_after and retry_after.isdigit():
                    sleep_s = max(float(retry_after), 1.0)
                else:
                    sleep_s = min(2.0 ** attempt, 60.0)
                log(f"  [retry {attempt}/{max_retries}] HTTP {status}; sleeping {sleep_s:.1f}s")
                reset_conn()
                time.sleep(sleep_s)
                continue

            raise RuntimeError(f"HTTP {status}: {raw[:500]!r}")
        except (http.client.HTTPException, OSError, json.JSONDecodeError, RuntimeError) as exc:
            reset_conn()
            if attempt == max_retries:
                raise
            sleep_s = min(2.0 ** attempt, 60.0)
            log(f"  [retry {attempt}/{max_retries}] {type(exc).__name__}: {exc}; sleeping {sleep_s:.1f}s")
            time.sleep(sleep_s)

    raise RuntimeError("Unreachable")


def monthly_windows(start_date: dt.date, end_date: dt.date) -> list[tuple[str, str, str]]:
    """Split [start_date, end_date] into inclusive non-overlapping monthly ranges."""
    windows: list[tuple[str, str, str]] = []
    cur = start_date
    while cur <= end_date:
        last_day = calendar.monthrange(cur.year, cur.month)[1]
        month_end = min(dt.date(cur.year, cur.month, last_day), end_date)
        label = f"{cur.year:04d}-{cur.month:02d}"
        windows.append((label, cur.isoformat(), month_end.isoformat()))
        cur = month_end + dt.timedelta(days=1)
    return windows


def download_chunk(
    station_id: str,
    timezone: str,
    label: str,
    date_from: str,
    date_to: str,
    chunks_dir: Path,
    delay_s: float,
    force: bool = False,
) -> dict[str, Any]:
    chunk_path = chunks_dir / f"chunk_{label}.jsonl"
    meta_path = chunks_dir / f"chunk_{label}.meta.json"

    if not force and chunk_path.exists() and meta_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        log(f"[{label}] Reusing cached chunk ({meta['fetched_count']:,} detections)")
        return meta

    period = {"from": date_from, "to": date_to, "timezone": timezone}
    tmp_path = chunks_dir / f"chunk_{label}.jsonl.tmp"

    t0 = time.time()
    fetched = 0
    pages = 0
    expected_total: int | None = None
    cursor: str | None = None

    with tmp_path.open("w", encoding="utf-8") as fh:
        while True:
            if cursor is None:
                data = gql_request(
                    DETECTIONS_FIRST_PAGE_QUERY,
                    {"stationIds": [station_id], "period": period, "first": PAGE_SIZE},
                )
                det = data["detections"]
                expected_total = det["totalCount"]
            else:
                data = gql_request(
                    DETECTIONS_NEXT_PAGE_QUERY,
                    {
                        "stationIds": [station_id],
                        "period": period,
                        "first": PAGE_SIZE,
                        "after": cursor,
                    },
                )
                det = data["detections"]

            pages += 1
            nodes = det.get("nodes") or []
            for node in nodes:
                fh.write(json.dumps(node, separators=(",", ":"), ensure_ascii=False) + "\n")
            fetched += len(nodes)

            page_info = det.get("pageInfo") or {}
            has_next = bool(page_info.get("hasNextPage"))
            next_cursor = page_info.get("endCursor")

            if pages == 1 or pages % 10 == 0 or not has_next:
                pct = (100.0 * fetched / expected_total) if expected_total else 100.0
                log(
                    f"[{label}] {date_from}..{date_to}: {fetched:,}/{expected_total:,} "
                    f"({pct:.1f}%, {pages} pages, {time.time() - t0:.1f}s)"
                )

            if not has_next or not next_cursor or not nodes:
                break

            cursor = next_cursor
            if delay_s > 0:
                time.sleep(delay_s)

    os.replace(tmp_path, chunk_path)
    meta = {
        "label": label,
        "from": date_from,
        "to": date_to,
        "expected_total": expected_total,
        "fetched_count": fetched,
        "pages": pages,
        "elapsed_seconds": round(time.time() - t0, 2),
    }
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return meta


def node_to_csv_row(node: dict[str, Any]) -> list[Any]:
    species = node.get("species") or {}
    coords = node.get("coords") or {}
    soundscape = node.get("soundscape") or {}
    return [
        node.get("id"),
        node.get("timestamp"),
        node.get("speciesId") or species.get("id"),
        species.get("commonName"),
        species.get("scientificName"),
        species.get("classification"),
        species.get("ebirdCode"),
        species.get("alpha"),
        species.get("alpha6"),
        node.get("confidence"),
        node.get("probability"),
        node.get("score"),
        node.get("certainty"),
        node.get("mode"),
        node.get("behavior"),
        node.get("behaviorCode"),
        node.get("behaviorConfidence"),
        coords.get("lat"),
        coords.get("lon"),
        node.get("ref"),
        soundscape.get("id"),
        soundscape.get("url"),
        soundscape.get("duration"),
        soundscape.get("startTime"),
        soundscape.get("endTime"),
    ]


def merge_and_export(
    chunks_dir: Path,
    windows: list[tuple[str, str, str]],
    out_jsonl: Path,
    out_csv: Path,
) -> dict[str, Any]:
    records_by_id: dict[str, dict[str, Any]] = {}
    raw_count = 0
    duplicate_count = 0

    for label, _, _ in windows:
        chunk_path = chunks_dir / f"chunk_{label}.jsonl"
        with chunk_path.open("r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                raw_count += 1
                obj = json.loads(line)
                det_id = str(obj["id"])
                if det_id in records_by_id:
                    duplicate_count += 1
                else:
                    records_by_id[det_id] = obj

    # Sort chronologically by timestamp, then numeric id
    sorted_records = sorted(
        records_by_id.values(),
        key=lambda r: (r.get("timestamp") or "", int(r["id"]) if str(r["id"]).isdigit() else r["id"]),
    )

    species_counts: collections.Counter[str] = collections.Counter()
    species_meta: dict[str, dict[str, Any]] = {}
    monthly_counts: collections.Counter[str] = collections.Counter()
    soundscape_present = 0

    with out_jsonl.open("w", encoding="utf-8") as jfh, out_csv.open("w", encoding="utf-8", newline="") as cfh:
        writer = csv.writer(cfh)
        writer.writerow(CSV_COLUMNS)
        for rec in sorted_records:
            jfh.write(json.dumps(rec, separators=(",", ":"), ensure_ascii=False) + "\n")
            writer.writerow(node_to_csv_row(rec))

            sp = rec.get("species") or {}
            sp_name = sp.get("commonName") or "Unknown"
            species_counts[sp_name] += 1
            if sp_name not in species_meta:
                species_meta[sp_name] = {
                    "species_id": rec.get("speciesId") or sp.get("id"),
                    "common_name": sp_name,
                    "scientific_name": sp.get("scientificName"),
                    "ebird_code": sp.get("ebirdCode"),
                }

            ts = rec.get("timestamp") or ""
            if len(ts) >= 7:
                monthly_counts[ts[:7]] += 1
            if rec.get("soundscape"):
                soundscape_present += 1

    top_species = [
        {**species_meta[name], "detections": count}
        for name, count in species_counts.most_common(25)
    ]

    return {
        "raw_records_read": raw_count,
        "duplicates_removed": duplicate_count,
        "unique_detections": len(sorted_records),
        "unique_species": len(species_counts),
        "detections_with_soundscape_metadata": soundscape_present,
        "first_detection_timestamp": sorted_records[0]["timestamp"] if sorted_records else None,
        "last_detection_timestamp": sorted_records[-1]["timestamp"] if sorted_records else None,
        "monthly_counts": dict(sorted(monthly_counts.items())),
        "top_25_species": top_species,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Download BirdWeather station detections (metadata only).")
    parser.add_argument("--station-id", default="20014", help="Numeric BirdWeather station ID (default: 20014 for PUC-20014)")
    parser.add_argument("--from-date", default=None, help="Start date YYYY-MM-DD (inclusive; default: 1 year before --to-date)")
    parser.add_argument("--to-date", default=None, help="End date YYYY-MM-DD (inclusive; default: today in station timezone)")
    parser.add_argument("--output-dir", default="data/puc-20014", help="Output directory")
    parser.add_argument("--workers", type=int, default=3, help="Concurrent monthly chunk workers (default: 3)")
    parser.add_argument("--delay", type=float, default=0.05, help="Polite delay in seconds between pages per worker (default: 0.05)")
    parser.add_argument("--force", action="store_true", help="Re-download existing cached monthly chunks")
    parser.add_argument("--keep-chunks", action="store_true", help="Keep intermediate monthly chunk files after merging")
    args = parser.parse_args()

    out_dir = Path(args.output_dir)
    chunks_dir = out_dir / "_chunks"
    out_dir.mkdir(parents=True, exist_ok=True)
    chunks_dir.mkdir(parents=True, exist_ok=True)

    today = dt.date.today()
    end_date = dt.date.fromisoformat(args.to_date) if args.to_date else today
    if args.from_date:
        start_date = dt.date.fromisoformat(args.from_date)
    else:
        try:
            start_date = end_date.replace(year=end_date.year - 1)
        except ValueError:
            # Handle Feb 29 -> Feb 28
            start_date = end_date.replace(year=end_date.year - 1, day=28)

    log(f"Querying station {args.station_id} metadata for {start_date}..{end_date}...")
    init_period = {"from": start_date.isoformat(), "to": end_date.isoformat(), "timezone": "America/Los_Angeles"}
    station_data = gql_request(STATION_QUERY, {"stationId": args.station_id, "period": init_period})["station"]
    if not station_data:
        print(f"ERROR: Station {args.station_id} not found.", file=sys.stderr)
        return 1

    tz = station_data.get("timezone") or "UTC"
    if tz != "America/Los_Angeles":
        init_period["timezone"] = tz
        station_data = gql_request(STATION_QUERY, {"stationId": args.station_id, "period": init_period})["station"]

    log(
        f"Station: {station_data['name']} (id={station_data['id']}, tz={tz}, "
        f"expected detections in range: {station_data['counts']['detections']:,}, "
        f"species: {station_data['counts']['species']})"
    )

    station_path = out_dir / "station.json"
    station_path.write_text(
        json.dumps(
            {
                "downloaded_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                "requested_period": init_period,
                "recordings_downloaded": False,
                "station": station_data,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    windows = monthly_windows(start_date, end_date)
    log(f"Downloading {len(windows)} monthly chunks with {args.workers} workers...")

    t_start = time.time()
    chunk_metas: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        future_map = {
            pool.submit(
                download_chunk,
                args.station_id,
                tz,
                label,
                d_from,
                d_to,
                chunks_dir,
                args.delay,
                args.force,
            ): label
            for label, d_from, d_to in windows
        }
        for fut in concurrent.futures.as_completed(future_map):
            chunk_metas.append(fut.result())

    chunk_metas.sort(key=lambda m: m["label"])
    dl_elapsed = round(time.time() - t_start, 2)
    log(f"All {len(windows)} chunks downloaded in {dl_elapsed}s. Merging & exporting...")

    stem = f"detections_{start_date.isoformat()}_to_{end_date.isoformat()}"
    out_jsonl = out_dir / f"{stem}.jsonl"
    out_csv = out_dir / f"{stem}.csv"
    summary_stats = merge_and_export(chunks_dir, windows, out_jsonl, out_csv)

    summary = {
        "station_id": station_data["id"],
        "station_name": station_data["name"],
        "timezone": tz,
        "requested_period": init_period,
        "station_reported_counts": station_data["counts"],
        "download_elapsed_seconds": dl_elapsed,
        "recordings_downloaded": False,
        "files": {
            "station": str(station_path),
            "jsonl": str(out_jsonl),
            "csv": str(out_csv),
        },
        "chunks": chunk_metas,
        **summary_stats,
    }
    summary_path = out_dir / "summary.json"
    summary_path.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    if not args.keep_chunks:
        for p in chunks_dir.glob("*"):
            p.unlink()
        chunks_dir.rmdir()

    log(
        f"Done! Exported {summary_stats['unique_detections']:,} unique detections "
        f"({summary_stats['unique_species']} species) to {out_jsonl} and {out_csv}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
