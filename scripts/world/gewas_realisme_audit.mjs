// Gewassen tegen de bron (docs/ECHTE-WERELD-DEKKING.md, klasse landgebruik en gewassen): de gewasverdeling op de percelen van de wereld
// (bezit-percelen.json, kolom 9 uit scripts/world/bezit_index.mjs) tegen de BRP Gewaspercelen (data/cache/brp, fetch_brp.mjs), naar
// oppervlak. Daarnaast per streek de rotatie van ruralarea.js (CROP_SETS, het beeld zonder BRP-gewas) tegen de echte akkergewassen.
//
//   node scripts/world/gewas_realisme_audit.mjs [--world=<map>] [--brp=<bestand>] [--tol=6] [--strict]
//
// Bewijs: (1) aandeel percelen met een BRP-gewas >= MIN_MATCH; (2) per gewas wijkt het oppervlakteaandeel in de wereld hoogstens --tol
// procentpunt af van het aandeel van de BRP-percelen waarvan het midden binnen een perceel van de wereld ligt. --strict: exit 1 als een van beide niet klopt. Duur: ca. 10 s.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { worldDir } from '../lib/worldlocator.mjs';
import { readBrp, decodeBrp, LOOKS } from './brp_gewas.mjs';
import { CROPS } from './bezit_index.mjs';
import { CROP_SETS, ruralAreaAt } from '../../game/js/ruralarea.js';
import { insideInset } from '../../game/js/parcelambience.js';
import { createParcelIndex } from '../../game/js/parcelindex.js';

export const MIN_MATCH = 0.75;

// Het middelpunt van een ring (gemiddelde van de hoekpunten; genoeg voor een perceel).
const mid = (ring) => { let x = 0, y = 0; for (const p of ring) { x += p[0]; y += p[1]; } return [x / ring.length, y / ring.length]; };

// -> { world: {gewas: ha}, brp: {gewas: ha}, outside: {gewas: ha}, matched, parcels, diff: {gewas: procentpunt} }
// world: de percelen van de wereld met hun toegekende gewas. brp: de BRP-percelen waarvan het midden binnen een perceel van de wereld
// valt (dezelfde grond, dus een toets op de toekenning). outside: BRP-grond buiten de percelen van de wereld (OSM kent daar geen
// akker of weide: vaak landuse=grass, dat de wereld als groen tekent en niet als perceel).
export function compareShares(percelen, brpList, shapeOf) {
  const world = {}, cells = new Map();
  let matched = 0;
  for (const r of percelen.rows || []) {
    if (Number.isInteger(r[8])) {
      matched++;
      const c = (percelen.crops || CROPS)[r[8]];
      world[c] = (world[c] || 0) + r[3] / 100;
    }
    const poly = shapeOf(r[0]);
    if (!poly) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (let cx = Math.floor(x0 / 500); cx <= Math.floor(x1 / 500); cx++) for (let cy = Math.floor(y0 / 500); cy <= Math.floor(y1 / 500); cy++) {
      const k = cx + ',' + cy;
      (cells.get(k) || cells.set(k, []).get(k)).push({ poly, bb: [x0, y0, x1, y1] });
    }
  }
  const inWorld = (x, y) => (cells.get(Math.floor(x / 500) + ',' + Math.floor(y / 500)) || []).some((q) => x >= q.bb[0] && x <= q.bb[2] && y >= q.bb[1] && y <= q.bb[3] && insideInset(x, y, q.poly, 0));
  const brp = {}, outside = {};
  for (const p of brpList) {
    if (p.look === null && !/Bouwland|Grasland/.test(p.cat || 'Bouwland')) continue;
    const c = p.look || 'overig';
    const [x, y] = mid(p.ring);
    const o = inWorld(x, y) ? brp : outside;
    o[c] = (o[c] || 0) + p.m2 / 10000;
  }
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0) || 1;
  const sw = sum(world), sb = sum(brp), diff = {};
  for (const c of [...LOOKS, 'overig']) diff[c] = Math.round((100 * ((world[c] || 0) / sw - (brp[c] || 0) / sb)) * 10) / 10;
  return { world, brp, outside, matched, parcels: (percelen.rows || []).length, diff, shareWorld: (c) => (world[c] || 0) / sw, shareBrp: (c) => (brp[c] || 0) / sb };
}

// Een rotatielijst van `slots` plekken uit oppervlakken per gewas (grootste rest). Een gewas zonder plek valt weg.
export function rotationFromShares(o, slots = 20) {
  const tot = Object.values(o).reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return [];
  const list = Object.entries(o).map(([c, ha]) => ({ c, q: (slots * ha) / tot })).map((e) => ({ ...e, n: Math.floor(e.q), r: e.q - Math.floor(e.q) }));
  let left = slots - list.reduce((a, e) => a + e.n, 0);
  for (const e of [...list].sort((a, b) => b.r - a.r || (a.c < b.c ? -1 : 1))) { if (left <= 0) break; e.n++; left--; }
  // gespreid (smooth weighted round robin): een rotatie wisselt het gewas, geen lange reeks van hetzelfde
  const keep = list.filter((q) => q.n > 0).sort((a, b) => b.n - a.n || (a.c < b.c ? -1 : 1)), cur = keep.map(() => 0), out = [];
  for (let k = 0; k < slots; k++) {
    let bi = 0;
    keep.forEach((e, i) => { cur[i] += e.n; if (cur[i] > cur[bi]) bi = i; });
    cur[bi] -= slots;
    out.push(keep[bi].c);
  }
  return out;
}

// Per streek: het aandeel van elk akkergewas in de BRP tegen het aandeel in de rotatielijst van ruralarea.js.
export function streekRotation(brpList) {
  const per = {};
  for (const p of brpList) {
    if (!p.look || p.look === 'gras' || p.look === 'fruit') continue;
    const s = ruralAreaAt(p.ring[0][0], p.ring[0][1]);
    const o = per[s] || (per[s] = {});
    o[p.look] = (o[p.look] || 0) + p.m2 / 10000;
  }
  const out = [];
  for (const [s, o] of Object.entries(per).sort()) {
    const tot = Object.values(o).reduce((a, b) => a + b, 0);
    const set = CROP_SETS[s] || CROP_SETS.default;
    const real = Object.entries(o).sort((a, b) => b[1] - a[1]).map(([c, ha]) => `${c} ${Math.round((100 * ha) / tot)}%`).join(', ');
    const game = [...new Set(set)].map((c) => `${c} ${Math.round((100 * set.filter((q) => q === c).length) / set.length)}%`).join(', ');
    out.push({ streek: s, ha: Math.round(tot), echt: real, rotatie: game, voorstel: rotationFromShares(o) });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opt = (n, d) => { const a = process.argv.find((q) => q.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
  const world = opt('world', worldDir());
  const tol = Number(opt('tol', 6));
  const brpFile = opt('brp');
  const brp = brpFile ? readBrp(brpFile) : readBrp();
  const pf = world && path.join(world, 'bezit-percelen.json');
  if (!pf || !fs.existsSync(pf)) { console.log('SKIP gewas_realisme_audit: geen gebouwde wereld met bezit-percelen.json (GAME_WORLD)'); process.exit(0); }
  if (!brp) { console.log('SKIP gewas_realisme_audit: geen BRP in data/cache/brp (node scripts/world/fetch_brp.mjs)'); process.exit(0); }
  const percelen = JSON.parse(fs.readFileSync(pf, 'utf8'));
  const list = decodeBrp(brp).map((p, i) => ({ ...p, cat: (brp.gewassen[brp.rows[i][0]] || [])[1] }));
  const sf = path.join(world, 'bezit-vormen.json');
  const pix = createParcelIndex(percelen);
  if (fs.existsSync(sf)) pix.attachShapes(JSON.parse(fs.readFileSync(sf, 'utf8')));
  const r = compareShares(percelen, list, (id) => pix.shapeOf(id));
  const fail = [];
  const match = r.matched / Math.max(1, r.parcels);
  console.log(`percelen met BRP-gewas: ${r.matched} van ${r.parcels} (${Math.round(match * 1000) / 10} %, vloer ${MIN_MATCH * 100} %)`);
  if (match < MIN_MATCH) fail.push('te weinig percelen met een echt gewas (bouw de perceelindex met de BRP: node scripts/world/bezit_index.mjs)');
  console.log('| gewas | wereld (ha) | aandeel wereld | aandeel BRP | verschil (pp) |\n| --- | ---: | ---: | ---: | ---: |');
  for (const c of [...LOOKS, 'overig']) {
    console.log(`| ${c} | ${Math.round(r.world[c] || 0)} | ${(100 * r.shareWorld(c)).toFixed(1)} % | ${(100 * r.shareBrp(c)).toFixed(1)} % | ${r.diff[c]} |`);
    if (Math.abs(r.diff[c]) > tol) fail.push(`${c}: ${r.diff[c]} procentpunt naast de BRP (tolerantie ${tol})`);
  }
  const outHa = Object.entries(r.outside).sort((a, b) => b[1] - a[1]).map(([c, ha]) => `${c} ${Math.round(ha)}`).join(', ');
  console.log(`\nBRP-grond buiten de percelen van de wereld (ha; OSM tekent die als groen of niet): ${outHa}`);
  console.log('\nrotatie per streek (beeld zonder BRP-gewas) tegen de BRP-akkers:');
  const rot = streekRotation(list);
  for (const s of rot) console.log(`  ${s.streek} (${s.ha} ha): echt ${s.echt} | rotatie ${s.rotatie}`);
  // --sets: de rotatielijsten uit de BRP, klaar om in ruralarea.js (CROP_SETS) te zetten
  if (process.argv.includes('--sets')) for (const s of rot) console.log(`  ${s.streek}: ${JSON.stringify(s.voorstel).replace(/"/g, "'").replace(/,/g, ', ')},`);
  for (const f of fail) console.log('FOUT ' + f);
  console.log(`gewas_realisme_audit: ${fail.length ? fail.length + ' afwijkingen' : 'ok'}`);
  if (process.argv.includes('--strict') && fail.length) process.exit(1);
}
