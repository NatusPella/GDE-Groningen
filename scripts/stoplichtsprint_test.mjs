import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SPRINT, createSprint, stepSprint, sprintShift, rivalTime, rivalAt, sprintPrijs } from '../game/js/stoplichtsprint.js';
import { TUNE_REQUIREMENTS } from '../game/js/tuningpurpose.js';

// rivaal wordt sneller met meer tuning, nooit onder de ondergrens
assert.ok(rivalTime(3) < rivalTime(0));
assert.equal(rivalTime(99), SPRINT.rivalMin);
assert.equal(rivalAt(0, 100), SPRINT.length);
assert.equal(rivalAt(0, 0.1), 0);

// speler rijdt een eigen tempo (constante versnelling) en geeft gas ruim na groen
function rij(T, { gasAt = 0.2, level = 0, vroeg = false, perfect = 0 } = {}) {
  const d = createSprint(level);
  let s = 0, t = 0, gas = false, tg = null;
  for (let i = 0; i < 5000 && d.phase !== 'klaar'; i++) {
    const dt = 0.02; t += dt;
    if (d.phase === 'groen' && tg == null) tg = t;
    gas = vroeg ? t > 0.5 : tg != null && t - tg >= gasAt;
    let moved = 0;
    if (gas) { const r = d.phase === 'bezig' || d.phase === 'groen' ? t - tg - gasAt + dt : 0; const a = 2 * SPRINT.length / (T * T); s = Math.min(SPRINT.length + 1, 0.5 * a * Math.max(0, r) * Math.max(0, r)); }
    if (vroeg && d.phase === 'lichten') s = 0; // blijft staan, maar stampt op het gas
    stepSprint(d, { dt, throttle: gas ? 1 : 0, s: vroeg && d.phase === 'lichten' ? 2 : s });
    if (d.phase === 'bezig' && perfect > d.perfect && d.shifts < perfect) { sprintShift(d, true); }
  }
  return d;
}
const goed = rij(12);
assert.equal(goed.phase, 'klaar');
assert.ok(goed.reaction >= 0.15 && goed.reaction <= 0.3, 'reactie ' + goed.reaction);
assert.ok(goed.result.won, 'sneller dan de rivaal op niveau 0: ' + goed.time);
const traag = rij(30);
assert.equal(traag.result.won, false);
// valse start: gas voor groen kost een seconde
const vals = rij(12, { vroeg: true });
assert.equal(vals.falseStart, true);
assert.ok(vals.time > goed.time + 0.5);
// perfecte wissels geven tijdwinst, hoogstens drie
const p = rij(12, { perfect: 5 });
assert.equal(p.perfect, SPRINT.perfectMax);
assert.ok(p.time < goed.time - 0.25);
// prijs: alleen bij winst, hoger met reactie en wissels, lager met valse start
assert.equal(sprintPrijs(traag.result), 0);
assert.ok(sprintPrijs(p.result) > sprintPrijs({ won: true, reaction: 0.5, perfect: 0 }));
assert.ok(sprintPrijs({ won: true, reaction: 0.5, perfect: 0, falseStart: true }) < sprintPrijs({ won: true, reaction: 0.5, perfect: 0 }));
// tuning-eis voor de sprint
assert.ok(TUNE_REQUIREMENTS.stoplichtsprint && TUNE_REQUIREMENTS.stoplichtsprint.level >= 1);
assert.match(fs.readFileSync(new URL('../docs/COOP-GAST.md', import.meta.url), 'utf8'), /Stoplichtsprint \(#1155\)/);
console.log('stoplichtsprint_test: ok');
