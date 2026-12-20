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
import { updateParkeerbon, updateParkeerwachten, BON_BEDRAG, BON_TEKST } from './parkeerbon.js'; // golf4-g1 (B10): the yellow note of Hoofdagent Wolthuis
import { startRaamboete, tikRaamboete, agentAfstandVan } from './police/raamboete.js'; // #1624: de boete aan het raam
import { roodGevolg } from './roodgevolg.js'; // #1624: door rood heeft gevolgen
import { BON_SOORTEN } from './parkeerbeleid.js'; // de bonnen van het parkeerbeleid van de gemeente (achteraan: de soorten gaan op volgorde over de lijn)
import { getSettings } from './settings.js';
import { chargeMoneyExact } from './wallet.js';
import { reportCrime } from './crime.js';
import { signalTick } from './signalcheck.js'; // golf4-g1 (B8): a sharp turn without a signal gets a word from the agent, no fine
import { SPEED_MARGIN_KMH, MIN_LIMIT_KMH, legalLimitKmh, limitCtx } from './speedlimit.js'; // the same margin as the speed camera, and the sign in the HUD shows it

export const OFFENCE_FINE = { roodLicht: 50, tegenVerkeer: 60, teHard: 45, zonderKnipper: 0, parkeerbon: BON_BEDRAG, ...Object.fromEntries(Object.entries(BON_SOORTEN).map(([k, [euro]]) => [k, euro])) }; // zonderKnipper: only a word (B8); the kinds go over the wire by index, so new ones go at the end
const OFFENCE_TEXT = {
  roodLicht: 'Door rood gereden',
  tegenVerkeer: 'Tegen het verkeer in gereden',
  teHard: 'Te hard gereden',
  parkeerbon: BON_TEKST,
  ...Object.fromEntries(Object.entries(BON_SOORTEN).map(([k, [, tekst]]) => [k, tekst])),
  zonderKnipper: 'Agent: afslaan zonder te knipperen, meneer? Dat kost niks, doe het toch',
};
const COOLDOWN_S = { roodLicht: 20, tegenVerkeer: 45, teHard: 60, zonderKnipper: 90, parkeerbon: 0, ...Object.fromEntries(Object.keys(BON_SOORTEN).map((k) => [k, 0])) };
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
  // #1624: een agent dichtbij en hooguit één ster: de boete komt aan het raam (stop en betaal, of rij door); anders de directe boete van altijd
  if (!world.raamBoete) {
    const rb = startRaamboete({ kind, sterren: world.wanted || 0, geld: world.money || 0, agentAfstand: agentAfstandVan(world, x, y), tijd: world.time || 0 });
    if (rb) { world.raamBoete = rb; world.addMessage(rb.tekst, 5, { kind: 'politie', key: 'raamboete' }); return 0; }
  }
  return settle(world, kind);
}
// elk beeld: wat doet de bestuurder met de agent aan zijn raam? Betalen en weigeren hebben elk hun gevolg; een ster alleen bij weigeren.
function tikRaamboetes(world) {
  const rb = world.raamBoete;
  if (!rb) return;
  const p = hoofdspeler(world), v = p && p.inVehicle;
  const uit = tikRaamboete(rb, { tijd: world.time || 0, snelheid: v ? v.speed : 0, agentAfstand: agentAfstandVan(world, p ? p.x : 0, p ? p.y : 0) });
  if (uit === 'wacht') return;
  world.raamBoete = null;
  if (uit === 'geweigerd') {
    world.addMessage('Je rijdt door terwijl de agent een boete schrijft: nu ben je gezocht.', 5, { kind: 'politie', key: 'raamweigerd' });
    reportCrime(world, 'boeteWeigeren', { seen: true, severity: 70, maxStars: 1 });
  } else charge(world, rb.bedrag, uit === 'betaald' ? 'De agent schrijft de boete uit' : OFFENCE_TEXT[rb.kind] + ', de boete komt per post');
}
// door rood: het kruisende verkeer reageert (toeter, een zin), zonder schade, ster of geld
function gevolgRood(world, v) {
  const lijst = (world.vehicles || []).map((o) => ({ x: o.x, y: o.y, speed: o.speed, isPlayer: o === v || o.driver === 'player' || o.coopBestuurder > 0 }));
  const r = roodGevolg(lijst, { x: v.x, y: v.y, angle: v.angle }, world.time || 0);
  const ev = world.audioEvents || (world.audioEvents = []);
  for (const c of r.claxon) ev.push({ kind: 'horn', x: c.x, y: c.y, low: 1 });
  if (!r.tekst) return;
  if (v.coopBestuurder > 0) { if (world.coopMeld) world.coopMeld(v.coopBestuurder, r.tekst); } else world.addMessage(r.tekst, 3.5, { kind: 'politie', key: 'roodgevolg' });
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
        gevolgRood(world, v);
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
  // de wettelijke limiet van deze weg in deze richting nu: dezelfde als het bord langs de weg, de AI en het bordje bij de meter
  const limit = road ? legalLimitKmh(road, v.x, v.y, limitCtx(world.map, road, v.x, v.y, v.angle, world.clock, world.weather)) : 0;
  if (mode === 'auto' && speedingBy(speed, limit)) s.fast += dt; else s.fast = 0;
  if (s.fast >= SPEED_S) { paid += report('teHard', v.x, v.y); s.fast = 0; }
  return paid;
}

// Every frame. probes: { signalsNear(x, y) -> heads, phaseFor(head, angle) -> 'red'|... }
export function updateOffences(dt, world, probes = {}) {
  if (!dt) return 0;
  guestOffences(dt, world, probes);
  tikRaamboetes(world);
  // the note under the wiper: the host's own vehicle pays with his money, a guest's vehicle sends him the fine (coopVerkeersboete)
  const betaalBon = (slot, v, soort) => { const kind = soort || 'parkeerbon'; if (slot > 0) { if (typeof world.coopVerkeersboete === 'function') world.coopVerkeersboete(slot, kind); } else settle(world, kind); };
  updateParkeerbon(dt, world, betaalBon, getSettings().parkeerbeleid !== false);
  updateParkeerwachten(dt, world, (slot, v, soort) => { // de bon van de wacht: het geld van de host gaat via wallet.js (reden 'parking'), een gast betaalt zelf
    if (slot > 0 || !soort) return betaalBon(slot, v, soort);
    const taken = chargeMoneyExact(world, OFFENCE_FINE[soort] || 0, 'parking');
    world.addMessage(`${OFFENCE_TEXT[soort]}: boete €${taken}`, 5, { kind: 'politie', key: 'roadfine' });
  }); // de wacht loopt elke frame, de bon valt als hij hem schrijft
  const p = hoofdspeler(world), v = p && p.inVehicle;
  if (!v || v.isHeli || v.isBoat || v.wrecked || exempt(world, v)) { idle(st); return 0; }
  const mode = travelModeOf(world);
  if (mode !== 'auto' && mode !== 'fiets') { idle(st); return 0; }
  return stepOffences(st, dt, world, v, mode, probes, (kind, x, y) => reportOffence(world, kind, x, y));
}

// --- Samen spelen (golf4-g1, audit 3 B2; geld per speler, #429) -------------------------------------------------------------------
// Een gast rijdt in de simulatie van wie het spel opende (coopbestuur.js world.coopRijders), dus daar staan ook de agenten en de
// verkeerslichten. Eerst betaalde alleen wie het spel opende voor door rood, spookrijden en te hard; een gast in dezelfde straat nooit. Nu ziet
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
