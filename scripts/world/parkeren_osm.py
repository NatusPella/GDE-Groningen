#!/usr/bin/env python3
"""OSM-parkeerdata van de provincie Groningen uit het Geofabrik-extract (ontwikkeltijd; het spel haalt niets op).

Haalt alles wat met parkeren te maken heeft uit data/cache/groningen-latest.osm.pbf (openbare OSM-gegevens, ODbL):
  amenity=parking (vlakken en punten), amenity=parking_space, amenity=parking_entrance,
  amenity=bicycle_parking (apart gehouden), amenity=motorcycle_parking, amenity=charging_station,
  en de wegen met parking:lane:* / parking:both|left|right / parking:condition:*.
Uitvoer: data/parkeren_osm_raw.json.gz (alleen locatie, soort en parkeerkenmerken; geen namen, geen exploitanten).

    data/cache/venv/Scripts/python.exe scripts/world/parkeren_osm.py [pbf] [uit]

Daarna: node scripts/world/build_parkeren.mjs (maakt game/data/parkeren_*.json.gz).
"""
import gzip
import json
import os
import sys

import osmium

PBF = sys.argv[1] if len(sys.argv) > 1 else 'data/cache/groningen-latest.osm.pbf'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/parkeren_osm_raw.json.gz'

AMENITIES = {'parking', 'parking_space', 'parking_entrance', 'bicycle_parking', 'motorcycle_parking', 'charging_station'}
# alleen kenmerken van de plek zelf: geen namen, geen exploitanten (merken)
KEEP = ['amenity', 'parking', 'capacity', 'capacity:disabled', 'capacity:charging', 'capacity:women', 'fee', 'fee:conditional', 'maxstay',
        'maxstay:conditional', 'access', 'park_ride', 'supervised', 'covered', 'surface', 'orientation', 'level', 'layer', 'bicycle_parking',
        'wheelchair', 'parking_space', 'opening_hours', 'charge', 'private', 'highway']
LANE_KEYS = ('parking:lane', 'parking:both', 'parking:left', 'parking:right', 'parking:condition')


def r5(v):
    return round(v, 5)


def pick(tags):
    return {k: tags[k] for k in KEEP if k in tags}


class H(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.lots, self.points, self.lanes, self.opritten = [], [], [], []

    def node(self, n):
        a = n.tags.get('amenity')
        if a in AMENITIES and n.location.valid():
            self.points.append({'t': pick(n.tags), 'p': [r5(n.location.lat), r5(n.location.lon)]})

    def area(self, a):
        am = a.tags.get('amenity')
        if am not in AMENITIES:
            return
        best = None
        for ring in a.outer_rings():
            pts = [(r5(n.lat), r5(n.lon)) for n in ring]
            if len(pts) > 3 and (best is None or len(pts) > len(best)):
                best = pts
        if best:
            # ruim vereenvoudigd: elk 2e punt als het vlak veel punten heeft
            if len(best) > 40:
                best = best[::2] + [best[0]]
            flat = [c for p in best for c in p]
            self.lots.append({'t': pick(a.tags), 'poly': flat})

    def way(self, w):
        if w.tags.get('highway') == 'service' and w.tags.get('service') == 'driveway':
            pts = [(r5(n.lat), r5(n.lon)) for n in w.nodes if n.location.valid()]
            if len(pts) > 1:
                self.opritten.append([pts[0][0], pts[0][1], pts[-1][0], pts[-1][1]])
            return
        if w.tags.get('highway') and any(k.startswith(LANE_KEYS) for k in (t.k for t in w.tags)):
            try:
                pts = [(r5(n.lat), r5(n.lon)) for n in w.nodes if n.location.valid()]
            except Exception:
                return
            if len(pts) > 1:
                t = {k: v for k, v in ((t.k, t.v) for t in w.tags) if k.startswith(LANE_KEYS)}
                t['highway'] = w.tags.get('highway')
                self.lanes.append({'t': t, 'pts': [c for p in pts for c in p]})


h = H()
h.apply_file(PBF, locations=True)
out = {'bron': 'OpenStreetMap-bijdragers (ODbL), Geofabrik-extract ' + os.path.basename(PBF), 'lots': h.lots, 'points': h.points, 'lanes': h.lanes, 'opritten': h.opritten}
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
with gzip.open(OUT, 'wt', encoding='utf-8', compresslevel=9) as f:
    json.dump(out, f, separators=(',', ':'))
print('vlakken', len(h.lots), 'punten', len(h.points), 'wegen met parkeerkenmerk', len(h.lanes), 'opritten', len(h.opritten), os.path.getsize(OUT) // 1024, 'kB')
