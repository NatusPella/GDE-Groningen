// Traffic offences an agent can see (#43, step 2): running a red light, driving
// against the one-way, speeding. Each costs a fine, nothing more: no star, no
// warning card (#125). Only when an agent is watching, and each kind has its own
// pause. The phone in the hand lives in trafficlaw.js. The detection is pure
// (positions in, a kind out); updateOffences does the bookkeeping and takes the
// traffic lights as a probe, so this file needs no renderer.
import { travelModeOf, vehicleMode, oneWayFor } from './roadaccess.js';
import { gastVrijgesteld } from './flitspaalrules.js';
import { exempt, charge, agentWatching, roadUnder } from './trafficlaw.js';
import { hoofdspeler } from './players.js';
import { updateParkeerbon, BON_BEDRAG, BON_TEKST } from './parkeerbon.js'; // golf4-g1 (B10): the yellow note of Hoofdagent Wolthuis
import { stapSchadevrij, resetSchadevrij, preekStap, ROOK_GEZONDHEID, SCHADEVRIJ_TEKST } from './schadevrij.js'; // #1628: vijf schadevrije kilometers in je eigen voertuig leveren een kleine uitkering
import { isEigen } from './parkeerbon.js';
import { noteMoney } from './finance.js';
import { signalTick } from './signalcheck.js'; // golf4-g1 (B8): a sharp turn without a signal gets a word from the agent, no fine
import { SPEED_MARGIN_KMH, MIN_LIMIT_KMH } from './speedlimit.js'; // the same margin as the speed camera, and the sign in the HUD shows it

export const OFFENCE_FINE = { roodLicht: 50, tegenVerkeer: 60, teHard: 45, zonderKnipper: 0, parkeerbon: BON_BEDRAG }; // zonderKnipper: only a word (B8); the kinds go over the wire by index, so new ones go at the end
const OFFENCE_TEXT = {
  roodLicht: 'Door rood gereden',
  tegenVerkeer: 'Tegen het verkeer in gereden',
  teHard: 'Te hard gereden',
  parkeerbon: BON_TEKST,
  zonderKnipper: 'Agent: afslaan zonder te knipperen, meneer? Dat kost niks, doe het toch',
};
const COOLDOWN_S = { roodLicht: 20, tegenVerkeer: 45, teHard: 60, zonderKnipper: 90, parkeerbon: 0 };
const WATCH_M = 45;
const MOVING_MS = 3;
const LINE_REACH_M = 5; // sideways reach of a stop line
const WRONG_WAY_DOT = -0.6;
const WRONG_WAY_S = 2;
const SPEED_S = 1.5;

// Did a vehicle that went from (px,py) to (x,y), heading `angle`, cross this
// head's stop line in the direction of travel? head: { x, y, hx, hy }.
export function crossedStopLine(px, py, x, y, angle, head) {
  const hl = Math.hypot(head.hx, head.hy) || 1;
  const hx = head.hx / hl, hy = head.hy / hl;
  const before = (px - head.x) * hx + (py - head.y) * hy;
  const after = (x - head.x) * hx + (y - head.y) * hy;
  if (before >= 0 || after < 0) return false;
  if (Math.abs(-(x - head.x) * hy + (y - head.y) * hx) > LINE_REACH_M) return false;
  return Math.cos(angle) * hx + Math.sin(angle) * hy > 0.7;
}

// Is a heading against the direction of a one-way road, at its nearest segment?
export function againstOneWay(road, x, y, angle) {
  if (!road || !road.oneway || !road.pts || road.pts.length < 2) return false;
  let best = Infinity, dot = 0;
  const p = road.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l2 = dx * dx + dy * dy;
    if (l2 < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (d < best) { best = d; dot = (Math.cos(angle) * dx + Math.sin(angle) * dy) / Math.sqrt(l2); }
  }
  return dot < WRONG_WAY_DOT;
}

export function speedingBy(speedMs, limitKmh) {
  if (!(limitKmh >= MIN_LIMIT_KMH)) return false;
  return Math.abs(speedMs) * 3.6 > limitKmh + SPEED_MARGIN_KMH;
}

const mkState = () => ({ cool: {}, wrong: 0, fast: 0, px: null, py: null, scanT: 0, road: null });
const st = mkState();
export function resetOffences() { Object.assign(st, mkState()); }

// Fine an offence if an agent sees it and the pause for that kind is over.
// Returns the amount paid (0: not seen, paused or no money).
function reportOffence(world, kind, x, y) {
  if (!seenOffence(st, world, kind, x, y)) return 0;
  return settle(world, kind);
}
// the fine, or for a kind without one (OFFENCE_FINE 0) only the agent's word: no money, no star
function settle(world, kind) {
  if (OFFENCE_FINE[kind] > 0) return charge(world, OFFENCE_FINE[kind], OFFENCE_TEXT[kind]);
  world.addMessage(OFFENCE_TEXT[kind], 4, { kind: 'politie', key: 'roadword' });
  return 0;
}
// seen by an agent and not in its pause: starts the pause of that kind for this driver
function seenOffence(s, world, kind, x, y) {
  const now = world.time || 0;
  if (now < (s.cool[kind] || 0)) return false;
  if (!agentWatching(world, x, y, WATCH_M)) return false;
  s.cool[kind] = now + COOLDOWN_S[kind];
  return true;
}
const idle = (s) => { s.px = null; s.wrong = s.fast = 0; };

// One driver, one frame: s is his own state (pauses, counters, last position), report(kind, x, y) -> amount.
function stepOffences(s, dt, world, v, mode, probes, report) {
  let paid = 0;
  const speed = Math.abs(v.speed || 0);
  if (probes.signalsNear && probes.phaseFor && s.px !== null && speed > MOVING_MS) {
    for (const h of probes.signalsNear(v.x, v.y)) {
      if (h.bike || h.broken) continue;
      if (crossedStopLine(s.px, s.py, v.x, v.y, v.angle, h) && probes.phaseFor(h, v.angle) === 'red') {
        paid += report('roodLicht', v.x, v.y);
        break;
      }
    }
  }
  s.px = v.x; s.py = v.y;
  if (mode === 'auto' && signalTick(s.sig || (s.sig = {}), dt, v, world.time || 0)) report('zonderKnipper', v.x, v.y);
  s.scanT -= dt;
  if (s.scanT <= 0) {
    s.scanT = 0.25;
    s.road = world.map ? roadUnder(world.map, v.x, v.y, v.z || 0) : null;
  }
  const road = s.road;
  if (road && speed > MOVING_MS && v.speed > 0 && oneWayFor(road, mode) && againstOneWay(road, v.x, v.y, v.angle)) s.wrong += dt; else s.wrong = 0;
  if (s.wrong >= WRONG_WAY_S) { paid += report('tegenVerkeer', v.x, v.y); s.wrong = 0; }
  const limit = road && road.speed ? road.speed * 3.6 : 0;
  if (mode === 'auto' && speedingBy(speed, limit)) s.fast += dt; else s.fast = 0;
  if (s.fast >= SPEED_S) { paid += report('teHard', v.x, v.y); s.fast = 0; }
  return paid;
}

// #1628: de teller van de schadevrije kilometers van de hoofdspeler in zijn eigen voertuig; elke andere bestuurder begint opnieuw.
const schadevrij = {};
function schadevrijTik(dt, world, v) {
  if (!v || !isEigen(v) || v.wrecked) { resetSchadevrij(schadevrij); schadevrij.voertuig = null; return; }
  if (schadevrij.voertuig !== v) { resetSchadevrij(schadevrij); schadevrij.voertuig = v; }
  const preek = (schadevrij.preek || (schadevrij.preek = {}));
  const woord = preekStap(preek, world.time || 0, { health: v.health, agentKijkt: v.health <= ROOK_GEZONDHEID && (world.time || 0) >= (preek.tot || 0) && agentWatching(world, v.x, v.y, WATCH_M) });
  if (woord) world.addMessage(woord, 5, { kind: 'politie', key: 'rookpreek' }); // geen boete, geen ster
  const euro = stapSchadevrij(schadevrij, dt, { speed: v.speed, health: v.health });
  if (euro > 0) {
    noteMoney('Verzekering');
    world.money = (world.money || 0) + euro;
    world.addMessage(`${SCHADEVRIJ_TEKST}: +${euro} euro`, 4, { kind: 'tip', key: 'schadevrij' });
  }
}

// Every frame. probes: { signalsNear(x, y) -> heads, phaseFor(head, angle) -> 'red'|... }
export function updateOffences(dt, world, probes = {}) {
  if (!dt) return 0;
  guestOffences(dt, world, probes);
  // the note under the wiper: the host's own vehicle pays with his money, a guest's vehicle sends him the fine (coopVerkeersboete)
  updateParkeerbon(dt, world, (slot) => { if (slot > 0) { if (typeof world.coopVerkeersboete === 'function') world.coopVerkeersboete(slot, 'parkeerbon'); } else settle(world, 'parkeerbon'); });
  const p = hoofdspeler(world), v = p && p.inVehicle;
  schadevrijTik(dt, world, v);
  if (!v || v.isHeli || v.isBoat || v.wrecked || exempt(world, v)) { idle(st); return 0; }
  const mode = travelModeOf(world);
  if (mode !== 'auto' && mode !== 'fiets') { idle(st); return 0; }
  return stepOffences(st, dt, world, v, mode, probes, (kind, x, y) => reportOffence(world, kind, x, y));
}

// --- Samen spelen (golf4-g1, audit 3 B2; geld per speler, #429) -------------------------------------------------------------------
// Een gast rijdt in de simulatie van wie het spel opende (coopbestuur.js world.coopRijders), dus daar staan ook de agenten en de
// verkeerslichten. Eerst betaalde alleen de host voor door rood, spookrijden en te hard; een gast in dezelfde straat nooit. Nu ziet
// de host de overtreding van elke rijdende gast met dezelfde regels (een agent kijkt, een pauze per soort, per gast zijn eigen
// tellers) en meldt hij hem alleen aan die gast (world.coopVerkeersboete -> bericht 'verkeersboete'). De gast betaalt zelf, uit
// zijn eigen geld en met zijn eigen boetebeleid (gastVerkeersboete): de host kent dat geld niet. Geen hostrecht: zelfde boete, zelfde kans.
export const OFFENCE_KINDS = Object.keys(OFFENCE_FINE);
export function guestOffences(dt, world, probes = {}) {
  const rijders = world && world.coopRijders, uit = [];
  if (!rijders || !world.coopNet || world.coopNet.role !== 'host') return uit;
  for (const r of Object.values(rijders)) {
    const v = r && r.v, slot = r && r.slot;
    if (!(slot > 0) || !v || v.coopBestuurder !== slot) continue;
    const s = r.offence || (r.offence = mkState());
    const mode = vehicleMode(v);
    if (gastVrijgesteld(v) || (mode !== 'auto' && mode !== 'fiets')) { idle(s); continue; }
    stepOffences(s, dt, world, v, mode, probes, (kind, x, y) => {
      if (!seenOffence(s, world, kind, x, y)) return 0;
      uit.push({ slot, kind });
      if (typeof world.coopVerkeersboete === 'function') world.coopVerkeersboete(slot, kind);
      return 1;
    });
  }
  return uit;
}
// De gast: het bericht van de gastheer wordt een boete uit zijn eigen geld. Geeft het betaalde bedrag (0: onbekende soort).
export function gastVerkeersboete(world, kind) {
  if (!world || !Object.hasOwn(OFFENCE_FINE, kind)) return 0;
  return settle(world, kind);
}
