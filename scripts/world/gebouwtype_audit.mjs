// Audit gebouwsoort per wijk (#1504): het aandeel panden waar het soort in het spel afwijkt van wat de BAG zegt, voor en na de
// BAG-typeregels (buildingtype.js). "Voor" is dezelfde bouw met GDE_BAGTYPE=0. Draait op de OSM-pakken van de provincie
// (data/cache/province, of GDE_PROVINCE_SRC), zonder tegels of Electron.
//
//   node scripts/world/gebouwtype_audit.mjs [--plekken=scripts/world/gebouwtype_plekken.json] [--json=pad] [--only=naam,naam]
//
// Een wijk is een cirkel (naam, lat, lon, straal) uit het plekkenbestand; de playtesterplekken staan daar met `playtester: true`.
// Uitvoer: een tabel per wijk (panden, met BAG-klasse, afwijking voor en na) en, met --json, ook de panden zelf voor de vergelijkpagina.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { features } from './build_corridor.mjs';
import { urbanFromGrid } from './build_province.mjs';
import { SRC_DIR } from './province_src.mjs';
import { loadProvinceBag, bagMatcher, monumentMatcher } from './bag3d.mjs';
import { refineByNeighbours, classFromBag, classFromType, auditClass, eraOf } from '../../game/js/buildingtype.js';
import { wgsToWorld } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d = '') => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const gunzip = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const PACK = 8, GRID_X0 = 330, GRID_Y0 = 75, TILE = 1000;

export function packsAround(x, y, r) {
  const out = new Set();
  for (const [px, py] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r], [x, y]]) {
    out.add(Math.floor(Math.floor((px - GRID_X0) / TILE) / PACK) + '_' + Math.floor(Math.floor((py - GRID_Y0) / TILE) / PACK));
  }
  return [...out];
}

const polyArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a / 2); };
const bagClassOf = (r) => (r.ug !== undefined || r.vo !== undefined ? classFromBag({ ug: r.ug || 0, vo: r.vo || 0 }, { floors: r._fl || 1, a: polyArea(r.pts) }) : null);
const centre = (P) => P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);

// het resultaat per wijk: { name, n, withBag, before: { off, share }, after, ... }
export function auditPlace(pl, { src, urbanAt, bag3d, monument }) {
  const [x, y] = wgsToWorld(pl.lat, pl.lon);
  const els = [];
  const seenEl = new Set();
  for (const pk of packsAround(x, y, pl.r)) {
    const f = path.join(src, `c${pk}.json.gz`);
    if (!fs.existsSync(f)) continue;
    for (const el of gunzip(f).elements) { const k = el.type + el.id; if (!seenEl.has(k)) { seenEl.add(k); els.push(el); } }
  }
  const ctx = { urbanAt, village: (a, b) => urbanAt(a, b) >= 0.5, bag3d, monument, signs: true };
  const run = (on) => {
    process.env.GDE_BAGTYPE = on ? '1' : '0';
    const rows = features(els.filter((el) => el.tags && el.tags.building !== undefined), ctx).filter((f) => f.kind === 'buildings').map((f) => f.row);
    if (on) refineByNeighbours(rows);
    return rows;
  };
  const before = run(false), after = run(true);
  const inside = (r) => { const c = centre(r.pts); return Math.hypot(c[0] - x, c[1] - y) <= pl.r; };
  const stat = (rows) => {
    let n = 0, off = 0;
    const byClass = {};
    for (const r of rows) {
      if (!inside(r)) continue;
      const bc = bagClassOf(r);
      if (!bc) continue;
      n++;
      const gc = classFromType(r.type, r.h);
      if (auditClass(bc) !== auditClass(gc)) { off++; const k = bc + '>' + gc; byClass[k] = (byClass[k] || 0) + 1; }
    }
    return { n, off, share: n ? Math.round((1000 * off) / n) / 10 : 0, top: Object.entries(byClass).sort((a, b) => b[1] - a[1]).slice(0, 5) };
  };
  const sb = stat(before), sa = stat(after);
  const types = {}, eras = {};
  let mon = 0, inP = 0;
  for (const r of after) {
    if (!inside(r)) continue;
    inP++;
    types[r.type] = (types[r.type] || 0) + 1;
    eras[eraOf(r.year)] = (eras[eraOf(r.year)] || 0) + 1;
    if (r.mon) mon++;
  }
  // de panden binnen 200 m van het midden, voor de vergelijkpagina: voetafdruk, soort voor en na, de BAG-klasse, bouwjaar, monument
  const bIn = before.filter(inside);
  const sample = [];
  after.filter(inside).forEach((r, i) => {
    const c = centre(r.pts);
    if (Math.abs(c[0] - x) > 200 || Math.abs(c[1] - y) > 200) return;
    sample.push({ pts: r.pts.map((p) => [Math.round((p[0] - x) * 10) / 10, Math.round((p[1] - y) * 10) / 10]), t0: bIn[i] && bIn[i].type, t: r.type, bk: r.bk, y: r.year, mon: r.mon, bc: bagClassOf(r) });
  });
  return { name: pl.name, lat: pl.lat, lon: pl.lon, r: pl.r, x, y, playtester: !!pl.playtester, buildings: inP, bagMatched: sa.n, before: sb, after: sa, types, eras, monuments: mon, sample };
}

export async function main() {
  const places = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('plekken', 'scripts/world/gebouwtype_plekken.json')), 'utf8'));
  const only = arg('only') ? new Set(arg('only').split(',')) : null;
  const src = SRC_DIR;
  const prov = gunzip(path.join(src, 'province.json.gz'));
  const urbanAt = urbanFromGrid(prov.urban);
  const bag3d = bagMatcher(loadProvinceBag());
  const monument = monumentMatcher();
  const res = [];
  for (const pl of places) {
    if (only && !only.has(pl.name)) continue;
    res.push(auditPlace(pl, { src, urbanAt, bag3d, monument }));
  }
  const pad = (s, n) => String(s).padEnd(n);
  console.log(pad('wijk', 26) + pad('panden', 8) + pad('met BAG', 9) + pad('afwijking voor', 16) + pad('na', 10) + 'monumenten');
  let tn = 0, tb = 0, ta = 0;
  for (const r of res) {
    console.log(pad(r.name, 26) + pad(r.buildings, 8) + pad(r.bagMatched, 9) + pad(`${r.before.share} % (${r.before.off})`, 16) + pad(`${r.after.share} % (${r.after.off})`, 10) + r.monuments);
    tn += r.after.n; tb += r.before.off; ta += r.after.off;
  }
  console.log(pad('totaal', 26) + pad('', 8) + pad(tn, 9) + pad(`${tn ? Math.round(1000 * tb / tn) / 10 : 0} %`, 16) + `${tn ? Math.round(1000 * ta / tn) / 10 : 0} %`);
  if (arg('json')) fs.writeFileSync(path.resolve(ROOT, arg('json')), JSON.stringify({ made: new Date().toISOString().slice(0, 10), places: res }));
  return { res, tn, tb, ta };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
