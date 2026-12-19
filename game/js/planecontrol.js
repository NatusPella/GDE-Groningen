// Arcade-vliegtuig aan de wereld (#15), de pure kant: toetsen en gamepad
// (die al als toetsen binnenkomen, zelfde set als de heli) worden stuurinvoer
// voor arcadeplane.js, en de uitkomst gaat terug op het voertuig. Zonder THREE.
// Besturing: W/S gas op/af (het gas blijft staan), A/D rollen, Spatie of het pijltje omhoog
// neus omhoog, Ctrl of het pijltje omlaag neus omlaag, Q/E het roer (los van het rollen),
// Shift remmen op de baan, K kleppen (0 tot 3, daarna weer 0), G landingsgestel in of uit.
// Tests: scripts/planecontrol_test.mjs.

import { makePlane, stepPlane, PLANE } from './arcadeplane.js';
import { GLIDER, gliderStap } from './glider.js'; // het zweefvliegtuig (#1693): v.isGlider vliegt met gliderStap
import { autoGear } from './planegear.js';
import { steerAir, specFor, hitAir, crashAir, landingHit, fallWreck, tickAir, syncAir } from './aircraftdamage.js'; // schademodel (29-11)

const THROTTLE_RATE = 0.45;   // gas per seconde dat je W of S ingedrukt houdt

// isDown(key) -> bool; st = { thr } blijft tussen beelden bewaard
export function planeInput(isDown, st, dt) {
  const k = (key) => (isDown(key) ? 1 : 0);
  st.thr = Math.max(0, Math.min(1, (st.thr || 0) + (k('w') - k('s')) * THROTTLE_RATE * dt));
  // K en G werken op de toetsdruk (een keer per druk); de standen blijven in st staan
  const t = k('k'), g = k('g');
  if (st.flaps === undefined) st.flaps = 0;
  if (st.gear === undefined) st.gear = true;
  if (t && !st.kHeld) st.flaps = (st.flaps + 1) % 4;
  if (g && !st.gHeld) st.gear = !st.gear;
  st.kHeld = !!t; st.gHeld = !!g;
  return {
    flaps: st.flaps,
    gear: st.gear,
    throttle: st.thr,
    // A en D rollen (en op de grond sturen ze als neuswiel mee, arcadeplane.js); het roer is
    // een eigen as: Q links, E rechts. Vroeger was yaw een kopie van rollen, waardoor het roer
    // in de lucht niets deed en het rollen één op één met de koers werd gemengd.
    // Let op: Q is elders ook "achterom kijken" (scene3d.js via controls.js.lookBackActive);
    // in een vliegtuig hoort de wereld dat te blokkeren met world.noLookBack (planeflight.js).
    roll: k('d') - k('a') + (st.assist ? k('arrowright') - k('arrowleft') : 0),
    yaw: k('e') - k('q'),
    // Spatie en Ctrl blijven werken; de pijltjes doen hetzelfde, want omhoog/omlaag hoort op de
    // plek die je zoekt (pijl omhoog = neus omhoog). Samen nooit meer dan vol uitslag.
    pitch: Math.max(k(' '), k('arrowup')) - Math.max(k('control'), k('arrowdown')),
    brake: k('shift') > 0,
    assist: !!st.assist,
  };
}

// Een vliegtuig-staat op een voertuig zetten (en omgekeerd bij de start).
export function attachPlane(v, x, y, z, heading) {
  v.plane = makePlane(x, y, z, heading);
  v.planeCtl = { thr: 0, flaps: 0, gear: true };
  syncToVehicle(v);
  return v;
}

function syncToVehicle(v) {
  const p = v.plane;
  v.x = p.x; v.y = p.y; v.z = p.z; v.angle = p.heading;
  v.speed = p.speed; v.pitch = p.pitch; v.roll = p.roll; v.vz = p.vz;
  v.vx = Math.cos(p.heading) * p.speed; v.vy = Math.sin(p.heading) * p.speed;
  v.onGround = p.onGround; v.airborne = !p.onGround;
  v.groundZ = p.onGround ? p.z : v.groundZ;
  v.throttle = p.throttle;
  v.flaps = p.flaps || 0; v.gear = p.gear !== false;
}

// groundAt(x, y) en onRunway(x, y) komen van de wereld. Geeft de staat terug.
// wind = { x, y } (m/s, waarheen hij waait) of weglaten.
// assist: de ontspannen vliegmodus (arcadeplane.js ASSIST); planeflight.js zet hem uit de moeilijkheidsstand.
export function flyPlaneVehicle(v, dt, isDown, groundAt, onRunway, wind = null, assist = false) {
  const p = v.plane;
  if (!p) return p;
  if (v.wrecked) { if (fallWreck(p, dt, groundAt)) syncToVehicle(v); return p; } // een wrak in de lucht valt
  if (v.planeCtl) v.planeCtl.assist = !!assist;
  const inp = v.disabled ? { throttle: 0, assist: !!assist } : planeInput(isDown, v.planeCtl, dt);
  syncAir(v); tickAir(v, dt);
  steerAir(v, inp, v._airT); // schade: vermogen, trek naar een kant, wiebelen (aircraftdamage.js)
  if (wind) inp.wind = wind;
  p.landing = null;
  p.bump = false;
  // de standen van de kleppen en het gestel volgen wat het model ervan maakt (kleppen klappen boven hoge snelheid in, het gestel gaat uit bij de grond)
  if (v.planeCtl) { v.planeCtl.flaps = p.speed > PLANE.flapMax ? 0 : v.planeCtl.flaps; if (p.onGround) v.planeCtl.gear = true; }
  const vz0 = p.vz, sp0 = p.speed, was = p.onGround, roll0 = p.roll, pitch0 = p.pitch;
  if (v.isGlider) { // zonder motor: lier, zinksnelheid en thermiek (glider.js); W is de lier
    const r = gliderStap(p, inp, dt, groundAt, onRunway, { ...(v.gliderCtx || {}), spec: specFor(v, GLIDER) });
    if (v.planeCtl && (r.events.includes('ontkoppeld') || r.events.includes('landing'))) v.planeCtl.thr = 0; // de lier hoort bij een nieuwe druk op W
    v.lift = r.lift;
  } else stepPlane(p, inp, dt, groundAt, onRunway, specFor(v, PLANE));
  // de hulp mag het gas zelf hebben opgevoerd: de balk en de gashendel volgen dat
  if (assist && !p.onGround && v.planeCtl && p.throttle > v.planeCtl.thr) v.planeCtl.thr = p.throttle;
  if (p.landing && !was) p.landData = { sink: -vz0, speed: sp0, hard: p.landing === 'hard' }; // voor de landingskaart (landinggrade.js)
  if (p.landing === 'hard' && !was) hitAir(v, landingHit(-vz0, sp0, PLANE), 'gestel'); // een harde landing kost het gestel een stuk
  if (p.crashed) { crashAir(v, Math.min(1, 0.55 + Math.max(0, -vz0) / 20), roll0, pitch0); v.health = 0; v.wrecked = true; }
  syncToVehicle(v);
  if (assist && v.planeCtl) autoGearVisual(v, groundAt);
  return p;
}

// Ontspannen en Standaard: het gestel gaat vanzelf in en uit (planegear.js autoGear). Dit voedt alleen v.gear, de vlag van de animatie, het geluid
// en de gast; het vlieggedrag (p.gear, de luchtweerstand en de landingscontrole) blijft zoals het was.
function autoGearVisual(v, groundAt) {
  const p = v.plane, c = v.planeCtl;
  const agl = Math.max(0, p.z - groundAt(p.x, p.y));
  c.autoGearOut = autoGear(c.autoGearOut, { onGround: p.onGround, agl, speed: p.speed, stall: PLANE.stall });
  v.gear = c.autoGearOut;
}

// Een geparkeerd vliegtuig zonder piloot rolt uit en blijft staan.
export function idlePlane(v, dt, groundAt) {
  const p = v.plane;
  if (!p || p.crashed) return;
  if (p.onGround) {
    p.speed = Math.max(0, p.speed - 8 * dt); p.throttle = 0; v.planeCtl.thr = 0;
    // #856: a parked plane keeps the height it was spawned at, which was 0 when Eelde was not
    // streamed in yet; follow the ground so it never stands buried when the tiles arrive.
    p.z = groundAt(p.x, p.y);
  }
  else { p.speed = Math.max(PLANE.stall, p.speed); stepPlane(p, { throttle: 0.3, pitch: -0.1 }, dt, groundAt, () => false); }
  syncToVehicle(v);
}

// '' als je uit mag stappen, anders waarom niet
export function planeExitBlock(v) {
  if (!v || !v.plane || v.wrecked) return '';
  if (!v.plane.onGround) return 'Eerst landen op de baan';
  if (v.plane.speed > 2) return 'Eerst stilstaan: rem met {SHIFT}';
  return '';
}

// De baan als rechthoek: begin (x, y), richting, lengte en breedte.
export function makeStrip({ x, y, heading, length = 520, width = 34 }) {
  const c = Math.cos(heading), s = Math.sin(heading);
  return {
    x, y, heading, length, width,
    contains(px, py) {
      const dx = px - x, dy = py - y;
      const along = dx * c + dy * s, across = -dx * s + dy * c;
      return along >= -20 && along <= length + 20 && Math.abs(across) <= width / 2 + 6;
    },
    point(along, across = 0) { return { x: x + c * along - s * across, y: y + s * along + c * across }; },
  };
}

// De wenk tijdens de start op de grond (29-11): wat nu te doen, met de snelheid waarbij hij loskomt (kleppen tellen mee, zoals in stepPlane).
// Zo ziet de speler de rotatiesnelheid en weet hij dat hij de volle baan mag gebruiken in plaats van te vroeg of te laat te trekken.
export function startWenk(p) {
  const kmh = Math.ceil((PLANE.liftoff - PLANE.flapStep * (p.flaps || 0)) * 3.6);
  if (p.speed < 1) return `Gas met {W}: gebruik de volle baan en trek bij ${kmh} km/u op met {SPACE}`;
  if (p.speed * 3.6 < kmh) return `Vol gas tot ${kmh} km/u, trek dan op met {SPACE}`;
  return 'Nu optrekken met {SPACE}';
}

export function planeStatus(v) {
  const p = v.plane;
  if (!p) return null;
  const alt = Math.max(0, Math.round(p.z - (v.groundZ ?? 0)));
  let state = '';
  if (p.crashed || v.wrecked) state = 'Neergestort';
  else if (p.stalled) state = 'Overtrek! Neus omlaag, gas erbij';
  else if (p.onGround) state = startWenk(p);
  else if (p.z - (v.groundZ ?? 0) < 40 && p.vz < -PLANE.landVz) state = 'Te snel zakken!';
  const laag = p.z - (v.groundZ ?? 0) < 60;
  if (!state && !p.onGround && p.gear === false && laag && p.speed < PLANE.stall * 1.8) state = 'Landingsgestel uit met {G}!';
  return { speed: Math.round(p.speed * 3.6), alt, throttle: Math.round(p.throttle * 100), state, flaps: p.flaps || 0, gear: p.gear !== false };
}
