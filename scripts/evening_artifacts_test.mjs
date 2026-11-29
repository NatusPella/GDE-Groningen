// Avondartefacten 29-11: lichten van de nachtrig springen niet bij hoge snelheid, randlampen gaan zacht aan, streepjes spoken niet.
import fs from 'node:fs';
import { stepLightSlots, lampEdgeFade, LIGHT_SWAP_FADE } from '../game/js/nightrules.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RANGE = 38;

// een auto rijdt over een rechte straat met lampen om de 28 m, verspringend links en rechts (zoals een hoofdweg)
function lampsAlong(len, spacing = 28) {
  const out = [];
  for (let x = 4, i = 0; x < len; x += spacing, i++) out.push({ x, y: i % 2 ? 6 : -6, on: 1 });
  return out;
}

// Het oude gedrag: de zes dichtstbijzijnde lampen, zonder geheugen of fade.
function runOld(speed, lamps, nLights, frames, dt) {
  const slots = Array.from({ length: nLights }, () => ({ item: null }));
  let maxJump = 0, jumps = 0;
  const prev = new Array(nLights).fill(0);
  for (let f = 0; f < frames; f++) {
    const px = 10 + speed * f * dt;
    const near = lamps.map((l) => ({ l, d: Math.hypot(l.x - px, l.y) })).filter((e) => e.d < RANGE).sort((a, b) => a.d - b.d);
    const keep = near.slice(0, nLights).map((e) => e.l);
    for (const s of slots) if (s.item && !keep.includes(s.item)) s.item = null;
    for (const l of keep) if (!slots.some((s) => s.item === l)) { const free = slots.find((s) => !s.item); if (free) free.item = l; }
    slots.forEach((s, i) => {
      const I = s.item ? 1 - smooth(RANGE * 0.65, RANGE, Math.hypot(s.item.x - px, s.item.y)) : 0;
      const j = Math.abs(I - prev[i]);
      if (j > 0.25) jumps++;
      maxJump = Math.max(maxJump, j);
      prev[i] = I;
    });
  }
  return { maxJump, jumps };
}

function runNew(speed, lamps, nLights, frames, dt) {
  const slots = Array.from({ length: nLights }, () => ({ item: null, k: 0, out: false }));
  const pool = [];
  let maxJump = 0, jumps = 0, swaps = 0;
  const prev = new Array(nLights).fill(0), prevItem = new Array(nLights).fill(null);
  for (let f = 0; f < frames; f++) {
    const px = 10 + speed * f * dt;
    pool.length = 0;
    for (const l of lamps) { const d = Math.hypot(l.x - px, l.y); if (d < RANGE) pool.push({ it: l, d, e: 0 }); }
    stepLightSlots(slots, pool, dt);
    slots.forEach((s, i) => {
      const I = s.item ? s.k * (1 - smooth(RANGE * 0.65, RANGE, Math.hypot(s.item.x - px, s.item.y))) : 0;
      const j = Math.abs(I - prev[i]);
      if (j > 0.25) jumps++;
      maxJump = Math.max(maxJump, j);
      prev[i] = I;
      if (s.item !== prevItem[i] && prevItem[i] && s.k > 0.05) swaps++; // een andere lamp zonder eerst uit te gaan
      prevItem[i] = s.item;
    });
  }
  return { maxJump, jumps, swaps };
}

// dichte stad (lamp om de 14 m per kant of twee lantaarns per kruispunt) met 'hoog' (6 lichten) en 'middel' (3 lichten) op een gewone straat
// een wijk met kruispunten: een lantaarn op een raster van 21 m (de minimale tussenruimte van het spel is 13 m)
const dense = [];
for (let i = 0; i < 80; i++) for (let j = -4; j <= 4; j++) dense.push({ x: i * 21, y: j * 21 + 10, on: 1 });
const plain = lampsAlong(1500, 28);
for (const [speed, lamps, nl] of [[15, dense, 6], [30, dense, 6], [45, dense, 6], [30, plain, 3], [45, plain, 3]]) {
  const dt = 1 / 60;
  const o = runOld(speed, lamps, nl, 1500 / speed * 60 | 0, dt), nw = runNew(speed, lamps, nl, 1500 / speed * 60 | 0, dt);
  console.log(`snelheid ${speed} m/s, ${nl} lichten: oud max sprong ${o.maxJump.toFixed(2)} (${o.jumps} sprongen), nieuw ${nw.maxJump.toFixed(2)} (${nw.jumps} sprongen)`);
  ok(nw.jumps === 0, `geen lichtsprong bij ${speed} m/s`, nw.jumps);
  ok(nw.maxJump < 0.25, `max stap per beeld < 0.25 bij ${speed} m/s`, nw.maxJump);
  ok(nw.swaps === 0, `een licht wisselt pas van lamp als het uit is (${speed} m/s)`, nw.swaps);
}
// het oude gedrag sprong echt (bewijs dat de test iets meet)
const oldJ = runOld(30, dense, 6, 3000, 1 / 60).jumps;
ok(oldJ >= 3, 'het oude gedrag sprong bij 30 m/s in een dichte straat', oldJ);

// hysterese: twee lampen met bijna gelijke afstand wisselen niet heen en weer
{
  const A = { id: 'A' }, B = { id: 'B' };
  const slots = [{ item: null, k: 0, out: false }];
  const frame = (dA, dB) => stepLightSlots(slots, [{ it: A, d: dA, e: 0 }, { it: B, d: dB, e: 0 }], 1 / 60);
  frame(10, 12);
  ok(slots[0].item === A, 'het dichtstbijzijnde krijgt het licht');
  let changes = 0, last = slots[0].item;
  for (let i = 0; i < 120; i++) { frame(10 + (i % 2) * 3, 10 + ((i + 1) % 2) * 3); if (slots[0].item !== last) { changes++; last = slots[0].item; } }
  ok(changes === 0, 'twee gelijke lampen wisselen niet heen en weer', changes);
  // als B echt veel dichterbij is, gaat A zacht uit en krijgt B het licht
  for (let i = 0; i < 4; i++) frame(30, 5);
  ok(slots[0].item === A && slots[0].k < 1, 'A gaat zacht uit', slots[0].k);
  for (let i = 0; i < Math.ceil(LIGHT_SWAP_FADE * 60) + 2; i++) frame(30, 5);
  ok(slots[0].item === B, 'daarna krijgt B het licht');
  for (let i = 0; i < 20; i++) frame(30, 5);
  ok(slots[0].k === 1, 'B komt volledig aan');
}

// randlampen
ok(lampEdgeFade(0) === 1 && lampEdgeFade(80) === 1, 'binnen het zicht vol licht');
ok(lampEdgeFade(138) === 0 && lampEdgeFade(149) === 0, 'aan de rand uit');
let mono = true, prevF = 1;
for (let d = 0; d <= 150; d += 0.5) { const f = lampEdgeFade(d); if (f > prevF + 1e-9) mono = false; prevF = f; }
ok(mono, 'de randfade daalt monotoon');
// een lamp die tussen twee herbouwingen (12 m) in beeld komt, springt niet meer dan een deel van de helderheid per meter
let maxSlope = 0;
for (let d = 80; d < 140; d += 0.1) maxSlope = Math.max(maxSlope, Math.abs(lampEdgeFade(d) - lampEdgeFade(d + 0.1)) / 0.1);
ok(maxSlope < 0.06, 'de rand loopt vloeiend (max helling per meter)', maxSlope.toFixed(3));

// het streepjesscherm kapt de HDR-taps (geen drie kopieen van elke lamp aan de rand)
const fx = fs.readFileSync(new URL('../game/js/postfx3d.js', import.meta.url), 'utf8');
const streak = fx.slice(fx.indexOf('if (uStreak > 0.0)'), fx.indexOf('#ifdef USE_BLOOM'));
ok(/STREAK_TAP_MAX/.test(fx) && (streak.match(/min\(texture2D/g) || []).length === 3, 'alle drie de streep-taps zijn begrensd');
ok(/min\(c, cap\)/.test(streak), 'ook het middenpixel doet met de begrensde waarde mee');

// bedrading
const nl = fs.readFileSync(new URL('../game/js/nightlights3d.js', import.meta.url), 'utf8');
ok(/stepLightSlots\(_lampKeep, _lampNear, dt\)/.test(nl), 'lampenlichten lopen via stepLightSlots');
ok(/stepLightSlots\(_spotSlots, cand, lastDt\)/.test(nl), 'koplampspots lopen via stepLightSlots');
ok(/updateEdgeLamps\(px, py, night\)/.test(nl), 'randlampen worden elk beeld bijgewerkt');

console.log(`${n - fails}/${n} evening_artifacts`);
process.exit(fails ? 1 : 0);
