// Veldobjecten en extra dieren op het platteland (#1438, golf 2): sloten in de grasstroken tussen kavels, hekken om weides met vee, drinkbakken,
// schuilhutten, elektriciteitspalen met draad, silo's en kapschuren bij grote akkers, hooibergen, windpompen, geiten, liggende dieren en vogels.
// Alles is een pure functie van (ontwerp van het perceel, streek, speltijd): geen opslag, geen netwerk, geen Math.random, geen klok. Host en gast
// rekenen hetzelfde uit en zien hetzelfde zonder één bericht (Samen spelen). Gekochte percelen krijgen geen decor (dat bepaalt parcelambience3d.js).
// De tekenlaag (instancing, afstandsgrenzen, plafonds) staat in parcelfield3d.js. Geen echte merken: alles is een algemene boerderijvorm.
import { hash32, rngOf, toWorld } from './parcelambience.js';
import { landStreek, profileOf } from './ruralregion.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const chance = (key, p) => (hash32(key) / 4294967296) < p;
const r2 = (n) => Math.round(n * 100) / 100;

export const DITCH_W = 1.6;            // m: de sloot in een grasstrook van 3 of 4 m
export const POLE_GAP = 40;            // m: tussen twee palen van de laagspanningslijn
export const POLE_H = 9;               // m
export const MAX_POLES = 14;           // per perceel
export const FENCE_STEP = 3.6;         // m tussen twee hekpalen
export const MAX_FENCE_POSTS = 150;    // per perceel
export const MAX_FENCE_PERIM = 520;    // m: een groter weiland is niet omheind (te veel palen)
export const MAX_GOATS = 7;

// ---- rust: hoeveel van het vee ligt (uit het uur van de wereldklok) ----
// Overdag in de hitte (11 tot 15 uur) en 's nachts ligt een groot deel van de kudde te herkauwen, 's ochtends en aan het eind van de middag
// (grazen, melktijd) bijna niemand. Puur uit het uur; 0..1.
export function restFraction(hour) {
  const h = ((Number(hour) || 0) % 24 + 24) % 24;
  const noon = smoothstep(10, 11.5, h) * (1 - smoothstep(15, 16.5, h));
  const night = 1 - smoothstep(4, 6, h) + smoothstep(21, 23, h);
  return clamp(Math.max(0.12, noon * 0.7, night * 0.85), 0, 1);
}

// De rechthoek van een kavel in wereldmeters, vier hoeken (gedraaid met d.a).
export const plotCorners = (a, q, inset = 0) => [[q.u0 + inset, q.v0 + inset], [q.u1 - inset, q.v0 + inset], [q.u1 - inset, q.v1 - inset], [q.u0 + inset, q.v1 - inset]].map(([u, v]) => toWorld(a, u, v));

// ---- hekken ----
// Een weiland met een kudde heeft een omheining van palen en twee rails: een rechthoek 0,8 m binnen het kavel. -> { posts: [[x, y]], rails: [[x0, y0, x1, y1]] } (rails langs elke zijde).
export function fenceOf(a, q) {
  const u0 = q.u0 + 0.8, u1 = q.u1 - 0.8, v0 = q.v0 + 0.8, v1 = q.v1 - 0.8;
  if (u1 - u0 < 10 || v1 - v0 < 10) return null;
  const perim = 2 * (u1 - u0) + 2 * (v1 - v0);
  if (perim > MAX_FENCE_PERIM) return null;
  const sides = [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]];
  const posts = [], rails = [];
  for (const [ua, va, ub, vb] of sides) {
    const len = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(len / FENCE_STEP));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const p0 = toWorld(a, ua + (ub - ua) * t0, va + (vb - va) * t0), p1 = toWorld(a, ua + (ub - ua) * t1, va + (vb - va) * t1);
      posts.push(p0); rails.push([p0[0], p0[1], p1[0], p1[1]]);
    }
  }
  return posts.length <= MAX_FENCE_POSTS ? { posts, rails } : null;
}

// ---- het veld van een perceel ----
// d: het ontwerp (parcelambience.designParcel, evt. gefilterd); streek: de landregion-id (landregion.landStreek van het midden van het perceel).
// blocked(x, y, margin): optioneel, zoals bij filterDesign: wat op een weg, water, spoor of huis valt komt er niet. Geeft null zonder kavels, anders:
// { id, streek, ditches, fences, troughs, shelters, poles, wires, silos, barns, ricks, pumps, goats, lying, birds, excl }
//  ditches: [{ x, y, len, ang }]            sloot in de strook tussen twee kavels (ang = d.a)
//  fences: [{ plot, posts, rails }]          zie fenceOf
//  troughs: [{ x, y, ang }]                  drinkbak bij koeien en schapen (de paarden hebben de hunne al in het ontwerp)
//  shelters / silos / barns / ricks / pumps: [{ x, y, ang, s }]  schuilhut, silo, kapschuur, hooiberg, windpomp
//  poles: [[x, y]], wires: [[x0, y0, x1, y1]]  laagspanningslijn langs een strook
//  goats: [{ x, y, ang, th, phase, rect }]   th: de rustdrempel (ligt als restFraction(uur) groter is), rect: de wei waarin hij loopt
//  lying: [{ kind, x, y, ang, size, th, herd }]  liggende koeien, schapen en paarden bij een kudde (komen bij naarmate het warmer wordt)
//  birds: [{ kind: 'goose'|'lapwing'|'heron', x, y, n, seed, plot }]  vogels op de grond (de tekenlaag laat ze opvliegen als je dichtbij komt)
//  excl: [[x, y, r]]                         plekken waar geen gewas groeit (erf, hooiberg)
export function fieldDesign(d, streek, blocked = null) {
  if (!d || !d.plots || !d.plots.length) return null;
  const st = streek || landStreek(d.plots[0].cx, d.plots[0].cy), P = profileOf(st);
  const ok = (x, y, m = 3) => !blocked || !blocked(x, y, m);
  const out = { id: d.id, streek: st, ditches: [], fences: [], troughs: [], shelters: [], poles: [], wires: [], silos: [], barns: [], ricks: [], pumps: [], goats: [], lying: [], birds: [], excl: [] };
  const a = d.a;
  // sloten en palen in de strook tussen twee buurkavels (ze hebben een overlap in de lengte)
  const lanes = [];
  for (let i = 0; i < d.plots.length; i++) for (let j = i + 1; j < d.plots.length; j++) {
    const q1 = d.plots[i], q2 = d.plots[j];
    if (q2.k !== q1.k + 1) continue;
    const gap = q2.v0 - q1.v1, u0 = Math.max(q1.u0, q2.u0), u1 = Math.min(q1.u1, q2.u1);
    if (gap < 2.5 || gap > 6 || u1 - u0 < 20) continue;
    lanes.push({ k: q1.k, v: (q1.v1 + q2.v0) / 2, u0, u1, gap, lane: `${d.id}|l${q1.k}` });
  }
  const dKeys = new Set();
  for (const L of lanes) {
    if (dKeys.has(L.lane + '|' + Math.round(L.u0))) continue;
    dKeys.add(L.lane + '|' + Math.round(L.u0));
    if (!chance('dit|' + L.lane, P.ditch)) continue;
    const [x, y] = toWorld(a, (L.u0 + L.u1) / 2, L.v);
    // een sloot loopt niet door een weg of huis: beide uiteinden en het midden moeten vrij zijn
    const ends = [L.u0 + 2, (L.u0 + L.u1) / 2, L.u1 - 2].map((u) => toWorld(a, u, L.v));
    if (!ends.every(([ex, ey]) => ok(ex, ey, 2.5))) continue;
    out.ditches.push({ x: r2(x), y: r2(y), len: r2(L.u1 - L.u0 - 2), ang: r2(a), v: r2(L.v), u0: r2(L.u0), u1: r2(L.u1), w: DITCH_W });
  }
  // de elektriciteitslijn: een strook per perceel, palen op de rand van de strook (de sloot ligt in het midden)
  if (lanes.length && chance('pol|' + d.id, P.poles)) {
    const L = lanes[hash32('polL|' + d.id) % lanes.length];
    const vp = L.v + (L.gap > 3.4 ? 1.2 : 1.05);
    const n = clamp(Math.floor((L.u1 - L.u0 - 6) / POLE_GAP) + 1, 2, MAX_POLES), step = n > 1 ? (L.u1 - L.u0 - 6) / (n - 1) : 0;
    let prev = null;
    for (let i = 0; i < n; i++) {
      const [x, y] = toWorld(a, L.u0 + 3 + i * step, vp);
      if (!ok(x, y, 2)) { prev = null; continue; }
      out.poles.push([r2(x), r2(y)]);
      if (prev) out.wires.push([prev[0], prev[1], r2(x), r2(y)]);
      prev = [r2(x), r2(y)];
    }
  }
  // silo en kapschuur bij een grote akker: in de hoek van het grootste gewaskavel; daar groeit geen gewas
  if (d.kind === 'a' && d.ha >= 8) {
    const q = d.plots.filter((p) => p.role === 'crop' || p.role === 'fallow').sort((m, n) => n.len * n.wid - m.len * m.wid)[0];
    if (q && q.wid >= 22 && q.len >= 40) {
      const barn = chance('barn|' + d.id, P.barn), silo = chance('silo|' + d.id, P.silo);
      const [bx, by] = toWorld(a, q.u0 + 11, q.v0 + 8), [sx, sy] = toWorld(a, q.u0 + 21, q.v0 + 8);
      if (barn && ok(bx, by, 4)) { out.barns.push({ x: r2(bx), y: r2(by), ang: r2(a), s: 1, plot: q.key }); out.excl.push([r2(bx), r2(by), 11]); }
      if (silo && ok(sx, sy, 4)) { out.silos.push({ x: r2(sx), y: r2(sy), ang: r2(a), s: 1, plot: q.key }); out.excl.push([r2(sx), r2(sy), 5.5]); }
    }
  }
  // hooiberg (roedenberg) naast een hooikavel
  const hay = d.plots.filter((q) => q.role === 'hay' && q.wid >= 16 && q.len >= 40);
  if (hay.length && chance('rik|' + d.id, P.rick)) {
    const q = hay[hash32('rikq|' + d.id) % hay.length], [x, y] = toWorld(a, q.u1 - 9, q.v0 + q.wid * 0.15 + 3);
    if (ok(x, y, 3)) { out.ricks.push({ x: r2(x), y: r2(y), ang: r2(a), s: 1, plot: q.key }); out.excl.push([r2(x), r2(y), 4.5]); }
  }
  // weides: hekken, drinkbakken, schuilhut, windpomp, liggende dieren, vogels
  const byKey = new Map(d.plots.map((q) => [q.key, q]));
  let pumped = false;
  for (const h of d.herds) {
    const q = byKey.get(h.plot);
    if (!q) continue;
    const f = fenceOf(a, q);
    if (f && h.kind !== 'fowl') out.fences.push({ plot: q.key, posts: f.posts.map(([x, y]) => [r2(x), r2(y)]), rails: f.rails.map((r) => r.map(r2)) });
    const hw = Math.max(1, (h.rect[2] - h.rect[0]) / 2);
    if (!h.trough && h.kind !== 'fowl' && chance('trg|' + q.key, P.trough)) {
      const R = rngOf(hash32('trgp|' + q.key)), ang = R() * Math.PI * 2;
      out.troughs.push({ x: r2(h.x + Math.cos(ang) * hw * 0.62), y: r2(h.y + Math.sin(ang) * hw * 0.62), ang: r2(ang) });
    }
    if (['cow', 'cowred', 'sheep', 'horse', 'pony'].includes(h.kind) && q.len * q.wid >= 2200 && chance('shl|' + q.key, P.shelter)) {
      const east = hash32('shls|' + q.key) % 2 === 0, [x, y] = toWorld(a, east ? q.u1 - 4.5 : q.u0 + 4.5, (q.v0 + q.v1) / 2);
      if (ok(x, y, 3)) out.shelters.push({ x: r2(x), y: r2(y), ang: r2(a + (east ? Math.PI : 0)), s: 1, plot: q.key });
    }
    if (!pumped && q.len * q.wid >= 3000 && chance('pmp|' + q.key, P.pump)) {
      const [x, y] = toWorld(a, q.u0 + 3.5, q.v1 - 3);
      if (ok(x, y, 3)) { pumped = true; out.pumps.push({ x: r2(x), y: r2(y), ang: r2(a), s: 1, plot: q.key }); }
    }
    // liggende dieren: een deel van de kudde (hoogstens 4) ligt in het gras; ze komen er bij als het warmer wordt (drempel th)
    const kind = h.kind === 'cow' || h.kind === 'cowred' ? 'cow' : h.kind === 'sheep' ? 'sheep' : h.kind === 'horse' || h.kind === 'pony' ? 'horse' : null;
    if (kind) {
      const R = rngOf((h.seed ^ 0x51a5) >>> 0), n = clamp(Math.round(h.n * 0.45), 1, 4);
      for (let i = 0; i < n; i++) {
        const x = h.x + (R() - 0.5) * hw * 1.7, y = h.y + (R() - 0.5) * hw * 1.7;
        out.lying.push({ kind, x: r2(x), y: r2(y), ang: r2(R() * Math.PI * 2), size: kind === 'horse' ? (h.kind === 'pony' ? 0.72 : 1) : 1, th: r2(0.18 + (i + R() * 0.6) * (0.55 / n)), herd: h.plot, tint: r2(0.85 + R() * 0.15) });
      }
    }
  }
  // geiten: een weide zonder kudde of een stuk ruw gras, vooral kleine perceeltjes (zand, Westerkwartier, Hondsrug)
  if (d.kind === 'w') {
    const herded = new Set(d.herds.map((h) => h.plot));
    const cand = d.plots.filter((q) => (q.role === 'graze' && !herded.has(q.key)) || q.role === 'rough').filter((q) => q.len >= 18 && q.wid >= 14);
    const q = cand.length ? cand[hash32('gtq|' + d.id) % cand.length] : null;
    const pG = Math.min(0.85, P.goat * (d.ha <= 5 ? 4 : 1.5));
    if (q && chance('gt|' + d.id, pG)) {
      const R = rngOf(hash32('gtn|' + q.key)), n = 3 + Math.floor(R() * (MAX_GOATS - 2)), hw = Math.max(4, Math.min(q.len, q.wid) * 0.3);
      const rect = [q.cx - hw, q.cy - hw, q.cx + hw, q.cy + hw];
      for (let i = 0; i < n; i++) out.goats.push({ x: r2(q.cx + (R() - 0.5) * hw * 1.6), y: r2(q.cy + (R() - 0.5) * hw * 1.6), ang: r2(R() * Math.PI * 2), th: r2(0.2 + R() * 0.55), phase: r2(R() * 6.28), size: r2(i >= n - 1 && n > 4 && R() < 0.6 ? 0.55 : 0.9 + R() * 0.2), rect: rect.map(r2), plot: q.key });
      const f = fenceOf(a, q);
      if (f) out.fences.push({ plot: q.key, posts: f.posts.map(([x, y]) => [r2(x), r2(y)]), rails: f.rails.map((r) => r.map(r2)) });
    }
  }
  // vogels op de grond: ganzen in een weide, kieviten op een akker of ruw land, een reiger bij een sloot
  for (const q of d.plots) {
    const R = rngOf(hash32('brd|' + q.key));
    if ((q.role === 'graze' || q.role === 'hay') && q.len * q.wid >= 2500 && chance('gs|' + q.key, P.goose * 0.55)) out.birds.push({ kind: 'goose', x: r2(q.cx + (R() - 0.5) * q.len * 0.5), y: r2(q.cy + (R() - 0.5) * q.wid * 0.3), n: 3 + Math.floor(R() * 4), seed: Math.floor(R() * 1e9), plot: q.key });
    else if ((q.role === 'crop' || q.role === 'fallow' || q.role === 'rough') && q.len * q.wid >= 2500 && chance('kv|' + q.key, P.lapwing * 0.5)) out.birds.push({ kind: 'lapwing', x: r2(q.cx + (R() - 0.5) * q.len * 0.5), y: r2(q.cy + (R() - 0.5) * q.wid * 0.3), n: 3 + Math.floor(R() * 5), seed: Math.floor(R() * 1e9), plot: q.key });
  }
  for (const dt of out.ditches) if (chance('hr|' + d.id + '|' + Math.round(dt.u0), P.heron * 0.6)) { out.birds.push({ kind: 'heron', x: dt.x, y: dt.y, n: 1, seed: hash32('hrs|' + d.id), plot: null }); break; }
  return out;
}

// ---- vogels in de lucht (ganzen in een V, deterministisch uit de speltijd) ----
// Een speluur is 60 echte seconden (DAY_LENGTH_S / 24), dus bij een vliegsnelheid van 14 m/s trekt een V in een speluur 840 m. Alleen 's ochtends en aan
// het eind van de middag, een celraster van 1200 m. -> [{ key, x, y, z, ang, n, phase }]
export const SKY_CELL = 1200, SKY_SPEED = 14, SKY_SPAN = 2600, SKY_HOURS = 2.2;
export function skyFlocks(view, tH, { streekOf = landStreek, radius = 1100 } = {}) {
  const hr = ((tH % 24) + 24) % 24;
  const win = hr >= 6.3 && hr <= 10 ? 0 : hr >= 16.5 && hr <= 21 ? 1 : -1;
  if (win < 0) return [];
  const day = Math.floor(tH / 24), out = [];
  const c0x = Math.floor((view.x - radius) / SKY_CELL), c1x = Math.floor((view.x + radius) / SKY_CELL), c0y = Math.floor((view.y - radius) / SKY_CELL), c1y = Math.floor((view.y + radius) / SKY_CELL);
  for (let cx = c0x; cx <= c1x; cx++) for (let cy = c0y; cy <= c1y; cy++) {
    const key = `sky|${cx}|${cy}|${day}|${win}`, h = hash32(key), mx = (cx + 0.5) * SKY_CELL, my = (cy + 0.5) * SKY_CELL;
    const P = profileOf(streekOf(mx, my));
    if ((h % 1000) / 1000 >= 0.12 + P.goose * 0.45) continue;
    const R = rngOf(h), ang = R() * Math.PI * 2, off = R() * SKY_HOURS, n = 5 + Math.floor(R() * 5);
    const s = (((tH + off) % SKY_HOURS) / SKY_HOURS - 0.5) * SKY_SPAN;
    const lat = (R() - 0.5) * SKY_CELL * 0.8;
    out.push({ key, x: mx + Math.cos(ang) * s - Math.sin(ang) * lat, y: my + Math.sin(ang) * s + Math.cos(ang) * lat, z: 38 + R() * 30, ang, n, phase: R() * 6.28 });
  }
  return out;
}
// De plekken van de vogels in een V achter de leider: [{ dx (achter), dy (opzij) }] in de vliegrichting.
export function vFormation(n) {
  const out = [{ dx: 0, dy: 0 }];
  for (let i = 1; i < n; i++) { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; out.push({ dx: -row * 3.2, dy: side * row * 2.6 }); }
  return out;
}

// Meeuwen achter een werkende boer: een kring om de trekker (uit de speltijd). -> [{ x, y, z, ang }] voor een trekker op (cx, cy) die ploegt of oogst.
export function gullsAround(cx, cy, tH, n = 5, key = '') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const h = hash32(`gull|${key}|${i}`), r = 5 + (h % 700) / 100, w = (0.35 + ((h >>> 8) % 100) / 400) * (i % 2 ? 1 : -1);
    const t = tH * 60 * w + i * 1.9;
    out.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r, z: 2.5 + ((h >>> 4) % 40) / 10, ang: t + (w > 0 ? Math.PI / 2 : -Math.PI / 2) });
  }
  return out;
}

// Geiten lopen rond binnen hun wei, als functie van de speltijd (zelfde plek bij elke speler): -> { x, y, ang, moving }.
export function goatAt(g, tH) {
  const [x0, y0, x1, y1] = g.rect, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const t = tH * 60, sx = Math.sin(t * 0.021 + g.phase), sy = Math.cos(t * 0.017 + g.phase * 1.7);
  const x = clamp(g.x + sx * hw * 0.35, cx - hw, cx + hw), y = clamp(g.y + sy * hh * 0.35, cy - hh, cy + hh);
  const vx = 0.021 * Math.cos(t * 0.021 + g.phase) * hw * 0.35, vy = -0.017 * Math.sin(t * 0.017 + g.phase * 1.7) * hh * 0.35;
  return { x, y, ang: Math.atan2(vy, vx), moving: Math.hypot(vx, vy) > 0.05 };
}

// Samenvatting van een veld voor tellingen en audits.
export const fieldCounts = (f) => (f ? { ditches: f.ditches.length, fenceParcels: f.fences.length, fencePosts: f.fences.reduce((n, x) => n + x.posts.length, 0), troughs: f.troughs.length, shelters: f.shelters.length, poles: f.poles.length, silos: f.silos.length, barns: f.barns.length, ricks: f.ricks.length, pumps: f.pumps.length, goats: f.goats.length, lying: f.lying.length, birds: f.birds.reduce((n, b) => n + b.n, 0) } : null);
