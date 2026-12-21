// Pure test van de incrementele gebouwsync (#1759): de rand voorbij de tekenafstand en de overslaanregel.
//   node scripts/buildsyncband_test.mjs
import assert from 'node:assert/strict';
import { BAND_M, DRIFT_M, IDLE_FRAMES, LEGACY_MOVE_M, bandFor, driftFor, canSkipPass } from '../game/js/buildsyncband.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const SIGNS = ['dist', 'meshes', 'geoVer'];
const base = { x: 100, y: 200, frame: 10, band: BAND_M, dist: 300, meshes: 500, geoVer: 3 };
const cur = (o = {}) => ({ x: 100, y: 200, frame: 11, dist: 300, meshes: 500, geoVer: 3, ...o });

// de constanten: de verschuiving past ruim binnen de rand
ok(DRIFT_M < BAND_M && driftFor(BAND_M) < BAND_M, 'de verschuiving is kleiner dan de rand');
ok(bandFor(false) === 0 && driftFor(0) === LEGACY_MOVE_M, 'zonder rand de oude strakke drempel');

// overslaan: alleen na een rustige pass, binnen de verschuiving en de frames, met gelijke tekens
ok(!canSkipPass(null, cur(), SIGNS), 'zonder rustige pass niets overslaan');
ok(canSkipPass(base, cur(), SIGNS), 'rustig, zelfde plek: overslaan');
ok(canSkipPass(base, cur({ x: 100 + DRIFT_M - 0.01 }), SIGNS), 'binnen de verschuiving: overslaan');
ok(!canSkipPass(base, cur({ x: 100 + DRIFT_M + 0.01 }), SIGNS), 'voorbij de verschuiving: volledige pass');
ok(!canSkipPass(base, cur({ frame: base.frame + IDLE_FRAMES }), SIGNS), 'na IDLE_FRAMES frames: volledige pass');
ok(canSkipPass(base, cur({ frame: base.frame + IDLE_FRAMES - 1 }), SIGNS), 'net voor IDLE_FRAMES: overslaan');
for (const k of SIGNS) ok(!canSkipPass(base, cur({ [k]: base[k] + 1 }), SIGNS), `een ander ${k}: volledige pass`);
ok(!canSkipPass({ ...base, band: 0 }, cur({ x: 100.2 }), SIGNS), 'zonder rand blijft de drempel 15 cm');
ok(canSkipPass({ ...base, band: 0 }, cur({ x: 100.1 }), SIGNS), 'zonder rand: binnen 15 cm overslaan');

// de eigenschap die pop-in uitsluit: elk gebouw dat binnen de tekenafstand komt terwijl de pass wordt overgeslagen, lag bij de laatste
// volledige pass al in de rand (en had dus een mesh). Willekeurige gebouwen en verschuivingen.
let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const R = 300;
let checked = 0, inside = 0;
for (let i = 0; i < 20000; i++) {
  const ix = rnd() * 1000, iy = rnd() * 1000;
  const ang = rnd() * Math.PI * 2, dr = rnd() * 3; // ook verschuivingen die NIET mogen overslaan
  const cx = ix + Math.cos(ang) * dr, cy = iy + Math.sin(ang) * dr;
  const idle = { ...base, x: ix, y: iy, frame: 0 };
  if (!canSkipPass(idle, cur({ x: cx, y: cy, frame: 1 }), SIGNS)) continue;
  // een gebouw rond de tekenafstand van de nieuwe plek
  const a2 = rnd() * Math.PI * 2, d2 = R - 5 + rnd() * 10;
  const bx = cx + Math.cos(a2) * d2, by = cy + Math.sin(a2) * d2;
  checked++;
  if (Math.hypot(bx - cx, by - cy) <= R) { inside++; ok(Math.hypot(bx - ix, by - iy) <= R + BAND_M, 'een gebouw dat binnen de tekenafstand komt lag al in de rand'); }
}
ok(checked > 1000 && inside > 300, `genoeg gevallen gekeurd (${checked} overgeslagen, ${inside} binnen de tekenafstand)`);

// de kosten: rijdend op 20 m/s (60 beelden per s) loopt de volledige pass nog maar om de ~4 beelden, stappend om de 12
const passes = (speed, frames = 600) => {
  let idle = { ...base, x: 0, y: 0, frame: 0 }, full = 0;
  for (let f = 1; f <= frames; f++) {
    const c = cur({ x: speed * f / 60, y: 0, frame: f });
    if (!canSkipPass(idle, c, SIGNS)) { full++; idle = { ...base, x: c.x, y: 0, frame: f }; }
  }
  return full / frames;
};
ok(passes(20) < 0.3, `rijdend (20 m/s): ${(passes(20) * 100).toFixed(0)}% van de frames een volledige pass`);
ok(passes(1.4) <= 1 / IDLE_FRAMES + 0.01, `stappend: hoogstens om de ${IDLE_FRAMES} frames`);
ok(passes(0) <= 1 / IDLE_FRAMES + 0.01, 'stilstaand: hoogstens om de 12 frames');

console.log(`buildsyncband_test: ${n} controles groen`);
