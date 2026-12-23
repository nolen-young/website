#!/usr/bin/env python3
"""Fetch daily historical weather for Nisqually Reach from Open-Meteo ERA5 archive.

Uses public regional coordinates (47.13, -122.73) — no private home GPS coordinates.
Saves results to data/puc-20014/weather_daily.json (gitignored under /data/).
"""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data/puc-20014/weather_daily.json"

# Public regional coordinates centered over Nisqually Reach / South Puget Sound
REGIONAL_LAT = 47.13
REGIONAL_LON = -122.73
START_DATE = "2025-12-24"
END_DATE = "2026-12-22"
TIMEZONE = "America/Los_Angeles"

DAILY_VARS = [
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "temperature_2m_mean",
    "precipitation_sum",
    "rain_sum",
    "precipitation_hours",
    "wind_speed_10m_max",
    "wind_gusts_10m_max",
    "sunshine_duration",
]


def main() -> None:
    params = urllib.parse.urlencode(
        {
            "latitude": REGIONAL_LAT,
            "longitude": REGIONAL_LON,
            "start_date": START_DATE,
            "end_date": END_DATE,
            "daily": ",".join(DAILY_VARS),
            "temperature_unit": "fahrenheit",
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timezone": TIMEZONE,
        }
    )
    url = f"https://archive-api.open-meteo.com/v1/archive?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "nisqually-birds/1.0"})

    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    daily = raw.get("daily") or {}
    times = daily.get("time") or []
    if not times:
        raise RuntimeError("Open-Meteo returned no daily weather rows.")

    days = []
    for i, date_str in enumerate(times):
        sun_sec = daily.get("sunshine_duration", [None] * len(times))[i]
        days.append(
            {
                "date": date_str,
                "weatherCode": daily["weather_code"][i],
                "tmax": daily["temperature_2m_max"][i],
                "tmin": daily["temperature_2m_min"][i],
                "tmean": daily["temperature_2m_mean"][i],
                "precip": daily["precipitation_sum"][i] if daily["precipitation_sum"][i] is not None else 0.0,
                "rain": daily["rain_sum"][i] if daily["rain_sum"][i] is not None else 0.0,
                "precipHours": daily["precipitation_hours"][i] if daily["precipitation_hours"][i] is not None else 0.0,
                "windMax": daily["wind_speed_10m_max"][i] if daily["wind_speed_10m_max"][i] is not None else 0.0,
                "gustMax": daily["wind_gusts_10m_max"][i] if daily["wind_gusts_10m_max"][i] is not None else 0.0,
                "sunHours": round((sun_sec or 0.0) / 3600.0, 2),
            }
        )

    payload = {
        "source": "Open-Meteo Historical Weather API (ERA5 reanalysis)",
        "region": "Nisqually Reach · South Puget Sound, WA",
        "coords": {"lat": REGIONAL_LAT, "lon": REGIONAL_LON},
        "timezone": TIMEZONE,
        "units": {"temperature": "°F", "precipitation": "in", "wind": "mph", "sunshine": "hours"},
        "days": days,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    total_rain = sum(d["precip"] for d in days)
    print(f"Saved {len(days)} days of weather to {OUT_PATH} (total precip: {total_rain:.2f} in)")


if __name__ == "__main__":
    main()
