// A fixed line service for a wagenpark (#1375): a line with stops and a timetable that repeats, run by the crew in turns. Pure: no DOM, no clock, no network (scripts/crewroles_test.mjs).
// The line (stops, interval) comes from the real bus lines of the world; the Lijn van Dries (vervoer.js) is the first. A run is one trip along all stops. Who drives is the helm of the crew
// (crewroles.bestuurder: the line driver, or the deputy when he is away); the dispatcher and the controller earn their share through the crew's own distribution (loopbaansamen.boek),
// per player (#429): everyone gets his share in his own wallet, once per run id. Nobody needs to be the host.
import * as S from './loopbaansamen.js';
import { bestuurder } from './crewroles.js';

export const STOP_FEE = 3;            // euro per stop, new money like the team bonus
export const PER_PASSENGER = 0.8;
export const MAX_STOPS = 40;
export const MIN_INTERVAL_S = 60;
const whole = (x, max) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(max, Math.floor(Number(x)))) : 0);

// A service from raw data (the stops come from the line of the map), or null when it makes no sense (fewer than two stops).
export function maakDienst({ id, naam = '', haltes = [], intervalS = 600, eersteS = 0 } = {}) {
  const lijst = (Array.isArray(haltes) ? haltes : []).filter((h) => h && typeof h.id === 'string' && h.id).slice(0, MAX_STOPS).map((h) => ({ id: h.id.slice(0, 24), naam: String(h.naam || h.id).slice(0, 40) }));
  if (typeof id !== 'string' || !id || lijst.length < 2) return null;
  return { id: id.slice(0, 24), naam: String(naam).slice(0, 40), haltes: lijst, intervalS: Math.max(MIN_INTERVAL_S, whole(intervalS, 86400)), eersteS: whole(eersteS, 86400) };
}
// A service on a real bus line of the map (busroutes.prepareLine: { id, ref, name, stops: [{ s, x, y }] }): the stops of the line are the stops of the service, named by number
// (the data has no usable stop names). Null for a line with fewer than two stops. The interval follows the length: about 1 km per minute at bus speed, with a minimum of 10 minutes.
export function dienstVanLijn(line, { eersteS = 0, intervalS = null } = {}) {
  if (!line || !Array.isArray(line.stops) || line.stops.length < 2) return null;
  const haltes = line.stops.slice(0, MAX_STOPS).map((st, i) => ({ id: `${line.id || line.ref || 'lijn'}-h${i + 1}`, naam: i === 0 ? 'Beginhalte' : i === line.stops.length - 1 ? 'Eindhalte' : `Halte ${i + 1}` }));
  const iv = intervalS != null ? intervalS : Math.max(600, Math.round(((line.length || 0) / 1000) * 60 / 60) * 60 + 600);
  return maakDienst({ id: String(line.id || line.ref || 'lijn'), naam: line.name || 'De lijn', haltes, intervalS: iv, eersteS });
}
export const vertrek = (d, k) => d.eersteS + whole(k, 1e6) * d.intervalS;
// The next run that has not left yet at time t (seconds of the game day): { k, om }.
export function volgendeRit(d, t) {
  const nu = Math.max(0, Number(t) || 0);
  const k = nu <= d.eersteS ? 0 : Math.ceil((nu - d.eersteS) / d.intervalS);
  return { k, om: vertrek(d, k) };
}
// The timetable for the screen: the next n departures.
export const rooster = (d, t, n = 4) => { const v = volgendeRit(d, t); return Array.from({ length: Math.max(0, Math.min(12, n)) }, (_, i) => ({ k: v.k + i, om: vertrek(d, v.k + i) })); };

// Who does what in a run: the helm drives; the other members who take part take their role's task. { rijder, anderen: [{ slot, rol }] }, rijder null without anyone at the helm.
export function ritPlan(c) {
  const rijder = bestuurder(c);
  return { rijder, anderen: S.meeLeden(c).filter((s) => s !== rijder).map((s) => ({ slot: s, rol: S.rolVan(c, s) })) };
}
// A finished run: stops served and the passengers per stop (an array, one number per stop served) and how many tickets the controller validated. Books the crew's team bonus once per run
// (the run id is `lijn:<service>:<k>`): the base is what the line earned; each member's input is what he did (stops for the driver, half the stops for the dispatcher, tickets for the controller).
// Returns the booking of loopbaansamen.boek (or null: already booked, or nobody to share with) plus the base.
export function rondRitAf(c, d, k, { passagiers = [], gevalideerd = 0 } = {}) {
  if (!c || !d || S.isOpgeheven(c)) return null;
  const haltes = Math.min(d.haltes.length, Math.max(0, passagiers.length || d.haltes.length));
  const pax = (Array.isArray(passagiers) ? passagiers : []).slice(0, d.haltes.length).reduce((a, b) => a + whole(b, 500), 0);
  const basis = Math.round(haltes * STOP_FEE + pax * PER_PASSENGER);
  const plan = ritPlan(c);
  const eigenRonde = !c.ronde;
  if (eigenRonde) S.beginRonde(c, `lijn${d.id}`.slice(0, 32));
  for (const { slot, rol } of [{ slot: plan.rijder, rol: 'rijder' }, ...plan.anderen]) {
    if (!Number.isInteger(slot)) continue;
    const inzet = rol === 'rijder' ? haltes : rol === 'Controleur' ? Math.max(1, whole(gevalideerd, 500)) : Math.max(1, Math.ceil(haltes / 2));
    S.zetInzet(c, slot, inzet);
  }
  const boeking = S.boek(c, `lijn:${d.id}:${whole(k, 1e6)}`, basis);
  if (eigenRonde) S.eindeRonde(c);
  return { basis, boeking };
}
export const dienstTekst = (d) => `${d.naam || 'De lijn'}: ${d.haltes[0].naam} tot ${d.haltes[d.haltes.length - 1].naam}, elke ${Math.round(d.intervalS / 60)} minuten.`;
