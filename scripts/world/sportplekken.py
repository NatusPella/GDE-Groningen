#!/usr/bin/env python3
"""Ruwe bron voor alle sport- en vrijetijdsplekken (padel, tennis, golf, karten, voetbal, hockey,
zwembaden, skateparken, jachthavens, speeltuinen ...): elk object uit de OSM-provincie-extracten
met alleen de sporttags en de vorm in WGS84, zonder namen of contactgegevens.

    data/cache/venv/Scripts/python scripts/world/sportplekken.py [--pbf a.pbf,b.pbf] [--out pad]
    node scripts/world/build_sportplekken.mjs      # maakt game/data/sportplekken.json
    node scripts/world/sportplekken_audit.mjs      # vergelijkt de bron met het spel

Dezelfde bron en werkwijze als echteplekken.py (#174): data/cache/groningen-latest.osm.pbf,
plus de kop van Drenthe uit data/cache/drenthe-latest.osm.pbf, alleen binnen de packs van
data/cache/province-drenthe (het stuk Drenthe dat de wereld heeft). OSM is ODbL (docs/LICENTIES.md).

Wat meekomt staat in KEEP; wat niet meekomt: name, operator, brand, website, phone, e-mail.
Deterministisch: dezelfde extracten geven dezelfde bytes (gesorteerd op soort en id).
"""
import gzip
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
from rdnew import wgs_to_world  # noqa: E402

CACHE = os.path.join(ROOT, "data", "cache")
PBFS = [os.path.join(CACHE, "groningen-latest.osm.pbf"), os.path.join(CACHE, "drenthe-latest.osm.pbf")]
OUT = os.path.join(ROOT, "data", "sportplekken_raw.json.gz")

# de tags die we bewaren (geen naam, geen bedrijf, geen contact)
KEEP = ("leisure", "sport", "golf", "highway", "amenity", "natural", "surface", "indoor", "covered", "building",
        "par", "ref", "handicap", "access", "tower:type", "playground", "location", "lit", "tourism")
LEISURE = {
    "pitch", "track", "sports_centre", "sports_hall", "stadium", "golf_course", "miniature_golf", "disc_golf_course",
    "swimming_pool", "swimming_area", "bathing_place", "water_park", "ice_rink", "marina", "slipway", "horse_riding",
    "fishing", "playground", "fitness_centre", "fitness_station", "bowling_alley", "practice_pitch", "beach_resort",
}
NAME_HINT = re.compile(r"padel|pitch\s*(&|en|and|\+)?\s*putt|midgetgolf|minigolf|kart", re.I)


def want(t):
    if t.get("leisure") in LEISURE or "sport" in t or "golf" in t:
        return True
    if t.get("highway") == "raceway" or t.get("natural") == "beach":
        return True
    if t.get("amenity") in ("boat_rental", "swimming_pool") or t.get("tower:type") == "climbing":
        return True
    return bool(NAME_HINT.search(t.get("name", "")) and (t.get("leisure") or t.get("amenity") or t.get("building")))


def hint(t):
    """Wat de naam verraadt over de soort (de naam zelf bewaren we niet)."""
    m = NAME_HINT.search(t.get("name", ""))
    if not m:
        return None
    s = m.group(0).lower()
    if "padel" in s:
        return "padel"
    if "kart" in s:
        return "kart"
    if "midget" in s or "mini" in s:
        return "midgetgolf"
    return "pitchputt"


def drenthe_packs(d):
    out = set()
    if os.path.isdir(d):
        for f in os.listdir(d):
            m = re.match(r"c(-?\d+)_(-?\d+)\.json\.gz$", f)
            if m:
                out.add((int(m.group(1)), int(m.group(2))))
    return out


def pack_of(lat, lon):
    x, y = wgs_to_world(lat, lon)
    return (int((x - 330) // 1000) // 8, int((y - 75) // 1000) // 8)


def r7(v):
    return round(v, 7)


def scan(pbf, keep_at, seen, found):
    import osmium
    rels = {}
    way_need = set()
    for r in osmium.FileProcessor(pbf, osmium.osm.RELATION):
        t = dict(r.tags)
        if t.get("type") in ("multipolygon", "site") and want(t):
            outer = [m.ref for m in r.members if m.type == "w" and m.role in ("outer", "")]
            rels[r.id] = (t, outer)
            way_need.update(outer)
    ways = {}

    def add(key, t, g):
        if key in seen or not keep_at(*g[0]):
            return
        seen.add(key)
        rec = {"id": key, "t": {k: t[k] for k in KEEP if k in t}, "g": [[r7(la), r7(lo)] for la, lo in g]}
        h = hint(t)
        if h:
            rec["hint"] = h
        found.append(rec)

    for o in osmium.FileProcessor(pbf).with_locations():
        if o.is_node():
            if o.tags and o.location.valid():
                t = dict(o.tags)
                if want(t):
                    add(f"n{o.id}", t, [(o.location.lat, o.location.lon)])
        elif o.is_way():
            t = dict(o.tags) if o.tags else {}
            k = want(t)
            if not (k or o.id in way_need):
                continue
            try:
                pts = [(n.lat, n.lon) for n in o.nodes if n.location.valid()]
            except osmium.InvalidLocationError:
                continue
            if len(pts) < 2:
                continue
            if o.id in way_need:
                ways[o.id] = pts
            if k:
                add(f"w{o.id}", t, pts)
    for rid, (t, outer) in rels.items():
        rings = [ways[w] for w in outer if w in ways and len(ways[w]) >= 4 and ways[w][0] == ways[w][-1]]
        if rings:
            add(f"r{rid}", t, max(rings, key=len))


def main():
    a = sys.argv[1:]
    pbfs = a[a.index("--pbf") + 1].split(",") if "--pbf" in a else PBFS
    out = a[a.index("--out") + 1] if "--out" in a else OUT
    packs = drenthe_packs(a[a.index("--drenthe-packs") + 1] if "--drenthe-packs" in a else os.path.join(CACHE, "province-drenthe"))
    seen, found = set(), []
    for i, pbf in enumerate(pbfs):
        if not os.path.exists(pbf):
            print(f"SKIP {pbf}: bestaat niet")
            continue
        scan(pbf, (lambda la, lo: True) if i == 0 else (lambda la, lo: pack_of(la, lo) in packs), seen, found)
    found.sort(key=lambda r: (r["id"][0], int(r["id"][1:])))
    data = {"bron": "OpenStreetMap-bijdragers (ODbL), provincie-extracten Groningen en Drenthe", "frame": "wgs84", "objecten": found}
    os.makedirs(os.path.dirname(out), exist_ok=True)
    raw = (json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8")
    with open(out, "wb") as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    print(f"{len(found)} objecten -> {out} ({os.path.getsize(out)} bytes)")


if __name__ == "__main__":
    main()
