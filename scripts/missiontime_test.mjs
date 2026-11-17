// #985 punt 15: de missietijdwaarschuwing. Puur, dus zonder wereld of scherm na te spelen.
//   node scripts/missiontime_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { timeWarning, TIME_WARN_STEPS } from '../game/js/missiontime.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); console.log('ok   ' + naam); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

t('de grenzen zijn 30 en 10 seconden', () => {
  assert.deepEqual(TIME_WARN_STEPS, [30, 10]);
});

t('boven de hoogste grens waarschuwt niets', () => {
  assert.equal(timeWarning(61, Infinity), null);
  assert.equal(timeWarning(30.5, Infinity), null);
});

t('op de grens zelf waarschuwt hij', () => {
  assert.equal(timeWarning(30, Infinity), 30);
  assert.equal(timeWarning(10, 30), 10);
});

t('elke grens klinkt precies één keer', () => {
  assert.equal(timeWarning(29.9, 30), null, 'niet twee keer 30');
  assert.equal(timeWarning(29, 30), null);
  assert.equal(timeWarning(9.9, 10), null, 'niet twee keer 10');
});

t('een grote sprong pakt de kleinste grens die nog niet gemeld is', () => {
  assert.equal(timeWarning(5, Infinity), 10);
  assert.equal(timeWarning(5, 30), 10);
});

t('zonder tijd (Infinity) of op nul waarschuwt niets', () => {
  assert.equal(timeWarning(Infinity, Infinity), null);
  assert.equal(timeWarning(0, 30), null);
  assert.equal(timeWarning(-4, 30), null);
  assert.equal(timeWarning(NaN, Infinity), null);
});

t('de missielus gebruikt deze regel', () => {
  const m = read('missions.js');
  assert.match(m, /import \{ timeWarning \} from '\.\/missiontime\.js'/);
  assert.match(m, /const tijdGrens = timeWarning\(chainState\(\)\.timeLeft/);
  assert.match(m, /world\.addMessage\(tijdGrens > 20 \? 'Nog 30 seconden\.' : 'Nog 10 seconden\. Schiet op\.'/);
  assert.match(m, /chainState\(\)\.timeWarn = Infinity/);
});

t('de melding is Nederlands en zegt een tijd, geen toets', () => {
  const m = read('missions.js');
  assert.doesNotMatch(m, /Nog 30 seconds/);
  assert.match(m, /Nog 30 seconden\./);
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
