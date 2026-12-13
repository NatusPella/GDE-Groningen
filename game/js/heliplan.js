// The flight plan of a heli run (helirun.js) as plain data and math, so a
// Node test (scripts/heli_sim.mjs) can fly it with the real flight model
// (heliflight.js flyHeli) and a scripted pilot. No DOM, no three.js.
//
// A run is a list of legs, flown in one Wieken Wubbo:
//   cruise  (story) the autopilot lifts off at Eelde and heads north; a cut to the city
//   pad     land on a helipad (`pad`: 'umcg'); the touchdown ends the leg
//   pickup  (story) parked on the UMCG deck: Dokter Dijkstra climbs in with the lier
//   rings   fly through `rings` in order ({ x, y, z }); a skipped ring counts as missed
//   catch   hold station beside the balloon's basket for CATCH.need seconds
//   hold    (golf 4, heliwerk.js) hang still at a point, nose towards `focus`, for HOLD.need seconds: the aerial photo and the winch of the ambulance flight
//
// makePlan(variant, pads) -> { variant, legs }   pads: { umcg: { x, y, deck }, eelde: {...} }
// legTarget(plan, st, b) -> { x, y, z, r, kind, label }   where the arrow points
// passRing(leg, st, pos) -> 'hit' | 'miss' | null
// catchCheck(pos, vel, b) -> { zone, bump, okZ, okLat, okV, dz, lat }
// stepBalloon(b, dt), launchBalloon(b)
// assist(v, keys, tgt, dt, mode)   the steering and height help (keys: a Set of held keys)
// pilotKeys(v, tgt, mode) -> Set   a simple pilot for the test and the debug autopilot

import { PA } from './worldframe.js';
import { wgsToWorld } from './rdnew.js';
import { topAt } from './airprofile.js';
import { isWerk, FOTO_PLEKKEN, HOLD, holdStep, tePasSnel } from './heliwerk.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const RING_R = 13;
// from afar the rings grow so they stay visible: scale = ringScale(distance)
export const ringScale = (d) => clamp(d / 260, 1, 4);
// Jelle's balloon stands in the Oosterpark (storyarc.js H14 radio) and drifts towards Ten Boer
export const BALLOON_AT = { x: 1587.59, y: -495.01 };
const BALLOON_A = PA(1593, -466, Math.atan2(-0.5, 0.86));
export const BALLOON_DIR = { x: Math.cos(BALLOON_A), y: Math.sin(BALLOON_A) };
export const BALLOON_SPEED = 3;
export const BALLOON_CRUISE = 62;
const BALLOON_RISE = 2.6;
const BALLOON_BOB = 2.5; // m: de ballon deint rustig, zo blijft hij voorspelbaar
// De 'bij de ballon'-zone (#1377, eigenaar 29-11: "naast de ballon hangen lukt gewoon niet"). Ruim: een ring van 10 tot 32 m rond de mand,
// op elke hoogte tussen de mand (dzLo) en de helft van de ballon (dzHi, de ballon is 20 m hoog en spelers mikken op het midden), met een
// ontspannen relatieve snelheid (de ballon zelf drijft maar 3 m/s). Zo kost een misser van een paar meter of een windvlaag niets.
// aim: de hoogte boven de mand die het doel en de hoogtemeter aanwijzen. need: seconden in de zone; buiten de zone zakt de balk traag.
export const CATCH = { near: 10, far: 32, dzLo: -5, dzHi: 16, aim: 5, rel: 6, need: 4, bump: 6.5, drain: 0.25 };
export const CRUISE_S = 9;
// How far the balloon may be from the heli before it counts as gone. The standalone Ballonjacht tour
// reaches 1,8 km from the balloon's launch spot (the far west of Stad), so a fixed 1800 m failed the run
// halfway; the limit is the tour's own reach plus what the balloon drifts meanwhile.
export const BALLOON_GONE_M = 1800;
export function balloonGoneM(plan, at, timeLimit = 0) {
  let reach = 0;
  for (const leg of plan.legs) if (leg.kind === 'rings') for (const q of leg.rings) reach = Math.max(reach, Math.hypot(q.x - at.x, q.y - at.y));
  return Math.max(BALLOON_GONE_M, reach + BALLOON_SPEED * ((timeLimit || 300) + 120) + 200);
}
// where the cut after the cruise puts the heli: this far south of the UMCG, at this height
export const ENTRY = { back: 1000, z: 70 };
const P_CUT = ENTRY.back;

// The places of the new story's M12 (variant 'rooster'): the harbour platform of Lauwersoog, where Dijkstra lands,
// Jelle's balloon over the Dollard, and the quay at the Eemshaven where the flight ends (the heli is parked there).
const wp = ([lat, lon]) => { const [x, y] = wgsToWorld(lat, lon); return { x, y }; };
export const ROOSTER = { lauwersoog: wp([53.4047, 6.2058]), dollard: wp([53.28, 7.15]), eemshaven: wp([53.4395, 6.835]) };
const behind = (p, a, d, z) => ({ x: p.x - Math.cos(a) * d, y: p.y - Math.sin(a) * d, z, angle: a });

// the standalone Ballonjacht: a tour over Stad first, as before (heights in m)
const TOUR = [[553.34, -431.56, 62], [289.2, -648.68, 55], [120.57, -725.44, 45], [-130.29, -561.28, 60], [-195.34, -248.15, 72], [-144.66, -29.53, 58], [38.91, -20.45, 52], [300.43, 35.66, 66], [618.27, -140.7, 60], [976.17, -317.74, 64], [1294.79, -443.83, 66]];

function ringsBetween(a, b, n, heights, sway) {
  const out = [];
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1);
    const s = Math.sin(u * Math.PI * 2) * sway;
    out.push({ x: a.x + dx * u + nx * s, y: a.y + dy * u + ny * s, z: heights[(i - 1) % heights.length] });
  }
  return out;
}

function faceRings(rings, from) {
  let p = from;
  for (const r of rings) { r.yaw = Math.atan2(r.y - p.y, r.x - p.x); p = r; }
  return rings;
}

// Rings never hang in a building (#1038, owner 21-11): a ring whose hoop would touch the roofs under it is lifted
// above them (roof + the hoop's radius + a clearance); one that would have to go above RING_MAX_Z is dropped when
// it is an in-between ring (the last one is lifted anyway). The yaws are set again for the new chain.
// Tiles that are not loaded yet say nothing: such a ring stays as it is. Idempotent.
export const RING_CLEAR = 4;
export const RING_MAX_Z = 110; // the heli itself climbs no higher than Z_MAX 125 (heliflight.js, slow above 100)
export function clearRings(plan, map, from = null) {
  const out = { lifted: 0, dropped: 0 };
  if (!plan || !map) return out;
  for (const leg of plan.legs) {
    if (leg.kind !== 'rings') continue;
    const rr = RING_R * HOOP_SLACK;
    const keep = [];
    leg.rings.forEach((q, i) => {
      const t = topAt(map, q.x, q.y, rr + 2);
      if (!t.ready || q.z - rr - RING_CLEAR >= t.top) { keep.push(q); return; }
      const z = Math.ceil(t.top + rr + RING_CLEAR);
      const last = i === leg.rings.length - 1;
      if (z <= RING_MAX_Z || last) { q.z = z; q.lifted = true; out.lifted++; keep.push(q); } else out.dropped++;
    });
    if (keep.length !== leg.rings.length) leg.rings = keep;
    if (from) faceRings(leg.rings, from);
  }
  return out;
}

// De vijf varianten van de loopbaan Lucht (golf 4, heliwerk.js): elk een eigen plan op dezelfde legs, met één eigen regel.
// Alle vijf beginnen en eindigen op het UMCG (de run start daar), en hebben hooguit één ringenleg (helirun.js bouwt er één).
function werkPlan(variant, pads) {
  const umcg = pads.umcg;
  const home = { kind: 'pad', pad: 'umcg', why: 'home', label: 'Terug naar het UMCG: land op de H' };
  const plek = (id) => wp(FOTO_PLEKKEN[id].at);
  // een vantage-punt op `d` meter van het doel, aan de kant waar je vandaan komt, met de neus naar het doel
  const vantage = (from, id, z, d = 130, label = '') => {
    const t = plek(id), a = Math.atan2(t.y - from.y, t.x - from.x);
    return { kind: 'hold', x: t.x - Math.cos(a) * d, y: t.y - Math.sin(a) * d, z, focus: t, label: label || `Foto van ${FOTO_PLEKKEN[id].naam}` };
  };
  if (variant === 'ambulance') {
    const m = plek('euroborg');
    const rings = faceRings(ringsBetween(umcg, m, 3, [48, 42, 38], 40), umcg);
    return { variant, legs: [
      { kind: 'rings', rings, label: 'Spoed: door de ringen naar de melding' },
      { kind: 'hold', x: m.x, y: m.y, z: 42, label: 'Hang stil: Dijkstra takelt de patiënt op' },
      home,
    ] };
  }
  if (variant === 'rondvlucht') {
    const tour = TOUR.slice(0, 8).map(([x, y, z]) => ({ x, y, z }));
    return { variant, legs: [{ kind: 'rings', rings: faceRings(tour, umcg), label: 'Rondvlucht: rustig door de ringen' }, home] };
  }
  if (variant === 'luchtfoto') {
    const a = vantage(umcg, 'martinitoren', 75), b = vantage(a, 'grotemarkt', 70), c = vantage(b, 'euroborg', 68);
    return { variant, legs: [a, b, c, home] };
  }
  if (variant === 'spandoek') {
    const n = wp([53.21987, 6.55875]);
    const rings = faceRings(ringsBetween(umcg, n, 6, [26, 24, 22, 24, 26, 24], 25), umcg);
    return { variant, legs: [{ kind: 'rings', rings, maxSpeed: 14, label: 'Laag en langzaam door de strook' }, home] };
  }
  // proefvlucht: ringen, stilhangen en landen, zonder aanwijzingen
  const rings = faceRings(ringsBetween(umcg, plek('grotemarkt'), 4, [52, 60, 56, 62], 40), umcg);
  return { variant, legs: [{ kind: 'rings', rings, label: 'Examen: ringen' }, vantage(rings[rings.length - 1], 'grotemarkt', 70, 130, 'Examen: foto van de Grote Markt'), home] };
}

export function makePlan(variant, pads) {
  const umcg = pads.umcg;
  if (isWerk(variant)) return werkPlan(variant, pads);
  const toBalloon = { x: BALLOON_AT.x - BALLOON_DIR.x * 60, y: BALLOON_AT.y - BALLOON_DIR.y * 60 };
  if (variant === 'traumaduif') {
    const rings = faceRings(ringsBetween(umcg, toBalloon, 4, [52, 60, 66, 64], 55), umcg);
    return {
      variant,
      legs: [
        { kind: 'cruise' },
        { kind: 'pad', pad: 'umcg', why: 'spoed', label: 'Spoedje: land op de H van het UMCG' },
        { kind: 'pickup' },
        { kind: 'rings', rings, label: 'Door de ringen, naar de ballon' },
        { kind: 'catch', label: 'Naast de mand: Tammo aan het touw' },
        { kind: 'pad', pad: 'umcg', why: 'home', label: 'Terug naar het UMCG: land op de H' },
      ],
    };
  }
  if (variant === 'rooster') {
    // Lauwersoog -> UMCG (the lunch) -> the balloon over the Dollard; the long stretches are cruises with a cut
    const L = pads.lauwersoog, D = ROOSTER.dollard;
    const a1 = Math.atan2(umcg.y - L.y, umcg.x - L.x), a2 = Math.atan2(D.y - umcg.y, D.x - umcg.x);
    return {
      variant,
      legs: [
        { kind: 'cruise', heading: a1, cut: behind(umcg, a1, P_CUT, ENTRY.z), label: 'Op weg naar het UMCG', fadeText: 'Even later, boven het UMCG' },
        { kind: 'pad', pad: 'umcg', why: 'spoed', label: 'Spoedje: land op de H van het UMCG' },
        { kind: 'pickup' },
        { kind: 'cruise', heading: a2, cut: behind(D, a2, P_CUT, ENTRY.z), label: 'Op weg naar de Dollard', fadeText: 'Even later, boven de Dollard' },
        { kind: 'catch', label: 'Naast de mand: Tammo aan het touw' },
      ],
    };
  }
  const tour = TOUR.map(([x, y, z]) => ({ x, y, z }));
  return {
    variant,
    legs: [
      { kind: 'rings', rings: faceRings(tour, umcg), label: 'Vlieg door de ringen' },
      { kind: 'catch', label: 'Koppelen: naast de mand' },
      { kind: 'pad', pad: 'umcg', why: 'home', label: 'Terug naar het UMCG: land op de H' },
    ],
  };
}

// The point beside the basket the heli wants to be at (the side it is on).
export function catchSpot(b, pos) {
  const nx = -BALLOON_DIR.y, ny = BALLOON_DIR.x;
  const side = (pos.x - b.x) * nx + (pos.y - b.y) * ny >= 0 ? 1 : -1;
  const mid = (CATCH.near + CATCH.far) / 2;
  return { x: b.x + nx * mid * side, y: b.y + ny * mid * side, z: b.z + CATCH.aim };
}

export function legTarget(plan, st, b, pads, pos) {
  const leg = plan.legs[st.leg];
  if (!leg) return null;
  if (leg.kind === 'rings') {
    const r = leg.rings[st.ring];
    if (r) return { x: r.x, y: r.y, z: r.z, r: RING_R, kind: 'ring', label: `Ring ${st.ring + 1}/${leg.rings.length}` };
    return { x: b.x, y: b.y, z: b.z + CATCH.aim, r: CATCH.far, kind: 'balloon', label: 'De ballon' };
  }
  if (leg.kind === 'catch') {
    const s = catchSpot(b, pos || b);
    return { ...s, r: CATCH.far - CATCH.near, kind: 'balloon', label: 'De mand' };
  }
  if (leg.kind === 'hold') return { x: leg.x, y: leg.y, z: leg.z, r: HOLD.r, kind: 'hold', label: leg.label || 'Stilhangen' };
  if (leg.kind === 'pad' || leg.kind === 'pickup') {
    const p = pads[leg.pad || 'umcg'];
    return { x: p.x, y: p.y, z: p.deck, r: p.r || 6, kind: 'pad', label: leg.kind === 'pad' ? 'Helidek UMCG' : '' };
  }
  return null;
}

// A ring is hit by flying through its hoop; it is missed once the heli is
// past it (beyond its plane) or already close to the ring after it.
// Through the hoop: the heli crosses the ring's plane inside the hoop (HOOP_SLACK
// over its radius); hanging still in the middle of it counts too. Flying past the
// side of the sphere no longer counts as a hit (#166). st.prev: last step's position.
export const HOOP_SLACK = 1.15;
export function passRing(leg, st, pos) {
  const r = leg.rings[st.ring];
  if (!r) return null;
  const d = Math.hypot(pos.x - r.x, pos.y - r.y, pos.z - r.z);
  const along = (pos.x - r.x) * Math.cos(r.yaw) + (pos.y - r.y) * Math.sin(r.yaw);
  const prev = st.prev;
  st.prev = { x: pos.x, y: pos.y, z: pos.z };
  if (d <= RING_R * 0.45) return 'hit';
  if (prev) {
    const pa = (prev.x - r.x) * Math.cos(r.yaw) + (prev.y - r.y) * Math.sin(r.yaw);
    if (pa < 0 && along >= 0) {
      const t = pa / (pa - along);
      const cx = prev.x + (pos.x - prev.x) * t, cy = prev.y + (pos.y - prev.y) * t, cz = prev.z + (pos.z - prev.z) * t;
      if (Math.hypot(cx - r.x, cy - r.y, cz - r.z) <= RING_R * HOOP_SLACK) return 'hit';
    }
  }
  const nxt = leg.rings[st.ring + 1];
  if (Math.hypot(pos.x - r.x, pos.y - r.y) < 45 && along > 6) return 'miss';
  if (nxt && Math.hypot(pos.x - nxt.x, pos.y - nxt.y) < Math.hypot(pos.x - r.x, pos.y - r.y) * 0.5 && along > 0) return 'miss';
  return null;
}

export function launchBalloon(b) {
  b.phase = 'rise';
  b.t = 0;
}

// The balloon: on the ground until launched, then up to cruise height and off
// towards Ten Boer at walking pace, bobbing a little.
export function stepBalloon(b, dt) {
  b.age = (b.age || 0) + dt;
  b.vx = 0; b.vy = 0;
  if (b.phase === 'ground' || !b.phase) return;
  b.t = (b.t || 0) + dt;
  const want = (b.ground || 0) + BALLOON_CRUISE + Math.sin(b.t * 0.21) * BALLOON_BOB;
  // smooth: full climb speed far below the wanted height, then easing in (no jerks when the bob moves the wanted height)
  b.z += clamp((want - b.z) * 0.8, -BALLOON_RISE, BALLOON_RISE) * dt;
  const k = clamp(b.t / 12, 0, 1);
  b.vx = BALLOON_DIR.x * BALLOON_SPEED * k;
  b.vy = BALLOON_DIR.y * BALLOON_SPEED * k;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

// pos/vel of the heli (vel includes the station drift of assist, see v.stationVx); the basket hangs at b.z.
// The zone is the ring CATCH.near to CATCH.far round the basket, between CATCH.dzLo and CATCH.dzHi above it.
export function catchCheck(pos, vel, b) {
  const lat = Math.hypot(pos.x - b.x, pos.y - b.y);
  const dz = pos.z - b.z;
  const rel = Math.hypot(vel.x - (b.vx || 0), vel.y - (b.vy || 0));
  const okZ = dz >= CATCH.dzLo && dz <= CATCH.dzHi, okLat = lat > CATCH.near && lat < CATCH.far, okV = rel < CATCH.rel;
  const bump = lat < CATCH.bump && dz > -6 && dz < 22;
  return { zone: okZ && okLat && okV, bump, okZ, okLat, okV, dz, lat, rel };
}

// Help that keeps the flight doable without taking it over:
//   steer   no A/D held while flying: the nose turns towards the target
//   height  no Space/Ctrl held and the target is near: ease to its height
//   station (catch) no W/S held near the balloon: drift along with it
// mode: 'rings' | 'catch' | 'pad'
export function assist(v, keys, tgt, dt, mode, b = null) {
  v.stationVx = 0; v.stationVy = 0;
  if (!tgt || v.onGround) return;
  const dx = tgt.x - v.x, dy = tgt.y - v.y, d = Math.hypot(dx, dy);
  const turning = keys.has('a') || keys.has('d') || keys.has('arrowleft') || keys.has('arrowright');
  if (!turning && d > 4) {
    const err = wrap(Math.atan2(dy, dx) - v.angle);
    const moving = keys.has('w') || keys.has('arrowup') || keys.has('shift') || Math.hypot(v.vx || 0, v.vy || 0) > 4;
    if (moving && Math.abs(err) < 2.0) v.angle = wrap(v.angle + clamp(err * 1.4, -0.75, 0.75) * dt);
  }
  const vertical = keys.has(' ') || keys.has('control');
  if (!vertical) {
    // a pad: down to a little above the deck once over it, the last bit is Ctrl
    const want = mode === 'pad' ? (d < 30 ? tgt.z + 6 : Math.max(tgt.z + 25, v.z)) : tgt.z;
    const reach = mode === 'pad' ? 120 : mode === 'catch' ? 80 : 260;
    if (d < reach && Math.abs(want - v.z) > 0.3) v.z += clamp((want - v.z) * 0.9, -3.5, 3.5) * dt;
  }
  if (mode === 'catch' && b && !(keys.has('w') || keys.has('s'))) {
    if (Math.hypot(b.x - v.x, b.y - v.y) < 60) { v.x += (b.vx || 0) * dt; v.y += (b.vy || 0) * dt; v.stationVx = b.vx || 0; v.stationVy = b.vy || 0; }
  }
}

// A plain pilot: turn to the target, go when it is ahead, brake near it,
// climb/sink to its height, Ctrl over a pad. Good enough to prove a leg is flyable.
export function pilotKeys(v, tgt, mode) {
  const keys = new Set();
  if (!tgt) return keys;
  const dx = tgt.x - v.x, dy = tgt.y - v.y, d = Math.hypot(dx, dy);
  const err = wrap(Math.atan2(dy, dx) - v.angle);
  const fwdV = (v.vx || 0) * Math.cos(v.angle) + (v.vy || 0) * Math.sin(v.angle);
  if (v.onGround) { keys.add(' '); return keys; }
  if (Math.abs(err) > 0.25 && d > 6) keys.add(err > 0 ? 'd' : 'a');
  const stopAt = mode === 'pad' ? 4 + fwdV * fwdV / 14 : mode === 'catch' ? 3 + fwdV * fwdV / 14 : 0;
  if (Math.abs(err) < 0.9) {
    if (d > stopAt + 1) keys.add('w');
    else if (fwdV > 1.5) keys.add('s');
  }
  if (d > 400 && Math.abs(err) < 0.3) keys.add('shift');
  const want = mode === 'pad' ? (d < Math.max(6, (tgt.r || 6) * 0.8) ? -1e9 : Math.max(tgt.z + 25, Math.min(v.z, tgt.z + 40))) : tgt.z;
  if (want - v.z > 2) keys.add(' ');
  else if (want - v.z < -2) keys.add('control');
  return keys;
}

export function newRunState() {
  return { leg: 0, ring: 0, ringsHit: 0, ringsMissed: 0, catchP: 0, bumps: 0, bumpCd: 0, legT: 0, check: null };
}

// One step of the plan after the heli moved: rings, the catch, a touchdown on
// the right pad. Returns this step's events ([kind, detail]); the leg index
// moves on by itself, except 'cruise' and 'pickup' (the caller times those
// and calls nextLeg).
export function advance(plan, st, v, b, dt) {
  const ev = [];
  const leg = plan.legs[st.leg];
  if (!leg) return ev;
  st.legT += dt;
  const pos = { x: v.x, y: v.y, z: v.z };
  if (leg.kind === 'rings') {
    let r = passRing(leg, st, pos);
    if (r === 'hit' && tePasSnel(leg, v)) { r = 'miss'; ev.push(['snel', st.ring]); } // spandoek: te snel om te lezen
    if (r) {
      if (r === 'hit') st.ringsHit++; else st.ringsMissed++;
      ev.push([r === 'hit' ? 'ring' : 'miss', st.ring]);
      st.ring++;
      if (st.ring >= leg.rings.length) { ev.push(['leg', leg.kind]); nextLeg(st); }
    }
  } else if (leg.kind === 'catch') {
    st.bumpCd -= dt;
    const c = catchCheck(pos, { x: (v.vx || 0) + (v.stationVx || 0), y: (v.vy || 0) + (v.stationVy || 0) }, b);
    st.check = c;
    if (c.bump && st.bumpCd <= 0) {
      st.bumpCd = 2;
      st.bumps++;
      st.catchP = Math.max(0, st.catchP - 1);
      ev.push(['bump', st.bumps]);
    }
    // a soft push away from the basket instead of a jump: the heli glides out and the balloon never shoves it into a roof
    if (c.bump) {
      const a = Math.atan2(v.y - b.y, v.x - b.x), push = (CATCH.bump - c.lat + 2) * 2.2 * dt;
      v.driftX = (v.driftX || 0) + Math.cos(a) * push; v.driftY = (v.driftY || 0) + Math.sin(a) * push;
    }
    st.catchP = clamp(st.catchP + (c.zone ? dt : -dt * CATCH.drain), 0, CATCH.need);
    if (st.catchP >= CATCH.need) { ev.push(['caught']); ev.push(['leg', leg.kind]); nextLeg(st); }
  } else if (leg.kind === 'hold') {
    if (holdStep(st, leg, v, dt)) { ev.push(['photo', st.leg]); ev.push(['leg', leg.kind]); nextLeg(st); }
  } else if (leg.kind === 'pad') {
    if (v.onGround && v.landPad && v.landPad.id === leg.pad) { ev.push(['landed', leg.why]); ev.push(['leg', leg.kind]); nextLeg(st); }
  }
  return ev;
}

export function nextLeg(st) {
  st.leg++;
  st.ring = 0;
  st.legT = 0;
  st.catchP = 0;
  st.check = null;
  st.prev = null;
}

export const legMode = (leg) => (!leg ? null : leg.kind === 'catch' || leg.kind === 'hold' ? 'catch' : leg.kind === 'rings' ? 'rings' : 'pad');
