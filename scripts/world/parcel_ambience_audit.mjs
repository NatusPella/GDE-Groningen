// Landelijkheid op percelen (weiland-leven, #1438): meet over de echte wereld
//  1. hoe de percelen van meer dan 2 ha verdeeld zijn (soort, grootte, streek) en hoeveel er een ontwerp krijgen (parcelambience.js);
//  2. in vensters van 1 x 1 km hoeveel van die percelen NU leeg zijn (geen dier, geen rekwisiet van de generator, geen kaartobject binnen de omtrek)
//     en hoeveel er daarna nog leeg zijn;
//  3. of het decor (kavels, vee, balen, struiken, geparkeerde trekker en de plekken van de boer op vier dagen) op of vlak bij weg, water, spoor of huis
//     staat, met hetzelfde oordeel als prop_conflict_audit (judge), los van de filter die het spel zelf gebruikt (edgeBlocked).
//
//   node scripts/world/parcel_ambience_audit.mjs [--windows N] [--seed S] [--json] [--strict]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';
import { loadTiles, mapOf, judge, pickWindows, streekOf } from './prop_conflict_audit.mjs';

const G = await import('../../game/js/gdt.js');
const PW = await import('../../game/js/provinceworld.js');
const CE = await import('../../game/js/countryedge.js');
const CF = await import('../../game/js/countryfield.js');
const CS = await import('../../game/js/countryside.js');
const PI = await import('../../game/js/parcelindex.js');
const A = await import('../../game/js/parcelambience.js');

const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const ZERO = ['onRoad', 'inWater', 'onRail', 'inBuilding'];

export function loadIndex(out) {
  const ix = PI.createParcelIndex(JSON.parse(fs.readFileSync(path.join(out, 'bezit-percelen.json'), 'utf8')));
  ix.attachShapes(JSON.parse(fs.readFileSync(path.join(out, 'bezit-vormen.json'), 'utf8')));
  return ix;
}

// Verdeling van de hele wereld: per soort en grootteklasse, per streek.
export function distribution(ix) {
  const bins = [2, 5, 10, 20, Infinity], names = ['2-5', '5-10', '10-20', '>20'];
  const res = { kinds: {}, streek: {}, total: 0, designed: 0, noShape: 0, noDesign: 0, plots: 0, msMax: 0 };
  for (const p of ix.all()) {
    if (p.ha < A.MIN_HA || p.kind === 'b') continue;
    const bi = bins.findIndex((b, i) => p.ha < b && (i === 0 || p.ha >= bins[i - 1])) - 1;
    const k = (res.kinds[p.kind] ||= { n: 0, ha: 0, bins: names.map(() => 0) });
    k.n++; k.ha += p.ha; k.bins[Math.max(0, bi)]++;
    const s = (res.streek[streekOf(p.x, p.y)] ||= { n: 0, ha: 0, designed: 0 });
    s.n++; s.ha += p.ha;
    res.total++;
    const poly = ix.shapeOf(p.id);
    if (!poly) { res.noShape++; continue; }
    const t0 = performance.now();
    const d = A.designParcel(p, poly);
    res.msMax = Math.max(res.msMax, performance.now() - t0);
    if (A.designNotEmpty(d)) { res.designed++; s.designed++; res.plots += d.plots.length; } else res.noDesign++;
  }
  return res;
}

export function setupWindow(out, index, key) {
  const t = index.tiles[key];
  const keys = [];
  for (let i = t.i - 2; i <= t.i + 2; i++) for (let j = t.j - 2; j <= t.j + 2; j++) keys.push(G.tileKey(i, j));
  const tiles = loadTiles(out, index, keys);
  const map = mapOf(tiles);
  map.resident = new Set([...tiles.keys()].map((k) => `${index.tiles[k].i},${index.tiles[k].j}`));
  const idx = index.tiles;
  const isTile = (k) => (idx[k] && idx[k].flags & PW.PFLAG.PROVINCE ? idx[k] : null);
  const B = PW.provinceBlocksOf(Object.keys(idx).filter(isTile), isTile);
  CF.setProvinceBlocks(B ? { x0: B.x0, y0: B.y0, w: B.w, h: B.h, data: B.data } : null);
  CF.setCountryBounds([-2000, -2000, 2000, 2000]);
  CE.setExtraBlocked((px, py, m) => PW.realBlockedAt(map, isTile, px, py, m));
  return { t, map };
}

// Eén venster: wat staat er nu, wat komt erbij en staat dat ergens waar het niet hoort?
export function auditWindow(out, index, key, ix) {
  const { t, map } = setupWindow(out, index, key);
  const [ox, oy] = G.tileOrigin(t.i, t.j);
  const J = judge(map);
  const c = { parcels: 0, emptyBefore: 0, emptyAfter: 0, plots: 0, herds: 0, animals: 0, bales: 0, shrubs: 0, tractors: 0, farmerPoses: 0, dropped: 0, samples: 0 };
  const add = (k, n = 1) => { c[k] = (c[k] || 0) + n; };
  const T = 160, tiles = [];
  for (let tx = Math.floor((ox - 1500) / T); tx <= Math.floor((ox + 2500) / T); tx++) for (let ty = Math.floor((oy - 1500) / T); ty <= Math.floor((oy + 2500) / T); ty++) tiles.push(CS.countryTileItems(tx, ty));
  const pts = [];                       // alles wat nu in het weiland staat: dieren, vogels, rekwisieten van de generator
  for (const tl of tiles) {
    for (const a of tl.animals || []) pts.push([a.x, a.y]);
    for (const f of tl.flocks || []) pts.push([f.x, f.y]);
    for (const kind of Object.keys(tl.items || {})) { const m = tl.items[kind].m; for (let q = 0; m && q < m.length; q += 16) pts.push([m[q + 12], m[q + 14]]); }
  }
  for (const r of map.furniture) for (const p of r.pts || []) pts.push(p);
  const blds = map.all.buildings, wat = map.all.water;
  const blocked = (x, y, m) => CE.edgeBlocked(x, y, m);
  const tH0 = A.worldHours(5, 0);
  for (const p of ix.inRect(ox, oy, ox + 1000, oy + 1000)) {
    if (p.ha < A.MIN_HA || p.kind === 'b') continue;
    const poly = ix.shapeOf(p.id);
    if (!poly) continue;
    add('parcels');
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    let content = pts.some(([x, y]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(x, y, poly));
    if (!content) content = blds.some((r) => r.pts && r.pts.some(([x, y]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(x, y, poly))) || wat.some((r) => r.pts && r.pts.some(([x, y]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(x, y, poly)));
    if (!content) add('emptyBefore');
    const raw = A.designParcel(p, poly);
    const d = A.filterDesign(raw, blocked);
    if (raw && d) add('dropped', raw.plots.length - d.plots.length);
    if (!d) { if (!content) add('emptyAfter'); continue; }
    add('plots', d.plots.length); add('herds', d.herds.length); add('shrubs', d.shrubs.length);
    const check = (x, y, what) => { add('samples'); for (const [k, fn] of [['onRoad', J.onRoad], ['inWater', J.inWater], ['onRail', J.onRail], ['inBuilding', J.inBuilding]]) if (fn(x, y)) { add(k); if (process.env.AUDIT_DEBUG) console.error(k, what, p.id, Math.round(x), Math.round(y)); } };
    const cs = Math.cos(d.a), sn = Math.sin(d.a);
    for (const q of d.plots) {
      for (let u = q.u0; u <= q.u1; u += 8) for (let v = q.v0; v <= q.v1; v += 8) check(u * cs - v * sn, u * sn + v * cs, 'kavel');
      if (q.role === 'hay') for (const [x, y] of A.balePositions(q, d.a)) { add('bales'); check(x, y, 'baal'); }
      for (const day of [3, 4, 5, 6]) for (const hr of [8, 10, 12, 14, 16, 18]) { const st = A.plotState(q, A.worldHours(day, hr)); if (st.work) { const w = A.workerPose(q, d.a, st.f); add('farmerPoses'); check(w.x, w.y, 'boer'); } }
    }
    for (const [x, y] of d.shrubs) check(x, y, 'struik');
    for (const h of d.herds) { add('animals', h.n); for (const [x, y] of [[h.x, h.y], [h.rect[0], h.rect[1]], [h.rect[2], h.rect[3]], [h.rect[0], h.rect[3]], [h.rect[2], h.rect[1]]]) check(x, y, 'vee'); if (h.trough) check(h.trough[0], h.trough[1], 'vee'); }
    const trk = A.parkedTractor(d); if (trk && d.plots.some((q) => q.key === trk.plot)) { add('tractors'); check(trk.x, trk.y, 'trekker'); }
  }
  void tH0;
  CE.setExtraBlocked(null); CF.setProvinceBlocks(null);
  return c;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? Number(args[i + 1]) : d; };
  const out = worldDir();
  const file = path.join(out, 'index-provincie.json');
  if (!fs.existsSync(file) || !fs.existsSync(path.join(out, 'bezit-percelen.json'))) { console.log('SKIP geen game/world met provincie en Bezit-index: draai cd desktop && npm run stage'); return; }
  const index = JSON.parse(fs.readFileSync(file, 'utf8'));
  const land = JSON.parse(fs.readFileSync(path.join(out, 'provincie-land.json'), 'utf8'));
  const pairs = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
  CE.initCountryEdge({ meta: { bounds: [-2000, -2000, 2000, 2000] }, railRoutes: [], countryRails: (land.rails || []).map(pairs), roads: [], buildings: [], water: [], green: [] });
  const ix = loadIndex(out);
  const dist = distribution(ix);
  const W = pickWindows(index, { rail: Math.ceil(opt('windows', 12) / 2), random: Math.floor(opt('windows', 12) / 2), seed: opt('seed', 7) });
  const keys = [...W.rail, ...W.random];
  const tot = {}, per = {};
  for (const k of keys) {
    const t = index.tiles[k], [ox, oy] = G.tileOrigin(t.i, t.j);
    const c = auditWindow(out, index, k, ix);
    const s = (per[streekOf(ox + 500, oy + 500)] ||= {});
    for (const [n, v] of Object.entries(c)) { tot[n] = (tot[n] || 0) + v; s[n] = (s[n] || 0) + v; }
  }
  if (args.includes('--json')) { console.log(JSON.stringify({ dist, total: tot, per })); }
  else {
    console.log(`Percelen > ${A.MIN_HA} ha (weide en akker): ${dist.total}, met ontwerp ${dist.designed}, zonder omtrek ${dist.noShape}, zonder ontwerp ${dist.noDesign}, kavels ${dist.plots}, langste ontwerp ${dist.msMax.toFixed(1)} ms`);
    for (const [k, v] of Object.entries(dist.kinds)) console.log(`  ${k === 'w' ? 'weide' : 'akker'}: ${v.n} percelen, ${Math.round(v.ha)} ha; klassen 2-5 / 5-10 / 10-20 / >20 ha: ${v.bins.join(' / ')}`);
    for (const [k, v] of Object.entries(dist.streek)) console.log(`  streek ${k}: ${v.n} percelen, ${Math.round(v.ha)} ha, met ontwerp ${v.designed}`);
    console.log(`${keys.length} vensters van 1 km (seed ${opt('seed', 7)}):`);
    for (const [k, v] of Object.entries(tot)) console.log(`  ${k.padEnd(14)} ${v}`);
    for (const [s, c] of Object.entries(per)) console.log(`  streek ${s}: percelen ${c.parcels || 0}, leeg nu ${c.emptyBefore || 0}, leeg straks ${c.emptyAfter || 0}`);
  }
  if (args.includes('--strict')) {
    const bad = [];
    for (const k of ZERO) if (tot[k]) bad.push(`${k}: ${tot[k]} (moet 0 zijn)`);
    if (dist.noDesign / Math.max(1, dist.total - dist.noShape) > 0.005) bad.push(`zonder ontwerp: ${dist.noDesign} van ${dist.total} (hoogstens 0,5%)`);
    if (tot.emptyAfter) bad.push(`leeg na ontwerp: ${tot.emptyAfter}`);
    for (const m of bad) console.log('TE VEEL ' + m);
    if (bad.length) process.exit(1);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
