// The state of the truck career of this player (#1570 tot en met #1576): the fleet with its drivers, the tachograph and the tank, the order he picked at
// the freight exchange, an order taken over from another player and the assist level for reversing. One object per game, written into the savegame
// (savegame.js: `vracht`) and read back with a tolerant loader: an older save without the section starts with an empty fleet and a full tank, a
// damaged section falls back per field and never breaks the rest of the save (compat_saves_test.mjs). Pure: no DOM, no THREE, no clock, no storage.
//
// Samen spelen: everything here is per player. A guest keeps his own state in his own save (a guest never writes the host's state); the trailer
// of another player arrives as `overname` and is paid by the share rules of vrachtkonvooi.js; nothing is host-only.
import { readFleet, newFleet } from './vrachtbedrijf.js';
import { readDriver, newDriver } from './vrachtrijden.js';
import { readOrder, makeBoard, rankOf } from './vrachtbeurs.js';
import { ASSIST } from './vrachtgedrag.js';

export const SAVE_V = 1;
const getal = (v) => (Number.isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function fresh() {
  return { fleet: newFleet(), driver: newDriver(), chosen: null, overname: null, assist: ASSIST.hints, boardSeed: 1, runs: 0, convoyPaid: {} };
}
let state = fresh();

export const vracht = () => state;
export function resetVracht() { state = fresh(); return state; }

// What goes into the savegame: only plain data, bounded.
export function getVrachtSave() {
  return {
    v: SAVE_V,
    fleet: state.fleet, driver: state.driver, chosen: state.chosen, overname: state.overname,
    assist: state.assist, boardSeed: state.boardSeed, runs: state.runs,
    convoyPaid: Object.fromEntries(Object.entries(state.convoyPaid).slice(-200)),
  };
}

// Tolerant loader: every field on its own; a missing or broken section gives the fresh state. The key of the ledger is a string, the value a number.
export function applyVrachtSave(d) {
  const s = fresh();
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    try { s.fleet = readFleet(d.fleet); } catch (e) { s.fleet = newFleet(); }
    try { s.driver = readDriver(d.driver); } catch (e) { s.driver = newDriver(); }
    s.chosen = readOrder(d.chosen);
    const o = d.overname && typeof d.overname === 'object' ? readOrder(d.overname.order) : null;
    s.overname = o ? { order: o, priceLeft: clamp(Math.round(getal(d.overname.priceLeft)) || o.price, 0, o.price), leg: clamp(Math.round(getal(d.overname.leg)), 0, 9), from: clamp(Math.round(getal(d.overname.from)), 0, 15) } : null;
    s.assist = [0, 1, 2].includes(d.assist) ? d.assist : ASSIST.hints;
    s.boardSeed = clamp(Math.round(getal(d.boardSeed)) || 1, 1, 1e9);
    s.runs = clamp(Math.round(getal(d.runs)), 0, 1e7);
    if (d.convoyPaid && typeof d.convoyPaid === 'object') for (const [k, v] of Object.entries(d.convoyPaid).slice(0, 200)) if (typeof k === 'string' && k.length < 100 && Number.isFinite(v)) s.convoyPaid[k] = Math.max(0, Math.round(v));
  }
  state = s;
  return state;
}

// The board of this player at his rank and place; `reroll` gives a new board (a new seed).
export const boardFor = (rank, fromId = 'groningen') => makeBoard(state.boardSeed, rankOf(rank), fromId);
export function rerollBoard() { state.boardSeed = (state.boardSeed % 1e9) + 1; return state.boardSeed; }

// The order the player picked at the exchange (the run takes it on the next round), or null.
export function chooseOrder(order) { const o = readOrder(order); state.chosen = o; return o; }
export function takeChosen() { const o = state.chosen; state.chosen = null; return o; }

// A trailer handed over by another player (vrachtkonvooi.js handOver): the next run is that order, paid with what is left of the price.
export function acceptTakeover(order, priceLeft, leg, from) {
  const o = readOrder(order);
  if (!o) return null;
  state.overname = { order: o, priceLeft: clamp(Math.round(getal(priceLeft)), 0, o.price), leg: clamp(Math.round(getal(leg)), 0, 9), from: clamp(Math.round(getal(from)), 0, 15) };
  return state.overname;
}
export function takeTakeover() { const t = state.overname; state.overname = null; return t; }

// One payment of a convoy or a hand-over counts once (the key is `orderId:leg` or `convoy:id`).
export function payOnceOnce(key, euro) {
  if (typeof key !== 'string' || !key || state.convoyPaid[key] != null) return 0;
  const e = Math.max(0, Math.round(getal(euro)));
  state.convoyPaid[key] = e;
  return e;
}
