import { fileURLToPath } from 'node:url';
// Stations-hero: de vrijstaande stationsplekken (zonder pand als drager): de abri's bij de busknooppunten en P+R-locaties, de kiosken
// en de fietsenstallingen bij de grotere stations. Plaatsing op de OSM-gegevens (haltepunten, wegen, gebouwen, spoor), alleen vrije grond.
//   node scripts/stations_sites.mjs [--write]   (leest data/cache/stations-hero/bus.json en inventory.json, de provinciecache)
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { distToPolyline } = await import('./lib/stations_select.mjs');
const CACHE = process.env.STATIONS_CACHE || fileURLToPath(new URL('../data/cache/province', import.meta.url));
const bus = JSON.parse(fs.readFileSync('data/cache/stations-hero/bus.json', 'utf8'));
const inv = JSON.parse(fs.readFileSync('data/cache/stations-hero/inventory.json', 'utf8'));
const places = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(CACHE, 'province.json.gz')))).places.filter((q) => /city|town|village/.test(q.kind) && (q.pop || 0) >= 1500);
const placeNear = (x, y) => places.map((q) => [Math.hypot(q.x - x, q.y - y), q.name]).sort((a, b) => a[0] - b[0])[0][1];
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(CACHE, f))));

// 1. de knooppunten: haltes met station, P+R of een plein in de naam, in clusters van 150 m
const RE = /^(?!.*(stationsstraat|stationsweg|stationsbrug|stationslaan|stationsplein))(.*(station|p\+r|europaplein|emmaviaduct))/i;
const cand = bus.stops.filter((s) => RE.test(s.n || ''));
const clusters = [];
for (const s of cand) { const c = clusters.find((q) => q.m.some((m) => Math.hypot(m.x - s.x, m.y - s.y) < 150)); if (c) c.m.push(s); else clusters.push({ m: [s] }); }
const nodes = clusters.filter((c) => c.m.length >= 2).map((c) => {
  const x = c.m.reduce((a, m) => a + m.x, 0) / c.m.length, y = c.m.reduce((a, m) => a + m.y, 0) / c.m.length;
  const nm = c.m.find((m) => m.n)?.n || 'halte';
  const near = inv.stations.map((s) => [Math.hypot(s.x - x, s.y - y), s.name]).sort((a, b) => a[0] - b[0])[0];
  return { x, y, m: c.m, name: /p\+r/i.test(nm) ? nm.replace(/^.*?(P\+R[^,]*)$/i, '$1') : (near[0] < 400 ? near[1] : placeNear(x, y) + ' ' + nm.toLowerCase()), pr: /p\+r/i.test(nm), near: near[0] < 400 ? near[1] : null };
});

// 2. de omgeving: gebouwen, wegen en spoor binnen 260 m van een knooppunt of station
const targets = [...nodes.map((n) => [n.x, n.y]), ...inv.stations.map((s) => [s.x, s.y])];
const near = (x, y) => targets.some((t) => Math.hypot(t[0] - x, t[1] - y) < 260);
const B = [], R = [], L = [], F = [];
for (const f of fs.readdirSync(CACHE).filter((n) => /^c-?\d+_-?\d+\.json\.gz$/.test(n))) {
  for (const e of gz(f).elements) {
    const t = e.tags || {};
    if (!(t.building || t.highway || t.railway === 'rail')) continue;
    let pts = null;
    if (e.g) pts = e.g.map((p) => wgsToWorld(p[0], p[1]));
    else if (e.members && t.building) { const o = e.members.find((m) => m.role === 'outer' && m.g); if (o) pts = o.g.map((p) => wgsToWorld(p[0], p[1])); }
    if (!pts || !pts.length) continue;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    if (!near(cx, cy)) continue;
    if (/^(footway|cycleway|path|pedestrian)$/.test(t.highway || '') && (t.bridge === 'yes' || t.tunnel === 'yes') && pts.length >= 2) { F.push({ id: e.id, pts, kind: t.bridge === 'yes' ? 'brug' : 'tunnel', hw: t.highway }); continue; }
    if (t.building) B.push(pts);
    else if (t.railway === 'rail') R.push(pts);
    else if (!/footway|cycleway|path|steps|pedestrian|track|bridleway|corridor/.test(t.highway)) L.push(pts);
  }
}
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const bb = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };
const BB = B.map(bb);
const toW = (s, a, lx, lz) => [s.x + lx * Math.cos(a) - lz * Math.sin(a), s.y + lx * Math.sin(a) + lz * Math.cos(a)];
// a rectangle (centre, size, angle) on free ground: no building, no road within 2.4 m, no rail within 3.6 m
function free(s, { roadOk = 2.4, railOk = 3.6 } = {}) {
  const pts = [];
  for (let lx = -s.len / 2; lx <= s.len / 2 + 1e-6; lx += Math.max(0.8, s.len / 8)) for (let lz = -s.wid / 2; lz <= s.wid / 2 + 1e-6; lz += Math.max(0.8, s.wid / 3)) pts.push(toW(s, s.angle, lx, lz));
  for (const [x, y] of pts) {
    for (let i = 0; i < B.length; i++) { const k = BB[i]; if (x < k[0] - 1 || x > k[2] + 1 || y < k[1] - 1 || y > k[3] + 1) continue; if (inPoly(x, y, B[i])) return false; }
    for (const l of L) if (distToPolyline(x, y, l) < roadOk) return false;
    for (const r of R) if (distToPolyline(x, y, r) < railOk) return false;
  }
  return true;
}
const roadNear = (x, y, max = 25) => { let best = null; for (const l of L) for (let i = 0; i < l.length - 1; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1]; const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)); const qx = ax + t * dx, qy = ay + t * dy, d = Math.hypot(x - qx, y - qy); if (d < max && (!best || d < best.d)) best = { d, qx, qy, a: Math.atan2(dy, dx) }; } return best; };

// de haltenaam zoals in de dienstregeling: "Plaats, Halte"
const PLAATS = { 'P+R Reitdiep': 'Groningen', 'P+R Leek A7': 'Leek' };
const boardName = (m) => { const nm = m.n || 'Station'; return nm.includes(',') ? nm : `${PLAATS[nm] || placeNear(m.x, m.y)}, ${nm}`; };
// 3. de abri's: bij elk haltepunt van een knooppunt een abri van 8 x 2,6 m achter de stoeprand, met de voorkant naar de weg
const sites = [];
for (const n of nodes) {
  let k = 0;
  const pts = n.m.filter((m) => m.tags.public_transport === 'platform' || m.tags.highway === 'platform');
  const placed = [];
  for (const m of pts.sort((a, b) => a.x - b.x || a.y - b.y)) {
    if (k >= 8) break;
    if (placed.some((p) => Math.hypot(p.x - m.x, p.y - m.y) < 14)) continue;
    const rd = roadNear(m.x, m.y);
    if (!rd) continue;
    // the stop point lies on the carriageway: the abri goes beside it, on the free side, its +z (front) towards the road
    let done = false;
    const nx = -Math.sin(rd.a), ny = Math.cos(rd.a); // the road's left normal
    for (const side of [1, -1]) {
      if (done) break;
      const a = side > 0 ? rd.a + Math.PI : rd.a; // the model's +z (-sin a, cos a) = -side * normal: the front looks at the road
      for (const off of [4.0, 4.8, 5.8, 7.0]) {
        const s = { type: 'busoverkapping', style: {}, x: +(m.x + side * nx * off).toFixed(2), y: +(m.y + side * ny * off).toFixed(2), len: 8, wid: 2.6, angle: +a.toFixed(3), h: 3.4 };
        if (!free(s, { roadOk: 2.2 })) continue;
        sites.push({ ...s, st: n.name, src: n.pr ? 'p+r' : 'bus', osm: m.id, board: boardName(m) }); placed.push(m); k++; done = true;
        break;
      }
    }
  }
}
// 4. kiosk en fietsenstalling bij de grotere stations en bij elk knooppunt met een eigen naam: op vrije grond 14 tot 70 m van het station
const BIG = ['Groningen', 'Groningen Europapark', 'Groningen Noord', 'Haren', 'Zuidhorn', 'Winsum', 'Hoogezand-Sappemeer', 'Veendam', 'Winschoten', 'Delfzijl', 'Appingedam', 'Bedum', 'Sauwerd', 'Scheemda', 'Zuidbroek', 'Uithuizen', 'Roodeschool', 'Warffum', 'Eemshaven', 'Loppersum'];
const rails = (s) => R.filter((r) => r.some((p) => Math.hypot(p[0] - s.x, p[1] - s.y) < 120));
const extra = [];
for (const st of inv.stations) {
  const name = st.name;
  const rl = rails(st);
  if (!rl.length) continue;
  for (const [type, len, wid, h, want] of [...(BIG.includes(name) ? [['kiosk', 4, 2.8, 3.0, 1]] : []), ['fietsenstalling', 12, 4, 2.8, name === 'Groningen' ? 2 : 1]]) {
    let got = 0;
    // rings around the station node; the front of a kiosk faces the nearest platform/rail
    for (let r = 16; r <= 90 && got < want; r += 5) for (let q = 0; q < 24 && got < want; q++) {
      const th = (q / 24) * Math.PI * 2 + (type === 'kiosk' ? 0 : 0.26);
      const cx = st.x + Math.cos(th) * r, cy = st.y + Math.sin(th) * r;
      let rd = null; for (const l of rl) { const d = distToPolyline(cx, cy, l); if (!rd || d < rd) rd = d; }
      if (rd > 55 || rd < 9) continue;
      // the long axis along the nearest rail
      let ang = 0, bestd = Infinity;
      for (const l of rl) for (let i = 0; i < l.length - 1; i++) { const d = distToPolyline(cx, cy, [l[i], l[i + 1]]); if (d < bestd) { bestd = d; ang = Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]); } }
      const tr = rl.map((l) => l).flat();
      let near2 = tr.reduce((a, p) => (!a || Math.hypot(p[0] - cx, p[1] - cy) < Math.hypot(a[0] - cx, a[1] - cy) ? p : a), null);
      if ((-Math.sin(ang)) * (near2[0] - cx) + Math.cos(ang) * (near2[1] - cy) < 0) ang += Math.PI;
      const s = { type, style: type === 'fietsenstalling' ? { blue: false } : {}, x: +cx.toFixed(2), y: +cy.toFixed(2), len, wid, angle: +ang.toFixed(3), h };
      if (!free(s, { roadOk: 2.0, railOk: 8 })) continue;
      if (extra.concat(sites).some((o) => Math.hypot(o.x - s.x, o.y - s.y) < Math.max(len, o.len || 0) * 0.8 + 3)) continue;
      extra.push({ ...s, st: name, src: type, osm: 0 }); got++;
    }
  }
}
sites.push(...extra);
// 5. voetgangersbruggen en -tunnels bij de stations: de uiteinden krijgen een trappenhuis met lift (brug) of een lifthuis met luifel (tunnel); het dek, het
// tunneldak en de portalen blijven van de bruggenlaag. Alleen wegen die het spoor kruisen of er vlak langs lopen (<= 30 m) en 15 m of langer.
const lenOf = (P) => P.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
for (const st of inv.stations) {
  const mine = F.filter((w) => lenOf(w.pts) >= 15 && Math.hypot(w.pts[0][0] - st.x, w.pts[0][1] - st.y) < 140 && R.some((r) => w.pts.some((p) => distToPolyline(p[0], p[1], r) < 30)));
  for (const w of mine.sort((a, b) => lenOf(b.pts) - lenOf(a.pts)).slice(0, 2)) {
    for (const [end, nxt] of [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 1], w.pts[w.pts.length - 2]]]) {
      const dx = end[0] - nxt[0], dy = end[1] - nxt[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, ang = Math.atan2(uy, ux);
      if (w.kind === 'brug') {
        const s = { type: 'trappenhuis', style: {}, x: +(end[0] + ux * 4.8).toFixed(2), y: +(end[1] + uy * 4.8).toFixed(2), len: 9.6, wid: 3.6, angle: +ang.toFixed(3), h: 7.2 };
        if (free(s, { roadOk: 1.6, railOk: 5 }) && !sites.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 6)) sites.push({ ...s, st: st.name, src: 'brug', osm: w.id });
      } else {
        for (const side of [1, -1]) {
          const s = { type: 'liftkoker', style: {}, x: +(end[0] + ux * 2 - uy * side * 4.8).toFixed(2), y: +(end[1] + uy * 2 + ux * side * 4.8).toFixed(2), len: 4, wid: 3, angle: +ang.toFixed(3), h: 3.6 };
          if (free(s, { roadOk: 1.6, railOk: 5 }) && !sites.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 5)) { sites.push({ ...s, st: st.name, src: 'tunnel', osm: w.id }); break; }
        }
      }
    }
  }
}
const cnt = {};
for (const s of sites) cnt[s.type + ':' + s.src] = (cnt[s.type + ':' + s.src] || 0) + 1;
console.log(nodes.length, 'knooppunten:', nodes.map((n) => `${n.name}(${n.m.length})`).join(', '));
for (const n of nodes) console.log('  ', n.name, 'haltepunten', n.m.filter((m) => m.tags.public_transport === 'platform' || m.tags.highway === 'platform').length, 'abris', sites.filter((q) => q.st === n.name && q.src !== 'kiosk' && q.type === 'busoverkapping').length);
console.log(sites.length, 'plekken', JSON.stringify(cnt));
if (process.argv.includes('--write')) {
  const head = '// Stations-hero: de vrijstaande stationsplekken (abri\'s bij busknooppunten en P+R, kiosken, fietsenstallingen), gemaakt met scripts/stations_sites.mjs\n// uit de OSM-haltepunten, wegen, gebouwen en spoor (alleen vrije grond). x, y in kaartmeters, angle zo dat +z naar de weg (abri) of het spoor wijst; y0 = 0 (maaiveld).\n';
  fs.writeFileSync('game/js/landmarks/herostations_sites.js', `${head}export const STATION_SITES = [\n${sites.map((s) => '  ' + JSON.stringify(s)).join(',\n')},\n];\n`);
  console.log('geschreven');
}
if (process.env.DBG) {
  for (const n of nodes.filter((q) => q.name === process.env.DBG)) for (const m of n.m.filter((q) => q.tags.public_transport === 'platform' || q.tags.highway === 'platform')) {
    const rd = roadNear(m.x, m.y);
    console.log(m.id, rd ? `weg ${rd.d.toFixed(1)}` : 'geen weg binnen 25', JSON.stringify(m.tags).slice(0, 90));
  }
  console.log('wegen', L.length, 'gebouwen', B.length);
}
