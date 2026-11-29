import './node3d.mjs';
const H = await import('../game/js/heliflight.js');
const P = await import(process.env.OLD ? '../game/js/_old_heliplan.js' : '../game/js/heliplan.js');
const { rng, PROFIELEN, makePilot } = await import('./lib/heli_human_pilot.mjs');
const map = { meta: { bounds: [-1e6, -1e6, 1e6, 1e6] }, buildingsNear: () => [], groundHeightAt: () => 0, waterNear: () => [], roadsNear: () => [], isOnBridge: () => false, coveredAt: () => false, escapeBuilding: (x, y) => [x, y] };
const DT = 1 / 30;
function trial(seed, prof, { fromAngle = null, limit = 150 } = {}) {
  const rand = rng(seed);
  const D = P.ROOSTER.dollard;
  const a = fromAngle ?? Math.atan2(-0.3 + rand() * 0.6, 1);
  const cut = { x: D.x - Math.cos(a) * 1000, y: D.y - Math.sin(a) * 1000, z: 70, angle: a };
  const keys = new Set();
  const w = { map, time: 0, vehicles: [], input: { isDown: (k) => keys.has(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } }, addMessage: () => {}, particles: [], player: {} };
  const v = H.makeHeli(cut.x, cut.y, cut.z, a); v.onGround = false; v.rotor = 1; v.vx = Math.cos(a) * 22; v.vy = Math.sin(a) * 22; v.speed = 22; v.driver = 'player';
  w.vehicles.push(v);
  const b = { x: D.x, y: D.y, z: 0, ground: 0, phase: 'ground' };
  P.launchBalloon(b);
  const plan = { legs: [{ kind: 'catch' }] };
  const st = P.newRunState();
  const pilot = makePilot(P, prof, rand);
  let t = 0, caught = null, bumps = 0;
  while (t < limit) {
    let tgt = P.legTarget(plan, st, b, {}, v);
    if (prof.naief) { const d = Math.hypot(b.x - v.x, b.y - v.y) || 1; tgt = { x: b.x - (b.x - v.x) / d * 18, y: b.y - (b.y - v.y) / d * 18, z: b.z + 12, r: 6 }; }
    keys.clear();
    for (const k of pilot.keys(v, tgt, 'catch', t)) keys.add(k);
    H.flyHeli(v, DT, w);
    // wind: een zachte, wisselende stoot
    const g = Math.sin(t * 0.7 + seed) * prof.wind * DT; v.x += g * 0.5; v.y += Math.cos(t * 0.45 + seed * 2) * prof.wind * DT * 0.5;
    P.assist(v, keys, tgt, DT, 'catch', b);
    P.stepBalloon(b, DT);
    const ev = P.advance(plan, st, v, b, DT);
    for (const [e] of ev) { if (e === 'bump') bumps++; if (e === 'caught') caught = t; }
    t += DT;
    if (caught !== null || v.wrecked) break;
  }
  return { caught, bumps, wrecked: !!v.wrecked };
}
PROFIELEN.naief = { ...PROFIELEN.gewoon, naief: true };
for (const name of Object.keys(PROFIELEN)) {
  let ok = 0, N = 60, times = [], bumps = 0;
  for (let i = 0; i < N; i++) { const r = trial(100 + i, PROFIELEN[name]); if (r.caught !== null) { ok++; times.push(r.caught); } bumps += r.bumps; }
  times.sort((a, b) => a - b);
  console.log(name, `${ok}/${N}`, 'median s', times[times.length >> 1]?.toFixed(0), 'bumps', bumps);
}
