"""Build data/fields.json from the JD Ops Centre boundary export.

Run:  python3 scripts/build_fields.py

Ops Centre is the source of truth for boundaries. This script adds:
- a stable id per field (the Ops field UUID, or a made-up id for placeholders)
- which aggregation each farm belongs to
- the Agworld field name(s) each boundary covers, with the matches Angus
  confirmed on 11 Dec 2026 (the source file marked some as uncertain).
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source_boundaries_2026-12-11.geojson"
OUT = ROOT / "data" / "fields.json"

AGGREGATION = {
    "Wingfield": "Wingfield",
    "Wilona": "Killowen",      # aggregation renamed "Killowen Aggregation" by Angus, 11 Dec 2026
    "Killowen": "Killowen",
    "Moolaba": "Killowen",
    "Whiteacres": "Killowen",
}

# (farm, field) -> Agworld field name(s). Confirmed by Angus, 11 Dec 2026.
CONFIRMED = {
    ("Wilona", "WNA 3_4"): ["Field 3"],
    ("Wilona", "WNA 5_6_34_35"): ["Field 4"],
    ("Wilona", "WNA 7"): ["Field 5"],
    ("Wilona", "WNA 8"): ["Field 6"],
    ("Wilona", "Floodway"): ["Floodway"],  # same paddock; use the Ops area (15.3 ha), not Agworld's 27 ha
    ("Wilona", "W31B"): ["F1 + Big N"],     # W31B + Moolaba W31C together = Agworld "F1 + Big N"
    ("Moolaba", "W31C"): ["F1 + Big N"],
    ("Wilona", "W31A"): ["1C"],             # note: JD applications also tie W31A to Whiteacres F31
    ("Wingfield", "House"): ["House"],      # House + House 2 together = Agworld "House"
    ("Wingfield", "House 2"): ["House"],
    ("Killowen", "House Block"): ["Horse"],
}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    src = json.loads(SRC.read_text())
    fields = []
    for f in src["features"]:
        p = f["properties"]
        farm, name = p["farm"], p["field"]
        agw = CONFIRMED.get((farm, name))
        if agw is None:
            agw = [a.strip() for a in (p.get("agworld_fields") or "").split(";") if a.strip()]
        placeholder = bool(p.get("dummy"))
        fid = p.get("ops_field_id") or f"placeholder-{slug(farm)}-{slug(name)}"
        fields.append({
            "id": fid,
            "farm": farm,
            "aggregation": AGGREGATION.get(farm, farm),
            "name": name,
            "opsName": p.get("ops_name") or "",
            "opsFieldId": p.get("ops_field_id") or None,
            "agworldNames": agw,
            # placeholders carry the Agworld area, real fields the Ops geodesic area
            "areaHa": p.get("agworld_area_ha") if placeholder else p.get("area_ha"),
            "placeholder": placeholder,
            "centroid": [p.get("centroid_lat"), p.get("centroid_lon")],
            "geometry": f["geometry"],
        })

    def sort_key(x):
        m = re.match(r"(?:F|WNA |W)(\d+)", x["name"])
        return (x["aggregation"] != "Wingfield", x["farm"], 0 if m else 1, int(m.group(1)) if m else 0, x["name"])

    fields.sort(key=sort_key)
    ids = [x["id"] for x in fields]
    assert len(ids) == len(set(ids)), "duplicate field ids"
    OUT.write_text(json.dumps({"source": "JD Ops Centre active boundaries export, 11 Dec 2026", "fields": fields}, separators=(",", ":")))
    print(f"wrote {OUT} with {len(fields)} fields")


if __name__ == "__main__":
    main()
