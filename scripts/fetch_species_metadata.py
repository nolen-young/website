#!/usr/bin/env python3
"""Fetch species photos, attributions, Wikipedia summaries, and eBird/Macaulay links
for all species detected at PUC-20014 using the BirdWeather GraphQL API.
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

URL = "https://app.birdweather.com/graphql"
DETECTIONS_PATH = Path("data/puc-20014/detections_2025-12-22_to_2026-12-22.jsonl")
OUT_PATH = Path("data/puc-20014/species_metadata.json")


def gql(query: str, variables: dict | None = None) -> dict:
    payload: dict = {"query": query}
    if variables is not None:
        payload["variables"] = variables
    req = urllib.request.Request(
        URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "User-Agent": "BirdWeatherMetadataFetcher/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        res = json.loads(resp.read().decode("utf-8"))
        if res.get("errors"):
            raise RuntimeError(f"GraphQL errors: {res['errors']}")
        return res["data"]


def main() -> int:
    # Collect unique species IDs & basic info from local detections
    species_ids: dict[str, str] = {}
    with DETECTIONS_PATH.open("r", encoding="utf-8") as fh:
        for line in fh:
            r = json.loads(line)
            sid = str(r.get("speciesId") or r["species"]["id"])
            if sid not in species_ids:
                species_ids[sid] = r["species"]["commonName"]

    print(f"Found {len(species_ids)} unique species IDs in local dataset.")

    # Batch query species via GraphQL aliases (25 per request)
    ids_list = sorted(species_ids.keys(), key=lambda x: int(x) if x.isdigit() else x)
    metadata: dict[str, dict] = {}
    batch_size = 25

    for i in range(0, len(ids_list), batch_size):
        batch = ids_list[i : i + batch_size]
        parts = []
        for sid in batch:
            parts.append(
                f"""s_{sid}: species(id: "{sid}") {{
                  id
                  commonName
                  scientificName
                  classification
                  ebirdCode
                  ebirdUrl
                  mlUrl
                  birdweatherUrl
                  alpha
                  alpha6
                  color
                  imageUrl
                  thumbnailUrl
                  imageCredit
                  imageLicense
                  imageLicenseUrl
                  wikipediaSummary
                  wikipediaUrl
                }}"""
            )
        query = "query SpeciesBatch {\n" + "\n".join(parts) + "\n}"
        data = gql(query)
        for sid in batch:
            sp = data.get(f"s_{sid}")
            if sp:
                metadata[sid] = sp
        print(f"Fetched {min(i + batch_size, len(ids_list))}/{len(ids_list)} species...")

    # Check image coverage and eBird URL coverage
    with_img = sum(1 for v in metadata.values() if v.get("imageUrl"))
    with_ebird = sum(1 for v in metadata.values() if v.get("ebirdUrl") or v.get("ebirdCode"))
    with_wiki = sum(1 for v in metadata.values() if v.get("wikipediaSummary"))
    print(f"Metadata summary: {len(metadata)} species | imageUrl: {with_img} | eBird: {with_ebird} | wiki: {with_wiki}")

    OUT_PATH.write_text(json.dumps(metadata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Saved to {OUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
