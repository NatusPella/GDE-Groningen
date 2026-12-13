// Veld- en dierendecor op het platteland (#1438, golf 2): meet over de echte wereld
//  1. de verdeling per streek (ruralregion.js): percelen > 2 ha met ontwerp, gewassen per streek, en hoeveel sloten, hekken, palen, schuilhutten, silo's,
//     kapschuren, hooibergen, windpompen, geiten, liggende dieren en vogels de percelen krijgen (dichtheid per 100 ha);
//  2. het dichtheidsbudget: in een uitkijkpunt van de speler (steekproef) hoeveel instanties elke mesh nodig heeft ten opzichte van het plafond van
//     parcelfield3d.js (CAP) en hoe vaak een plafond geraakt wordt;
//  3. in vensters van 1 x 1 km of het decor op of vlak bij weg, water, spoor of huis staat (zelfde oordeel als prop_conflict_audit).
//
//   node scripts/world/parcel_field_audit.mjs [--windows N] [--seed S] [--samples N] [--json] [--strict]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';
import { loadTiles, mapOf, judge, pickWindows } from './prop_conflict_audit.mjs';
import { loadIndex, setupWindow } from './parcel_ambience_audit.mjs';

const G = await import('../../game/js/gdt.js');
const CE = await import('../../game/js/countryedge.js');
const CF = await import('../../game/js/countryfield.js');
const A = await import('../../game/js/parcelambience.js');
const FD = await import('../../game/js/parcelfield.js');
const LS = await import('../../game/js/ruralregion.js');
const L3 = await import('../../game/js/parcelfield3d.js');

const ZERO = ['onRoad', 'inWater', 'onRail', 'inBuilding'];
const KEYS = ['ditches', 'fenceParcels', 'fencePosts', 'troughs', 'shelters', 'poles', 'silos', 'barns', 'ricks', 'pumps', 'goats', 'lying', 'birds'];

// Verdeling over de hele wereld: per landregion de percelen, de gewassen van de akkers (kavels per gewas) en de aantallen veldobjecten.
export function distribution(ix) {
  const res = { streek: {}, total: 0, designed: 0, msMax: 0 };
  for (const p of ix.all()) {
    if (p.ha < A.MIN_HA || p.kind === 'b') continue;
    const st = LS.landStreek(p.x, p.y);
    const s = (res.streek[st] ||= { parcels: 0, ha: 0, designed: 0, crops: {}, plots: 0, ...Object.fromEntries(KEYS.map((k) => [k, 0])) });
    s.parcels++; s.ha += p.ha; res.total++;
    const poly = ix.shapeOf(p.id);
    if (!poly) continue;
    const t0 = performance.now();
    const d = A.designParcel(p, poly), f = FD.fieldDesign(d, st);
    res.msMax = Math.max(res.msMax, performance.now() - t0);
    if (!d || !f) continue;
    res.designed++; s.designed++; s.plots += d.plots.length;
    for (const q of d.plots) if (q.role === 'crop') { const c = q.crops[q.crop0 % q.crops.length]; s.crops[c] = (s.crops[c] || 0) + 1; }
    const n = FD.fieldCounts(f);
    for (const k of KEYS) s[k] += n[k];
  }
  return res;
}

// Het dichtheidsbudget: uitkijkpunten (N willekeurige percelen) en per punt wat de tekenlaag zou willen tegenover het plafond.
const NEED = { ditch: (f, near) => f.ditches.filter((t) => near(t.x, t.y, L3.R_DITCH)).length, post: (f, near) => f.fences.filter((e) => near(e.posts[0][0], e.posts[0][1], L3.R_FENCE)).reduce((n, e) => n + e.posts.length, 0), rail: (f, near) => f.fences.filter((e) => near(e.posts[0][0], e.posts[0][1], L3.R_FENCE)).reduce((n, e) => n + e.rails.length * 2, 0), pole: (f, near) => f.poles.filter(([x, y]) => near(x, y, L3.R_POLE)).length, wire: (f, near) => f.wires.filter(([x, y]) => near(x, y, L3.R_POLE)).length * 2 };
export function budget(ix, samples, seed) {
  const all = ix.all().filter((p) => p.ha >= A.MIN_HA && p.kind !== 'b' && ix.shapeOf(p.id));
  const R = A.rngOf(seed), out = { points: 0, over: {}, max: {}, mean: {} };
  for (let i = 0; i < samples && all.length; i++) {
    const p = all[Math.floor(R() * all.length)], view = { x: p.x + (R() - 0.5) * 200, y: p.y + (R() - 0.5) * 200 };
    const near = (x, y, r) => Math.hypot(x - view.x, y - view.y) < r;
    const tot = Object.fromEntries(Object.keys(NEED).map((k) => [k, 0]));
    let goats = 0, birds = 0;
    for (const q of ix.inRect(view.x - 800, view.y - 800, view.x + 800, view.y + 800)) {
      if (q.ha < A.MIN_HA || q.kind === 'b') continue;
      const poly = ix.shapeOf(q.id); if (!poly) continue;
      const d = A.designParcel(q, poly), f = FD.fieldDesign(d, null);
      if (!f) continue;
      for (const [k, fn] of Object.entries(NEED)) tot[k] += fn(f, near);
      goats += f.goats.filter((g) => near(g.x, g.y, L3.R_GOAT)).length; birds += f.birds.filter((b) => near(b.x, b.y, L3.R_BIRD)).reduce((n, b) => n + b.n, 0);
    }
    tot.goats = goats; tot.birds = birds;
    out.points++;
    for (const [k, v] of Object.entries(tot)) {
      const cap = k === 'goats' ? L3.CAP.goatS : k === 'birds' ? L3.CAP.bird * 2 : L3.CAP[k];
      out.mean[k] = (out.mean[k] || 0) + v; out.max[k] = Math.max(out.max[k] || 0, v);
      if (v > cap) out.over[k] = (out.over[k] || 0) + 1;
    }
  }
  for (const k of Object.keys(out.mean)) out.mean[k] = +(out.mean[k] / Math.max(1, out.points)).toFixed(1);
  return out;
}

// Eén venster: staat het decor ergens waar het niet hoort?
export function auditWindow(out, index, key, ix) {
  const { t, map } = setupWindow(out, index, key);
  const [ox, oy] = G.tileOrigin(t.i, t.j);
  const J = judge(map);
  const c = { parcels: 0, samples: 0 };
  const add = (k, n = 1) => { c[k] = (c[k] || 0) + n; };
  const blocked = (x, y, m) => CE.edgeBlocked(x, y, m);
  for (const p of ix.inRect(ox, oy, ox + 1000, oy + 1000)) {
    if (p.ha < A.MIN_HA || p.kind === 'b') continue;
    const poly = ix.shapeOf(p.id);
    if (!poly) continue;
    const d = A.filterDesign(A.designParcel(p, poly), blocked), f = FD.fieldDesign(d, null, blocked);
    if (!f) continue;
    add('parcels');
    const check = (x, y, what) => { add('samples'); for (const [k, fn] of [['onRoad', J.onRoad], ['inWater', J.inWater], ['onRail', J.onRail], ['inBuilding', J.inBuilding]]) if (fn(x, y)) { add(k); add(k + '.' + what); if (process.env.AUDIT_DEBUG) console.error(k, what, p.id, Math.round(x), Math.round(y)); } };
    for (const t2 of f.ditches) { add('ditches'); for (const f2 of [0, 0.5, 1]) { const a2 = t2.ang, h = (t2.len / 2) * (f2 * 2 - 1); check(t2.x + Math.cos(a2) * h, t2.y + Math.sin(a2) * h, 'sloot'); } }
    for (const e of f.fences) for (const [x, y] of e.posts) { add('posts'); check(x, y, 'hekpaal'); }
    for (const [x, y] of f.poles) { add('poles'); check(x, y, 'paal'); }
    for (const k of ['shelters', 'silos', 'barns', 'ricks', 'pumps', 'troughs']) for (const o of f[k]) { add(k); check(o.x, o.y, k); for (const [dx, dy] of [[5, 3], [-5, 3], [5, -3], [-5, -3]]) if (k === 'barns' || k === 'shelters') check(o.x + dx * Math.cos(o.ang) - dy * Math.sin(o.ang), o.y + dx * Math.sin(o.ang) + dy * Math.cos(o.ang), k + 'hoek'); }
    for (const g of f.goats) { add('goats'); check(g.x, g.y, 'geit'); for (const [x, y] of [[g.rect[0], g.rect[1]], [g.rect[2], g.rect[3]]]) check(x, y, 'geitenwei'); }
    for (const l of f.lying) { add('lying'); check(l.x, l.y, 'liggend'); }
    for (const b of f.birds) { add('birds', b.n); check(b.x, b.y, 'vogel'); }
  }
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
  const bud = budget(ix, opt('samples', 60), opt('seed', 7));
  const W = pickWindows(index, { rail: Math.ceil(opt('windows', 12) / 2), random: Math.floor(opt('windows', 12) / 2), seed: opt('seed', 7) });
  const tot = {};
  for (const k of [...W.rail, ...W.random]) for (const [n, v] of Object.entries(auditWindow(out, index, k, ix))) tot[n] = (tot[n] || 0) + v;
  if (args.includes('--json')) console.log(JSON.stringify({ dist, budget: bud, windows: tot }));
  else {
    console.log(`Percelen > ${A.MIN_HA} ha (weide en akker): ${dist.total}, met ontwerp ${dist.designed}, langste ontwerp met veld ${dist.msMax.toFixed(1)} ms`);
    for (const [s, v] of Object.entries(dist.streek).sort((a, b) => b[1].parcels - a[1].parcels)) {
      const per = (k) => (v.ha ? (v[k] / (v.ha / 100)).toFixed(2) : '0');
      console.log(`  ${s.padEnd(15)} ${String(v.parcels).padStart(5)} percelen ${String(Math.round(v.ha)).padStart(7)} ha | per 100 ha: sloten ${per('ditches')}, hekpalen ${per('fencePosts')}, palen ${per('poles')}, schuilhutten ${per('shelters')}, silo ${per('silos')}, kapschuur ${per('barns')}, hooiberg ${per('ricks')}, windpomp ${per('pumps')}, geiten ${per('goats')}, liggend ${per('lying')}, vogels ${per('birds')}`);
      console.log(`  ${''.padEnd(15)} gewaskavels: ${Object.entries(v.crops).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(', ') || 'geen'}`);
    }
    console.log(`Dichtheidsbudget (${bud.points} uitkijkpunten, ruimte van 800 m): gemiddeld ${JSON.stringify(bud.mean)}, hoogste ${JSON.stringify(bud.max)}, plafond geraakt ${JSON.stringify(bud.over)}`);
    console.log('Vensters van 1 km:');
    for (const [k, v] of Object.entries(tot)) console.log(`  ${k.padEnd(18)} ${v}`);
  }
  if (args.includes('--strict')) {
    const bad = [];
    for (const k of ZERO) if (tot[k]) bad.push(`${k}: ${tot[k]} (moet 0 zijn)`);
    for (const [k, n] of Object.entries(bud.over)) if (n / Math.max(1, bud.points) > 0.25) bad.push(`plafond ${k} in ${n} van ${bud.points} uitkijkpunten (hoogstens 25%)`);
    if (dist.designed < dist.total * 0.9) bad.push(`ontwerpen: ${dist.designed} van ${dist.total}`);
    for (const m of bad) console.log('TE VEEL ' + m);
    if (bad.length) process.exit(1);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
