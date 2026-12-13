// Freight exchange (vrachtbeurs, #1571): the dispatch board of the truck career. A board holds orders with a load, a weight, a from and a to place,
// a road distance, a deadline, a price and, for some, a special kind (cold chain, dangerous goods, oversize, fragile). What is on the board depends
// on the driver's rank (truckcareer.js): short runs first, then regional, then the long hauls across Groningen, Drenthe and Friesland.
// Pure rules: no DOM, no THREE, no clock, no storage and no Math.random, so the same seed gives the same board (scripts/vrachtbeurs_test.mjs).
// All clients and loads are invented (constitution 2); the places are real (vrachtplaces.js).
//
// Samen spelen: a board is per player (own rank, own seed); an order has a fixed id (orderId) so one delivery is paid once, also when the message
// arrives twice (coopbeloning.js). The convoy rules and handing a trailer to another player live in vrachtkonvooi.js.
import { PLACES, placeById, roadKm } from './vrachtplaces.js';

export const CLASSES = Object.freeze(['short', 'regional', 'national']);
export const CLASS_NAMES = Object.freeze({ short: 'Ritje', regional: 'Regionaal', national: 'Landelijk' });
// Road distance window per class, in km.
export const CLASS_KM = Object.freeze({ short: [2, 14], regional: [14, 45], national: [45, 140] });
// Price per km per class (long hauls pay less per km, more in total) and the average speed the deadline assumes (m/s) and the slack on top.
const CLASS_RATE = { short: 80, regional: 68, national: 60 };
const CLASS_SLACK = { short: 0.4, regional: 0.3, national: 0.22 };
export const AVG_SPEED = 13;           // m/s: 47 km/h on average, towns and roundabouts included
export const MAX_PAYLOAD_T = 24;       // t: what a tractor with a semitrailer may carry
export const BOARD_SIZE = 6;
export const LATE_PENALTY_PER_MIN = 0.04;   // of the price per minute late
export const LATE_PENALTY_MAX = 0.6;        // never more than sixty percent off
const DAMAGE_CUT = 0.6;                     // damage in % of the cargo costs this part of the price at 100%

// kind: normal, cold, dangerous, oversize, fragile. `rank` is the first rank that may take the order (dangerous goods need the certificate of rank 4).
export const CARGOS = Object.freeze([
  { id: 'groente', name: 'diepvriesgroente', client: 'Supermarkt Driekwart', kind: 'cold', trailer: 'koel', t: [8, 18], rank: 1 },
  { id: 'kaas', name: 'kaas, veel kaas', client: 'Kaasboerderij Oldambt', kind: 'cold', trailer: 'koel', t: [10, 20], rank: 1 },
  { id: 'roomijs', name: 'roomijs, mits de koeling blijft draaien', client: 'IJssalon Zomerzoet', kind: 'cold', trailer: 'koel', t: [4, 12], rank: 2 },
  { id: 'cement', name: 'pallets cementzakken', client: 'Bouwmarkt De Spijker', kind: 'normal', trailer: 'zeil', t: [14, 24], rank: 1 },
  { id: 'kasten', name: 'tweehonderd Zweedse boekenkasten', client: 'Meubelhal Het Hoge Noorden', kind: 'normal', trailer: 'zeil', t: [6, 14], rank: 1 },
  { id: 'kratten', name: 'kratten en een verdwaalde fiets', client: 'Groothandel Damsterdiep', kind: 'normal', trailer: 'zeil', t: [5, 16], rank: 1 },
  { id: 'zand', name: 'zand voor de zandbak van een rotonde', client: 'Zandhandel Hoogkerk', kind: 'normal', trailer: 'bak', t: [16, 24], rank: 1 },
  { id: 'compost', name: 'compost voor de volkstuintjes', client: 'Loonbedrijf Hooiland', kind: 'normal', trailer: 'bak', t: [12, 22], rank: 1 },
  { id: 'glas', name: 'ruiten voor een kas, extra voorzichtig', client: 'Glashandel Helder', kind: 'fragile', trailer: 'zeil', t: [4, 10], rank: 2 },
  { id: 'poppen', name: 'vijfhonderd gipsen tuinkabouters', client: 'Tuincentrum Lekker Buiten', kind: 'fragile', trailer: 'zeil', t: [3, 8], rank: 3 },
  { id: 'verf', name: 'vaten oplosmiddel voor de verffabriek', client: 'Verffabriek Kleurzucht', kind: 'dangerous', trailer: 'zeil', t: [10, 20], rank: 4, label: 'brandbaar' },
  { id: 'zuur', name: 'tanks met reinigingszuur', client: 'Waterbedrijf De Zuivere Slag', kind: 'dangerous', trailer: 'zeil', t: [8, 18], rank: 4, label: 'bijtend' },
  { id: 'gas', name: 'flessen propaan voor de campings', client: 'Gashandel Blauwe Vlam', kind: 'dangerous', trailer: 'zeil', t: [6, 14], rank: 5, label: 'brandbaar gas' },
  { id: 'mast', name: 'een stuk windmolenmast, drie keer te lang', client: 'Windpark Waddenwind', kind: 'oversize', trailer: 'zeil', t: [14, 24], rank: 5 },
  { id: 'schip', name: 'een half jacht voor de werf', client: 'Jachtwerf Zeilzucht', kind: 'oversize', trailer: 'zeil', t: [10, 22], rank: 6 },
]);
export const CARGO_IDS = CARGOS.map((c) => c.id);
export const cargoById = (id) => CARGOS.find((c) => c.id === id) || null;

// Price factor per kind: the specials pay more because they ask more of the driver.
export const KIND_FACTOR = Object.freeze({ normal: 1, cold: 1.1, fragile: 1.2, oversize: 1.35, dangerous: 1.45 });
export const KIND_NAMES = Object.freeze({ normal: 'gewone lading', cold: 'koellading', fragile: 'breekbaar', oversize: 'overmaats', dangerous: 'gevaarlijke stoffen' });
// Speed limit while carrying (m/s), per kind, for the road: oversize and dangerous goods go slower. 0 = no extra limit.
export const KIND_SPEED = Object.freeze({ normal: 0, cold: 0, fragile: 0, oversize: 15, dangerous: 19 });

const getal = (v) => (Number.isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const rankOf = (v) => clamp(Math.round(getal(v)) || 1, 1, 6);

// The classes that are open at a rank: from rank 3 the regional runs, from rank 5 the national hauls.
export function classesAt(rank) {
  const r = rankOf(rank);
  return r >= 5 ? ['short', 'regional', 'national'] : r >= 3 ? ['short', 'regional'] : ['short'];
}
export const topClass = (rank) => classesAt(rank).slice(-1)[0];

function hash32(n) {
  let h = Math.floor(getal(n)) | 0;
  h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
// A small deterministic generator from a seed (mulberry32).
function rng(seed) {
  let a = hash32(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickFrom = (r, list) => list[Math.floor(r() * list.length) % list.length];

export const orderId = (seed, from, to, cargo) => `vracht:${hash32(seed).toString(36)}:${from}:${to}:${cargo}`;

export const priceFor = (km, tons, kind, cls) => Math.round(
  (getal(km) * (CLASS_RATE[cls] || CLASS_RATE.short) * (1 + clamp(getal(tons), 0, MAX_PAYLOAD_T) / 40) * (KIND_FACTOR[kind] || 1)) / 5) * 5 + (cls === 'national' ? 120 : cls === 'regional' ? 60 : 30);

export const classOf = (km) => (km >= CLASS_KM.national[0] ? 'national' : km >= CLASS_KM.regional[0] ? 'regional' : 'short');

// Seconds a driver gets for the road: the distance at the average speed plus slack, plus the time to load and unload (arcade seconds).
export function deadlineFor(km, cls, loadS = 14, unloadS = 10) {
  const drive = (getal(km) * 1000) / AVG_SPEED;
  return Math.round(drive * (1 + (CLASS_SLACK[cls] || 0.3)) + getal(loadS) + getal(unloadS));
}
// Load and unload seconds grow with the weight (a full trailer takes longer than a pallet).
export const loadSeconds = (tons) => Math.round(8 + clamp(getal(tons), 0, MAX_PAYLOAD_T) * 0.6);
export const unloadSeconds = (tons) => Math.round(6 + clamp(getal(tons), 0, MAX_PAYLOAD_T) * 0.45);

// golf4-g1 (audit vracht #9): the kinds of urgency on the board. Most orders are plain; a rush ("spoed") has a tighter deadline and
// pays 20% more, "vandaag nog" is very tight and pays 40% more. The kind comes from the id of the order, not from the random run, so the
// board of a seed keeps its places, cargo and weights; only the deadline and the price of the rushed ones move. A saved order without it is plain.
export const URGENTIE = Object.freeze({
  gewoon: { naam: '', slack: 1, prijs: 1 },
  spoed: { naam: 'Spoed', slack: 0.8, prijs: 1.2 },
  vandaag: { naam: 'Vandaag nog', slack: 0.65, prijs: 1.4 },
});
export function urgentieVan(id) {
  let h = 2166136261;
  for (const ch of String(id || '')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const x = (h % 100) / 100;
  return x < 0.08 ? 'vandaag' : x < 0.3 ? 'spoed' : 'gewoon';
}

// One order from a seed, a from place and a class. Returns null when no place lies in the class window.
export function makeOrder(seed, fromId, cls, rank = 1) {
  const from = placeById(fromId);
  if (!from) return null;
  const r = rng(seed);
  const [lo, hi] = CLASS_KM[cls] || CLASS_KM.short;
  const targets = PLACES.filter((p) => {
    if (p.id === from.id) return false;
    const km = roadKm(from, p);
    return km >= lo && km < hi;
  });
  if (!targets.length) return null;
  const to = pickFrom(r, targets);
  const cargos = CARGOS.filter((c) => c.rank <= rankOf(rank));
  const cargo = pickFrom(r, cargos);
  const tons = Math.round((cargo.t[0] + r() * (cargo.t[1] - cargo.t[0])) * 2) / 2;
  const km = roadKm(from, to);
  const loadS = loadSeconds(tons), unloadS = unloadSeconds(tons);
  const id = orderId(seed, from.id, to.id, cargo.id), urg = urgentieVan(id), u = URGENTIE[urg];
  return {
    id, urgentie: urg,
    cls, kind: cargo.kind, cargo: cargo.id, what: cargo.name, label: cargo.label || '', client: cargo.client, trailer: cargo.trailer,
    tons, from: from.id, to: to.id, km, loadS, unloadS,
    deadlineS: Math.max(30, Math.round(deadlineFor(km, cls, loadS, unloadS) * u.slack)),
    price: Math.round(priceFor(km, tons, cargo.kind, cls) * u.prijs),
    minRank: cargo.rank,
  };
}

// The board of a driver: BOARD_SIZE orders from his current place, mixed over the classes open at his rank. Deterministic per (seed, rank, from);
// the order ids differ so two players with other seeds never share an id. A place without neighbours in a class gives fewer orders there.
export function makeBoard(seed, rank, fromId = 'groningen', size = BOARD_SIZE) {
  const open = classesAt(rank);
  const out = [];
  for (let i = 0, guard = 0; out.length < size && guard < size * 6; i++, guard++) {
    // rotate over the open classes, the highest class gets the extra turn so a rank 5 driver sees national hauls
    const cls = open[i % open.length];
    const o = makeOrder(hash32(seed) + i * 7919 + 1, fromId, cls, rank);
    if (o && !out.some((x) => x.id === o.id)) out.push(o);
  }
  return out.sort((a, b) => a.km - b.km);
}

// What a driver may do with an order at his rank: a reason in Dutch when not.
export function eligibility(order, rank) {
  const o = readOrder(order);
  if (!o) return { ok: false, reason: 'Geen opdracht.' };
  if (o.minRank > rankOf(rank)) return { ok: false, reason: o.kind === 'dangerous' ? 'Voor gevaarlijke stoffen heb je het gevaarlijke-stoffenbewijs nodig (rang 4).' : `Dit werk vraagt rang ${o.minRank}.` };
  if (!classesAt(rank).includes(o.cls)) return { ok: false, reason: o.cls === 'national' ? 'Landelijke ritten komen pas vanaf rang 5.' : 'Regionale ritten komen pas vanaf rang 3.' };
  return { ok: true, reason: '' };
}

// Read an order from untrusted input (a save, a network message): the same fields, clamped, or null.
export function readOrder(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cargo = cargoById(raw.cargo);
  const from = placeById(raw.from), to = placeById(raw.to);
  if (!cargo || !from || !to || from.id === to.id) return null;
  const cls = CLASSES.includes(raw.cls) ? raw.cls : classOf(getal(raw.km));
  const tons = clamp(getal(raw.tons), 0.5, MAX_PAYLOAD_T);
  const km = clamp(getal(raw.km) || roadKm(from, to), 0.5, 400);
  const loadS = clamp(Math.round(getal(raw.loadS)), 0, 180), unloadS = clamp(Math.round(getal(raw.unloadS)), 0, 180);
  return {
    id: typeof raw.id === 'string' && raw.id.length < 80 ? raw.id : orderId(0, from.id, to.id, cargo.id),
    cls, kind: cargo.kind, cargo: cargo.id, what: cargo.name, label: cargo.label || '', client: cargo.client, trailer: cargo.trailer,
    tons, from: from.id, to: to.id, km, loadS, unloadS,
    urgentie: Object.hasOwn(URGENTIE, raw.urgentie) ? raw.urgentie : 'gewoon',
    deadlineS: clamp(Math.round(getal(raw.deadlineS)), 30, 20000),
    price: clamp(Math.round(getal(raw.price)), 0, 100000),
    minRank: cargo.rank,
  };
}

// The result of a delivery: price minus a deduction for lateness and for damage, plus a bonus for an early and clean one.
// `timeS` is the seconds the whole job took (from the moment of acceptance), `damagePct` 0..100 of cargo damage, `fines` euros of fines on the road.
export function settle(order, { timeS = 0, damagePct = 0, fines = 0 } = {}) {
  const o = readOrder(order);
  if (!o) return { pay: 0, late: 0, lateCut: 0, damageCut: 0, bonus: 0, fines: 0, net: 0 };
  const lateMin = Math.max(0, getal(timeS) - o.deadlineS) / 60;
  const lateFrac = lateMin > 0 ? clamp(Math.ceil(lateMin) * LATE_PENALTY_PER_MIN, 0, LATE_PENALTY_MAX) : 0;
  const lateCut = Math.round(o.price * lateFrac);
  const dmg = clamp(getal(damagePct), 0, 100);
  const damageCut = Math.round(o.price * DAMAGE_CUT * (dmg / 100));
  const early = getal(timeS) > 0 && getal(timeS) < o.deadlineS * 0.85 && dmg === 0;
  const bonus = early ? Math.round(o.price * 0.08) : 0;
  const f = Math.max(0, Math.round(getal(fines)));
  const pay = Math.max(0, o.price - lateCut - damageCut + bonus);
  return { pay, late: lateMin > 0 ? Math.ceil(lateMin) : 0, lateCut, damageCut, bonus, fines: f, net: Math.max(0, pay - f) };
}

// One line of text for the board.
export function orderLine(order) {
  const o = readOrder(order);
  if (!o) return '';
  const a = placeById(o.from), b = placeById(o.to);
  const min = Math.ceil(o.deadlineS / 60);
  const kind = o.kind === 'normal' ? '' : ` (${KIND_NAMES[o.kind]}${o.label ? `, ${o.label}` : ''})`;
  return `${a.name} naar ${b.name}: ${o.what}${kind}, ${o.tons} t, ${o.km} km, binnen ${min} min, €${o.price}`;
}
