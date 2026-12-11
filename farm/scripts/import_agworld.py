"""Turn the Agworld exports into an import file for the farm records site.

Run:
  python3 -I scripts/import_agworld.py ACTUALS.xlsx ROTATION.xlsx OUT.json [REPORT.md]

ACTUALS.xlsx  - "Agworld_Actuals_2024-12_to_2026-12.xlsx" (sheet "All Actuals")
ROTATION.xlsx - "Agworld_Crop_Rotation_and_Actuals.xlsx" (sheet "Rotation grid")

Writes OUT.json, which an admin loads in the app (More -> Import data file).
Nothing is sent anywhere by this script. The output holds farm records and costs,
so keep it out of git (the repo is public).

What it does:
- seasons: uses Agworld's own season names (2026 Winter Crop, 26/27 Summer Crop ...)
- records: one record per Agworld activity per field; sprays/fertiliser keep every product
  line with its rate and total used; planting keeps crop, variety and seed rate;
  tillage/fuel lines become notes. Costs are kept (many 2026 jobs are $0 in Agworld).
- season: the season the export worked out; where it was left blank, a season is picked
  from the date and the field's rotation and the record is marked "season worked out on import".
- crop plan: from the rotation grid, for the seasons imported.
"""
import collections
import datetime as dt
import json
import pathlib
import re
import sys

import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIELDS = json.loads((ROOT / "data" / "fields.json").read_text())["fields"]

# Agworld season name -> app season (ids kept stable so nothing else moves)
SEASONS = [
    ("s2024w", "2024 Winter Crop", "2024-01-01", "2024-12-31"),
    ("s2024s", "24/25 Summer", "2024-07-01", "2025-06-30"),
    ("s2025w", "2025 Winter Crop", "2025-01-01", "2025-12-31"),
    ("s2025s", "25-26 Cotton Season", "2025-07-01", "2026-06-30"),
    ("s2026w", "2026 Winter Crop", "2026-01-01", "2026-12-31"),
    ("s2026s", "26/27 Summer Crop", "2026-07-01", "2027-06-30"),
    ("s2027w", "2027 Winter Crop", "2027-01-01", "2027-12-31"),
]
SEASON_ID = {name: sid for sid, name, _, _ in SEASONS}

# Agworld farm name -> farms in the app whose fields may carry that Agworld name
FARM_ALIASES = {
    "Moolabah": ["Moolaba"],
    "Wilona": ["Wilona", "Moolaba"],  # Agworld "F1 + Big N" = Wilona W31B + Moolaba W31C
}

UNIT_RE = re.compile(r"^\s*([\d,]*\.?\d+)\s*([A-Za-z]+(?:/[\dA-Za-z]+)?)")


def rows(path, sheet):
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True)[sheet]
    it = ws.iter_rows(values_only=True)
    head = next(it)
    return [dict(zip(head, r)) for r in it if any(v is not None for v in r)]


def num(s):
    if s is None or s == "":
        return None
    try:
        return float(str(s).replace(",", ""))
    except ValueError:
        return None


def rate(s):
    """'0.24 L/ha (15.1 L fixed)' -> (0.24, 'L/ha')"""
    m = UNIT_RE.match(str(s or ""))
    return (num(m.group(1)), m.group(2)) if m else (None, "")


def day(v):
    return v.strftime("%Y-%m-%d") if isinstance(v, (dt.date, dt.datetime)) else str(v or "")[:10]


def r2(x):
    return round(x, 2) if x is not None else None


# Agworld fields that are now part of a bigger field (see RETIRED in build_fields.py):
# their records go on the field they're part of, marked with the old name.
FORMER = {}
for _f in FIELDS:
    for _n in _f.get("formerNames") or []:
        _farm, _name = _n.split(" ", 1)
        FORMER[(_farm, _name)] = _f


def build_field_index():
    """(Agworld farm, Agworld field) -> [app fields], biggest first."""
    idx = collections.defaultdict(list)
    for f in FIELDS:
        for agw_farm in ["Killowen", "Moolabah", "Whiteacres", "Wilona", "Wingfield"]:
            if f["farm"] in FARM_ALIASES.get(agw_farm, [agw_farm]):
                for n in f.get("agworldNames") or []:
                    idx[(agw_farm, n)].append(f)
    for v in idx.values():
        v.sort(key=lambda f: -(f.get("areaHa") or 0))
    for k, f in FORMER.items():
        idx.setdefault(k, [f])
    return idx


def season_windows(date):
    return [name for sid, name, a, b in SEASONS if a <= date <= b]


def pick_season(date, rotation_crops, crop):
    """For activities the export left without a season: prefer a season that contains the
    date and has a crop listed for the field (matching the activity's crop if it has one);
    a tie goes to the winter crop (calendar year), which is how Agworld filed the other
    fallow sprays from the same months."""
    cands = season_windows(date)
    listed = [s for s in cands if rotation_crops.get(s)]
    if crop:
        same = [s for s in listed if (rotation_crops.get(s) or "").lower().startswith(crop.lower())]
        if same:
            listed = same
    pool = listed or cands
    if not pool:
        return None
    if crop and crop.lower() == "cotton":  # a cotton job sits in the summer season even if the rotation skips it
        summer = [s for s in cands if "Winter" not in s]
        if summer:
            return summer[0]
    winter = [s for s in pool if "Winter" in s]
    return (winter or pool)[0]


def main(actuals_path, rotation_path, out_path, report_path=None):
    idx = build_field_index()
    A = rows(actuals_path, "All Actuals")
    R = rows(rotation_path, "Rotation grid")

    # rotation: (farm, field) -> {season: "Crop (Variety)"}
    rotation = {}
    for r in R:
        rotation[(r["farm"], r["field"])] = {k: v for k, v in r.items() if k in SEASON_ID and v}

    unmatched = collections.Counter()
    guessed = []
    records = collections.defaultdict(list)

    groups = collections.OrderedDict()
    for a in A:
        groups.setdefault((str(a["activity_id"]), a["farm"], a["field"]), []).append(a)

    for (aid, farm, field), lines in groups.items():
        first = lines[0]
        targets = idx.get((farm, field))
        if not targets:
            unmatched[(farm, field)] += 1
            continue
        f = targets[0]
        date = day(first["date"])
        season = first["season"]
        note_bits = []
        if (farm, field) in FORMER:
            label = f.get("agworldNames", [f["name"]])[0] if f.get("agworldNames") else f["name"]
            note_bits.append(f"Agworld field {farm} {field}, now part of {f['farm']} {label}.")
        if not season:
            season = pick_season(date, rotation.get((farm, field), {}), first["crop"])
            guessed.append((farm, field, date, first["activity_name"], season, first["season_note"]))
            note_bits.append(f"Season worked out on import ({first['season_note'] or 'not in the export'}) - check.")
        elif first["season_note"]:
            note_bits.append(first["season_note"])
        if season not in SEASON_ID:
            unmatched[("season", season)] += 1
            continue

        types = {l["activity_type"] for l in lines}
        cost = sum(num(l["cost_aud"]) or 0 for l in lines)
        area = num(first["area_ha"])
        base = {
            "fieldId": f["id"],
            "seasonId": SEASON_ID[season],
            "date": date,
            "areaHa": area,
            "method": first["application_method"] or "",
            "cost": r2(cost),
            "source": {"kind": "agworld", "detail": f"activity {aid} · {farm} {field}"},
            "createdBy": "Agworld import",
        }
        name = str(first["activity_name"] or "").strip()
        crop_txt = " · ".join(x for x in [first["crop"], first["variety"]] if x)

        def products(ls):
            out = []
            for l in ls:
                rv, ru = rate(l["rate"])
                out.append({
                    "name": l["product"], "rate": rv, "unit": ru,
                    "total": num(l["usage_qty"]), "totalUnit": l["usage_unit"] or "",
                    "cost": r2(num(l["cost_aud"])),
                })
            return out

        if types <= {"spray"} or types <= {"fertiliser"}:
            rec = {**base, "type": "spray" if "spray" in types else "fertiliser", "status": "actual", "products": products(lines)}
            rec["notes"] = "\n".join([name + (f" ({crop_txt})" if crop_txt else "")] + note_bits)
        elif "planting" in types:
            seeds = [l for l in lines if l["activity_type"] == "planting" and l["product"] != "Planting"]
            rv, ru = rate(seeds[0]["rate"]) if len(seeds) == 1 else (None, "")
            variety = ", ".join(l["product"] for l in seeds) or (first["variety"] or "")
            others = [l for l in lines if l not in seeds and l["product"] != "Planting"]
            rec = {**base, "type": "planting", "crop": first["crop"] or "", "variety": variety, "rate": rv, "rateUnit": ru,
                   "products": products(seeds + others)}
            extra = [f"{l['product']} {l['rate']}" for l in seeds] if len(seeds) > 1 else []
            extra += [f"{l['product']} {l['rate']} ({l['usage']})" for l in others]
            rec["notes"] = "\n".join([name] + extra + note_bits)
        else:
            # tillage / fuel / anything else: keep as a note so nothing is lost
            what = "; ".join(f"{l['product']}" + (f" {l['rate']}" if l["activity_type"] == "other" else "") for l in lines)
            rec = {**base, "type": "note", "products": products(lines)}
            head = name if what.lower() in name.lower() else f"{name} - {what}"
            rec["notes"] = "\n".join([head + (f" - {area:g} ha" if area else "")] + note_bits)
        records[rec["seasonId"]].append(rec)

    # crop plan from the rotation grid
    cropplan = collections.defaultdict(dict)
    # current fields first; an old field only fills a season its new field has no crop for
    order = sorted(rotation.items(), key=lambda kv: kv[0] in FORMER)
    for (farm, field), seasons in order:
        for f in idx.get((farm, field), []):
            for sname, cell in seasons.items():
                if (farm, field) in FORMER and f["id"] in cropplan[SEASON_ID[sname]]:
                    continue
                m = re.match(r"^(.*?)(?:\s*\((.*)\))?$", str(cell).strip())
                crop, variety = m.group(1).strip(), (m.group(2) or "").strip()
                cropplan[SEASON_ID[sname]][f["id"]] = {"crop": crop, "variety": variety or None}

    out = {
        "kind": "farm-records-import",
        "version": 1,
        "made": dt.datetime.now().strftime("%Y-%m-%d"),
        "source": "Agworld Actuals export 11 Dec 2024 - 11 Dec 2026 and Agworld crop rotation",
        "seasons": [{"id": sid, "name": n, "start": a, "end": b} for sid, n, a, b in SEASONS],
        "records": records,
        "cropplan": cropplan,
    }
    pathlib.Path(out_path).write_text(json.dumps(out, indent=1, ensure_ascii=False))

    # ---- report ----
    n = sum(len(v) for v in records.values())
    lines_in = len(A)
    lines_out = sum(max(1, len(r.get("products") or [])) for v in records.values() for r in v)
    cost_in = sum(num(a["cost_aud"]) or 0 for a in A)
    cost_out = sum(r["cost"] or 0 for v in records.values() for r in v)
    rep = [f"# Agworld import check ({out['made']})", ""]
    rep.append(f"- Activity records: {len(groups)} in the export, {n} in the import file")
    rep.append(f"- Product lines: {lines_in} in, {lines_out} out")
    rep.append(f"- Cost: ${cost_in:,.2f} in, ${cost_out:,.2f} out")
    rep.append("")
    rep.append("## By season")
    names = {sid: nm for sid, nm, _, _ in SEASONS}
    for sid, _, _, _ in SEASONS:
        v = records.get(sid, [])
        c = collections.Counter(r["type"] for r in v)
        rep.append(f"- {names[sid]}: {len(v)} records ({', '.join(f'{k} {x}' for k, x in sorted(c.items()))}), "
                   f"${sum(r['cost'] or 0 for r in v):,.2f}; crop plan for {len(cropplan.get(sid, {}))} fields")
    rep.append("")
    rep.append("## Season worked out on import (export left it blank)")
    for g in guessed:
        rep.append(f"- {g[2]} {g[0]} {g[1]}: {g[3]} -> {g[4]}")
    rep.append("")
    rep.append("## Not imported (no field in the app)")
    for k, v in sorted(unmatched.items(), key=str):
        rep.append(f"- {k[0]} {k[1]}: {v} records")
    if not unmatched:
        rep.append("- none")
    text = "\n".join(rep)
    if report_path:
        pathlib.Path(report_path).write_text(text)
    print(text)


if __name__ == "__main__":
    main(*sys.argv[1:])
