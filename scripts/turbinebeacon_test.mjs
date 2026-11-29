// The red light on every wind turbine (turbinebeacon.js, farprops.js): a lamp on the nacelle at hub height,
// one clock for all turbines (40 flashes a minute, 0.6 s on), strong at night and soft by day, visible far
// beyond the model (a minimum angular size), and no PointLight or extra draw per turbine.
//   node scripts/turbinebeacon_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as W from '../game/js/turbinebeacon.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// clock: 40 flashes a minute, 0.6 s on, the same for everyone (a pure function of world time)
ok(Math.abs(60 / W.WIND_LIGHT_PERIOD - 40) < 1e-9, '40 flashes a minute');
let on = 0; const N = 15000;
for (let i = 0; i < N; i++) if (W.windLightBlink(i * 0.001) > 0.01) on++;
ok(Math.abs(on / N - W.WIND_LIGHT_ON / W.WIND_LIGHT_PERIOD) < 0.02, 'the lamp is on 0.6 s of every 1.5 s', String(on / N));
ok(W.windLightBlink(0.3) > 0.99 && W.windLightBlink(1.0) < 0.01, 'on mid-flash, dark between flashes');
ok(Math.abs(W.windLightBlink(7.3) - W.windLightBlink(7.3 + 1.5 * 40)) < 1e-9, 'the pattern repeats every period for all turbines');
ok(W.windLightBlink(-0.2) === W.windLightBlink(-0.2 + W.WIND_LIGHT_PERIOD), 'negative time wraps');
let maxStep = 0, prev = W.windLightBlink(0);
for (let i = 1; i <= 3000; i++) { const b = W.windLightBlink(i * 0.001); maxStep = Math.max(maxStep, Math.abs(b - prev)); prev = b; }
ok(maxStep < 0.1, 'no hard pop at the edges', String(maxStep));

// daylight: strong at night, soft but visible by day
ok(W.windLightLevel(1) === W.WIND_LIGHT_NIGHT && W.windLightLevel(0) === W.WIND_LIGHT_DAY, 'night and day levels');
ok(W.windLightLevel(0) > 0.1 && W.windLightLevel(0) < 0.5, 'by day soft but not off (always summer)');
ok(W.windLightLevel(0.5) > W.windLightLevel(0.2) && W.windLightLevel(NaN) === W.windLightLevel(0), 'monotone in the night factor, NaN safe');

// distance: never smaller than the minimum angle
ok(W.windLightRadius(10) === W.WIND_LIGHT_NEAR_R, 'up close the lamp has its own radius');
for (const d of [1000, 3000, 5200]) ok(W.windLightRadius(d) / d >= W.WIND_LIGHT_MIN_ANGLE - 1e-12, `at ${d} m the lamp keeps its angular size`);
ok(W.windLightRadius(5200) > W.windLightRadius(1000), 'it grows with distance (constant screen size)');

// position: on the nacelle at hub height, on the downwind end
const HUB = 85, YAW = -Math.PI / 4;
for (const hub of [60, 85, 120]) {
  const [x, h, y] = W.windLightPosition(1000, 2000, hub, HUB, YAW);
  const s = hub / HUB;
  ok(h > hub && h < hub + 4 * s, `the lamp sits on the nacelle (hub ${hub})`, String(h));
  ok(Math.hypot(x - 1000, y - 2000) < 8 * s, 'within the nacelle footprint');
}

// source: one instanced pool sized for the turbines, no PointLight, same count as the turbines
const fp = fs.readFileSync(path.join(ROOT, 'game/js/farprops.js'), 'utf8');
ok(!/PointLight|SpotLight/.test(fp), 'farprops.js adds no real light');
ok(/put\(L, 'light', lx, lh, ly/.test(fp) && /windLightPosition\(x, y, hub/.test(fp), 'one lamp instance per turbine, from windLightPosition');
ok(/light: \{ geo: lightGeometry, mat: 'light', cap: 700 \}/.test(fp) && /turbine: \{ geo: turbineTowerGeometry, mat: 'tall', cap: 700/.test(fp), 'lamp pool as large as the turbine pool (one draw)');
ok(/AdditiveBlending/.test(fp) && /depthWrite: false/.test(fp), 'additive glow, no depth write');
ok(/uPhase\.value = /.test(fp) && /windLightLevel\(/.test(fp), 'one global phase and a daylight level');
ok(/WIND_LIGHT_MIN_ANGLE/.test(fp), 'the shader uses the minimum angular size');
const programs = (fp.match(/customProgramCacheKey = \(\) => 'farprops-/g) || []).length;
ok(programs === 2, 'shader programs of the layer: skyMaterial (shared by tower and rotor keys) and the lamp', String(programs));

// the real layer, when three is vendored
try {
  await import('./node3d.mjs');
  const THREE = await import('three');
  const FP = await import('../game/js/farprops.js');
  (await import('../game/js/countryfield.js')).setCountryBounds([0, 0, 2000, 2000]); // the focus lies outside the city's data
  const turbines = [];
  for (let i = 0; i < 40; i++) turbines.push([3000 + (i % 8) * 400, 3000 + Math.floor(i / 8) * 400, 70 + (i % 3) * 15]);
  FP.setFarProps({ turbines, pylons: [], spans: [] });
  const scene = new THREE.Scene();
  const world = { time: 12.3, dayNight: { night: 1 }, players: [], me: { x: 3000, y: 3000 } };
  world.streamFocus = { x: 3000, y: 3000 };
  FP.updateFarProps(0.016, world, scene, { far: 1500 });
  const st = FP.farPropsStats();
  if (st.counts) {
    ok(st.counts.light === turbines.length && st.counts.turbine === turbines.length, `instanced lamps = turbines (${st.counts.light}/${turbines.length})`);
    let lights = 0; scene.traverse((o) => { if (o.isLight) lights++; });
    ok(lights === 0, 'no lights added to the scene');
    const grp = scene.getObjectByName('farprops');
    ok(grp.children.length === 5, 'draw calls of the layer unchanged (turbine, rotor, light, pylon, wire)', String(grp.children.length));
    const pool = grp.children[2];
    for (let i = 0; i < turbines.length; i++) {
      const h = pool.instanceMatrix.array[i * 16 + 13];
      ok(h > turbines[i][2] && h < turbines[i][2] + 5, `lamp ${i} at nacelle height`, String(h));
    }
  } else console.log('SKIP layer: edgeDistance hides the layer here');
} catch (e) { console.log('SKIP layer test: ' + String(e.message).split('\n')[0]); }

console.log(`${n} controles, ${fails} fout`);
process.exit(fails ? 1 : 0);
