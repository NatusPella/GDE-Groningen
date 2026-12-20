import { fileURLToPath } from 'node:url';
// Stations-hero: inventaris van de stationsomgeving uit de OSM-provinciecache (docs/STATIONS-HERO.md).
//   node scripts/stations_inventory.mjs [--out=pad]   schrijft data/cache/stations-hero/inventory.json en drukt een samenvatting af
// Per station (province.json.gz: stations) de gebouwen, perrons, haltes en fietsenstallingen binnen RADIUS m, met de
// minimale omhullende rechthoek (landmarkkit.js outlineBox) van elk gebouw. Alleen lezen; geen netwerk.
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const { wgsToWorld } = await import('../game/js/rdnew.js');
const { outlineBox } = await import('../game/js/landmarkkit.js');
const CACHE = process.env.STATIONS_CACHE || fileURLToPath(new URL('../data/cache/province', import.meta.url));
const RADIUS = 220;
const outArg = process.argv.find((a) => a.startsWith('--out='));
const OUT = outArg ? outArg.slice(6) : 'data/cache/stations-hero/inventory.json';

const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(CACHE, f))));
const prov = gz('province.json.gz');
const stations = prov.stations;
const near = (x, y, s, r = RADIUS) => Math.hypot(x - s.x, y - s.y) < r;
const toXY = (g) => g.map((p) => wgsToWorld(p[0], p[1]));
const areaOf = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; a += P[i][0] * q[1] - q[0] * P[i][1]; } return Math.abs(a) / 2; };
const rows = stations.map((s) => ({ ...s, buildings: [], platforms: [], rails: [], stops: [], bikes: [], shelters: [], bus: [] }));

for (const f of fs.readdirSync(CACHE).filter((n) => /^c-?\d+_-?\d+\.json\.gz$/.test(n))) {
  const t = gz(f);
  for (const e of t.elements) {
    const tg = e.tags || {};
    let pts = null;
    if (e.type === 'node' && e.lat != null) pts = [wgsToWorld(e.lat, e.lon)];
    else if (e.g) pts = toXY(e.g);
    else if (e.type === 'relation' && e.members) { const o = e.members.find((m) => m.role === 'outer' && m.g); if (o) pts = toXY(o.g); }
    if (!pts || !pts.length) continue;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    for (const r of rows) {
      if (!near(cx, cy, r, tg.railway === 'rail' ? RADIUS + 400 : RADIUS)) continue;
      const base = { id: e.id, ot: e.type[0], x: +cx.toFixed(2), y: +cy.toFixed(2), d: +Math.hypot(cx - r.x, cy - r.y).toFixed(0), tags: tg };
      if (tg.building && pts.length >= 3) {
        const flat = []; for (const p of pts) flat.push(p[0], p[1]);
        const bx = outlineBox(flat);
        r.buildings.push({ ...base, area: +areaOf(pts).toFixed(0), box: { x: +bx.x.toFixed(2), y: +bx.y.toFixed(2), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), angle: +bx.angle.toFixed(3) }, pts: pts.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]) });
      } else if (tg.railway === 'rail' && pts.length >= 2) {
        r.rails.push({ id: e.id, pts: pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]) });
      } else if (tg.railway === 'platform' || tg.public_transport === 'platform') {
        (tg.bus === 'yes' || tg.highway === 'platform' || tg.highway === 'bus_stop' ? r.bus : r.platforms).push({ ...base, pts: pts.length > 1 ? pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]) : null });
      } else if (tg.highway === 'bus_stop' || tg.amenity === 'bus_station') r.bus.push(base);
      else if (tg.amenity === 'bicycle_parking') r.bikes.push(base);
      else if (tg.amenity === 'shelter' || tg.shelter === 'yes' || tg.shelter_type) r.shelters.push(base);
      else if (tg.railway === 'station' || tg.railway === 'halt' || tg.railway === 'stop') r.stops.push(base);
    }
  }
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ gebouwd: new Date().toISOString().slice(0, 10), radius: RADIUS, stations: rows }));
for (const r of rows) {
  const named = r.buildings.filter((b) => b.tags.building === 'train_station' || b.tags.railway === 'station' || b.tags.public_transport || /station/i.test(b.tags.name || '')).length;
  console.log(`${r.name.padEnd(24)} (${Math.round(r.x)},${Math.round(r.y)}) gebouwen ${String(r.buildings.length).padStart(3)} stationspanden ${named} perrons ${r.platforms.length} bus ${r.bus.length} fietsen ${r.bikes.length} schuilhuisjes ${r.shelters.length}`);
}
