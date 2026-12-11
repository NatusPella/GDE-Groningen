// The planner of the air traffic control (29-11): from what the flight does to the next tower line. Pure, no DOM, no audio, no THREE.
// atc.js feeds it a context each tick (observe), asks for the next line (nextEntry) and plays it (commit after the voice started).
// The lines are in atcdata.js; the test is scripts/atc_test.mjs.
//
// Rules:
//  - one situation (a set in atcdata.js) per event: take-off, landing, traffic, weather, emergencies, missions;
//  - never the same variant twice in a row and not one of the last RECENT lines of any set (as long as there are other variants);
//  - a routine line waits for its turn (a gap after every line) and expires when it is stale; an emergency line goes first,
//    removes the waiting routine lines and is the only one that may follow a line at once;
//  - the en-route information comes every 80 to 140 s (longer with `chill`), traffic and weather first, never twice in 2 minutes;
//  - nothing is said on the ground when the player is not at a station; a grass strip has no tower, so its lines are a field report.
// Samen spelen: local per player; the state is not saved and not shared.
import { SETS, STATIONS } from './atcdata.js';

export const TUNING = {
  routineGapS: 9,         // silence between two routine lines
  emergencyGapS: 1.2,     // an emergency may follow a line almost at once
  routineTtlS: 20,        // a routine line that could not be spoken within this time is dropped (stale)
  emergencyTtlS: 6,
  routeEveryS: [80, 140], // en-route information
  routeFirstS: [30, 50],  // the first one after take-off
  chillFactor: 1.4,       // Ontspannen: calmer, so a longer wait between the en-route lines
  keyCooldownS: 25,       // the same situation (set) not again within this time
  trafficCooldownS: 120,
  recent: 6,
  stormEveryS: 90, tooFastEveryS: 40, emergencyEveryS: 18,
  lowAgl: 16, lowVz: -2.5, lowMinSpeed: 20, lowNearStationM: 450, // too low
  fastSpeed: 68,          // the plane's vmax is 70
  leaveM: 6500, backM: 5000,
  flareAgl: 22, landingAgl: 140, landingM: 1000, flareM: 500, approachAgl: 300,
};

export const stationById = (id) => STATIONS.find((s) => s.id === id) || null;

export function createAtc() {
  return {
    queue: [], last: {}, recent: [], keyAt: {}, spokenAt: -Infinity, nextRouteAt: null, prev: null, played: 0,
    f: { inside: null, approached: {}, landed: {}, flared: {}, rollSaid: false, routeIdx: 0, balloonSaid: false },
  };
}

// Default random source for ATC voice-line variety (not security relevant).
let rngState = (Date.now() ^ 0x9e3779b9) >>> 0;
const defaultRng = () => {
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (r, [a, b]) => a + r() * (b - a);

// --- the choice of a variant ----------------------------------------------------------------------------------------------------------
export function pickLine(st, key, rng = defaultRng) {
  const set = SETS[key];
  if (!set) return null;
  const n = set.lines.length;
  const lastI = st.last[key];
  const recentIds = new Set(st.recent);
  const id = (i) => `${key}#${i}`;
  let pool = [];
  for (let i = 0; i < n; i++) if (i !== lastI && !recentIds.has(id(i))) pool.push(i);
  if (!pool.length) for (let i = 0; i < n; i++) if (i !== lastI) pool.push(i);
  if (!pool.length) pool = [0];
  const i = pool[Math.floor(rng() * pool.length) % pool.length];
  return { key, index: i, uid: id(i), speaker: set.speaker, text: set.lines[i], prio: set.prio, tone: set.tone };
}

// --- the queue ----------------------------------------------------------------------------------------------------------------------------
// Ask for a situation. Returns true when it was queued.
export function say(st, key, t, { cooldown = TUNING.keyCooldownS } = {}) {
  const set = SETS[key];
  if (!set) return false;
  const emergency = set.prio === 'emergency';
  if (t - (st.keyAt[key] ?? -Infinity) < cooldown) return false;
  if (st.queue.some((e) => e.key === key)) return false;
  if (emergency) st.queue = st.queue.filter((e) => e.prio === 'emergency'); // the waiting routine lines are stale now
  else if (st.queue.filter((e) => e.prio !== 'emergency').length >= 2) return false;
  st.keyAt[key] = t;
  st.queue.push({ key, prio: set.prio, at: t, ttl: emergency ? TUNING.emergencyTtlS : TUNING.routineTtlS, line: null });
  return true;
}

// The next line that may be spoken now, or null. mayRoutine / mayEmergency: whether the voice channel is free for that kind
// (atc.js asks speech.js). The line is picked once and kept on the entry, so a retry says the same line.
export function nextEntry(st, t, { mayRoutine = true, mayEmergency = true, rng = defaultRng } = {}) {
  st.queue = st.queue.filter((e) => t - e.at <= e.ttl);
  const sorted = [...st.queue].sort((a, b) => (b.prio === 'emergency') - (a.prio === 'emergency') || a.at - b.at);
  for (const e of sorted) {
    const emergency = e.prio === 'emergency';
    if (emergency ? !mayEmergency : !mayRoutine) continue;
    if (t < st.spokenAt + (emergency ? TUNING.emergencyGapS : TUNING.routineGapS)) continue;
    if (!e.line) e.line = pickLine(st, e.key, rng);
    if (!e.line) { st.queue = st.queue.filter((x) => x !== e); continue; }
    return e;
  }
  return null;
}

// The line started (or was shown as a subtitle): take it off the queue and remember it. dur: how long it lasts.
export function commit(st, e, t, dur = 3) {
  st.queue = st.queue.filter((x) => x !== e);
  st.spokenAt = t + Math.max(0, dur);
  st.last[e.key] = e.line.index;
  st.recent.push(e.line.uid);
  while (st.recent.length > TUNING.recent) st.recent.shift();
  st.played++;
}

// --- the events -----------------------------------------------------------------------------------------------------------------------------
// c: the context of one tick (atc.js builds it from the world):
//   kind 'plane' | 'heli' | 'balloon' | null, onGround, speed (m/s), agl (m), vz (m/s), throttle (0..1), stalled,
//   stations: [{ id, d }] the distance to each station that exists in this world,
//   homeD (m to Eelde), stormy, rain, trafficBalloon, trafficHeli, trafficPlane (nearby, in a ring of 120 to 600 m),
//   heliRunVariant ('ballonjacht' | 'traumaduif' | 'rooster' | null), balloonRide (bool).
// opts: { chill (Ontspannen: calmer en-route calls), rng }
export function observe(st, c, t, opts = {}) {
  const rng = opts.rng || defaultRng;
  const chill = !!opts.chill;
  const prev = st.prev;
  st.prev = { kind: c.kind, onGround: c.onGround, heliRunVariant: c.heliRunVariant || null, balloonRide: !!c.balloonRide };
  const f = st.f;
  const kind = c.kind;
  if (!kind) { st.nextRouteAt = null; f.rollSaid = false; f.inside = null; f.balloonSaid = false; return; }
  const near = (st2, mult = 1) => st2 && st2.d <= (stationById(st2.id) ? stationById(st2.id).r * mult : 0);
  const stationsFor = (craft) => (c.stations || []).filter((s) => { const def = stationById(s.id); return def && def.crafts.includes(craft); });
  const nearest = (craft) => stationsFor(craft).slice().sort((a, b) => a.d - b.d)[0] || null;
  const rider = prev && prev.kind !== kind; // just got in

  // --- the balloon: its own two sets (a ride in a balloon, not a basket seen from the heli)
  if (kind === 'balloon') {
    if (!f.balloonSaid) { f.balloonSaid = true; say(st, 'ballon.start', t); }
    else if (!c.onGround) {
      if (st.nextRouteAt == null) st.nextRouteAt = t + between(rng, TUNING.routeFirstS) * (chill ? TUNING.chillFactor : 1);
      if (t >= st.nextRouteAt) { say(st, 'ballon.tijdens', t); st.nextRouteAt = t + between(rng, TUNING.routeEveryS) * (chill ? TUNING.chillFactor : 1); }
    }
    return;
  }
  f.balloonSaid = false;

  const n = nearest(kind);
  const fly = !c.onGround && c.agl > 3;
  const justTookOff = prev && prev.onGround && !c.onGround && !rider;
  const justLanded = prev && prev.onGround === false && c.onGround && !rider;

  // --- on the ground: ready for departure, the clearance for the roll
  if (rider && c.onGround && n && near(n, 1.2)) {
    if (kind === 'plane' && stationById(n.id).kind === 'toren') say(st, 'eelde.klaar', t);
    else if (kind === 'heli' && n.id === 'eelde') say(st, 'eelde.heli_klaar', t);
  }
  if (kind === 'plane' && c.onGround && c.speed > 5 && (c.throttle || 0) > 0.3 && !f.rollSaid && n && near(n, 1.2) && stationById(n.id).kind === 'toren') {
    f.rollSaid = true;
    say(st, 'eelde.vrij', t);
  }
  if (rider || justLanded) f.rollSaid = false;

  // --- take-off
  if (justTookOff && n && near(n, 1.6)) {
    const def = stationById(n.id);
    if (kind === 'plane' && def.kind === 'toren') say(st, 'eelde.opstijgen', t);
    else if (kind === 'plane' && def.kind === 'veld') say(st, 'veld.vertrek', t);
    else if (kind === 'heli' && def.kind === 'heli') say(st, `${def.id}.vertrek`, t);
  }
  if (justTookOff) {
    f.approached = {}; f.flared = {}; f.landed = {};
    st.nextRouteAt = t + between(rng, TUNING.routeFirstS) * (chill ? TUNING.chillFactor : 1);
    // a mission of the heli starts in the air: the tower calls the chase
    if (kind === 'heli' && c.heliRunVariant === 'ballonjacht') say(st, 'ballonjacht.start', t);
  }
  if (kind === 'heli' && fly && c.heliRunVariant === 'ballonjacht' && prev && prev.heliRunVariant !== 'ballonjacht') say(st, 'ballonjacht.start', t);
  if (fly && st.nextRouteAt == null) st.nextRouteAt = t + between(rng, TUNING.routeFirstS) * (chill ? TUNING.chillFactor : 1);

  // --- approach and landing, per station that fits this craft
  for (const s of stationsFor(kind)) {
    const def = stationById(s.id);
    const key = def.kind === 'toren' ? (kind === 'plane' ? 'eelde.naderen' : null) : `${def.id}.nadert`;
    if (!c.onGround && c.agl < TUNING.approachAgl && c.vz < -0.5) {
      if (key && s.d < def.approach && !f.approached[s.id]) { f.approached[s.id] = true; say(st, key, t); }
      if (kind === 'plane' && def.kind === 'toren') {
        if (s.d < TUNING.landingM && c.agl < TUNING.landingAgl && !f.landed[s.id + 'l']) { f.landed[s.id + 'l'] = true; say(st, 'eelde.landing', t); }
        if (s.d < TUNING.flareM && c.agl < TUNING.flareAgl && !f.flared[s.id]) { f.flared[s.id] = true; say(st, 'eelde.afronden', t); }
      }
    }
    if (s.d > def.approach * 1.6) { delete f.approached[s.id]; delete f.landed[s.id + 'l']; delete f.flared[s.id]; }
    if (justLanded && s.d <= def.r * 1.3) {
      if (def.kind === 'toren') say(st, kind === 'plane' ? 'eelde.geland' : 'eelde.heli_geland', t);
      else say(st, `${def.id}.geland`, t);
    }
  }

  // --- over the place: leaving and coming back
  if (fly) {
    if (f.inside == null) f.inside = c.homeD < (TUNING.leaveM + TUNING.backM) / 2;
    else if (f.inside && c.homeD > TUNING.leaveM) { f.inside = false; say(st, 'route.verlaten', t); }
    else if (!f.inside && c.homeD < TUNING.backM) { f.inside = true; say(st, 'route.terug', t); }
  }

  // --- en route: traffic and weather first, then the heading and altitude
  if (fly && st.nextRouteAt != null && t >= st.nextRouteAt && !c.nearStation) {
    st.nextRouteAt = t + between(rng, TUNING.routeEveryS) * (chill ? TUNING.chillFactor : 1);
    const cd = TUNING.trafficCooldownS;
    let key = null;
    if (c.trafficBalloon) key = 'route.verkeer_ballon';
    else if (c.trafficHeli) key = 'route.verkeer_heli';
    else if (c.trafficPlane) key = 'route.verkeer_vliegtuig';
    else if (c.rain) key = 'route.weer_buien';
    else {
      const order = kind === 'heli' ? ['route.koers_heli', 'route.weer_goed'] : ['route.weer_goed', 'route.koers'];
      key = order[f.routeIdx++ % order.length];
    }
    if (c.heliRunVariant === 'ballonjacht' && kind === 'heli' && !c.trafficBalloon) key = 'ballonjacht.tijdens';
    say(st, key, t, { cooldown: key.startsWith('route.verkeer') ? cd : TUNING.keyCooldownS });
  }

  // --- emergencies
  if (kind === 'plane' && !c.onGround && c.stalled && c.agl > 10) say(st, 'nood.stall', t, { cooldown: TUNING.emergencyEveryS });
  if (kind === 'plane' && !c.onGround && c.agl < TUNING.lowAgl && c.vz < TUNING.lowVz && c.speed > TUNING.lowMinSpeed && !c.nearStation) say(st, 'nood.te_laag', t, { cooldown: TUNING.emergencyEveryS });
  if (kind === 'plane' && c.speed > TUNING.fastSpeed) say(st, 'nood.te_snel', t, { cooldown: TUNING.tooFastEveryS });
  if (fly && c.stormy) say(st, 'nood.storm', t, { cooldown: TUNING.stormEveryS });
}
