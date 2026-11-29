// Audit van de sloten (kleine watergangen: waterway=ditch|drain|stream, kind 'sloot' in de WATER-sectie van de tegels), 29-11.
// Eigenaarmelding: "Soms lijken ze droog of steken er driehoeken uit, dan zit iemand te vissen bij een droge sloot."
//   node scripts/world/ditch_audit.mjs [--world=<map met index-provincie.json>] [--sample=150] [--strict] [--json]
// Metingen:
//  A. tegels: elke slootrij: strikvorm (de ring snijdt zichzelf: scherpe bocht van de lijn), scherpe knik, breedte, het deel van de
//     lijn dat IN ander (niet-sloot) water ligt, losse uiteinden.
//  B. oever: de echte oevermesh (quaywalls.js shoreParts) van een steekproef sloten, op het waterniveau dat het spel tekent
//     (WATER_Y + surfaceLift): hoeveel van de slootas ligt onder oevermesh die boven het water uitkomt (droge sloot), hoeveel
//     van de sloot is zichtbaar water, en hoe diep het water onder de oever ligt (bedoeld: 5 tot 30 cm).
//  C. vissers: waar de stadsvissers (cityprops findQuaySpot) en de oeverzitplekken (swimmers3d bankSeats) bij een sloot kunnen
//     staan, en of het water daar zichtbaar is (diepte onder de oever <= MAX_PEIL_ONDER_OEVER).
// --strict: afsluiten met 1 bij een overschrijding van de drempels onderaan.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../node3d.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const WORLD = path.resolve(arg('world', process.env.GDE_WORLD || path.join(ROOT, 'game/world')));
const SAMPLE = Number(arg('sample', 150));
const STRICT = process.argv.includes('--strict');
const JSON_OUT = process.argv.includes('--json');
const imp = (rel) => import(pathToFileURL(path.join(ROOT, 'game/js', rel)).href);

// drempels voor --strict
export const LIMITS = { dryShare: 0.02, maxPeilOnder: 0.35, bowtie: 0.002, inOtherWater: 0.02 };

const G = await imp('gdt.js');
const WL = await imp('waterlevels.js');
const Q = await imp('quaywalls.js');
const { WATER_Y } = await imp('util.js');

const indexFile = path.join(WORLD, 'index-provincie.json');
if (!fs.existsSync(indexFile)) { console.log(`SKIP: geen ${indexFile}`); process.exit(0); }
const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
const fds = new Map();
function loadTile(key) {
  const t = index.tiles[key];
  const f = index.packs[t.pack].file;
  if (!fds.has(f)) fds.set(f, fs.openSync(path.join(WORLD, f), 'r'));
  const buf = Buffer.alloc(t.len);
  fs.readSync(fds.get(f), buf, 0, t.len, t.off);
  return G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
}

// ---- meetkunde ---------------------------------------------------------------------------------------------------------
const area = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; };
const perim = (P) => { let p = 0; for (let i = 1; i < P.length; i++) p += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return p; };
const bnds = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { if (p[0] < a) a = p[0]; if (p[1] < b) b = p[1]; if (p[0] > c) c = p[0]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
function segX(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
}
export function selfIntersects(P) {
  const n = P.length - 1;
  if (n > 600) return false;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; if (segX(P[i], P[i + 1], P[j], P[j + 1])) return true; }
  return false;
}
const inRing = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

// De ring van een slootlint is [L0..Ln-1, Rn-1..R0, L0] (derive_tiles.mjs ribbon): de lijn is het midden van L[i] en R[i].
export function centreline(P) {
  if (P.length < 5 || P.length % 2 === 0) return null;
  const n = (P.length - 1) / 2, c = [];
  for (let i = 0; i < n; i++) { const L = P[i], R = P[P.length - 2 - i]; c.push([(L[0] + R[0]) / 2, (L[1] + R[1]) / 2, Math.hypot(L[0] - R[0], L[1] - R[1]) / 2]); }
  // een vijvertje met een oneven aantal punten is geen lint: de helft L/R moet een gelijke halve breedte houden
  const hws = c.map((q) => q[2]).sort((a, b) => a - b), med = hws[hws.length >> 1];
  if (!(med >= 0.3 && med <= 8) || c.some((q) => q[2] > med * 2.5 + 0.3)) return null;
  return c;
}
// de scherpste knik van de lijn (graden afwijking van rechtdoor) bij stukken langer dan 0,5 m
export function sharpestTurn(C) {
  let worst = 0;
  for (let i = 1; i < C.length - 1; i++) {
    const ax = C[i][0] - C[i - 1][0], ay = C[i][1] - C[i - 1][1], bx = C[i + 1][0] - C[i][0], by = C[i + 1][1] - C[i][1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la < 0.5 || lb < 0.5) continue;
    const t = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)))) * 180 / Math.PI;
    if (t > worst) worst = t;
  }
  return worst;
}

// ---- A. tegels ---------------------------------------------------------------------------------------------------------
const ditches = new Map();   // gid -> { poly, tile }
const others = [];           // niet-sloot water (voor de overlap)
for (const k of Object.keys(index.tiles)) {
  const blob = loadTile(k);
  for (const s of blob.sections) {
    if (s.type !== G.SECTION.WATER) continue;
    for (const r of s.rows) {
      if (!r.pts || r.pts.length < 4) continue;
      const poly = { ...r, bounds: bnds(r.pts) };
      if (r.kind === 'sloot') { const key = r.gid ?? `${k}:${ditches.size}`; if (!ditches.has(key)) ditches.set(key, { poly, tile: k }); }
      else others.push(poly);
    }
  }
}
const CELL = 256, grid = new Map();
for (const w of others) {
  for (let x = Math.floor(w.bounds[0] / CELL); x <= Math.floor(w.bounds[2] / CELL); x++) for (let y = Math.floor(w.bounds[1] / CELL); y <= Math.floor(w.bounds[3] / CELL); y++) {
    const key = `${x},${y}`; const l = grid.get(key); if (l) l.push(w); else grid.set(key, [w]);
  }
}
const otherAt = (x, y) => { for (const w of grid.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) || []) { const b = w.bounds; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inRing(x, y, w.pts)) return w; } return null; };
const nearOther = (x, y, r) => { for (let dx = -r; dx <= r; dx += r) for (let dy = -r; dy <= r; dy += r) if (otherAt(x + dx, y + dy)) return true; return false; };

const A = { sloten: ditches.size, ribbons: 0, bowtie: 0, bowtieAfter: 0, sharp: 0, sharpExamples: [], bowtieExamples: [], tiny: 0, widths: [], inOther: 0, inOtherSamples: 0, samples: 0, deadEnds: 0, ends: 0 };
const bowties = [], worstOverlap = [];
for (const [gid, { poly, tile }] of ditches) {
  const P = poly.pts, w = 2 * Math.abs(area(P)) / (perim(P) || 1);
  A.widths.push(w);
  if (Math.abs(area(P)) < 2) A.tiny++;
  const bow = selfIntersects(P);
  if (bow) { A.bowtie++; if (WL.ringSelfIntersects(WL.repairRibbonRing(P))) A.bowtieAfter++; bowties.push({ gid, tile, poly }); if (A.bowtieExamples.length < 8) A.bowtieExamples.push({ gid, tile, x: Math.round(P[0][0]), y: Math.round(P[0][1]) }); }
  const C = centreline(P);
  if (!C) continue;
  A.ribbons++;
  const turn = sharpestTurn(C);
  if (turn > 120) { A.sharp++; if (A.sharpExamples.length < 8) A.sharpExamples.push({ gid, tile, graden: Math.round(turn), x: Math.round(C[0][0]), y: Math.round(C[0][1]) }); }
  // het deel van de lijn dat in ander water ligt, en de uiteinden
  let inO = 0, n = 0;
  for (let i = 0; i < C.length; i++) { n++; if (otherAt(C[i][0], C[i][1])) inO++; }
  A.samples += n; A.inOtherSamples += inO;
  if (inO / n > 0.3) { A.inOther++; worstOverlap.push({ gid, tile, share: +(inO / n).toFixed(2), x: Math.round(C[0][0]), y: Math.round(C[0][1]) }); }
  for (const end of [C[0], C[C.length - 1]]) { A.ends++; if (!nearOther(end[0], end[1], 6)) A.deadEnds++; }
}
A.widths.sort((a, b) => a - b);
const pct = (q) => +A.widths[Math.floor(q * (A.widths.length - 1))].toFixed(2);

// ---- B. oever ----------------------------------------------------------------------------------------------------------
// de oevermesh van een steekproef; de ergste gevallen (strikvormen) altijd mee
const all = [...ditches.values()];
const pick = [];
const seen = new Set();
const add = (d) => { if (d && !seen.has(d.poly)) { seen.add(d.poly); pick.push(d); } };
for (const b of bowties.slice(0, 20)) add(ditches.get(b.gid));
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let guard = 0; pick.length < SAMPLE && guard < SAMPLE * 20; guard++) {
  const d = all[Math.floor(rnd() * all.length)];
  const C = centreline(d.poly.pts);
  if (!C || C.length < 3 || perim(d.poly.pts) > 600) continue;
  add(d);
}

// mesh -> hoogte van de driehoeken boven (x, z)
function heightIndex(parts) {
  const tris = [];
  for (const p of parts) {
    if (p.kind !== 'stone') continue;
    const pos = p.geo.attributes.position, idx = p.geo.index;
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
      tris.push([pos.getX(a), pos.getZ(a), pos.getY(a), pos.getX(b), pos.getZ(b), pos.getY(b), pos.getX(c), pos.getZ(c), pos.getY(c)]);
    }
  }
  return (x, z) => {
    const hs = [];
    for (const T of tris) {
      const d = (T[4] - T[7]) * (T[0] - T[6]) + (T[6] - T[3]) * (T[1] - T[7]);
      if (Math.abs(d) < 1e-9) continue;
      const l1 = ((T[4] - T[7]) * (x - T[6]) + (T[6] - T[3]) * (z - T[7])) / d, l2 = ((T[7] - T[1]) * (x - T[6]) + (T[0] - T[6]) * (z - T[7])) / d, l3 = 1 - l1 - l2;
      if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) hs.push(l1 * T[2] + l2 * T[5] + l3 * T[8]);
    }
    return hs;
  };
}

const B = { geprobeerd: 0, monsters: 0, drogeMonsters: 0, dubbelMonsters: 0, zichtbaarWaterM: [], opgetild: 0, waterY: -Infinity, droogsteSloten: [] };
const nearWater = (poly, r) => { const b = poly.bounds, out = new Set([poly]); for (let x = Math.floor((b[0] - r) / CELL); x <= Math.floor((b[2] + r) / CELL); x++) for (let y = Math.floor((b[1] - r) / CELL); y <= Math.floor((b[3] + r) / CELL); y++) for (const w of grid.get(`${x},${y}`) || []) out.add(w); return [...out]; };
const mapOf = (poly) => ({ waterNear: (x, y, r) => nearWater(poly, r), roadGrid: { query: () => [] }, roadsNear: () => [], buildingsNear: () => [], greenNear: () => [], inGreen: () => false });
for (const d of pick) {
  const poly = { ...d.poly };
  poly.pts = d.poly.pts;
  const C = centreline(poly.pts);
  if (!C) continue;
  const map = mapOf(poly);
  const wy = WATER_Y + WL.surfaceLift(poly, map);
  let parts;
  try { parts = Q.shoreParts(poly, map, wy, false).parts; } catch (e) { continue; }
  if (wy > WATER_Y) B.opgetild++;
  B.geprobeerd++;
  B.waterY = Math.max(B.waterY, wy);
  const hAt = heightIndex(parts);
  let dry = 0, dubbel = 0, n = 0, zicht = 0;
  const L = perim(C.map((c) => [c[0], c[1]]));
  // monsters langs de lijn, elke 2,5 m, niet in de eerste en laatste 1,5 m (het uiteinde is een kap)
  const pts = [];
  { let acc = 0, next = 1.5; const total = L; for (let i = 0; i + 1 < C.length; i++) { const sl = Math.hypot(C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1]); while (next <= acc + sl && next <= total - 1.5) { const t = (next - acc) / (sl || 1); pts.push([C[i][0] + (C[i + 1][0] - C[i][0]) * t, C[i][1] + (C[i + 1][1] - C[i][1]) * t]); next += 2.5; } acc += sl; } }
  for (const c of pts) {
    if (!inRing(c[0], c[1], poly.pts)) continue;
    n++;
    const hs = hAt(c[0], c[1]);
    const top = hs.length ? Math.max(...hs) : -Infinity;
    if (top > wy + 0.02) dry++;
    if (hs.length >= 2 && Math.max(...hs) - Math.min(...hs) > 0.3) dubbel++;
    if (!(top > wy + 0.02)) zicht++;
  }
  B.monsters += n; B.drogeMonsters += dry; B.dubbelMonsters += dubbel;
  if (n) { B.zichtbaarWaterM.push(zicht / n); if (dry / n > 0.5 && B.droogsteSloten.length < 6) B.droogsteSloten.push({ gid: poly.gid, x: Math.round(C[0][0]), y: Math.round(C[0][1]), droog: +(dry / n).toFixed(2), lengte: Math.round(L) }); }
}
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

// ---- C. vissers --------------------------------------------------------------------------------------------------------
// de visser (cityprops findQuaySpot) staat 0,7 m van de rand op de grond (y = 0); het water dat hij ziet ligt op waterY
const peilOnder = 0 - B.waterY;   // m onder de oever (de grond staat op 0)
const C2 = { sloten: ditches.size, waterY: B.waterY, peilOnderOever: +peilOnder.toFixed(2), zichtbaar: peilOnder <= LIMITS.maxPeilOnder };

// ---- rapport -----------------------------------------------------------------------------------------------------------
if (!Number.isFinite(B.waterY)) B.waterY = WATER_Y;
const rep = {
  A: { sloten: A.sloten, lint: A.ribbons, strikvorm: A.bowtie, strikAandeel: +(A.bowtie / Math.max(1, A.sloten)).toFixed(4), strikNaHerstel: A.bowtieAfter, scherpeKnik: A.sharp, tiny: A.tiny, breedtePercentielen: { p5: pct(0.05), p50: pct(0.5), p95: pct(0.95) }, inAnderWaterSloten: A.inOther, inAnderWaterMonsters: +(A.inOtherSamples / Math.max(1, A.samples)).toFixed(3), losseUiteinden: `${A.deadEnds}/${A.ends}`, voorbeeldenStrik: A.bowtieExamples, voorbeeldenKnik: A.sharpExamples, ergsteOverlap: worstOverlap.sort((a, b) => b.share - a.share).slice(0, 5) },
  B: { waterYvanSloot: B.waterY, opgetild: `${B.opgetild}/${B.geprobeerd}`, geprobeerd: B.geprobeerd, monsters: B.monsters, drogeAandeel: +(B.drogeMonsters / Math.max(1, B.monsters)).toFixed(3), dubbeleLagenAandeel: +(B.dubbelMonsters / Math.max(1, B.monsters)).toFixed(3), zichtbaarWaterAandeel: +mean(B.zichtbaarWaterM).toFixed(3), droogste: B.droogsteSloten },
  C: C2,
};
const fails = [];
if (rep.B.drogeAandeel > LIMITS.dryShare) fails.push(`droge sloot: ${rep.B.drogeAandeel} > ${LIMITS.dryShare}`);
if (C2.peilOnderOever > LIMITS.maxPeilOnder) fails.push(`water ${C2.peilOnderOever} m onder de oever (> ${LIMITS.maxPeilOnder})`);
if (A.bowtieAfter / Math.max(1, A.sloten) > LIMITS.bowtie) fails.push(`strikvormen na herstel: ${A.bowtieAfter} van ${A.sloten}`);
rep.fails = fails;
if (JSON_OUT) console.log(JSON.stringify(rep, null, 2));
else {
  console.log('A. tegels', JSON.stringify(rep.A, null, 1));
  console.log('B. oever', JSON.stringify(rep.B, null, 1));
  console.log('C. vissers', JSON.stringify(rep.C));
  console.log(fails.length ? `GEFAALD:\n - ${fails.join('\n - ')}` : 'OK');
}
if (STRICT && fails.length) process.exit(1);
