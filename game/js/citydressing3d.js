// De stadsdressing in de wereld (G44, #1499): een poster, bord, kraam, bankje of buurtfeest dat citystate.js als doorgevoerd rekent
// (world.stadDressing, gezet door cityday.js), staat op zijn plek. Hetzelfde pad als de borden van stadsleven.js: een kerbplek op open
// grond (stadsplan.js kerbSpot), een prop uit ommelandprops3d.js, alleen gebouwd binnen SHOW_M van de speler en weer weg voorbij DROP_M.
// De props zijn botsbaar via ommelandfun.js (dressingSolids, net als townSolids).
//
// Kosten: hooguit een tiental props in de hele wereld, elk een handvol meshes; zoeken naar een plek gebeurt eens per seconde en alleen
// voor een dressing in de buurt die nog geen plek heeft. Niets per beeld.
//
// Samen spelen (G46): de dressing is van de wereld van de gastheer (zijn verhaal). Een gast bouwt dezelfde props zelf, uit de lijst van de
// gastheer (coopextra.js standDressing, multiplayerdressing.js), niet uit zijn eigen stand; zijn eigen stand blijft zijn dagboek.
// Dezelfde kaart en dezelfde plekzoeker geven dezelfde plekken. Later aansluiten: het stukje komt binnen anderhalve seconde.
import { hoofdspeler } from './players.js';
import { getScene } from './scene3d.js';
import { kerbSpot } from './stadsplan.js';
import { buildProp, disposeProp } from './ommelandprops3d.js';
import { openGround } from './ommelandplace.js';
import { waterGap, roadKind } from './tileplace.js';
import { getShopsForRender } from './shops.js';
import { dressingItem, plekCenter, tries, SHOW_M, DROP_M } from './citydressing.js';
import { devWarn } from './devwarn.js';
import { perfOff } from './devflags.js';
import { standDressing } from './coopextra.js';

const SCAN_S = 1;
const RETRY_S = 6;      // een plek die (nog) geen vrije grond had: zo lang wachten voor de volgende poging (de tegels komen binnen)
const NEAR_TRY_M = 180; // een plek wordt alleen gezocht als de speler in de buurt is (dan liggen de tegels er)

const items = new Map(); // id -> { it, spot, prop, solids, nextTry }
const solids = [];
let scanT = 0, sig = '';
let gastLijst = null; // de laatste dressing van de gastheer bij een gast (een verloren bericht laat hem staan)

// Welke lijst telt: de eigen stand bij wie het spel opende of alleen speelt, die van de gastheer bij een gast.
export function dressingBron(w) {
  if (w.coopRole !== 'client') { gastLijst = null; return w.stadDressing; }
  const l = standDressing(w.coopExtra, Number(w.time) || 0);
  if (l) gastLijst = l;
  return gastLijst || [];
}

const hashId = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function groundAt(map, x, y) {
  try { return map.groundHeightAt ? map.groundHeightAt(x, y, 50) : 0; } catch (e) { return 0; }
}

function drop(s) {
  if (s.prop) { try { disposeProp(s.prop); } catch (e) { devWarn('citydressing.drop', e); } }
  s.prop = null; s.solids = null;
}

function build(w, s) {
  let prop;
  try { prop = buildProp(s.it.build, { seed: hashId(s.it.id) }, s.it.def); } catch (e) { devWarn('citydressing.build', e); s.failed = true; return; }
  const g = prop.group;
  g.position.set(s.spot.x, groundAt(w.map, s.spot.x, s.spot.y), s.spot.y);
  g.rotation.y = -s.spot.a;
  getScene().add(g);
  s.prop = prop;
  const c = Math.cos(s.spot.a), si = Math.sin(s.spot.a);
  s.solids = prop.solids.map(([lx, lz, r]) => ({ x: s.spot.x + lx * c - lz * si, y: s.spot.y + lx * si + lz * c, r }));
}

// De lijst volgt world.stadDressing: een nieuwe dressing komt erbij, een verdwenen (een andere save geladen) gaat weg.
function sync(w) {
  const bron = dressingBron(w);
  const list = Array.isArray(bron) ? bron : [];
  const s2 = list.map((d) => d && d.id).join('|');
  if (s2 === sig) return;
  sig = s2;
  const keep = new Set();
  const perPlek = new Map();
  for (const d of list) {
    const it = dressingItem(d);
    if (!it) continue;
    keep.add(it.id);
    const n = perPlek.get(it.plek) || 0;
    perPlek.set(it.plek, n + 1);
    if (!items.has(it.id)) items.set(it.id, { it, n, spot: null, prop: null, solids: null, nextTry: 0 });
  }
  for (const [id, s] of items) if (!keep.has(id)) { drop(s); items.delete(id); }
}

// G46 (in beeld gezien): de poster op de Grote Markt stond met zijn zijkant naar het midden van het plein. Op een stoep is dat goed (lokaal x
// wijst naar de weg, het bord kijkt langs de stoep naar wie er loopt), maar op het plein wees de beeldkant (lokaal -z: de hoek a - 90 graden)
// zo naar een gevel. Nu kiest het plein eerst de open kant waar de beeldkant heen moet (naar het midden als daar 6 m vrij is, anders de
// dichtstbijzijnde vrije richting) en draait het rekwisiet zo dat zijn beeldkant die kant op wijst. Alleen bij het zoeken van een plek.
export const FACE_OFFSET = { stad_poster: -Math.PI / 2, stad_bord: -Math.PI / 2 };   // beeldkant = a + offset (ommelandprops3d.js sign met ry = 90 graden)
export const plazaAngle = (build, face) => face - (FACE_OFFSET[build] || 0);
const FACE_TURNS = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, 3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI];
export function openFacing(map, x, y, toward, isOpen = (px, py) => openGround(map, px, py, { r: 1.2, road: false })) {
  for (const d of FACE_TURNS) {
    const a = toward + d;
    if (isOpen(x + Math.cos(a) * 6, y + Math.sin(a) * 6)) return a;
  }
  return toward;
}

function resolve(w, s, now, px, py) {
  if (now < s.nextTry) return;
  const c = plekCenter(s.it.plek, getShopsForRender());
  if (!c || Math.hypot(c.x - px, c.y - py) > NEAR_TRY_M) return;
  s.nextTry = now + RETRY_S;
  const taken = [];
  for (const o of items.values()) if (o !== s && o.spot) taken.push(o.spot);
  const item = { kind: s.it.footprint };
  for (const [x, y] of tries(c, s.n)) {
    let q = null;
    try { q = kerbSpot(w.map, x, y, item, { roadKind, openGround, waterGap }); } catch (e) { q = null; }
    if (!q || Math.hypot(q.x - c.x, q.y - c.y) > 45) continue;
    if (taken.some((t) => Math.hypot(t.x - q.x, t.y - q.y) < 6)) continue;
    s.spot = q;
    return;
  }
  // een plein (de Grote Markt) heeft binnen 45 m geen straatrand met plek: dan vrij op het plein, weg van gevels, water en de rijbaan
  for (const [x, y] of tries(c, s.n)) {
    if (!openGround(w.map, x, y, { r: 1.6, road: 2 })) continue;
    if (taken.some((t) => Math.hypot(t.x - x, t.y - y) < 6)) continue;
    s.spot = { x, y, a: plazaAngle(s.it.build, openFacing(w.map, x, y, Math.atan2(c.y - y, c.x - x) || 0)) };
    return;
  }
}

export function updateCityDressing(dt, w) {
  if (!w || !w.map || w.paused || perfOff('levendig')) return; // ?perfoff=levendig: uit voor de A/B-meting
  if ((scanT -= dt) > 0) return;
  scanT = SCAN_S;
  const p = hoofdspeler(w);
  if (!p) return;
  const v = p.inVehicle, px = v ? v.x : p.x, py = v ? v.y : p.y;
  sync(w);
  const now = Number(w.time) || 0;
  solids.length = 0;
  for (const s of items.values()) {
    if (!s.spot) resolve(w, s, now, px, py);
    if (s.spot && !s.failed) {
      const d = Math.hypot(s.spot.x - px, s.spot.y - py);
      if (!s.prop && d < SHOW_M) build(w, s);
      else if (s.prop && d > DROP_M) drop(s);
    }
    if (s.solids) solids.push(...s.solids);
  }
}

export function dressingSolids(out) {
  out.push(...solids);
  return out;
}

export const cityDressingDebug = () => [...items.values()].map((s) => ({ id: s.it.id, plek: s.it.plek, build: s.it.build, spot: s.spot ? [Math.round(s.spot.x), Math.round(s.spot.y), +(s.spot.a || 0).toFixed(2)] : null, built: !!s.prop }));
