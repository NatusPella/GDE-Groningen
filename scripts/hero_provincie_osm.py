#!/usr/bin/env python3
"""Hero-landmarks provincie: de punten uit het volledige OSM-uittreksel die de OSM-pakketten van de provincie niet hebben
(zendmasten en -torens met hoogte, lichtopstanden en bakens). Schrijft data/cache/hero-provincie/punten.json (gitignored), dat
scripts/hero_provincie_sites.mjs leest.
    python3 -m venv data/cache/venv && data/cache/venv/bin/pip install osmium
    data/cache/venv/bin/python scripts/hero_provincie_osm.py [--pbf=<bestand>]
"""
import json, os, sys
import osmium

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PBF = next((a[6:] for a in sys.argv if a.startswith("--pbf=")), os.path.join(ROOT, "data", "cache", "groningen-latest.osm.pbf"))
OUT = os.path.join(ROOT, "data", "cache", "hero-provincie", "punten.json")
KEYS = ("name", "man_made", "height", "tower:type", "seamark:type", "wikidata", "building")
out = []

class H(osmium.SimpleHandler):
    def node(self, n):
        t = {k: v for k, v in n.tags if k in KEYS}
        if not t:
            return
        mm = t.get("man_made")
        if mm in ("mast", "tower", "communications_tower", "lighthouse", "beacon") and (t.get("tower:type") in ("communication", "lighthouse", "radar") or mm in ("lighthouse", "beacon", "communications_tower")) or t.get("seamark:type") in ("light_major", "landmark"):
            out.append({"id": "n%d" % n.id, "lat": n.location.lat, "lon": n.location.lon, "tags": t})

H().apply_file(PBF)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(out, open(OUT, "w"))
print(len(out), "punten ->", OUT)
