// Driving and rest times of the truck driver, in an arcade version of the tachograph (#1573). Fatigue builds up while driving and goes down with
// a break at a parking bay or a truck stop; the tank empties by the kilometre and fills at a truck stop; the police and the inspection give fines for
// driving on past the limit, speeding and an overloaded trailer. Pure: no DOM, no THREE, no clock, no storage, no Math.random (deterministic checks);
// the state is a plain object that the job (sidejob_vracht.js) keeps per driver. scripts/vrachtrijden_test.mjs.
//
// Real rules are scaled down to game seconds: nine hours on the road becomes DAY_MAX_S, a 45 minute break becomes PAUZE_S. The "Realistischer" switch
// (settings) can multiply these limits through `scale`.
//
// Samen spelen: fatigue, tank and fines are per player (each has his own tachograph card), also in a shared truck: the one who drives is the one who tires.
import { DIESEL_PRIJS, VERBRUIK } from './vrachtkosten.js';

export const DRIVE_MAX_S = 1200;     // s of driving before a break is compulsory (a real 4.5 hours)
export const WARN_AT = 0.8;          // part of DRIVE_MAX_S at which the board warns
export const BREAK_S = 45;           // s standing still for a short break (a real 45 minutes)
export const FULL_REST_S = 90;       // s at a stop with a rest (a bed) for a full rest: the day starts again
export const DAY_MAX_S = 5400;       // s of driving per day (a real nine hours)
export const TANK_L = 400;           // l
export const LOW_FUEL = 0.15;        // part of the tank at which the gauge warns
export const REALISTIC_SCALE = 2;   // the setting "Vrachtwagen realistischer": drive and day limits twice as long
export const SPEED_TOLERANCE = 1.1;  // up to ten percent over the limit is free
export const FINE_SPEED_BASE = 40;   // euro
export const FINE_SPEED_PER_MS = 12; // euro per m/s over the tolerance
export const FINE_DRIVE_OVER = 150;  // euro: driving on after the compulsory break
export const FINE_OVERLOAD = 220;    // euro: more than the payload allows
export const REPAIR_PER_PCT = 6;     // euro per percent of damage to the truck

const getal = (v) => (Number.isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function newDriver({ tankL = TANK_L, fuelL = null, scale = 1 } = {}) {
  const cap = clamp(getal(tankL) || TANK_L, 50, 1200);
  return { tankL: cap, fuelL: fuelL == null ? cap * 0.7 : clamp(getal(fuelL), 0, cap), driveS: 0, dayS: 0, restS: 0, fines: 0, finesCount: 0, damagePct: 0, breaks: 0, fullRests: 0, forced: false, warned: false, scale: clamp(getal(scale) || 1, 0.5, 4) };
}

// Read a driver from untrusted input (a save): clamped, or a fresh one.
export function readDriver(raw) {
  if (!raw || typeof raw !== 'object') return newDriver();
  const d = newDriver({ tankL: raw.tankL, fuelL: raw.fuelL, scale: raw.scale });
  d.driveS = clamp(getal(raw.driveS), 0, 1e5); d.dayS = clamp(getal(raw.dayS), 0, 1e6); d.restS = clamp(getal(raw.restS), 0, 1e4);
  d.fines = clamp(Math.round(getal(raw.fines)), 0, 1e7); d.finesCount = clamp(Math.round(getal(raw.finesCount)), 0, 1e5);
  d.damagePct = clamp(getal(raw.damagePct), 0, 100); d.breaks = clamp(Math.round(getal(raw.breaks)), 0, 1e5); d.fullRests = clamp(Math.round(getal(raw.fullRests)), 0, 1e5);
  d.forced = !!raw.forced; d.warned = !!raw.warned;
  return d;
}

// The switch of the settings (truckRealistic) to the limits of this driver; called at the start of a run, so the saved driver keeps no old choice.
export function applyRealism(d, on) { d.scale = on ? REALISTIC_SCALE : 1; return d.scale; }

const lim = (d) => ({ drive: DRIVE_MAX_S * d.scale, day: DAY_MAX_S * d.scale });

// Fatigue 0..1: mostly the time since the last break, a bit the day total. Under 0.5 you notice nothing; over 0.8 the truck drifts and brakes late.
export function fatigue(d) {
  const l = lim(d);
  return clamp(0.85 * (d.driveS / l.drive) + 0.35 * (d.dayS / l.day), 0, 1);
}
export const mustBreak = (d) => d.driveS >= lim(d).drive;
export const dayOver = (d) => d.dayS >= lim(d).day;
export const fuelFraction = (d) => (d.tankL > 0 ? clamp(d.fuelL / d.tankL, 0, 1) : 0);

// What fatigue does to the wheel: a slow sway (rad of steering) and a longer reaction time. Deterministic in the time t (s).
export function fatigueEffects(f, t = 0) {
  const x = clamp(getal(f), 0, 1);
  const amp = Math.max(0, x - 0.6) * 0.18;
  return { sway: amp * Math.sin(getal(t) * 0.9) * Math.cos(getal(t) * 0.37), reaction: 1 + x, microsleep: x >= 0.97 };
}

// One step of the clock. `ctx`: { speed (m/s), spot: null | 'bay' | 'stop' | 'rest' } where the truck stands; 'rest' is a stop with a bed.
// Returns the events of this step: 'warn', 'forced', 'break', 'fullrest', 'dayover'.
export function tick(d, dt, { speed = 0, spot = null } = {}) {
  const ev = [];
  const step = clamp(getal(dt), 0, 5);
  const moving = Math.abs(getal(speed)) > 0.8;
  const l = lim(d);
  if (moving) {
    d.driveS += step; d.dayS += step; d.restS = 0;
    if (!d.warned && d.driveS >= l.drive * WARN_AT) { d.warned = true; ev.push('warn'); }
    if (!d.forced && d.driveS >= l.drive) { d.forced = true; ev.push('forced'); }
    if (d.dayS >= l.day && !d.dayOverSeen) { d.dayOverSeen = true; ev.push('dayover'); }
    return ev;
  }
  if (!spot) return ev; // standing in the road does not count as a break
  d.restS += step;
  const need = (spot === 'rest' ? FULL_REST_S : BREAK_S) * clamp(getal(d.restFactor) || 1, 0.4, 1.5); // een slaapcabine met radio verkort de rust (vrachtbedrijf.js)
  if (d.restS >= need && (d.driveS > 0 || d.dayS > 0 && spot === 'rest')) {
    d.driveS = 0; d.warned = false; d.forced = false; d.breaks++; ev.push('break');
    if (spot === 'rest') { d.dayS = 0; d.dayOverSeen = false; d.fullRests++; ev.push('fullrest'); }
    d.restS = 0;
  }
  return ev;
}

// A break that was not at a rest spot: a short break does not start the day again. Helper for the board text.
export function restHint(d) {
  if (dayOver(d)) return 'Je dagrijtijd is op: rij naar een truckstop met een bed en rust uit.';
  if (mustBreak(d)) return 'Verplichte pauze: zet de truck op een parkeerplaats of bij een truckstop.';
  if (d.driveS >= lim(d).drive * WARN_AT) return 'Je wordt moe: zoek een parkeerplaats voor een pauze.';
  return '';
}

// --- fuel -------------------------------------------------------------------------------------------------------------------------------------------

// Burn fuel for a distance in metres. Heavier load and uphill cost more. Returns the litres burnt; the tank never goes under zero.
export function burn(d, distM, { payloadT = 0, slope = 0, own = true } = {}) {
  const km = Math.max(0, getal(distM)) / 1000;
  const per = (own ? VERBRUIK.eigen : VERBRUIK.leen) * (1 + clamp(getal(payloadT), 0, 40) * 0.012) * (1 + Math.max(0, clamp(getal(slope), -0.15, 0.15)) * 4);
  const l = Math.min(d.fuelL, km * per);
  d.fuelL -= l;
  return l;
}
export const isDry = (d) => d.fuelL <= 0.01;
export const range = (d, { payloadT = 0, own = true } = {}) => (d.fuelL / ((own ? VERBRUIK.eigen : VERBRUIK.leen) * (1 + clamp(getal(payloadT), 0, 40) * 0.012))) * 1000;

// Fill up at a truck stop with a price factor; `litres` null = full. `money` limits what can be bought. Returns { litres, cost }.
export function refuel(d, stopFuelFactor = 1, litres = null, money = Infinity) {
  const room = d.tankL - d.fuelL;
  const price = DIESEL_PRIJS * clamp(getal(stopFuelFactor) || 1, 0.8, 1.4);
  let l = clamp(litres == null ? room : getal(litres), 0, room);
  const afford = money === Infinity ? Infinity : Math.floor(Math.max(0, getal(money)) / price);
  l = Math.min(l, afford);
  const cost = Math.round(l * price);
  d.fuelL += l;
  return { litres: Math.round(l * 10) / 10, cost };
}

// --- fines and damage -------------------------------------------------------------------------------------------------------------------------

export function speedFine(speed, limit) {
  const over = getal(speed) - getal(limit) * SPEED_TOLERANCE;
  if (!(getal(limit) > 0) || over <= 0) return 0;
  return FINE_SPEED_BASE + Math.round(over * FINE_SPEED_PER_MS);
}

// An inspection on the road, deterministic in a seed so a replay gives the same stop. It looks at what you are doing: driving on after the
// compulsory break, an overloaded trailer. Returns the fines as [{ id, text, euro }]; never more than one of each kind per check.
export function inspect(d, { payloadT = 0, maxPayloadT = 24, seed = 0 } = {}) {
  const out = [];
  if (d.forced) out.push({ id: 'rijtijd', text: 'Je reed door na de verplichte pauze', euro: FINE_DRIVE_OVER });
  if (dayOver(d)) out.push({ id: 'dag', text: 'Je dagrijtijd is overschreden', euro: FINE_DRIVE_OVER * 2 });
  if (getal(payloadT) > maxPayloadT) out.push({ id: 'overladen', text: 'De oplegger is overladen', euro: FINE_OVERLOAD });
  void seed;
  return out;
}
// Whether an inspection takes place at a point on the road: about one in `every` checks, deterministic in the seed.
export function inspectionHere(seed, every = 12) {
  let h = Math.imul((Math.floor(getal(seed)) | 0) ^ 0x2545f491, 0x9e3779b1);
  h = (h ^ (h >>> 15)) >>> 0;
  return h % Math.max(1, Math.floor(every)) === 0;
}

export function addFine(d, euro) {
  const e = Math.max(0, Math.round(getal(euro)));
  d.fines += e; if (e > 0) d.finesCount++;
  return e;
}

// Damage to the truck in percent (a bump, a ditch); the repair is paid in the garage (vrachtbedrijf.js).
export function addDamage(d, pct) { d.damagePct = clamp(d.damagePct + Math.max(0, getal(pct)), 0, 100); return d.damagePct; }
export const repairCost = (d) => Math.round(d.damagePct * REPAIR_PER_PCT);
export function repair(d, money = Infinity) {
  const cost = repairCost(d);
  if (money !== Infinity && cost > getal(money)) return { ok: false, cost: 0 };
  d.damagePct = 0;
  return { ok: true, cost };
}
// golf4-g1 (audit vracht #3): what a bump costs, in one place: the damage to the load (shockDamage: a fragile load takes it twice as hard, dangerous 1.5
// times) with a floor of the old 8 to 16 (a crash above CRASH_DROP always hurts a bit), and the damage to the truck itself (a third of the load's).
export function crashCost(dropMs, kind, rnd = Math.random, shock = null) {
  const shk = shock ? shock(dropMs, kind) : 0;
  const cargo = Math.max(shk, Math.round(8 + rnd() * 8));
  return { cargo, truck: Math.round(cargo / 3) };
}
// A truck with a lot of damage is slower: 1 at no damage, 0.7 at a wreck.
export const damageSpeedFactor = (d) => 1 - 0.3 * (clamp(d.damagePct, 0, 100) / 100);
