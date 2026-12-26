// Landelijkheid op percelen die je niet bezit (29-11, weiland-leven): grote lege percelen worden opgeknipt in kavels (stroken met een smalle
// grasberm ertussen), elk kavel krijgt een rol (gewas, hooiland, weide met vee, ruw gras) en het werk van de boer loopt mee met de speldagen.
// Alles is een pure functie van (perceel-id, omtrek, speltijd): geen opslag, geen netwerk, geen Math.random, geen klok. Host en gast zien dus
// hetzelfde zonder één bericht (Samen spelen). Gekochte percelen krijgen nooit decor (isOwned); de tekenlaag staat in parcelambience3d.js.
//
// Raakvlakken: de gewassen en groeistadia komen uit boerderij.js (GEWASSEN) en farmstatus.js (stadiumVan), zodat een gewas hier er hetzelfde uitziet
// als op je eigen akker. Geen sloten, hekken of nieuwe randen: een kavel-knip is alleen een kleurverschil en een grasstrook (PERCEELRANDEN-21-11).

import { GEWASSEN } from './boerderij.js';
import { stadiumVan } from './farmstatus.js';
import { streekAt } from './regioleven.js';
import { ruralAreaAt, cropSetOf } from './ruralarea.js';

export const MIN_HA = 2;               // vanaf deze grootte krijgt een perceel een ontwerp
export const INSET_M = 8;              // de omtrek (bezit-vormen.json) is op ca. 8 m nauwkeurig: kavels blijven zo ver van de rand
export const LANE_M = 3;               // de grasstrook tussen twee kavels (de natuurlijke knip)
export const MAX_PLOTS = 16;           // per perceel
export const MIN_PLOT_M = 14;          // kleinere kavels vervallen
export const MAX_PLOT_LEN = 220;       // langere stukken worden gedeeld
export const MAX_HERD = 14;            // dieren per weide
export const WORK_FROM = 7.5, WORK_TO = 18.5;   // de boer werkt overdag (wereldklok in uren)
export const CROPS = ['aardappelen', 'bieten', 'graan', 'uien'];   // de akkergewassen van de boerderij die hier groeien (rotatie) waar de streek er geen eigen heeft (ruralarea.js)
// Het uiterlijk van alle gewassen op het decor: die van de boerderij plus koolzaad en mais (alleen als beeld, niet in de markt; zomers: peulen en kolven, geen bloei).
export const LOOK = { ...GEWASSEN, koolzaad: { naam: 'Koolzaad', jong: 0x6aa043, rijp: 0xb4a548, vorm: 'raap', soort: 'akker' }, mais: { naam: 'Mais', jong: 0x5fb04a, rijp: 0xa8b04a, vorm: 'mais', soort: 'akker' } };
export const CYCLE_DAYS = [7, 8, 9, 10];
export const STAND_SHARE = 0.45;       // zoveel van de akkerkavels staat vol in het gewas, los van het werkrondje (eigenaar 26-12: 'velden vol')
export const STAND_CROPS = ['mais', 'graan'];   // hoog gewas voor die kavels waar het perceel geen eigen akkergewas heeft

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 16;
  return h >>> 0;
}
export function rngOf(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- meetkunde ----
function insidePoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  }
  return c;
}
function edgeDist2(x, y, P) {
  let best = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], ay = P[j][1], dx = P[i][0] - ax, dy = P[i][1] - ay, L2 = dx * dx + dy * dy || 1e-9;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
    const ex = x - ax - dx * t, ey = y - ay - dy * t;
    const d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  return best;
}
export const insideInset = (x, y, P, inset) => insidePoly(x, y, P) && edgeDist2(x, y, P) >= inset * inset;

// De richting van het kleinste omhullende rechthoekje over de randen van de omtrek (de lengteas van het perceel), in radialen 0..pi.
export function mainAxis(P) {
  let best = 0, bestA = Infinity;
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(P[(i + 1) % n][1] - P[i][1], P[(i + 1) % n][0] - P[i][0]);
    const c = Math.cos(a), s = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of P) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const ar = (u1 - u0) * (v1 - v0);
    if (ar < bestA - 1e-6) { bestA = ar; best = a; }
  }
  return ((best % Math.PI) + Math.PI) % Math.PI;
}

export const toWorld = (a, u, v) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];

// ---- het vee per streek en perceelvorm (weiland-dieren, 29-11) ----
// Gewichten per soort: 'cow', 'cowred', 'sheep', 'horse' (met veulens, soms een dekentje), 'pony', 'donkey', 'alpaca' (zeldzaam). herdChance: hoeveel
// graasplekken een kudde krijgen. Streken zijn de ids uit regioleven.js; elders (of een stadsrand) geldt `default`.
export const FAUNA = {
  hogeland: { cow: 0.34, cowred: 0.08, sheep: 0.5, horse: 0.05, pony: 0.02, donkey: 0.01, herdChance: 1 },
  hunsingo: { cow: 0.36, cowred: 0.08, sheep: 0.44, horse: 0.08, pony: 0.03, donkey: 0.01, herdChance: 1 },
  lauwerskust: { sheep: 0.66, cow: 0.2, horse: 0.06, pony: 0.06, donkey: 0.02, herdChance: 1 },
  westerkwartier: { horse: 0.34, pony: 0.14, cow: 0.3, cowred: 0.08, sheep: 0.08, donkey: 0.03, alpaca: 0.03, herdChance: 1 },
  veenkolonien: { cow: 0.4, sheep: 0.3, horse: 0.2, pony: 0.1, herdChance: 0.55 },
  oldambt: { cow: 0.4, cowred: 0.1, sheep: 0.3, horse: 0.14, pony: 0.05, donkey: 0.01, herdChance: 0.9 },
  eemsdelta: { sheep: 0.45, cow: 0.35, horse: 0.1, pony: 0.05, donkey: 0.05, herdChance: 1 },
  westerwolde: { cow: 0.4, cowred: 0.05, horse: 0.24, pony: 0.1, sheep: 0.14, alpaca: 0.04, donkey: 0.03, herdChance: 0.9 },
  default: { cow: 0.4, cowred: 0.1, sheep: 0.3, horse: 0.14, pony: 0.05, donkey: 0.01, herdChance: 1 },
};
const KIND_ORDER = ['cow', 'cowred', 'sheep', 'horse', 'pony', 'donkey', 'alpaca'];
export const streekIdOf = (x, y) => { const s = Number.isFinite(x) && Number.isFinite(y) ? streekAt(x, y) : null; return s ? s.id : null; };

// Gewichten voor een graasplek: kleine weides (tot ca. 4 ha) krijgen paarden, grote bijna niet; een lange smalle strook (dijk) krijgt schapen.
export function herdWeights(streek, { ha, len, wid }) {
  const w = { ...(FAUNA[streek] || FAUNA.default) };
  delete w.herdChance;
  const small = ha <= 4, big = ha > 8, dike = wid <= 36 && len >= wid * 4;
  for (const k of ['horse', 'pony', 'donkey', 'alpaca']) if (w[k]) w[k] *= small ? 3 : big ? 0.2 : 1;
  if (dike) for (const k of KIND_ORDER) if (w[k]) w[k] *= k === 'sheep' ? 6 : 0.1;
  return w;
}
export function pickHerdKind(w, roll) {
  let tot = 0;
  for (const k of KIND_ORDER) tot += w[k] || 0;
  let t = clamp(roll, 0, 0.999999) * tot;
  for (const k of KIND_ORDER) { t -= w[k] || 0; if (t < 0 && (w[k] || 0) > 0) return k; }
  return 'cow';
}

// Melktijd (G44, #1499, besluit eigenaar 11-12: koeien lopen naar de stal): 's ochtends en aan het eind van de middag trekt de kudde
// koeien naar het hek van de wei, de kant van het erf (0..1: hoe sterk). Puur, uit het uur van de klok; geen nieuwe modellen.
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function milkingPull(hour) {
  const h = ((Number(hour) || 0) % 24 + 24) % 24;
  const morning = smoothstep(5, 5.75, h) * (1 - smoothstep(7, 7.75, h));
  const evening = smoothstep(16.5, 17.25, h) * (1 - smoothstep(18.5, 19.25, h));
  return Math.max(morning, evening);
}
// Het hek: een vaste hoek van de graasrechthoek (uit het zaad van de kudde), iets binnen de rand.
export function herdGate(h) {
  const r = h.rect, c = (h.seed >>> 3) & 3, m = 1.5;
  return [c & 1 ? r[2] - m : r[0] + m, c & 2 ? r[3] - m : r[1] + m];
}

// De dieren van een kudde, een pure functie van de kudde (soort, zaad, oppervlak): [{ kind, variant, size, mother (index of null), ox, oy (-0.5..0.5) }].
// Koe: kalfjes bij de koeien; schaap: lammeren; paard: 2 tot 6 (een kleine kudde, soms een veulen en soms een dekentje); pony en ezel; alpaca; fowl: kippen en ganzen.
export function herdMembers(h) {
  const R = rngOf(h.seed >>> 0), out = [];
  const add = (kind, variant, size, mother = null) => out.push({ kind, variant, size, mother, ox: R() - 0.5, oy: R() - 0.5 });
  const area = h.area || 1000;
  if (h.kind === 'cow' || h.kind === 'cowred') {
    const A = clamp(Math.round(area / 700), 3, 10), kind = 'cow', variant = h.kind === 'cowred' ? 'red' : null;
    for (let i = 0; i < A; i++) add(kind, variant, 1);
    const calves = A >= 5 && R() < 0.6 ? 1 + Math.floor(R() * 2) : 0;
    for (let i = 0; i < calves; i++) add(kind, variant, 0.5, Math.floor(R() * A));
  } else if (h.kind === 'sheep') {
    const A = clamp(Math.round(area / 450), 4, 10);
    for (let i = 0; i < A; i++) add('sheep', null, 1);
    const lambs = R() < 0.65 ? Math.max(1, Math.floor(A * (0.3 + R() * 0.2))) : 0;
    for (let i = 0; i < lambs; i++) add('sheep', null, 0.55, Math.floor(R() * A));
  } else if (h.kind === 'horse') {
    const A = clamp(2 + Math.floor(R() * 5), 2, clamp(Math.round(area / 900), 2, 6));
    const base = Math.floor(R() * 4), cover = R() < 0.4 ? 1 + Math.floor(R() * 2) : 0;
    const coats = [];
    for (let i = 0; i < A; i++) coats.push(R() < 0.65 ? base : Math.floor(R() * 4));
    for (let i = 0; i < cover && i < A; i++) coats[i] = 6 + Math.floor(R() * 2);   // dekentje
    for (let i = 0; i < A; i++) add('horse', coats[i], 1);
    if (R() < 0.5) { const m = Math.floor(R() * A), c = coats[m]; add('horse', c === 6 ? 0 : c === 7 ? 2 : c, 0.55, m); }   // veulen bij een merrie
  } else if (h.kind === 'pony') {
    const A = 2 + Math.floor(R() * 3), looks = [5, 0, 1, 3, 5];
    for (let i = 0; i < A; i++) add('horse', looks[Math.floor(R() * looks.length)], 0.7);
    if (R() < 0.35) add('horse', 5, 0.42, Math.floor(R() * A));
  } else if (h.kind === 'donkey') {
    add('horse', 4, 0.74); add('horse', 4, 0.74);
    if (R() < 0.5) add('horse', 4, 0.45, Math.floor(R() * 2));
  } else if (h.kind === 'alpaca') {
    const A = 2 + Math.floor(R() * 3);
    for (let i = 0; i < A; i++) add('alpaca', null, 1);
  } else if (h.kind === 'fowl') {
    const hens = 4 + Math.floor(R() * 4), geese = R() < 0.5 ? 2 + Math.floor(R() * 2) : 0;
    for (let i = 0; i < hens; i++) add('chicken', Math.floor(R() * 8), 1);
    for (let i = 0; i < geese; i++) add('goose', null, 1);
  }
  return out.slice(0, MAX_HERD);
}

// ---- het echte gewas (BRP) ----
// p.crop komt uit de perceelindex (parcelindex.js, gebouwd door scripts/world/bezit_index.mjs uit de BRP Gewaspercelen): het gewas dat er dit
// jaar echt staat. Een akkergewas staat dan op elk gewaskavel van het perceel (elke cyclus hetzelfde), gras maakt er een weide van (hooi, vee),
// fruit een boomgaard. 'overig' (bollen, groenten, natuur) of geen BRP: de rotatie van de streek en de OSM-soort, zoals voorheen.
export const realCropOf = (p) => (p && typeof p.crop === 'string' && p.crop !== 'overig' && LOOK[p.crop] ? p.crop : null);
export function landKindOf(p) {
  const real = realCropOf(p);
  if (!real) return p.kind;
  const soort = LOOK[real].soort;
  return soort === 'weiland' ? 'w' : soort === 'boomgaard' ? 'b' : 'a';
}

// ---- het ontwerp van een perceel ----
// p: { id, kind: 'w'|'a'|'b', ha, x, y }; poly: de omtrek in wereldmeters of null (dan is er nog geen ontwerp). Geeft null voor een klein perceel of
// een omtrek die te smal is; anders { id, kind, a (draaiing), plots: [...], herds, shrubs }.
// Een kavel: { key, i (volgnummer), u0, u1, v0, v1 (in het gedraaide stelsel), role: 'crop'|'hay'|'graze'|'rough'|'fallow', cx, cy (midden), len, wid, cycle (dagen), off (dagen), crop0 }
export function designParcel(p, poly) {
  return designWith(p, poly, INSET_M, MIN_PLOT_M) || designWith(p, poly, INSET_M / 2, MIN_PLOT_M / 2) || designWith(p, poly, 2.5, 6);   // een smal of scheef perceel: kleinere rand en kavels
}
function designWith(p, poly, INSET, MIN_PLOT) {
  if (!p || !(p.ha >= MIN_HA) || !Array.isArray(poly) || poly.length < 3) return null;
  const a = mainAxis(poly), c = Math.cos(a), s = Math.sin(a);
  let U0 = Infinity, U1 = -Infinity, V0 = Infinity, V1 = -Infinity;
  for (const q of poly) { const u = q[0] * c + q[1] * s, v = -q[0] * s + q[1] * c; if (u < U0) U0 = u; if (u > U1) U1 = u; if (v < V0) V0 = v; if (v > V1) V1 = v; }
  V0 += INSET; V1 -= INSET;
  if (V1 - V0 < MIN_PLOT) return null;
  const R = rngOf(hash32('amb|' + p.id));
  const hasRow = R() < 0.22;                                   // een struikenrij in een van de grasstroken
  const baseW = (28 + R() * 26) * clamp(Math.sqrt(p.ha / 6), 1, 1.8);
  const nStr = clamp(Math.round((V1 - V0) / baseW), 1, 12);
  const sw = (V1 - V0) / nStr;
  const lane = hasRow ? LANE_M + 1 : LANE_M;
  const step = Math.max(3, (U1 - U0) / 140);
  const raw = [];
  for (let k = 0; k < nStr; k++) {
    const v0 = V0 + k * sw + lane / 2, v1 = V0 + (k + 1) * sw - lane / 2;
    if (v1 - v0 < MIN_PLOT) continue;
    const vm = (v0 + v1) / 2;
    let runA = null;
    const flush = (uEnd) => {
      if (runA !== null && uEnd - runA >= MIN_PLOT) {
        const parts = Math.ceil((uEnd - runA) / MAX_PLOT_LEN), w = (uEnd - runA) / parts;
        for (let q = 0; q < parts; q++) raw.push({ k, u0: runA + q * w + (q ? lane / 2 : 0), u1: runA + (q + 1) * w - (q < parts - 1 ? lane / 2 : 0), v0, v1 });
      }
      runA = null;
    };
    for (let u = U0; u <= U1 + step; u += step) {
      const ok = [[u, v0], [u, vm], [u, v1]].every(([uu, vv]) => { const [x, y] = toWorld(a, uu, vv); return insideInset(x, y, poly, INSET); });
      if (ok) { if (runA === null) runA = u; } else flush(u - step);
    }
    flush(Math.min(U1, U1));
  }
  raw.sort((m, n) => (n.u1 - n.u0) * (n.v1 - n.v0) - (m.u1 - m.u0) * (m.v1 - m.v0) || m.k - n.k || m.u0 - n.u0);
  const kept = raw.slice(0, MAX_PLOTS).sort((m, n) => m.k - n.k || m.u0 - n.u0);
  if (!kept.length) return null;
  const real = realCropOf(p);
  const kind = landKindOf(p);
  const crops = real && LOOK[real].soort === 'akker' ? [real] : cropSetOf(ruralAreaAt(p.x, p.y));   // het echte gewas, anders die van de streek (ruralarea.js)
  const plots = kept.map((r, i) => {
    const Rp = rngOf(hash32(`amb|${p.id}|${i}`));
    const roll = Rp();
    const role = kind === 'w' ? (roll < 0.28 ? 'hay' : roll < 0.86 ? 'graze' : 'rough')
      : kind === 'b' ? (roll < 0.6 ? 'hay' : 'rough')
      : (roll < 0.78 ? 'crop' : roll < 0.9 ? 'hay' : 'fallow');
    const [cx, cy] = toWorld(a, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2);
    return { key: `${p.id}#${i}`, i, k: r.k, u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1, role, cx, cy, len: r.u1 - r.u0, wid: r.v1 - r.v0, cycle: CYCLE_DAYS[Math.floor(Rp() * CYCLE_DAYS.length)], off: Math.floor(Rp() * 40), crop0: Math.floor(Rp() * CROPS.length), tint: Rp(), crops };
  }).map((q, i, alle) => {
    // het eerste akkerkavel houdt het werkrondje van de boer; van de andere staat een deel gewoon vol
    if (q.role !== 'crop' || alle.findIndex((o) => o.role === 'crop') === i) return q;
    const h = hash32('stand|' + q.key);
    if ((h % 100) / 100 >= STAND_SHARE) return q;
    return { ...q, role: 'stand', stand: real && LOOK[real].soort === 'akker' ? real : STAND_CROPS[(h >>> 8) % STAND_CROPS.length] };
  });
  // een weide met vee heeft altijd minstens een graasplek (een perceel van weiland zonder dieren is precies wat we willen vullen)
  if (kind === 'w' && !plots.some((q) => q.role === 'graze')) plots[Math.floor(R() * plots.length)].role = 'graze';
  if (kind === 'a' && !plots.some((q) => q.role === 'crop')) plots[0].role = 'crop';
  const herds = [];
  const streek = streekIdOf(p.x, p.y);
  for (const q of plots) {
    if (q.role !== 'graze' || herds.length >= 3) continue;
    const Rh = rngOf(hash32(`herd|${q.key}`)), r = Rh();
    if (Rh() >= (FAUNA[streek] || FAUNA.default).herdChance) continue;   // de Veenkoloniën: weinig vee, dus niet elke graasplek heeft een kudde
    let herd = pickHerdKind(herdWeights(streek, { ha: p.ha, len: q.len, wid: q.wid }), r);
    if (kind === 'w' && p.ha <= 3 && Rh() < 0.12) herd = 'fowl';   // een kleine weide bij een erf: kippen en ganzen
    const seed = Math.floor(Rh() * 1e9);
    // de rechthoek (wereldassen) waarbinnen de dieren grazen: het ingeschreven vierkant van het gedraaide kavel (kippen blijven dicht bij elkaar)
    const hw = herd === 'fowl' ? Math.min(6, Math.max(4, Math.min(q.len, q.wid) * 0.2)) : Math.max(4, Math.min(q.len, q.wid) * 0.38);
    const h = { plot: q.key, kind: herd, n: 0, x: q.cx, y: q.cy, rect: [q.cx - hw, q.cy - hw, q.cx + hw, q.cy + hw], seed, area: q.len * q.wid, streek };
    h.n = herdMembers(h).length;
    if (herd === 'horse' || herd === 'pony' || herd === 'donkey') { const Rt = rngOf(seed ^ 0x7a), ang = Rt() * Math.PI * 2; h.trough = [q.cx + Math.cos(ang) * hw * 0.55, q.cy + Math.sin(ang) * hw * 0.55, ang]; }   // een waterbak waar ze af en toe gaan drinken
    herds.push(h);
  }
  const shrubs = [];
  if (hasRow) {
    // de rij staat in de grasstrook onder het eerste kavel (v0 - lane/2) en loopt over de breedte van dat kavel: struiken van 1 m hoog, geen botsing
    const q = plots[Math.floor(plots.length / 2)];
    const vr = q.v0 - lane / 2;
    for (let u = q.u0; u <= q.u1; u += 3.2) { const [x, y] = toWorld(a, u, vr); if (insideInset(x, y, poly, INSET * 0.6)) shrubs.push([x, y, 0.8 + 0.5 * ((hash32(`${p.id}|s|${Math.round(u)}`) % 100) / 100)]); }
  }
  return { id: p.id, kind: p.kind, ha: p.ha, a, plots, herds, shrubs, ...(real ? { crop: real } : {}) };
}

// Heeft dit ontwerp iets te zien? (elk perceel > 2 ha met een bruikbare omtrek moet dat hebben)
export const designNotEmpty = (d) => !!d && d.plots.length > 0;

// ---- de tijd ----
// Speltijd in uren: de kalenderdag (world.calendar.day, 1..) en de wereldklok (world.clock, 0..24). Dezelfde bron als de zon; de gast krijgt hem van de gastheer.
export const worldHours = (day, clock) => (Math.max(1, Math.floor(Number(day) || 1)) - 1) * 24 + clamp(Number(clock) || 0, 0, 24);

const SOIL = 0x6b4a2e, PLOUGHED = 0x5a3d25, SOWN = 0x5e4630, STUBBLE = 0xc9b062, CUT = 0x93b95a, WINDROW = 0xb4c068, GRASS = 0x6fae4a, ROUGH = 0x7f9a4a;
const mix = (c0, c1, t) => {
  const f = clamp(t, 0, 1), r = ((c0 >> 16) & 255) * (1 - f) + ((c1 >> 16) & 255) * f, g = ((c0 >> 8) & 255) * (1 - f) + ((c1 >> 8) & 255) * f, b = (c0 & 255) * (1 - f) + (c1 & 255) * f;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
};
const cropAt = (q, cycleNo) => { const set = q.crops || CROPS; return set[(((q.crop0 + cycleNo) % set.length) + set.length) % set.length]; };
const plantLook = (crop, growth) => ({ crop, stadium: stadiumVan(growth), growth });
const groundUnder = (crop, growth) => mix(SOWN, LOOK[crop].rijp, 0.15 + 0.5 * clamp(growth, 0, 1));

// De staat van een kavel op speltijd tH (uren): { work: null | 'ploegen'|'zaaien'|'oogsten'|'maaien'|'hooien'|'persen', f (0..1 hoeveel van het werk gedaan is),
// done, todo: { ground (hex), plant: {crop, stadium, growth}|null, bales: bool } (het deel dat al bewerkt is en het deel dat nog moet), cycleNo, day (dag in de cyclus) }.
// Zonder werk zijn done en todo gelijk. Binnen een cyclus loopt de groei monotoon (stadium 0..3); rotatie wisselt het gewas per cyclus.
export function plotState(q, tH) {
  const N = q.cycle, td = tH / 24 + q.off;
  const cycleNo = Math.floor(td / N), d = td - cycleNo * N, k = Math.floor(d), hr = (d - k) * 24;
  const wf = clamp((hr - WORK_FROM) / (WORK_TO - WORK_FROM), 0, 1);
  const base = { work: null, f: 0, cycleNo, day: k };
  if (q.stand) { const vol = { ground: groundUnder(q.stand, 1), plant: plantLook(q.stand, 1), bales: false }; return { ...base, todo: vol, done: vol }; }
  if (q.role === 'crop') {
    const crop = cropAt(q, cycleNo), prev = cropAt(q, cycleNo - 1);
    const stub = { ground: mix(STUBBLE, LOOK[prev].rijp, 0.12), plant: null, bales: false };
    const ploughed = { ground: PLOUGHED, plant: null, bales: false };
    if (k === 0) return { ...base, work: wf > 0 && wf < 1 ? 'ploegen' : null, f: wf, todo: stub, done: ploughed, ...(wf >= 1 ? { todo: ploughed } : {}) };
    if (k === 1) { const sown = { ground: SOWN, plant: null, bales: false }; return { ...base, work: wf > 0 && wf < 1 ? 'zaaien' : null, f: wf, todo: ploughed, done: sown, ...(wf >= 1 ? { todo: sown } : {}) }; }
    const growth = clamp((d - 2) / (N - 4), 0, 1);
    const grown = { ground: groundUnder(crop, growth), plant: plantLook(crop, growth), bales: false };
    if (k >= N - 1) { const sc = { ground: mix(STUBBLE, LOOK[crop].rijp, 0.12), plant: null, bales: false }; return { ...base, todo: sc, done: sc }; }   // stoppel tot de cyclus rondt
    if (k === N - 2) {
      const ripe = { ground: groundUnder(crop, 1), plant: plantLook(crop, 1), bales: false }, cutS = { ground: mix(STUBBLE, LOOK[crop].rijp, 0.12), plant: null, bales: false };
      return { ...base, work: wf > 0 && wf < 1 ? 'oogsten' : null, f: wf, todo: wf >= 1 ? cutS : ripe, done: cutS };
    }
    return { ...base, todo: grown, done: grown };
  }
  if (q.role === 'hay') {
    const tall = { ground: mix(GRASS, 0x7fc24f, 0.5), plant: { crop: 'gras', stadium: 3, growth: 1 }, bales: false };
    const cut = { ground: CUT, plant: null, bales: false }, row = { ground: WINDROW, plant: null, bales: false }, bal = { ground: CUT, plant: null, bales: true };
    if (k === 0) return { ...base, work: wf > 0 && wf < 1 ? 'maaien' : null, f: wf, todo: wf >= 1 ? cut : tall, done: cut };
    if (k === 1) return { ...base, work: wf > 0 && wf < 1 ? 'hooien' : null, f: wf, todo: wf >= 1 ? row : cut, done: row };
    if (k === 2) return { ...base, work: wf > 0 && wf < 1 ? 'persen' : null, f: wf, todo: wf >= 1 ? bal : row, done: bal };
    const growth = clamp((d - 3) / (N - 3), 0, 1);
    const reg = { ground: mix(CUT, GRASS, growth), plant: growth > 0.4 ? { crop: 'gras', stadium: stadiumVan((growth - 0.4) / 0.6), growth, sparse: growth < 0.8 } : null, bales: k <= N - 2 };
    return { ...base, todo: reg, done: reg };
  }
  if (q.role === 'graze') { const g = { ground: mix(GRASS, 0x5fa043, q.tint * 0.6), plant: { crop: 'gras', stadium: 2, growth: 0.7, sparse: true }, bales: false }; return { ...base, todo: g, done: g }; }
  const rough = { ground: mix(ROUGH, 0xa59a4e, q.tint * 0.7), plant: { crop: 'gras', stadium: 3, growth: 1, sparse: true }, bales: false };   // ruw grasland met distel; ook braak
  return { ...base, todo: rough, done: rough };
}

// De groeifase van het gewas op een kavel (of null): handig voor tests en een label.
export const cropPhase = (q, tH) => { const s = plotState(q, tH); return s.todo.plant ? s.todo.plant : null; };

// Waar staan de balen van een hooikavel: een rij langs de lange kant (vaste plekken, uit de sleutel).
export function balePositions(q, a) {
  const n = clamp(Math.floor((q.len * q.wid) / 900), 2, 10), R = rngOf(hash32('bale|' + q.key));
  const vm = q.v0 + (0.25 + 0.5 * R()) * q.wid, u0 = q.u0 + 6 + R() * Math.max(0, q.len * 0.3), gap = Math.min(4.2, Math.max(2.2, (q.len - 12) / n));
  const out = [];
  for (let i = 0; i < n; i++) { const u = u0 + i * gap; if (u > q.u1 - 3) break; const [x, y] = toWorld(a, u, vm); out.push([x, y, a + Math.PI / 2 + (R() - 0.5) * 0.2]); }
  return out;
}

// ---- de boer (AI) ----
// De pose van de boer op een kavel dat bewerkt wordt: banen van 6 m langs de lange kant, heen en terug. f = 0..1 (state.f).
export function workerPose(q, a, f) {
  const nL = Math.max(1, Math.floor(q.wid / 6)), s = clamp(f, 0, 0.9999) * nL, i = Math.min(nL - 1, Math.floor(s)), t = s - i;
  const fwd = i % 2 === 0, u = fwd ? q.u0 + t * q.len : q.u1 - t * q.len, v = q.v0 + ((i + 0.5) * q.wid) / nL;
  const [x, y] = toWorld(a, u, v);
  return { x, y, heading: a + (fwd ? 0 : Math.PI), lane: i };
}
export const IMPLEMENT_OF = { ploegen: 'ploeg', zaaien: 'zaaimachine', oogsten: 'maaier', maaien: 'maaier', hooien: 'cultivator', persen: 'aanhanger' };
export const MAX_FARMERS = 3, FARMER_RADIUS = 800;

// Wie werkt nu? designs: de ontwerpen in de buurt (Map id -> ontwerp), playerXY, tH, isOwned(id), busy (missie, cutscene, onderhandelen): dan niemand.
// Hoogstens MAX_FARMERS, de dichtstbijzijnde binnen FARMER_RADIUS; het perceel waar de speler zelf bezig is of dat hij bezit komt er nooit in.
export function activeFarmers(designs, playerXY, tH, { isOwned = () => false, busy = false, radius = FARMER_RADIUS, max = MAX_FARMERS } = {}) {
  if (busy) return [];
  const hr = tH % 24;
  if (hr < WORK_FROM || hr > WORK_TO) return [];
  const out = [];
  for (const d of designs.values()) {
    if (isOwned(d.id)) continue;
    for (const q of d.plots) {
      const dist = Math.hypot(q.cx - playerXY.x, q.cy - playerXY.y);
      if (dist > radius) continue;
      const st = plotState(q, tH);
      if (!st.work) continue;
      out.push({ key: q.key, parcel: d.id, work: st.work, implement: IMPLEMENT_OF[st.work], dist, ...workerPose(q, d.a, st.f) });
    }
  }
  out.sort((m, n) => m.dist - n.dist || (m.key < n.key ? -1 : 1));
  return out.slice(0, max);
}

// Een geparkeerde trekker op de rand van een akker (alleen waar niemand werkt): vaste plek en draaiing uit de sleutel, 25% van de percelen vanaf 3 ha.
export function parkedTractor(d) {
  if (d.kind !== 'a' || d.ha < 3 || hash32('trk|' + d.id) % 4 !== 0) return null;
  const q = d.plots.find((x) => x.role === 'crop') || d.plots[0];
  const [x, y] = toWorld(d.a, q.u0 + 6, q.v0 + 4);
  return { plot: q.key, x, y, heading: d.a + 0.3 };
}

// Verdwijnt de decoratie van een perceel? Ja zodra het van een speler is (de eigen boerderij heeft een schone lei) of wordt onderhandeld.
export const decorVisible = (id, { isOwned = () => false, negotiating = () => false } = {}) => !isOwned(id) && !negotiating(id);

// ---- wat er echt staat ----
// Haalt de kavels weg waar de kaart iets heeft (weg, water, spoor, huis: blocked(x, y, margin), in het spel countryedge.edgeBlocked, de logica van
// prop_conflict_audit). Een kavel wordt op een raster van `grid` m bemonsterd, hoeken en midden inbegrepen. Geeft een nieuw ontwerp (of null als niets overblijft);
// kavels in een tegel die nog niet geladen is tellen als geblokkeerd, dus de aanroeper probeert het later opnieuw.
export function filterDesign(d, blocked, { margin = 2.5, grid = 8 } = {}) {
  if (!d) return null;
  const c = Math.cos(d.a), s = Math.sin(d.a);
  const plots = d.plots.filter((q) => {
    const nu = Math.max(1, Math.ceil(q.len / grid)), nv = Math.max(1, Math.ceil(q.wid / grid));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = q.u0 + (q.len * i) / nu, v = q.v0 + (q.wid * j) / nv;
      if (blocked(u * c - v * s, u * s + v * c, margin)) return false;
    }
    return true;
  });
  if (!plots.length) return null;
  const keys = new Set(plots.map((q) => q.key));
  return { ...d, plots, herds: d.herds.filter((h) => keys.has(h.plot)), shrubs: d.shrubs.filter(([x, y]) => !blocked(x, y, margin)) };
}
