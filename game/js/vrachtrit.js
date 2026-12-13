// The glue of the truck career (#1570 to #1574): plan one run from the freight exchange (which order, where to), and the per-frame step of the road
// (tachograph, fuel, rest spots, fines), as pure functions with the world injected as small functions. sidejob_vracht.js calls these and only moves
// the vehicle and the messages; scripts/vrachtrit_test.mjs tests them without a world.
//
// Samen spelen: a run belongs to the player who took the order (his rank, his tachograph, his money); the world functions are the same for all.
import { makeBoard, eligibility, readOrder, classOf, priceFor, deadlineFor, loadSeconds, unloadSeconds, KIND_SPEED, MAX_PAYLOAD_T } from './vrachtbeurs.js';
import { PLACES, placeById, TRUCK_STOPS } from './vrachtplaces.js';
import * as R from './vrachtrijden.js';
import { massHandling, totalMass, shockDamage } from './vrachtgedrag.js';

const getal = (v) => (Number.isFinite(v) ? v : 0);
const byName = new Map(PLACES.map((p) => [p.name, p.id]));
export const placeIdByName = (name) => byName.get(name) || null;

export const STOP_R = 260;   // m: within this distance of a truck stop's place you stand at the stop

// Plan the run. `w` is the world as functions: placeAt(x, y) -> a place name or null, placeXY(name) -> { x, y } or null, snap(x, y) -> { x, y } on a road
// or null, fallback() -> { x, y, name } (a nearby street point). `round` picks one order from the board. The result is { order, dest, real, board }:
// `real` is true when the order's own destination was found in the world; otherwise the run goes to the fallback point and the order is recalculated
// for the real distance, so the price and the deadline always match what the player drives.
export function planRun({ seed = 0, rank = 1, round = 0, x = 0, y = 0, w = {}, forced = null }) {
  const here = placeIdByName(w.placeAt && w.placeAt(x, y)) || 'groningen';
  const board = makeBoard(seed, rank, here).filter((o) => eligibility(o, rank).ok);
  // een gekozen opdracht van het beursscherm of een overgenomen oplegger gaat voor het bord (forced: een geldige opdracht)
  const pick = forced && readOrder(forced);
  if (pick || board.length) {
    const order = pick || board[Math.abs(Math.floor(getal(round))) % board.length];
    const to = placeById(order.to);
    const xy = w.placeXY && to ? w.placeXY(to.name) : null;
    const snapped = xy && w.snap ? w.snap(xy.x, xy.y) : null;
    if (snapped) return { order, dest: { x: snapped.x, y: snapped.y, name: to.name }, real: true, board };
  }
  const fb = w.fallback ? w.fallback() : { x: x + 600, y, name: 'de weg' };
  const km = Math.max(0.3, Math.hypot(fb.x - x, fb.y - y) / 1000);
  const base = pick || board[0] || readOrder({ cargo: 'cement', from: here, to: here === 'groningen' ? 'haren' : 'groningen' });
  const cls = classOf(km < 2 ? 2 : km);
  const lo = loadSeconds(base.tons), un = unloadSeconds(base.tons);
  const order = { ...base, ...(pick ? { id: base.id } : {}), cls: km >= 14 ? cls : 'short', km: Math.round(km * 10) / 10, loadS: lo, unloadS: un, deadlineS: deadlineFor(km, km >= 14 ? cls : 'short', lo, un), price: pick ? base.price : priceFor(km, base.tons, base.kind, km >= 14 ? cls : 'short') };
  return { order, dest: { x: fb.x, y: fb.y, name: fb.name || 'de weg' }, real: false, board };
}

// The handling of the truck with this order's load.
export function runHandling(base, order) {
  return massHandling(base, totalMass(order.trailer, order.tons), { kind: order.kind });
}

// Which truck stop the position is at: needs the world's place positions. Returns { stop, kind: 'rest' | 'bay' } or null.
export function stopAt(x, y, placeXY) {
  if (!placeXY) return null;
  for (const s of TRUCK_STOPS) {
    const p = placeById(s.at), xy = p && placeXY(p.name);
    if (xy && Math.hypot(xy.x - x, xy.y - y) <= STOP_R) return { stop: s, kind: s.rest ? 'rest' : 'bay' };
  }
  return null;
}

// One frame of the road. `st` = { driver, order, fineAt (s), lastSpeed, t (s) }; `f` = { dt, speed, x, y, placeXY, own }.
// Returns { events: [{ id, text, euro? }], sway (rad/s to add to the heading), dry (tank empty), refuel: { litres, cost } | null, shock (m/s speed lost) }.
export function roadStep(st, f) {
  const d = st.driver, o = st.order, out = { events: [], sway: 0, dry: false, refuel: null, shock: 0 };
  const at = stopAt(f.x, f.y, f.placeXY);
  const stopped = Math.abs(f.speed) < 1.2;
  for (const e of R.tick(d, f.dt, { speed: f.speed, spot: at && stopped ? at.kind : null })) {
    if (e === 'warn') out.events.push({ id: 'warn', text: 'Je wordt moe: zoek een parkeerplaats of truckstop voor een pauze.' });
    if (e === 'forced') out.events.push({ id: 'forced', text: 'Verplichte pauze! Rij door en je krijgt een boete bij een controle.' });
    if (e === 'dayover') out.events.push({ id: 'dayover', text: 'Je dagrijtijd is op. Een volledige rust kan bij een truckstop met een bed.' });
    if (e === 'break') out.events.push({ id: 'break', text: 'Pauze genomen: je bent weer fris.' });
    if (e === 'fullrest') out.events.push({ id: 'fullrest', text: 'Goed uitgerust: je dagrijtijd begint opnieuw.' });
  }
  const fat = R.fatigue(d);
  if (fat > 0.6 && !stopped) out.sway = R.fatigueEffects(fat, st.t).sway;
  const dist = Math.abs(f.speed) * f.dt;
  R.burn(d, dist, { payloadT: o ? o.tons : 0, own: f.own !== false });
  if (R.isDry(d)) { out.dry = true; if (!st.dryTold) { st.dryTold = true; out.events.push({ id: 'dry', text: 'De tank is leeg! Rol naar een truckstop.' }); } }
  else if (R.fuelFraction(d) < R.LOW_FUEL && !st.lowTold) { st.lowTold = true; out.events.push({ id: 'low', text: 'Bijna geen diesel meer: tank bij een truckstop.' }); }
  if (R.fuelFraction(d) > 0.5) { st.lowTold = false; st.dryTold = false; }
  if (at && stopped && R.fuelFraction(d) < 0.8) out.refuel = { stop: at.stop, factor: at.stop.fuel };
  // speed fine for loads with a limit (dangerous, oversize), at most once per ten seconds
  const lim = o ? KIND_SPEED[o.kind] || 0 : 0;
  const fine = lim ? R.speedFine(Math.abs(f.speed), lim) : 0;
  if (fine > 0 && st.t - (st.fineAt ?? -Infinity) > 10) { st.fineAt = st.t; out.events.push({ id: 'speed', text: `Flitser! Met ${o.kind === 'oversize' ? 'overmaatse' : 'gevaarlijke'} lading mag je niet harder dan ${Math.round(lim * 3.6)} km/u: boete €${fine}.`, euro: fine }); }
  if (st.lastSpeed != null) out.shock = Math.max(0, st.lastSpeed - Math.abs(f.speed));
  st.lastSpeed = Math.abs(f.speed);
  return out;
}

export { MAX_PAYLOAD_T, shockDamage };
