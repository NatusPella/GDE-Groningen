// The yellow note under the wiper (golf4-g1, audit voertuigen B10). Park your own vehicle on a cycle path or a footway and, after
// a game hour (a minute) with you out of sight, Hoofdagent Wolthuis (the one with the articles, story step h2-bon) leaves a note: EUR 25.
// No towing: the car stays where it is. Only your own vehicle (the hero car, a bought one) and only where a car may not stand;
// one note per parking: the car has to move before it can earn another. Per player: the note goes to the owner (a bought car of a
// guest is a copy at the host, v.coopBezit.slot): he pays from his own money, with the 'parkeerbon' fine of offences.js.
// Pure apart from the tick over the vehicles of a world; the road test is injected so a test needs no map.
import { roadAllowed } from './roadaccess.js';
import { hoofdspeler } from './players.js';

export const BON_BEDRAG = 25;
export const BON_NA_S = 60;       // a game hour
const BON_STAP_S = 1;      // checked once a second
const BON_WEG_M = 12;      // the owner is out of sight: further than this from the vehicle
export const BON_TEKST = 'Parkeerbon van Hoofdagent Wolthuis: artikel 5, lid 2, geparkeerd op het fietspad';

export const isEigen = (v) => !!v && !!(v.isHeroCar || v.playerOwned) && !v.isBike && !v.isScooter && !v.isBoat && !v.isHeli && !v.isPlane && !v.farm;

// Does a car stand where it may not: every road within a few metres is a cycle path or a footway
export function staatVerboden(map, v) {
  if (!map || !map.roadsNear) return false;
  const roads = map.roadsNear(v.x, v.y, 3.5);
  return roads.length > 0 && roads.every((r) => roadAllowed(r, 'auto') === false);
}

// One vehicle, one step of BON_STAP_S. st is the vehicle's own state (v.bon, kept by the caller). Returns true when the note comes now.
export function bonStap(st, dt, { stil, verboden, eigenaarWeg }) {
  if (!stil || !verboden) { st.t = 0; if (!stil) st.klaar = false; return false; }
  if (!eigenaarWeg || st.klaar) return false;
  st.t = (st.t || 0) + dt;
  if (st.t < BON_NA_S) return false;
  st.klaar = true; st.t = 0;
  return true;
}

// Every frame (from updateOffences); pay(slot) settles the note: slot 0 is the host himself.
export function updateParkeerbon(dt, world, pay) {
  if (!world || !world.map || !world.vehicles) return 0;
  world._bonT = (world._bonT || 0) + dt;
  if (world._bonT < BON_STAP_S) return 0;
  const stap = world._bonT; world._bonT = 0;
  const lichamen = [];
  const hs = hoofdspeler(world); if (hs) lichamen.push([0, hs]);
  for (const f of Object.values(world.coopFigures || {})) if (f) lichamen.push([f.slot | 0, f]);
  let n = 0;
  for (const v of world.vehicles) {
    if (!isEigen(v)) continue;
    const st = v.bon || (v.bon = {});
    const stil = !v.driver && !v.road && !v.countryDrive && Math.abs(v.speed || 0) < 0.3;
    if (!stil) { st.t = 0; st.klaar = false; continue; }
    const eigenaar = v.coopBezit && Number.isFinite(v.coopBezit.slot) ? v.coopBezit.slot : 0;
    const l = lichamen.find(([s]) => s === eigenaar);
    const eigenaarWeg = !l || Math.hypot((l[1].x || 0) - v.x, (l[1].y || 0) - v.y) > BON_WEG_M;
    if (bonStap(st, stap, { stil, verboden: staatVerboden(world.map, v), eigenaarWeg })) { pay(eigenaar, v); n++; }
  }
  return n;
}
