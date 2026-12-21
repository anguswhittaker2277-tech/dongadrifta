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


# Boundaries to combine into one field: (farm, [field names]). The first keeps its id;
# the others' ids are kept in mergedIds so old records still find the field.
MERGES = [
    ("Killowen", ["F15", "Triangle"]),  # Agworld "F15 + Triangle"; combined by Angus, 11 Dec 2026
]


# Agworld fields that were joined into bigger Wilona fields from the 2027 Winter Crop on
# (Angus, 11 Dec 2026, with before/after screenshots; the JD job names on the Sept 2026
# sprays agree: F31 "W31A", F32 "WNA 2", F33 "WNA 3_4", F34 "WNA 5_6,34_35").
# The Whiteacres placeholder squares go; their records live on the field they're now part of.
RETIRED = {
    ("Whiteacres", "F31"): ("Wilona", "W31A"),
    ("Whiteacres", "F32"): ("Wilona", "WNA 2"),
    ("Whiteacres", "F33"): ("Wilona", "WNA 3_4"),
    ("Whiteacres", "F34"): ("Wilona", "WNA 5_6_34_35"),
}


def retire_fields(fields):
    for (farm, name), (tfarm, tname) in RETIRED.items():
        old = next(x for x in fields if x["farm"] == farm and x["name"] == name)
        new = next(x for x in fields if x["farm"] == tfarm and x["name"] == tname)
        new.setdefault("mergedIds", []).append(old["id"])
        new.setdefault("formerNames", []).append(f"{farm} {name}")
        fields.remove(old)


def merge_fields(fields):
    from shapely.geometry import shape, mapping
    from shapely.ops import unary_union
    for farm, names in MERGES:
        parts = [next(x for x in fields if x["farm"] == farm and x["name"] == n) for n in names]
        keep = parts[0]
        # tiny buffer out and back in closes slivers between neighbouring boundaries
        eps = 2e-5  # about 2 m
        geom = unary_union([shape(x["geometry"]).buffer(eps) for x in parts]).buffer(-eps)
        keep["geometry"] = mapping(geom)
        keep["geometry"] = {"type": keep["geometry"]["type"], "coordinates": keep["geometry"]["coordinates"]}
        keep["areaHa"] = round(sum(x["areaHa"] or 0 for x in parts), 2)
        keep["opsName"] = " + ".join(x["opsName"] for x in parts if x["opsName"])
        keep["mergedIds"] = [x["id"] for x in parts[1:]]
        keep["mergedNames"] = names[1:]
        c = geom.representative_point() if not geom.centroid.within(geom) else geom.centroid
        keep["centroid"] = [round(c.y, 7), round(c.x, 7)]
        for x in parts[1:]:
            fields.remove(x)


# Agworld fields with records in the last 2-3 seasons but no Ops boundary: a 1 ha square
# beside the farm so the records have somewhere to live (Angus, 11 Dec 2026:
# "placeholders if they have data"). (farm, name, Agworld ha, anchor field, slot)
EXTRA_PLACEHOLDERS = [
    ("Killowen", "Field 16", 46.68, "House Block", 1),
    ("Killowen", "Field 17", None, "House Block", 2),
    ("Wingfield", "Channels", 40.0, "House", 1),
    ("Wingfield", "Scheme", 75.0, "House", 2),
]


def _points(g):
    def walk(c):
        if isinstance(c[0], (int, float)):
            yield c
        else:
            for x in c:
                yield from walk(x)
    return list(walk(g["coordinates"]))


def add_placeholders(fields):
    for farm, name, ha, anchor, slot in EXTRA_PLACEHOLDERS:
        a = next(x for x in fields if x["farm"] == farm and x["name"] == anchor)
        # just outside the farm's east edge, level with the anchor field, so labels don't pile up
        east = max(pt[0] for x in fields if x["farm"] == farm and not x.get("placeholder") for pt in _points(x["geometry"]))
        lat, lon = a["centroid"][0] - 0.004 * (slot - 1), east + 0.0015
        d = 0.00045  # about 50 m: a 100 m square
        ring = [[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]]
        fields.append({
            "id": f"placeholder-{slug(farm)}-{slug(name)}", "farm": farm, "aggregation": AGGREGATION[farm],
            "name": name, "opsName": "", "opsFieldId": None, "agworldNames": [name], "areaHa": ha,
            "placeholder": True, "centroid": [round(lat, 7), round(lon, 7)],
            "geometry": {"type": "Polygon", "coordinates": [[[round(x, 7), round(y, 7)] for x, y in ring]]},
        })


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

    merge_fields(fields)
    retire_fields(fields)
    add_placeholders(fields)
    fields.sort(key=sort_key)
    ids = [x["id"] for x in fields]
    assert len(ids) == len(set(ids)), "duplicate field ids"
    OUT.write_text(json.dumps({"source": "JD Ops Centre active boundaries export, 11 Dec 2026", "fields": fields}, separators=(",", ":")))
    print(f"wrote {OUT} with {len(fields)} fields")


if __name__ == "__main__":
    main()
