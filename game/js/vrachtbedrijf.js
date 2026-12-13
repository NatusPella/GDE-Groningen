// The own truck business (#1575): buy a truck, upgrade and tune it in the garage, hire drivers who run the orders of the freight exchange for you, and
// service the fleet. Pure state and rules: no DOM, no THREE, no clock (game seconds come in as arguments), no storage and no Math.random: a hired
// driver's run is decided by a hash of the order, so a replay gives the same outcome. scripts/vrachtbedrijf_test.mjs.
//
// This module is the economy of the career; the looks of a tuned truck (paint, wheels, showroom value) belong to the tuning system (tuningplan.js,
// tuningpurpose.js, owned by the vehicle squad). The two meet in one place: a truck here is `{ id, model }` where model is a vehicle id of shopdata.js
// (bakwagen, sjouwer), and the upgrades below change only the numbers (engine, brakes, tank, cab).
//
// Samen spelen: the fleet is per player (own money, own trucks, own drivers) and lives in his own profile; a hired driver runs for the player who
// hired him, never for the other. A friend can borrow nothing from the fleet; he can take over a trailer on the road (vrachtkonvooi.js).
import { settle, readOrder, rankOf } from './vrachtbeurs.js';
import { REPAIR_PER_PCT } from './vrachtrijden.js';

const getal = (v) => (Number.isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
function hash32(n) {
  let h = Math.floor(getal(n)) | 0;
  h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
const strHash = (s) => { let h = 5381; for (const c of String(s)) h = (Math.imul(h, 33) + c.charCodeAt(0)) | 0; return h; };

export const MAX_TRUCKS = 6;
export const MAX_DRIVERS = 5;
export const TRUCK_MODELS = Object.freeze(['bakwagen', 'sjouwer']);   // vehicle ids of shopdata.js that can pull a trailer
export const BUY_RANK = 3;
export const HIRE_RANK = 5;

// The upgrades: tiers 1 to 3. `rank` is the first career rank that may buy the tier.
export const UPGRADES = Object.freeze({
  engine: { name: 'Motor', tiers: [{ cost: 900, rank: 3, accel: 0.08 }, { cost: 2200, rank: 4, accel: 0.16 }, { cost: 4800, rank: 5, accel: 0.25 }] },
  brakes: { name: 'Remmen', tiers: [{ cost: 700, rank: 3, brake: 0.1 }, { cost: 1700, rank: 4, brake: 0.2 }, { cost: 3600, rank: 5, brake: 0.3 }] },
  tank: { name: 'Brandstoftank', tiers: [{ cost: 500, rank: 3, litres: 100 }, { cost: 1200, rank: 4, litres: 200 }, { cost: 2600, rank: 5, litres: 350 }] },
  cab: { name: 'Slaapcabine en radio', tiers: [{ cost: 800, rank: 3, rest: 0.85 }, { cost: 2000, rank: 4, rest: 0.7 }, { cost: 4200, rank: 5, rest: 0.55 }] },
});
export const UPGRADE_IDS = Object.keys(UPGRADES);

export function newFleet() { return { trucks: [], drivers: [], jobs: [], seq: 0, earned: 0, spent: 0 }; }

export function readFleet(raw) {
  const f = newFleet();
  if (!raw || typeof raw !== 'object') return f;
  for (const t of Array.isArray(raw.trucks) ? raw.trucks.slice(0, MAX_TRUCKS) : []) {
    if (!t || !TRUCK_MODELS.includes(t.model)) continue;
    const up = {}; for (const id of UPGRADE_IDS) up[id] = clamp(Math.round(getal(t.up && t.up[id])), 0, 3);
    f.trucks.push({ id: String(t.id || `t${f.trucks.length + 1}`).slice(0, 20), model: t.model, up, wear: clamp(getal(t.wear), 0, 100), km: clamp(getal(t.km), 0, 1e7) });
  }
  const names = new Set();
  for (const d of Array.isArray(raw.drivers) ? raw.drivers.slice(0, MAX_DRIVERS) : []) {
    if (!d || typeof d.name !== 'string' || names.has(d.id)) continue;
    names.add(d.id);
    f.drivers.push({ id: String(d.id).slice(0, 20), name: d.name.slice(0, 40), skill: clamp(getal(d.skill), 0.3, 1), cut: clamp(getal(d.cut), 0.1, 0.6) });
  }
  for (const j of Array.isArray(raw.jobs) ? raw.jobs.slice(0, 20) : []) {
    const o = readOrder(j && j.order);
    if (o && f.drivers.some((d) => d.id === j.driver) && f.trucks.some((t) => t.id === j.truck)) f.jobs.push({ order: o, driver: j.driver, truck: j.truck, startS: getal(j.startS), endS: getal(j.endS), ok: !!j.ok, late: clamp(Math.round(getal(j.late)), 0, 999), damagePct: clamp(getal(j.damagePct), 0, 100) });
  }
  f.seq = clamp(Math.round(getal(raw.seq)), 0, 1e6); f.earned = clamp(Math.round(getal(raw.earned)), 0, 1e9); f.spent = clamp(Math.round(getal(raw.spent)), 0, 1e9);
  return f;
}

// --- trucks and upgrades -----------------------------------------------------------------------------------------------------------------------

// Buy a truck at a price (the shop price of shopdata.js): needs the rank and the money and a free slot.
export function buyTruck(f, model, price, money, rank) {
  if (!TRUCK_MODELS.includes(model)) return { ok: false, reason: 'Dit voertuig kan geen oplegger trekken.' };
  if (rankOf(rank) < BUY_RANK) return { ok: false, reason: `Een eigen truck kopen kan vanaf rang ${BUY_RANK}.` };
  if (f.trucks.length >= MAX_TRUCKS) return { ok: false, reason: 'Je wagenpark zit vol.' };
  const p = Math.max(0, Math.round(getal(price)));
  if (getal(money) < p) return { ok: false, reason: 'Je hebt er niet genoeg geld voor.' };
  const id = `t${++f.seq}`;
  const up = {}; for (const u of UPGRADE_IDS) up[u] = 0;
  f.trucks.push({ id, model, up, wear: 0, km: 0 });
  f.spent += p;
  return { ok: true, cost: p, id };
}

export const truckById = (f, id) => f.trucks.find((t) => t.id === id) || null;

// Buy the next tier of an upgrade.
export function buyUpgrade(f, truckId, upgradeId, money, rank) {
  const t = truckById(f, truckId), u = UPGRADES[upgradeId];
  if (!t || !u) return { ok: false, reason: 'Onbekende truck of onderdeel.' };
  const tier = u.tiers[t.up[upgradeId]];
  if (!tier) return { ok: false, reason: `${u.name} is al het zwaarste.` };
  if (rankOf(rank) < tier.rank) return { ok: false, reason: `${u.name} stap ${t.up[upgradeId] + 1} vraagt rang ${tier.rank}.` };
  if (getal(money) < tier.cost) return { ok: false, reason: 'Je hebt er niet genoeg geld voor.' };
  t.up[upgradeId]++;
  f.spent += tier.cost;
  return { ok: true, cost: tier.cost };
}

// The numbers of a truck with its upgrades on top of the base handling and tank (vrachtgedrag.js massHandling, vrachtrijden.js newDriver).
export function truckStats(t, base = { maxSpeed: 24, accel: 3.6, brake: 12, turnRate: 1.5 }, baseTank = 400) {
  if (!t) return { handling: { ...base }, tankL: baseTank, restFactor: 1 };
  const tier = (id) => (t.up[id] > 0 ? UPGRADES[id].tiers[t.up[id] - 1] : {});
  const worn = 1 - 0.15 * (clamp(t.wear, 0, 100) / 100);   // worn out trucks lose some pull
  return {
    handling: { maxSpeed: base.maxSpeed, accel: base.accel * (1 + (tier('engine').accel || 0)) * worn, brake: base.brake * (1 + (tier('brakes').brake || 0)) * worn, turnRate: base.turnRate },
    tankL: baseTank + (tier('tank').litres || 0),
    restFactor: tier('cab').rest || 1,
  };
}

// --- wear and the garage -----------------------------------------------------------------------------------------------------------------------

export const WEAR_PER_KM = 0.08;
export function addKm(t, km) { if (!t) return 0; const k = Math.max(0, getal(km)); t.km += k; t.wear = clamp(t.wear + k * WEAR_PER_KM, 0, 100); return t.wear; }
export const serviceCost = (t) => (t ? Math.round(t.wear * REPAIR_PER_PCT * 0.5) : 0);
export function service(f, truckId, money) {
  const t = truckById(f, truckId);
  if (!t) return { ok: false, cost: 0 };
  const c = serviceCost(t);
  if (c > getal(money)) return { ok: false, cost: 0 };
  t.wear = 0; f.spent += c;
  return { ok: true, cost: c };
}
// The chance (0..1) that a truck breaks down on a run: nothing under 50 percent wear.
export const breakdownChance = (t) => (t ? clamp((t.wear - 50) / 100, 0, 0.5) : 0);

// --- drivers ------------------------------------------------------------------------------------------------------------------------------------

const FIRST = ['Henk', 'Jelmer', 'Marit', 'Sjoerd', 'Aukje', 'Geert', 'Wietske', 'Bram', 'Lieke', 'Roel'];
const NICK = ['de Remmer', 'Dieselvoet', 'Rustig-aan', 'Koffiekan', 'Zonder-Kaart', 'de Bochtenman', 'Vijfde-Versnelling', 'Diepgang'];
// Candidates for hire this week: deterministic in a seed; the better the skill, the larger the cut of the order price.
export function candidates(seed, count = 3) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const h = hash32(getal(seed) * 31 + i * 17 + 5);
    const skill = Math.round((0.5 + (h % 51) / 100) * 100) / 100;
    out.push({ id: `d${(h % 100000).toString(36)}`, name: `${FIRST[h % FIRST.length]} ${NICK[(h >>> 8) % NICK.length]}`, skill, cut: Math.round((0.18 + skill * 0.2) * 100) / 100 });
  }
  return out;
}
export function hireDriver(f, cand, rank) {
  if (rankOf(rank) < HIRE_RANK) return { ok: false, reason: `Chauffeurs inhuren kan vanaf rang ${HIRE_RANK}.` };
  if (!cand || typeof cand.id !== 'string') return { ok: false, reason: 'Onbekende chauffeur.' };
  if (f.drivers.length >= MAX_DRIVERS) return { ok: false, reason: 'Je hebt al genoeg chauffeurs.' };
  if (f.drivers.some((d) => d.id === cand.id)) return { ok: false, reason: 'Die chauffeur werkt al voor je.' };
  f.drivers.push({ id: cand.id, name: String(cand.name).slice(0, 40), skill: clamp(getal(cand.skill), 0.3, 1), cut: clamp(getal(cand.cut), 0.1, 0.6) });
  return { ok: true };
}
export function fireDriver(f, id) {
  const busy = f.jobs.some((j) => j.driver === id);
  if (busy) return false;
  const n = f.drivers.length;
  f.drivers = f.drivers.filter((d) => d.id !== id);
  return f.drivers.length < n;
}

// --- the hired run -----------------------------------------------------------------------------------------------------------------------------

// A driver and a truck run an order from game second `nowS`. The outcome is fixed now (a hash), the money comes in when it is collected.
// Busy drivers and trucks cannot take a second order; a truck with a lot of wear may break down (late and damaged).
export function dispatch(f, driverId, truckId, order, nowS, rank) {
  const d = f.drivers.find((x) => x.id === driverId), t = truckById(f, truckId), o = readOrder(order);
  if (!d || !t || !o) return { ok: false, reason: 'Kies een chauffeur, een truck en een opdracht.' };
  if (f.jobs.some((j) => j.driver === d.id || j.truck === t.id)) return { ok: false, reason: 'Die chauffeur of truck is al onderweg.' };
  if (rankOf(rank) < o.minRank) return { ok: false, reason: 'Die opdracht is nog te zwaar voor jouw rang.' };
  const roll = (hash32(strHash(o.id) + strHash(d.id)) % 1000) / 1000;
  const breakdown = ((hash32(strHash(o.id) + 77) % 1000) / 1000) < breakdownChance(t);
  const speed = 0.85 + d.skill * 0.35;             // a good driver is faster than the deadline assumes
  const duration = Math.round((o.deadlineS / speed) * (breakdown ? 1.5 : 1));
  const clean = roll < 0.55 + d.skill * 0.4;
  const damagePct = breakdown ? 20 : clean ? 0 : Math.round(10 + (1 - d.skill) * 30);
  const late = Math.max(0, duration - o.deadlineS);
  f.jobs.push({ order: o, driver: d.id, truck: t.id, startS: getal(nowS), endS: getal(nowS) + duration, ok: clean && !breakdown, late: Math.ceil(late / 60), damagePct });
  addKm(t, o.km);
  return { ok: true, endS: getal(nowS) + duration };
}

// Collect the finished runs at game second `nowS`: the player's money (price after lateness and damage, minus the driver's cut) per finished run.
export function collect(f, nowS) {
  const done = [], rest = [];
  for (const j of f.jobs) (getal(nowS) >= j.endS ? done : rest).push(j);
  f.jobs = rest;
  const lines = done.map((j) => {
    const d = f.drivers.find((x) => x.id === j.driver);
    const s = settle(j.order, { timeS: j.endS - j.startS, damagePct: j.damagePct });
    const wage = Math.round(s.pay * (d ? d.cut : 0.3));
    return { orderId: j.order.id, driver: d ? d.name : 'chauffeur', pay: s.pay, wage, net: Math.max(0, s.pay - wage), late: s.late, damagePct: j.damagePct };
  });
  const total = lines.reduce((a, l) => a + l.net, 0);
  f.earned += total;
  return { lines, total };
}
