// De 'bij de ballon'-regel van de heli-missies (heliplan.js CATCH, #1377): een gesimuleerde heli met de echte vliegfysica en een menselijke
// piloot (vertraging, ruis, wind, wegvallende toetsen; scripts/lib/heli_human_pilot.mjs) vliegt vanaf de snede 1 km voor de ballon boven de
// Dollard de zone in. Bewijst: een gewone en een onhandige speler halen de zone in minstens 90% van de pogingen, ook wie op het midden van de
// ballon mikt (de eigenaar-melding "naast de ballon hangen lukt gewoon niet": de oude regel gaf daar 0 van 60), en de ballon stoot de heli
// zacht weg zonder crash. Pure test: geen THREE, geen wereld, geen opslag.
//   node scripts/heli_hover_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const H = await import('../game/js/heliflight.js');
const P = await import('../game/js/heliplan.js');
const { rng, PROFIELEN, makePilot } = await import('./lib/heli_human_pilot.mjs');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const map = { meta: { bounds: [-1e6, -1e6, 1e6, 1e6] }, buildingsNear: () => [], groundHeightAt: () => 0, waterNear: () => [], roadsNear: () => [], isOnBridge: () => false, coveredAt: () => false, escapeBuilding: (x, y) => [x, y] };
const DT = 1 / 30;
const PROF = { ...PROFIELEN, naief: { ...PROFIELEN.gewoon, naief: true } };

function trial(seed, prof, { limit = 150, fromAngle = null, dist = 1000 } = {}) {
  const rand = rng(seed);
  const D = P.ROOSTER.dollard;
  const a = fromAngle ?? Math.atan2(-0.3 + rand() * 0.6, 1);
  const keys = new Set();
  const w = { map, time: 0, vehicles: [], input: { isDown: (k) => keys.has(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } }, addMessage: () => {}, particles: [], player: {} };
  const v = H.makeHeli(D.x - Math.cos(a) * dist, D.y - Math.sin(a) * dist, 70, a);
  Object.assign(v, { onGround: false, rotor: 1, vx: Math.cos(a) * 22, vy: Math.sin(a) * 22, speed: 22, driver: 'player' });
  w.vehicles.push(v);
  const b = { x: D.x, y: D.y, z: 0, ground: 0, phase: 'ground' };
  P.launchBalloon(b);
  const plan = { legs: [{ kind: 'catch' }] };
  const st = P.newRunState();
  const pilot = makePilot(P, prof, rand);
  let t = 0, caught = null, bumps = 0, minLat = 1e9;
  while (t < limit && !v.wrecked) {
    let tgt = P.legTarget(plan, st, b, {}, v);
    if (prof.naief) { const d = Math.hypot(b.x - v.x, b.y - v.y) || 1; tgt = { x: b.x - (b.x - v.x) / d * 18, y: b.y - (b.y - v.y) / d * 18, z: b.z + 12, r: 6 }; }
    keys.clear();
    for (const k of pilot.keys(v, tgt, 'catch', t)) keys.add(k);
    H.flyHeli(v, DT, w);
    v.x += Math.sin(t * 0.7 + seed) * prof.wind * DT * 0.5; v.y += Math.cos(t * 0.45 + seed * 2) * prof.wind * DT * 0.5;
    P.assist(v, keys, tgt, DT, 'catch', b);
    P.stepBalloon(b, DT);
    for (const [e] of P.advance(plan, st, v, b, DT)) { if (e === 'bump') bumps++; if (e === 'caught') caught = t; }
    minLat = Math.min(minLat, Math.hypot(v.x - b.x, v.y - b.y));
    t += DT;
    if (caught !== null) break;
  }
  return { caught, bumps, wrecked: !!v.wrecked, minLat };
}

const N = 40;
for (const [name, prof] of Object.entries(PROF)) {
  let good = 0, wrecks = 0, bumps = 0;
  const times = [];
  for (let i = 0; i < N; i++) { const r = trial(100 + i, prof); if (r.caught !== null) { good++; times.push(r.caught); } if (r.wrecked) wrecks++; bumps += r.bumps; }
  times.sort((x, y) => x - y);
  console.log(`  ${name}: ${good}/${N} gehaald, mediaan ${times.length ? times[times.length >> 1].toFixed(0) : '-'} s, stoten ${bumps}`);
  ok(good / N >= 0.9, `${name}: minstens 90% haalt de zone (${good}/${N})`);
  ok(wrecks === 0, `${name}: geen crash`);
}
// bereikbaar vanuit alle hoeken: 8 aanvliegrichtingen, op 400 m
for (let k = 0; k < 8; k++) {
  const r = trial(500 + k, PROF.gewoon, { fromAngle: (k * Math.PI) / 4, dist: 400 });
  ok(r.caught !== null && !r.wrecked, `aanvliegrichting ${k * 45} graden: de zone is te halen`);
}
// de zone zelf: de ring ligt ruim (minstens 20 m breed), de hoogte beslaat de mand tot het midden van de ballon, en de afstoting is zacht
ok(P.CATCH.far - P.CATCH.near >= 20, 'de ring is minstens 20 m breed');
ok(P.CATCH.dzLo <= -3 && P.CATCH.dzHi >= 14, 'hoogtevenster van de mand tot het midden van de ballon');
ok(P.CATCH.rel >= 5, 'ontspannen relatieve snelheid');
ok(P.CATCH.near > P.CATCH.bump + 2, 'tussen de afstoting en de zone zit een rustige rand');
// de ballon drijft traag en voorspelbaar
const b = { x: 0, y: 0, z: 0, ground: 0, phase: 'ground' };
P.launchBalloon(b);
let maxV = 0, maxVz = 0, lastZ = 0;
for (let t = 0; t < 120; t += DT) { P.stepBalloon(b, DT); maxV = Math.max(maxV, Math.hypot(b.vx, b.vy)); if (t > 40) maxVz = Math.max(maxVz, Math.abs(b.z - lastZ) / DT); lastZ = b.z; }
ok(maxV <= 3.01, 'de ballon drijft hoogstens 3 m/s');
ok(maxVz < 1, `na het stijgen deint hij rustig (${maxVz.toFixed(2)} m/s)`);
console.log(`heli_hover_test: ${n} controles gehaald`);
