// Besluit 15 (13-12): de racebeloningen (ringrace, Hogelandrit, drift) zijn verdubbeld; de prijzen van tuning en winkels blijven staan.
//   node scripts/racebeloning_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../game/js/economy.js';
import { prijsVoorPlek, PRIJZEN_RING } from '../game/js/ringbaan.js';

const OUD = { hogeland: [0, 100, 150, 200], drift: [0, 25, 60, 120], ring: [0, 250, 150, 80, 30] }; // de tabellen van voor besluit 15
let n = 0;
const t = (naam, f) => { f(); n++; };
const dubbel = (a) => a.map((x) => x * E.RACE_PRIZE_FACTOR);

t('de factor is twee en elke racetabel is precies het dubbele van de oude', () => {
  assert.equal(E.RACE_PRIZE_FACTOR, 2);
  assert.deepEqual([...E.HOGELAND_PRIZE], dubbel(OUD.hogeland), 'Hogelandrit');
  assert.deepEqual([...E.DRIFT_PRIZE], dubbel(OUD.drift), 'driftzone');
  assert.deepEqual([...E.RING_PRIZE], dubbel(OUD.ring), 'ringrace');
});
t('de ringrace betaalt per plek het dubbele en de tabel is die van economy.js', () => {
  assert.equal(PRIJZEN_RING, E.RING_PRIZE, 'één bron');
  assert.deepEqual([1, 2, 3, 4, 5, 0].map(prijsVoorPlek), [500, 300, 160, 60, 0, 0], 'winnen levert 500 op, plek vijf en niets niets');
  assert.ok(prijsVoorPlek(1) > prijsVoorPlek(2) && prijsVoorPlek(2) > prijsVoorPlek(3) && prijsVoorPlek(3) > prijsVoorPlek(4), 'de volgorde blijft');
});
t('zonder medaille of plek betaalt niets: nul blijft nul', () => {
  assert.equal(E.HOGELAND_PRIZE[0], 0); assert.equal(E.DRIFT_PRIZE[0], 0); assert.equal(E.RING_PRIZE[0], 0);
});
t('de driftzone leest de tabel van economy.js en houdt zijn eenmalig-per-trede-regel', () => {
  const src = fs.readFileSync(new URL('../game/js/driftzone.js', import.meta.url), 'utf8');
  assert.match(src, /const PRIZE = DRIFT_PRIZE;/);
  assert.match(src, /PRIZE\[medal\] \|\| 0\) - \(PRIZE\[prev\] \|\| 0\)/);
});
t('de prijzen van tuning en winkels zijn niet aangeraakt', () => {
  const shops = fs.readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8');
  assert.ok(!/RACE_PRIZE_FACTOR/.test(shops), 'geen prijsverlaging of -verhoging in de winkels');
  assert.equal(E.PG_PRIZE[3], 1500, 'de minigame-medailles blijven zoals ze waren');
});
console.log(`racebeloning_test: ${n}/${n} ok`);
