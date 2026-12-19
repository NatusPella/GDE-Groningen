// Meting van de gebouw-LOD (19-12, docs/LOD-GEBOUWEN.md) in node op de echte tegels (GAME_WORLD of de gebouwde wereld), alleen-lezen.
// Per kijkpunt (een dichte straat in de binnenstad, een wijk, het uitzicht vanaf een brug) en per zichtafstand (350/600/900 m, de
// standen van viewdist.js) wat de verre gebouwlaag in beeld tekent VOOR (één niveau: het blok tot de zichtafstand) en NA (N1 tot de
// wissel e1, N2 tot e2, N3 daarna), plus N0 (het detailgebouw tot de ring, voor en na gelijk), de cellen en pools van de multidraw,
// de bouwtijd per tegel van 320 m en het geheugen van de gebouwbuffers. Wat in node niet te meten is (fps, pop-in, de zichtbaarheid van
// de dither) staat onderaan als lijst voor de Electron-ronde.
//   node scripts/perf/gebouwlod_meet.mjs [--json=uit.json]
import '../node3d.mjs';
import fs from 'node:fs';
import { worldDir } from '../lib/worldlocator.mjs';
import { openWorld, gather, cameraPaths } from './renderstream_lib.mjs';
const LIB = await import('../lib/gebouwlod_lib.mjs');
const R = await import('../../game/js/lodregistry.js');
const MB = await import('../../game/js/models3d_buildings.js');
const { HLOD_MAX_ERR_PX } = await import('../../game/js/hlodblocks.js');

const dir = worldDir();
if (!dir) { console.log('gebouwlod_meet: geen gebouwde wereld (zet GAME_WORLD)'); process.exit(0); }
const W = openWorld(dir);
const TILE = 320, FOV = 60, ASPECT = 16 / 9, RING = 170, N3_FOCAL = 540 / Math.tan(Math.PI / 6);
const HALF_H = Math.atan(Math.tan((FOV / 2) * Math.PI / 180) * ASPECT); // horizontale halve beeldhoek
const paths = cameraPaths(W, 40);
const place = (name) => { const p = W.places.find((q) => q.name === name); return p ? [p.x, p.y] : null; };
const city = place('Groningen');
const near = (list, c) => list.slice().sort((a, b) => Math.hypot(a.x - c[0], a.y - c[1]) - Math.hypot(b.x - c[0], b.y - c[1]))[0];
const wijk = place('De Wijert-Zuid');
const ringPt = near(paths.ring, city);
const views = [
  { naam: 'dichte straat (binnenstad)', ...paths.stad[0], eyeH: 1.7 },
  wijk && { naam: 'wijk (De Wijert-Zuid)', x: wijk[0], y: wijk[1], ang: Math.atan2(city[1] - wijk[1], city[0] - wijk[0]), eyeH: 1.7 },
  { naam: 'uitzicht vanaf een brug (ring, 10 m)', x: ringPt.x, y: ringPt.y, ang: Math.atan2(city[1] - ringPt.y, city[0] - ringPt.x), eyeH: 10 },
].filter(Boolean);

// een gebouw is in beeld als zijn middelpunt binnen de horizontale beeldhoek ligt (plus zijn straal)
const inView = (v, cx, cy, rad) => {
  const dx = cx - v.x, dy = cy - v.y, d = Math.hypot(dx, dy);
  if (d < rad) return true;
  let a = Math.atan2(dy, dx) - v.ang;
  while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
  return Math.abs(a) <= HALF_H + Math.asin(Math.min(1, rad / d));
};

const out = { wereld: dir, kijkpunten: [] };
const tileStats = { n: 0, msOld: 0, msNew: 0, bytesOld: 0, bytesNew: 0, maxMsNew: 0, buildings: 0 };
for (const v of views) {
  const MAXV = 900;
  const g = gather(W, v.x, v.y, MAXV + TILE);
  // per tegel van 320 m bouwen, zoals farlod.js (gestroomde tegels zijn even groot); voor en na
  const byTile = new Map();
  for (const b of g.buildings) {
    if (!b.pts || b.pts.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of b.pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    b.bounds = [x0, y0, x1, y1];
    const k = Math.floor((x0 + x1) / 2 / TILE) + ',' + Math.floor((y0 + y1) / 2 / TILE);
    if (!byTile.has(k)) byTile.set(k, []);
    byTile.get(k).push(b);
  }
  const per = []; // { cx, cy, rad, d, tris: [old, n1, n2, n3], n0Row }
  for (const rows of byTile.values()) {
    const { input, list } = LIB.packBuildings(rows);
    if (!list.length) continue;
    const [e1, e2] = R.buildingFarEdges(1, RING);
    const old = LIB.buildTile(input, { levels: 0 });
    const nu = LIB.buildTile(input, { levels: 1, n3Err: (HLOD_MAX_ERR_PX * e2) / N3_FOCAL });
    if (nu.ms > tileStats.maxMsNew) tileStats.maxInfo = `${list.length} gebouwen, oud ${old.ms.toFixed(1)} ms`;
    tileStats.n++; tileStats.buildings += list.length; tileStats.msOld += old.ms; tileStats.msNew += nu.ms; tileStats.maxMsNew = Math.max(tileStats.maxMsNew, nu.ms);
    tileStats.bytesOld += LIB.bytesOf(old.res.building);
    tileStats.bytesNew += LIB.bytesOf(nu.res.building1) + LIB.bytesOf(nu.res.building2) + LIB.bytesOf(nu.res.building3);
    const { map } = LIB.perBuilding(nu.res);
    for (const it of list) {
      const e = map.get(it.cx.toFixed(3) + ',' + it.cy.toFixed(3));
      if (!e) continue;
      const rad = Math.hypot(it.b.bounds[2] - it.b.bounds[0], it.b.bounds[3] - it.b.bounds[1]) / 2;
      per.push({ it, rad, d: Math.hypot(it.cx - v.x, it.cy - v.y), tris: [2 * it.n + Math.max(0, it.n - 2), e.tris[1], e.tris[2], e.tris[3]] });
    }
  }
  const rec = { naam: v.naam, eyeH: v.eyeH, standen: [] };
  // N0: het detailgebouw binnen de ring (voor en na gelijk), echt gebouwd
  let n0 = 0, n0n = 0;
  for (const q of per) if (q.d <= RING && inView(v, q.it.cx, q.it.cy, q.rad)) {
    const m = MB.buildBuildingMesh(q.it.b);
    m.traverse((o) => { if (o.isMesh) n0 += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    n0n++;
  }
  rec.n0 = { gebouwen: n0n, driehoeken: n0 };
  for (const [stand, scale, ring, view] of [['laag', R.lodScaleFor('laag'), 140, 350], ['hoog', 1, RING, 350], ['hoog', 1, RING, 600], ['hoog', 1, RING, 900]]) {
    const [e1, e2] = R.buildingFarEdges(scale, ring);
    let before = 0, after = 0, nb = 0;
    const lv = [0, 0, 0, 0];
    const tilesIn = new Set(), cells = new Set();
    for (const q of per) {
      if (q.d <= ring || q.d > view || !inView(v, q.it.cx, q.it.cy, q.rad)) continue;
      nb++;
      before += q.tris[0];
      const L = q.d < e1 ? 1 : q.d < e2 ? 2 : 3;
      after += q.tris[L]; lv[L] += q.tris[L];
      const tk = Math.floor(q.it.cx / TILE) + ',' + Math.floor(q.it.cy / TILE);
      tilesIn.add(tk);
      cells.add(tk + ':' + L);
    }
    rec.standen.push({ stand, wissels: [ring, e1, e2], zicht: view, gebouwen: nb, voor: before, na: after, n1: lv[1], n2: lv[2], n3: lv[3], tegels: tilesIn.size, cellenVoor: tilesIn.size, cellenNa: cells.size, poolsVoor: 1, poolsNa: 1 });
  }
  out.kijkpunten.push(rec);
}
out.tegels = { aantal: tileStats.n, gebouwen: tileStats.buildings, bouwMsVoor: +(tileStats.msOld / tileStats.n).toFixed(2), bouwMsNa: +(tileStats.msNew / tileStats.n).toFixed(2), bouwMsNaMax: +tileStats.maxMsNew.toFixed(1), MBVoor: +(tileStats.bytesOld / 1048576).toFixed(1), MBNa: +(tileStats.bytesNew / 1048576).toFixed(1) };
console.log(`gebouwlod_meet (${out.wereld})`);
for (const k of out.kijkpunten) {
  console.log(`\n${k.naam}: N0 ${k.n0.gebouwen} gebouwen, ${k.n0.driehoeken} driehoeken (voor en na gelijk)`);
  console.log('stand  wissels       zicht  gebouwen  verre laag voor -> na (N1/N2/N3)        cellen voor -> na  pools');
  for (const s of k.standen) console.log(`${s.stand.padEnd(5)}  ${s.wissels.join('/').padEnd(12)} ${String(s.zicht).padStart(5)}  ${String(s.gebouwen).padStart(8)}  ${String(s.voor).padStart(7)} -> ${String(s.na).padStart(7)} (${s.n1}/${s.n2}/${s.n3}) ${String(Math.round((1 - s.na / Math.max(1, s.voor)) * 100)).padStart(4)}%   ${String(s.cellenVoor).padStart(4)} -> ${String(s.cellenNa).padStart(4)}       1 -> 1`);
}
const t = out.tegels;
console.log(`\ntegels: ${t.aantal} van 320 m (${t.gebouwen} gebouwen); bouwtijd per tegel ${t.bouwMsVoor} -> ${t.bouwMsNa} ms (max ${t.bouwMsNaMax} ms bij ${tileStats.maxInfo}, in de werker); gebouwbuffers ${t.MBVoor} -> ${t.MBNa} MB voor deze tegels`);
const arg = process.argv.find((a) => a.startsWith('--json='));
if (arg) fs.writeFileSync(arg.slice(7), JSON.stringify(out, null, 1));
