// De dienstklok van de bijbanen (G42, besluit eigenaar 11-12): elke dienst duurt 3-6 minuten, de laatste klus mag af,
// een hangende klus stopt na de uitloop, en elke baan uit SIDE_JOBS heeft een dienstduur binnen de grenzen (behalve de
// eigen boerderij en een eenmalige rit). De echte afloop in sidejobs.js staat in scripts/sidejobcontext_test.mjs.
//   node scripts/shiftlength_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SHIFT_MIN_S, SHIFT_MAX_S, SHIFT_GRACE_S, shiftLengthFor, shiftState, shiftClock, shiftTail } from '../game/js/shiftlength.js';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };

t('grenzen: 3 en 6 minuten', () => {
  assert.equal(SHIFT_MIN_S, 180); assert.equal(SHIFT_MAX_S, 360);
  assert.equal(shiftLengthFor({ id: 'x' }, 'dienst'), 300);
  assert.equal(shiftLengthFor({ id: 'x' }, 'kantoorklus'), 240);
  assert.equal(shiftLengthFor({ id: 'x', shiftSeconds: 30 }), 180, 'te kort wordt 3 minuten');
  assert.equal(shiftLengthFor({ id: 'x', shiftSeconds: 9999 }), 360, 'te lang wordt 6 minuten');
  assert.equal(shiftLengthFor({ id: 'x', once: true }), null, 'een eenmalige rit heeft geen klok');
  assert.equal(shiftLengthFor({ id: 'x', noShift: true }), null, 'de eigen boerderij heeft geen klok');
  assert.equal(shiftLengthFor(null), null);
});

t('de klok: binnen de tijd niets, daarna eindigen na de klus, of na de uitloop', () => {
  assert.deepEqual(shiftState(10, 300, true), { left: 290, over: false, end: false });
  assert.equal(shiftState(300, 300, false).end, false, 'de lopende klus mag nog af');
  assert.equal(shiftState(300, 300, false).over, true);
  assert.equal(shiftState(300, 300, true).end, true, 'na de klus is het klaar');
  assert.equal(shiftState(300 + SHIFT_GRACE_S, 300, false).end, true, 'een hangende klus stopt na de uitloop');
  assert.equal(shiftState(5, null, true).end, false, 'zonder klok nooit');
});

t('de HUD-tekst', () => {
  assert.equal(shiftClock(200), '3:20');
  assert.equal(shiftClock(0.2), '0:01');
  assert.equal(shiftTail(shiftState(100, 300)), 'dienst nog 3:20');
  assert.equal(shiftTail(shiftState(310, 300)), 'laatste bijbaan');
  assert.equal(shiftTail(shiftState(1, null)), '');
});


const { SIDE_JOBS } = await import('../game/js/sidejobs.js');
const { familieVan } = await import('../game/js/sidejobprofiel.js');
t('alle banen in SIDE_JOBS', () => {
  const zonder = [];
  for (const job of SIDE_JOBS) {
    const len = shiftLengthFor(job, familieVan(job.id));
    if (len == null) { zonder.push(job.id); continue; }
    assert.ok(len >= SHIFT_MIN_S && len <= SHIFT_MAX_S, `${job.id}: ${len} s`);
  }
  assert.deepEqual(zonder.sort(), ['boerderij', 'tjalke'].sort(), `zonder klok: ${zonder.join(', ')}`);
});

t('sidejobs.js gebruikt de klok: eindigt met "done" (geen mislukte dienst) en toont de rest in de voortgang', () => {
  const src = fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8');
  assert.match(src, /shiftState\(c\.shiftTime, c\.shiftLen, c\.betweenRounds\)\.end\) \{ endShift\('done'/);
  assert.match(src, /kind === 'done' \? 'DIENST ZIT EROP'/);
  assert.match(src, /kind === 'quit' \|\| kind === 'done' \? 'pass' : 'fail'/, 'het einde van de dienst is een lichte kaart, geen faalbanner');
  assert.match(src, /shiftTail\(st\)/);
});

console.log(`shiftlength_test: ${n} tests ok`);
