#!/usr/bin/env python3
"""Fetch hourly harmonic tide predictions for Nisqually Reach from NOAA CO-OPS.

Uses public NOAA Station 9446804 (Sandy Point, Anderson Island, Puget Sound).
Saves results to data/puc-20014/tides_hourly.json (gitignored under /data/).
"""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data/puc-20014/tides_hourly.json"

STATION_ID = "9446804"
STATION_NAME = "Sandy Point, Anderson Island"
BEGIN_DATE = "20251224"
END_DATE = "20261222"


def main() -> None:
    params = urllib.parse.urlencode(
        {
            "begin_date": BEGIN_DATE,
            "end_date": END_DATE,
            "station": STATION_ID,
            "product": "predictions",
            "datum": "MLLW",
            "time_zone": "lst_ldt",
            "interval": "h",
            "units": "english",
            "format": "json",
        }
    )
    url = f"https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "nisqually-birds/1.0"})

    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    preds = raw.get("predictions") or []
    if not preds:
        raise RuntimeError(f"NOAA CO-OPS returned no predictions: {raw.get('error')}")

    heights = [float(p["v"]) for p in preds]
    hours = []
    for i, p in enumerate(preds):
        v = heights[i]
        v_prev = heights[i - 1] if i > 0 else v
        v_next = heights[i + 1] if i + 1 < len(heights) else v
        slope = (v_next - v_prev) / 2.0
        hours.append(
            {
                "hkey": p["t"][:13],  # "YYYY-MM-DD HH"
                "ft": round(v, 2),
                "slope": round(slope, 2),
            }
        )

    payload = {
        "source": "NOAA CO-OPS Harmonic Tide Predictions",
        "station": {
            "id": STATION_ID,
            "name": STATION_NAME,
            "datum": "MLLW",
            "units": "ft",
            "minFt": round(min(heights), 2),
            "maxFt": round(max(heights), 2),
            "swingFt": round(max(heights) - min(heights), 2),
        },
        "timeZone": "lst_ldt (America/Los_Angeles)",
        "hours": hours,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    print(
        f"Saved {len(hours)} hourly tide predictions from NOAA {STATION_ID} ({STATION_NAME}) "
        f"to {OUT_PATH} (range: {min(heights):.2f} to {max(heights):.2f} ft MLLW)"
    )


if __name__ == "__main__":
    main()
