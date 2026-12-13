// #1672: speellijsten van bestaande prestaties, met omroeper en eenmalige eindbeloning.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { SPEELLIJSTEN, SPEELLIJST_BELONING, voortgang, lijstenMet, naPrestatie } from '../game/js/speellijsten.js';

const src = fs.readFileSync(new URL('../game/js/achievements.js', import.meta.url), 'utf8');
const bestaand = new Set([...src.matchAll(/\{ id: '([a-z0-9_]+)'/g)].map((m) => m[1]));
assert.equal(SPEELLIJSTEN.length, 4);
for (const l of SPEELLIJSTEN) {
  assert.equal(l.items.length, 4);
  for (const i of l.items) assert.ok(bestaand.has(i), `${l.id}: prestatie ${i} bestaat`);
  assert.ok(l.start && l.half && l.klaar);
  assert.ok(!/winter|sneeuw|ijs\b/i.test(JSON.stringify(l)), 'altijd zomer');
}
const ids = SPEELLIJSTEN.flatMap((l) => l.items);
assert.equal(new Set(ids).size, ids.length, 'een prestatie staat in een lijst');

const l = SPEELLIJSTEN[0];
const done = new Set();
const un = (i) => done.has(i);
done.add(l.items[0]);
let e = naPrestatie(l.items[0], un);
assert.equal(e.length, 1); assert.equal(e[0].soort, 'start'); assert.equal(e[0].geld, 0);
done.add(l.items[1]);
e = naPrestatie(l.items[1], un);
assert.equal(e[0].soort, 'half');
done.add(l.items[2]);
assert.deepEqual(naPrestatie(l.items[2], un), [], 'tussenin zegt de omroeper niets');
done.add(l.items[3]);
e = naPrestatie(l.items[3], un);
assert.equal(e[0].soort, 'klaar'); assert.equal(e[0].geld, SPEELLIJST_BELONING);
assert.deepEqual(naPrestatie(l.items[3], un, [l.id]), [], 'een afgeronde lijst betaalt een keer');
assert.deepEqual(lijstenMet('bestaat_niet'), []);
assert.deepEqual(voortgang(l, un), { gedaan: 4, totaal: 4, klaar: true, volgende: null });

const live = fs.readFileSync(new URL('../game/js/speellijstenlive.js', import.meta.url), 'utf8');
assert.match(live, /markLifetime\('speellijsten'/);
assert.match(src, /unlockListener\(world, id\)/, 'unlockAchievement meldt de prestatie');
assert.match(fs.readFileSync(new URL('../game/js/achievementtracker.js', import.meta.url), 'utf8'), /setUnlockListener\(speellijstOpPrestatie\)/);
console.log('speellijsten_test OK');
