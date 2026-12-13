// Bouwt game/data/sportplekken.json uit de ruwe bron (data/sportplekken_raw.json.gz, van scripts/world/sportplekken.py):
// elke sport- en vrijetijdsplek van de provincie in het RD-New-spelframe, klein en zonder namen van clubs of bedrijven.
//
//   node scripts/world/build_sportplekken.mjs [--raw=pad] [--uit=pad] [--cache=<data/cache>] [--check]
//
// - padel: parken met elke kooi apart (middelpunt, lengteas, maat); een sportcentrum zonder ingetekende kooi wordt een park zonder banen
//   (het aantal is daar in de bron niet bekend).
// - golf: per baan de holes (golf=hole: lijn van tee naar green, nummer en par), tees, greens, pins, fairways, bunkers en water als ringen.
// - kart en circuit: de baanlijn (highway=raceway).
// - de rest per soort: een rechthoek [x, y, rot, l, w] voor velden en banen, een punt [x, y] of [x, y, r] voor plekken.
// De plaatsnaam (dorp of wijk) komt uit de plaatsenlijst van de provincie-extract (--cache); zonder die lijst uit het bestaande bestand.
// Deterministisch: dezelfde bron geeft dezelfde bytes. --check schrijft niet en faalt als het bestand in git afwijkt.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { minRect } from './build_soccerfields.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const lees = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;
const p1 = (p) => [r1(p[0]), r1(p[1])];

export const RAW = path.join(ROOT, 'data/sportplekken_raw.json.gz');
export const UIT = path.join(ROOT, 'game/data/sportplekken.json');

// --- meetkunde ---------------------------------------------------------------------------------
export const isRing = (g) => g.length >= 4 && g[0][0] === g[g.length - 1][0] && g[0][1] === g[g.length - 1][1];
export function centroid(pts) {
  const n = isRing(pts) ? pts.length - 1 : pts.length;
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += pts[i][0]; y += pts[i][1]; }
  return [x / n, y / n];
}
export function area(pts) {
  let a = 0;
  for (let i = 0; i < pts.length - 1; i++) a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  return Math.abs(a) / 2;
}
export function inRing(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0;
  return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py);
}
export function distToLine(pts, x, y) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, y, pts[i], pts[i + 1]));
  return pts.length === 1 ? Math.hypot(pts[0][0] - x, pts[0][1] - y) : d;
}
export const distToRing = (ring, x, y) => (inRing(ring, x, y) ? 0 : distToLine(ring, x, y));
// Ramer-Douglas-Peucker op een open lijn
export function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  let far = -1, fi = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i][0], pts[i][1], pts[0], pts[pts.length - 1]); if (d > far) { far = d; fi = i; } }
  if (far <= tol) return [pts[0], pts[pts.length - 1]];
  return simplify(pts.slice(0, fi + 1), tol).slice(0, -1).concat(simplify(pts.slice(fi), tol));
}
// een gesloten ring vereenvoudigd, zonder het herhaalde eindpunt
export function ringUit(pts, tol) {
  const open = pts.slice(0, -1);
  // knip op het verste punt van het begin, zodat de naad niet wegvalt
  let fi = 0, far = -1;
  for (let i = 1; i < open.length; i++) { const d = Math.hypot(open[i][0] - open[0][0], open[i][1] - open[0][1]); if (d > far) { far = d; fi = i; } }
  const a = simplify(open.slice(0, fi + 1), tol), b = simplify(open.slice(fi).concat([open[0]]), tol);
  return a.slice(0, -1).concat(b.slice(0, -1)).map(p1);
}

// --- soorten -----------------------------------------------------------------------------------
// Velden en banen met een vaste rechthoek (leisure=pitch en dergelijke), op de eerste sport in de tag.
const SPORT = {
  soccer: 'voetbal', football: 'voetbal', voetbal: 'voetbal', tennis: 'tennis', equestrian: 'paardenbak', basketball: 'basketbal', table_tennis: 'tafeltennis',
  boules: 'jeudeboules', field_hockey: 'hockey', skateboard: 'skatepark', bmx: 'skatepark', beachvolleyball: 'beachvolleybal', volleyball: 'volleybal', korfball: 'korfbal',
  athletics: 'atletiek', running: 'atletiek', multi: 'trapveld', baseball: 'honkbal', softball: 'honkbal', rugby_union: 'rugby', rugby: 'rugby', rugby_league: 'rugby',
  ice_skating: 'skeelerbaan', roller_skating: 'skeelerbaan', skating: 'skeelerbaan', chess: 'schaken', climbing: 'klimmen', climbing_adventure: 'klimmen',
  swimming: 'zwembad', '10pin': 'bowling', '9pin': 'bowling', bowling: 'bowling', canoe: 'kanoverhuur', canoeing: 'kanoverhuur', horse_racing: 'drafbaan', cycling: 'wielerbaan',
};
export const RECHTHOEK = new Set(['voetbal', 'tennis', 'paardenbak', 'basketbal', 'tafeltennis', 'jeudeboules', 'hockey', 'beachvolleybal', 'volleybal', 'korfbal', 'trapveld', 'honkbal', 'rugby', 'schaken']);
const sporten = (t) => String(t.sport || '').split(/[;,]/).map((s) => s.trim()).filter(Boolean);
const eersteSport = (t) => { for (const s of sporten(t)) if (SPORT[s]) return SPORT[s]; return null; };
const binnen = (t) => t.indoor === 'yes' || t.covered === 'yes' || t.location === 'indoor' || (t.building && t.building !== 'no');

// De soort van een object (of null: hoort er niet bij). Padel, golf en racebanen gaan apart.
export function soortVan(o) {
  const t = o.t, l = t.leisure, sp = sporten(t);
  if (t.golf || l === 'golf_course' || t.highway === 'raceway' || sp.includes('padel') || o.hint === 'padel') return null;
  if (l === 'miniature_golf' || sp.includes('miniature_golf') || o.hint === 'midgetgolf') return 'midgetgolf';
  if (l === 'disc_golf_course') return 'discgolf';
  if (l === 'playground') return 'speeltuin';
  if (l === 'marina') return 'jachthaven';
  if (l === 'slipway') return 'trailerhelling';
  if (l === 'fishing') return 'visplek';
  if (l === 'swimming_area' || l === 'bathing_place' || l === 'beach_resort') return 'zwemplek';
  if (t.natural === 'beach') return 'strand';
  if (l === 'swimming_pool' || l === 'water_park' || t.amenity === 'swimming_pool') return t.access === 'private' ? null : binnen(t) ? 'zwembad_binnen' : 'zwembad_buiten';
  if (l === 'bowling_alley' || sp.some((s) => SPORT[s] === 'bowling')) return 'bowling';
  if (t.amenity === 'boat_rental' || sp.some((s) => SPORT[s] === 'kanoverhuur')) return 'kanoverhuur';
  if (t['tower:type'] === 'climbing' || sp.some((s) => SPORT[s] === 'klimmen')) return 'klimmen';
  if (l === 'fitness_centre') return 'sportschool';
  if (l === 'fitness_station') return 'buitenfitness';
  if (l === 'horse_riding') return 'manege';
  if (l === 'ice_rink') return 'skeelerbaan';
  if (l === 'stadium') return 'stadion';
  if (l === 'track') { const s = eersteSport(t); return s === 'atletiek' ? 'atletiekbaan' : s === 'skatepark' ? 'skatepark' : s === 'drafbaan' || s === 'wielerbaan' ? s : sp.some((q) => /moto|motor|kart/.test(q)) ? null : 'atletiekbaan'; }
  if (l === 'pitch' || l === 'practice_pitch') return eersteSport(t) || (sp.length ? 'overig' : 'trapveld');
  if (l === 'sports_centre' || l === 'sports_hall') {
    const s = eersteSport(t);
    if (s === 'zwembad') return 'zwembad_binnen';
    if (s === 'paardenbak') return 'manege';
    return l === 'sports_hall' ? 'sporthal' : 'sportcentrum';
  }
  return null;
}

// --- plaatsnamen -------------------------------------------------------------------------------
const PLACE_KINDS = new Set(['city', 'town', 'village', 'hamlet', 'suburb', 'quarter', 'neighbourhood']);
function laadPlaatsen(cache) {
  const out = [];
  for (const d of ['province', 'province-drenthe']) {
    const f = path.join(cache, d, 'province.json.gz');
    if (!fs.existsSync(f)) continue;
    for (const p of lees(f).places) if (PLACE_KINDS.has(p.kind) && p.name && Number.isFinite(p.lat)) { const [x, y] = wgsToWorld(p.lat, p.lon); out.push({ name: p.name, kind: p.kind, x, y }); }
  }
  return out;
}
// Een wijk binnen 1,5 km, anders het dichtstbijzijnde dorp of de stad, anders een buurtschap (zoals echteplekken.py).
export function plaatsBij(plaatsen, x, y) {
  const near = (kinds, lim) => {
    let best = null, bd = lim * lim;
    for (const p of plaatsen) { if (!kinds.has(p.kind)) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d <= bd) { bd = d; best = p; } }
    return best;
  };
  const b = near(new Set(['suburb', 'quarter', 'neighbourhood']), 1500) || near(new Set(['city', 'town', 'village']), 1e9) || near(PLACE_KINDS, 1e9);
  return b ? b.name : null;
}

// --- eigen tekenwerk en schattingen (besluit 17, 18 en 19 van de eigenaar, 13-12) ---------------------------------
// Wat de bron niet heeft, vult het spel zelf aan en MARKEERT dat: een eigen baan heeft ontwerp: 1 (zelf getekend, geen echte baan), een park of
// baan waarvan het aantal geschat is heeft geschat: 1. Niets hiervan is een echte baan of een echt aantal en het spel claimt dat ook niet.
// Besluit 17: een kartbaan op het terrein achter Zernike. De bron heeft daar geen buitenbaan (alleen een karthal bij Hunzepark en de echte baan
// van Ulrum). Het terrein is een open stuk van 220 x 130 m zonder gebouw, weg of water (gemeten op de gebouwde wereld, zie sportplekken_test.mjs).
export const EIGEN_KART_ZERNIKE = Object.freeze({
  id: 'eigen-zernike', plaats: 'Zernike', x: -1720, y: -2925, rot: 0,
  // het middenlijnpunt van de baan in meters ten opzichte van het middelpunt (u langs de lengteas, v dwars): één ronde met een rechte stuk,
  // een haarspeld, een S-bocht en een lange bocht terug. Zo blijft de baan binnen u -102..102 en v -52..52 van het terrein.
  punten: [[-90, -46], [-30, -50], [40, -50], [86, -42], [101, -16], [88, 10], [56, 22], [26, 10], [6, 28], [-20, 44], [-60, 50], [-96, 38], [-102, 8], [-98, -22]],
});
// Een gesloten Catmull-Rom-lus door de punten, 10 stappen per stuk: glad genoeg voor een kart, deterministisch.
export function gladLus(punten, stappen = 10) {
  const n = punten.length, uit = [];
  for (let i = 0; i < n; i++) {
    const p0 = punten[(i + n - 1) % n], p1 = punten[i], p2 = punten[(i + 1) % n], p3 = punten[(i + 2) % n];
    for (let k = 0; k < stappen; k++) {
      const t = k / stappen, t2 = t * t, t3 = t2 * t;
      uit.push([0, 1].map((a) => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  return uit;
}
export function eigenKart(o = EIGEN_KART_ZERNIKE) {
  const c = Math.cos(o.rot), s = Math.sin(o.rot);
  const lus = gladLus(o.punten).map(([u, v]) => [Math.round((o.x + u * c - v * s) * 100) / 100, Math.round((o.y + u * s + v * c) * 100) / 100]);
  let len = 0;
  for (let i = 0; i < lus.length; i++) { const a = lus[i], b = lus[(i + 1) % lus.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  return { id: o.id, soort: 'kart', plaats: o.plaats, x: o.x, y: o.y, len: Math.round(len), lijn: lus, rond: 1, ontwerp: 1 };
}

// Besluit 18: een padelpark zonder ingetekende kooi (een sportcentrum of een knoop in de bron) krijgt twee banen van 20 x 10 m naast elkaar, om
// het middelpunt, geschat: 1. Wagenborgen, waar de bron twee vlakken van 18 x 14,5 m heeft die geen padelmaat zijn, krijgt ze ook (het aantal is daar onbekend).
export const PADEL_GESCHAT = 2;
export const PADEL_L = 20, PADEL_B = 10;
export function schatPadel(park) {
  const afwijkend = park.banen.some((b) => b[3] < 15 || b[3] > 25 || b[4] < 7 || b[4] > 13);
  if (park.banen.length && !afwijkend) return false;
  const rot = park.banen.length ? park.banen[0][2] : 0; // een afwijkend vlak houdt zijn richting
  const c = Math.cos(rot), s = Math.sin(rot);
  const nieuw = [];
  for (let i = 0; i < PADEL_GESCHAT; i++) {
    const d = (i - (PADEL_GESCHAT - 1) / 2) * (PADEL_B + 1); // een meter tussen de twee banen, dwars op de lengteas
    const b = [r1(park.x - d * s), r1(park.y + d * c), r3(rot), PADEL_L, PADEL_B];
    if (park.binnen) b.push(1);
    nieuw.push(b);
  }
  park.banen = nieuw;
  park.geschat = 1;
  return true;
}

// Besluit 19: een golfbaan zonder ingetekende holes en zonder greens of tees (Eelde en Losdorp) krijgt negen korte holes, geschat: 1, verdeeld over een
// raster van 3 x 3 binnen het terrein: een heen en terug (slang) langs de lengteas van de kleinste omhullende rechthoek, elke hole ongeveer 40 tot 55 m.
export function schatGolf(baan, w) {
  if (baan.holes.length || baan.greens || baan.tees) return false;
  const r = minRect(w);
  if (!r) return false;
  const c = Math.cos(r.a), s = Math.sin(r.a);
  const punt = (u, v) => [r.x + u * c - v * s, r.y + u * s + v * c];
  const holes = [];
  const kolom = r.L / 3, rij = r.B / 3;
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const ci = j % 2 ? 2 - i : i; // de volgende rij loopt terug: de hole eindigt waar de volgende begint
      const u0 = (ci - 1) * kolom, v = (j - 1) * rij;
      const richting = j % 2 ? -1 : 1;
      const tee = punt(u0 - richting * kolom * 0.3, v), cup = punt(u0 + richting * kolom * 0.3, v);
      const len = Math.round(Math.hypot(cup[0] - tee[0], cup[1] - tee[1]));
      const green = []; for (let q = 0; q < 8; q++) { const t = (q / 8) * Math.PI * 2; green.push(p1([cup[0] + Math.cos(t) * 7, cup[1] + Math.sin(t) * 7])); }
      holes.push({ n: j * 3 + i + 1, tee: p1(tee), cup: p1(cup), len, lijn: [p1(tee), p1(cup)], green });
    }
  }
  baan.holes = holes;
  baan.geschat = 1;
  baan.negenGeschat = 1;
  return true;
}

// --- bouwen ------------------------------------------------------------------------------------
const SITE_GAP = 90, CENTRE_GAP = 150;

export function bouw(raw, plaatsen = [], oudePlaats = () => null) {
  const objs = raw.objecten.map((o) => ({ ...o, w: o.g.map(([la, lo]) => wgsToWorld(la, lo)) }));
  for (const o of objs) { o.ring = isRing(o.w); [o.x, o.y] = centroid(o.w); }
  const plaats = (x, y) => plaatsBij(plaatsen, x, y) || oudePlaats(x, y) || 'Grunn';

  // padel
  const parken = [];
  const kooien = objs.filter((o) => o.ring && sporten(o.t).includes('padel') && (o.t.leisure === 'pitch' || o.t.leisure === 'practice_pitch')).map((o) => ({ o, r: minRect(o.w) })).filter((k) => k.r && k.r.L >= 14 && k.r.L <= 30 && k.r.B >= 7 && k.r.B <= 16);
  kooien.sort((a, b) => a.r.x - b.r.x || a.r.y - b.r.y);
  for (const k of kooien) {
    let s = parken.find((q) => q.banen.some((b) => Math.hypot(b[0] - k.r.x, b[1] - k.r.y) < SITE_GAP));
    if (!s) { s = { id: k.o.id, banen: [] }; parken.push(s); }
    const b = [r1(k.r.x), r1(k.r.y), r3(k.r.a), r1(k.r.L), r1(k.r.B)];
    if (binnen(k.o.t)) b.push(1);
    s.banen.push(b);
  }
  const kooiIds = new Set(kooien.map((k) => k.o.id));
  const centra = objs.filter((o) => !kooiIds.has(o.id) && (sporten(o.t).includes('padel') || o.hint === 'padel')).sort((a, b) => a.x - b.x || a.y - b.y);
  for (const c of centra) {
    const bij = parken.find((q) => q.banen.some((b) => Math.hypot(b[0] - c.x, b[1] - c.y) < CENTRE_GAP) || (q.centrum && Math.hypot(q.x - c.x, q.y - c.y) < CENTRE_GAP));
    if (bij) { if (binnen(c.t) && bij.banen.length === 0) bij.binnen = 1; continue; }
    const s = { id: c.id, banen: [], centrum: 1, x: r1(c.x), y: r1(c.y) };
    if (binnen(c.t)) s.binnen = 1;
    parken.push(s);
  }
  for (const s of parken) {
    if (s.banen.length) { s.x = r1(s.banen.reduce((a, b) => a + b[0], 0) / s.banen.length); s.y = r1(s.banen.reduce((a, b) => a + b[1], 0) / s.banen.length); }
    s.plaats = plaats(s.x, s.y);
    schatPadel(s);
  }
  parken.sort((a, b) => a.x - b.x || a.y - b.y);

  // golf
  const banen = objs.filter((o) => o.t.leisure === 'golf_course' && o.ring).map((o) => ({ o, id: o.id, x: r1(o.x), y: r1(o.y), plaats: plaats(o.x, o.y), ha: Math.round(area(o.w) / 100) / 100, ring: ringUit(o.w, 3), holes: [], tees: [], greens: [], pins: [], fairways: [], bunkers: [], water: [], ranges: [], lijnen: [] }));
  const baanVan = (o) => {
    let best = null, bd = 80;
    for (const b of banen) { const d = distToRing(b.o.w, o.x, o.y); if (d < bd) { bd = d; best = b; } }
    return best;
  };
  const los = { ranges: [] };
  for (const o of objs) {
    const g = o.t.golf;
    if (!g) continue;
    const b = baanVan(o);
    if (g === 'driving_range' && o.ring) { const r = minRect(o.w); const rec = { id: o.id, x: r1(o.x), y: r1(o.y), rot: r3(r.a), l: r1(r.L), w: r1(r.B), ring: ringUit(o.w, 1.5) }; if (b) b.ranges.push(rec); else los.ranges.push({ ...rec, plaats: plaats(o.x, o.y) }); continue; }
    if (!b) continue;
    if (g === 'hole' && !o.ring && o.w.length >= 2) b.lijnen.push(o);
    else if (g === 'tee') b.tees.push(o.ring ? { c: [o.x, o.y], ring: ringUit(o.w, 0.5) } : { c: [o.x, o.y] });
    else if (g === 'green' && o.ring) b.greens.push({ c: [o.x, o.y], w: o.w, ring: ringUit(o.w, 0.5) });
    else if (g === 'pin') b.pins.push([o.x, o.y]);
    else if (g === 'fairway' && o.ring) b.fairways.push(ringUit(o.w, 1.5));
    else if (g === 'bunker' && o.ring) b.bunkers.push(ringUit(o.w, 0.5));
    else if ((g === 'water_hazard' || g === 'lateral_water_hazard') && o.ring) b.water.push(ringUit(o.w, 1));
  }
  const golf = banen.map((b) => {
    const vrijeGreens = new Set(b.greens), holes = [];
    const maakHole = (lijn, n, par) => {
      const a = lijn[0], e = lijn[lijn.length - 1];
      let green = null, gd = 30;
      for (const g of vrijeGreens) { const d = distToRing(g.w, e[0], e[1]); if (d < gd) { gd = d; green = g; } }
      if (green) vrijeGreens.delete(green);
      let pin = null, pd = 18;
      for (const p of b.pins) { const d = green ? (inRing(green.w, p[0], p[1]) ? Math.hypot(p[0] - e[0], p[1] - e[1]) * 0.01 : Infinity) : Math.hypot(p[0] - e[0], p[1] - e[1]); if (d < pd) { pd = d; pin = p; } }
      const cup = pin || (green ? (inRing(green.w, e[0], e[1]) ? e : green.c) : e);
      const tees = b.tees.filter((t) => Math.hypot(t.c[0] - a[0], t.c[1] - a[1]) < 45 || distToLine(lijn.slice(0, 2), t.c[0], t.c[1]) < 12 && Math.hypot(t.c[0] - a[0], t.c[1] - a[1]) < 120).map((t) => p1(t.c));
      let len = 0;
      for (let i = 0; i < lijn.length - 1; i++) len += Math.hypot(lijn[i + 1][0] - lijn[i][0], lijn[i + 1][1] - lijn[i][1]);
      const h = { n, tee: p1(a), cup: p1(cup), len: Math.round(len), lijn: simplify(lijn, 1).map(p1) };
      if (par) h.par = par;
      if (green) h.green = green.ring;
      if (tees.length) h.tees = tees;
      return h;
    };
    const gemeten = b.lijnen.map((o) => ({ o, ref: parseInt(o.t.ref, 10), par: parseInt(o.t.par, 10) })).sort((p, q) => (Number.isFinite(p.ref) ? p.ref : 99) - (Number.isFinite(q.ref) ? q.ref : 99) || p.o.x - q.o.x || p.o.y - q.o.y);
    const gebruikt = new Set();
    // heeft de baan genummerde holes, dan zijn lijnen zonder nummer geen hole van de ronde (oefenholes, dubbel ingetekende lijnen): alleen geteld
    const metNummer = gemeten.some((m) => Number.isFinite(m.ref));
    let zonderNummer = 0;
    for (const m of gemeten) {
      if (metNummer && !Number.isFinite(m.ref)) { zonderNummer++; continue; }
      let n = Number.isFinite(m.ref) && !gebruikt.has(m.ref) ? m.ref : 0;
      if (!n) { n = 1; while (gebruikt.has(n) || gemeten.some((q) => q.ref === n)) n++; }
      gebruikt.add(n);
      holes.push(maakHole(m.o.w, n, Number.isFinite(m.par) ? m.par : 0));
    }
    // een baan zonder ingetekende holes: elke green krijgt de dichtstbijzijnde vrije tee op 25 tot 260 m (geschat, zonder nummers uit de bron)
    let geschat = 0;
    if (!holes.length && b.greens.length) {
      const vrij = new Set(b.tees);
      const gs = [...vrijeGreens].sort((p, q) => p.c[0] - q.c[0] || p.c[1] - q.c[1]);
      for (const g of gs) {
        let tee = null, td = 260;
        for (const t of vrij) { const d = Math.hypot(t.c[0] - g.c[0], t.c[1] - g.c[1]); if (d >= 25 && d < td) { td = d; tee = t; } }
        if (!tee) continue;
        vrij.delete(tee);
        holes.push(maakHole([tee.c, g.c], holes.length + 1, 0));
        geschat = 1;
      }
    }
    holes.sort((p, q) => p.n - q.n);
    const uit = { id: b.id, plaats: b.plaats, x: b.x, y: b.y, ha: b.ha, ring: b.ring, holes, greens: b.greens.length, tees: b.tees.length, fairways: b.fairways, bunkers: b.bunkers, water: b.water, ranges: b.ranges };
    if (geschat) uit.geschat = 1;
    if (zonderNummer) uit.zonderNummer = zonderNummer;
    schatGolf(uit, b.o.w);
    return uit;
  }).sort((a, b) => a.x - b.x || a.y - b.y);

  // karten en circuits
  const circuits = [];
  for (const o of objs) {
    if (o.t.highway !== 'raceway' && !(o.t.leisure === 'track' && sporten(o.t).some((s) => /moto|motor|kart/.test(s)))) continue;
    const sp = sporten(o.t);
    const soort = sp.includes('karting') || o.hint === 'kart' ? 'kart' : sp.includes('motocross') ? 'motorcross' : sp.includes('rc_car') ? 'rc' : sp.includes('motor') ? 'circuit' : 'circuit';
    let len = 0;
    for (let i = 0; i < o.w.length - 1; i++) len += Math.hypot(o.w[i + 1][0] - o.w[i][0], o.w[i + 1][1] - o.w[i][1]);
    const rec = { id: o.id, soort, plaats: plaats(o.x, o.y), x: r1(o.x), y: r1(o.y), len: Math.round(len), lijn: (o.ring ? o.w.slice(0, -1) : o.w).map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]) };
    if (o.ring) rec.rond = 1;
    if (o.t.surface) rec.grond = o.t.surface;
    circuits.push(rec);
  }
  circuits.push(eigenKart());
  circuits.sort((a, b) => a.x - b.x || a.y - b.y);
  // een karthal zonder baanlijn (gebouw): alleen de plek
  const karthallen = objs.filter((o) => o.t.highway !== 'raceway' && (sporten(o.t).includes('karting') || (o.hint === 'kart' && o.t.leisure))).map((o) => ({ id: o.id, plaats: plaats(o.x, o.y), x: r1(o.x), y: r1(o.y), binnen: 1 }));

  // de rest per soort
  const soorten = {};
  for (const o of objs) {
    const s = soortVan(o);
    if (!s) continue;
    const lijst = soorten[s] || (soorten[s] = []);
    if (o.ring && RECHTHOEK.has(s)) { const r = minRect(o.w); if (r) { lijst.push([r1(r.x), r1(r.y), r3(r.a), r1(r.L), r1(r.B)]); continue; } }
    if (o.ring) lijst.push([r1(o.x), r1(o.y), Math.max(1, Math.round(Math.sqrt(area(o.w) / Math.PI)))]);
    else if (o.w.length === 1) lijst.push([r1(o.x), r1(o.y)]);
    else lijst.push([r1(o.x), r1(o.y), Math.max(1, Math.round(Math.hypot(o.w[0][0] - o.w[o.w.length - 1][0], o.w[0][1] - o.w[o.w.length - 1][1]) / 2))]);
  }
  // een punt dat in of vlak bij een vlak van dezelfde soort ligt is hetzelfde ding (een knoop op een terrein)
  for (const s of Object.keys(soorten)) {
    const lijst = soorten[s].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a.length - b.length);
    const vlakken = lijst.filter((e) => e.length > 2);
    soorten[s] = lijst.filter((e) => e.length > 2 || !vlakken.some((v) => Math.hypot(v[0] - e[0], v[1] - e[1]) < Math.max(25, (v.length === 5 ? v[3] / 2 : v[2]) + 10)));
  }
  const gesorteerd = {};
  for (const s of Object.keys(soorten).sort()) gesorteerd[s] = soorten[s];
  return { bron: 'OpenStreetMap-bijdragers (ODbL), provincie-extracten', frame: 'rd-new', padel: parken, golf, ranges: los.ranges, circuits, karthallen, soorten: gesorteerd };
}

function main() {
  const raw = lees(path.resolve(arg('raw', RAW)));
  const uit = path.resolve(arg('uit', UIT));
  const cache = path.resolve(arg('cache', path.join(ROOT, 'data/cache')));
  const plaatsen = laadPlaatsen(cache);
  // zonder plaatsenlijst: de plaats van de dichtstbijzijnde plek uit het bestaande bestand (binnen 400 m), zodat een herbouw zonder cache de namen houdt
  let oud = [];
  if (!plaatsen.length && fs.existsSync(uit)) { const d = JSON.parse(fs.readFileSync(uit, 'utf8')); oud = [...d.padel, ...d.golf, ...d.circuits, ...(d.karthallen || []), ...(d.ranges || [])].filter((q) => q.plaats); }
  const oudePlaats = (x, y) => { let b = null, bd = 400; for (const q of oud) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } return b ? b.plaats : null; };
  const data = bouw(raw, plaatsen, oudePlaats);
  const tekst = JSON.stringify(data) + '\n';
  const tel = Object.entries(data.soorten).map(([k, v]) => `${k} ${v.length}`).join(', ');
  console.log(`padel: ${data.padel.length} parken, ${data.padel.reduce((a, s) => a + s.banen.length, 0)} kooien; golf: ${data.golf.length} banen, ${data.golf.reduce((a, g) => a + g.holes.length, 0)} holes; circuits ${data.circuits.length}; ${tel}`);
  if (process.argv.includes('--check')) {
    const nu = fs.existsSync(uit) ? fs.readFileSync(uit, 'utf8') : '';
    if (nu !== tekst) { console.log('FAIL: game/data/sportplekken.json wijkt af van de bron; draai node scripts/world/build_sportplekken.mjs'); process.exit(1); }
    console.log('OK: het bestand is gelijk aan de bron');
    return;
  }
  fs.mkdirSync(path.dirname(uit), { recursive: true });
  fs.writeFileSync(uit, tekst);
  console.log(`-> ${path.relative(ROOT, uit)} (${tekst.length} bytes, ${plaatsen.length} plaatsen)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
