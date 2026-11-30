// Spookvoetgangers (#1331): het fade-in en fade-uit van voorbijgangers loopt op echte tijd, ook bij stilstaand spel (animDt 0).
//   node scripts/pedfade_test.mjs
import { fadeStepDt, fadeInStep, fadeOutStep, PED_FADE_MAX_STEP } from '../game/js/pedfade.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const T = 0.6;

// verhaalfilm met pause: animDt 0, echte dt 1/60
const step = fadeStepDt(1 / 60, 0);
ok(step > 0, 'de fade loopt bij animDt 0', step);
let fade = 0;
for (let i = 0; i < 60; i++) fade = fadeInStep(fade, fadeStepDt(1 / 60, 0), T);
ok(fade === 1, 'een voorbijganger is na 1 s stilstand volledig zichtbaar', fade);
let out = 1, frames = 0;
while (out > 0 && frames < 1000) { out = fadeOutStep(out, fadeStepDt(1 / 60, 0), T); frames++; }
ok(frames > 30 && frames < 45, 'het uitfaden is klaar na ca. 0,6 s', frames);

// de echte tijd wint van animDt (slow motion)
ok(fadeStepDt(1 / 60, 1 / 600) === 1 / 60, 'echte tijd, niet de vertraagde animatietijd');
// een onbruikbare echte tijd valt terug op animDt
ok(fadeStepDt(NaN, 0.02) === 0.02, 'terugval op animDt bij NaN');
ok(fadeStepDt(-1, 0.02) === 0.02, 'terugval op animDt bij negatieve dt');
ok(fadeStepDt(undefined, undefined) === 0, 'zonder tijd geen stap');
// een lange hapering slaat de fade niet over
ok(fadeStepDt(5, 0) === PED_FADE_MAX_STEP, 'begrensd bij een hapering');
// de pace-limiet (lodpace) maakt het fade-in sneller, nooit trager
ok(fadeInStep(0, 0.1, T, 0.3) > fadeInStep(0, 0.1, T, 5), 'snellere pace komt sneller in');
ok(fadeInStep(0.95, 1, T) === 1, 'fade-in is begrensd op 1');
ok(fadeOutStep(3, 0, T) === 1, 'fade-uit begint nooit boven 1');
// nooit blijven hangen: elke fade eindigt binnen eindig veel frames voor elke dt > 0
for (const dt of [1e-4, 1 / 240, 1 / 60, 0.1]) {
  let f = 0, c = 0; while (f < 1 && c < 1e6) { f = fadeInStep(f, fadeStepDt(dt, 0), T); c++; }
  ok(f === 1, 'fade-in eindigt', dt);
}
console.log(fails ? `${fails} van ${n} mislukt` : `pedfade_test: ${n} controles groen`);
process.exit(fails ? 1 : 0);
