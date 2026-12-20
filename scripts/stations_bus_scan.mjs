import { fileURLToPath } from 'node:url';
// Stations-hero: de busknooppunten en P+R-locaties uit de OSM-provinciecache (alleen lezen): amenity=bus_station, clusters van haltes,
// park_ride. Schrijft data/cache/stations-hero/bus.json. node scripts/stations_bus_scan.mjs
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const { wgsToWorld } = await import('../game/js/rdnew.js');
const CACHE = process.env.STATIONS_CACHE || fileURLToPath(new URL('../data/cache/province', import.meta.url));
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(CACHE, f))));
const stops = [], stations = [], pr = [], roofs = [], shelters = [];
for (const f of fs.readdirSync(CACHE).filter((n) => /^c-?\d+_-?\d+\.json\.gz$/.test(n))) {
  for (const e of gz(f).elements) {
    const t = e.tags || {};
    let pts = null;
    if (e.type === 'node' && e.lat != null) pts = [wgsToWorld(e.lat, e.lon)];
    else if (e.g) pts = e.g.map((p) => wgsToWorld(p[0], p[1]));
    else if (e.members) { const o = e.members.find((m) => m.role === 'outer' && m.g); if (o) pts = o.g.map((p) => wgsToWorld(p[0], p[1])); }
    if (!pts) continue;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const o = { id: e.id, ot: e.type[0], x: +cx.toFixed(1), y: +cy.toFixed(1), n: t.name || null, pts: pts.length > 2 ? pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]) : null, tags: t };
    if (t.amenity === 'bus_station') stations.push(o);
    else if (t.highway === 'bus_stop' || (t.public_transport === 'platform' && t.bus === 'yes')) stops.push(o);
    else if (t.park_ride && t.park_ride !== 'no' || /P\+R|P\s?\+\s?R/i.test(t.name || '')) pr.push(o);
    else if (t.building === 'roof' || t.amenity === 'shelter') roofs.push(o);
  }
}
fs.writeFileSync('data/cache/stations-hero/bus.json', JSON.stringify({ stations, stops, pr, roofs, shelters }));
console.log('busstations', stations.length, 'haltes', stops.length, 'P+R', pr.length, 'daken/abris', roofs.length);
for (const s of stations) console.log('BUSSTATION', s.n, s.x, s.y, s.ot, s.pts ? 'contour' : 'punt');
for (const s of pr) console.log('P+R', s.n, s.x, s.y, JSON.stringify(s.tags).slice(0, 80));
