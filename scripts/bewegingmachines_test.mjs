// #1540: alle toestandsmachines (mens, deur, vogel, zeehond) zijn gezond en de prioriteitentabel is consistent.
//   node scripts/bewegingmachines_test.mjs
import assert from 'node:assert/strict';
import { machineBevindingen, alleDefinities, deurDefinition, PRIORITEIT, magOnderbreken } from '../game/js/bewegingmachines.js';
import { defineMachine } from '../game/js/statemachine.js';
import { STATE_IDS } from '../game/js/animstate.js';
import { readFileSync } from 'node:fs';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
t('alle definities zijn gezond', () => assert.deepEqual(machineBevindingen(), []));
t('vier families, elk met een eigen naam', () => assert.deepEqual(alleDefinities().map((d) => d.name), ['animstate', 'voertuigdeur', 'vogel', 'zeehond']));
t('een deur zonder bediening sluit zichzelf na het vangnet', () => {
  const m = defineMachine(deurDefinition());
  m.send('open-aan'); m.tick(2); assert.equal(m.state, 'open');
  m.tick(21); assert.equal(m.state, 'sluit'); m.tick(2); assert.equal(m.state, 'dicht');
});
t('een deur die dichtgaat opent weer voor een nieuwe instapper', () => {
  const m = defineMachine(deurDefinition());
  m.send('open-aan'); m.send('klaar'); m.send('sluit-aan');
  assert.ok(m.send('open-aan')); assert.equal(m.state, 'opent');
});
t('elke prioriteit hoort bij een bestaande mensentoestand (of cutscene)', () => {
  for (const k of Object.keys(PRIORITEIT)) assert.ok(k === 'cutscene' || STATE_IDS.includes(k), k);
});
t('een cutscene onderbreekt alles, lopen onderbreekt niets', () => {
  assert.ok(magOnderbreken('knockdown', 'cutscene'));
  assert.ok(!magOnderbreken('emote', 'locomotion'));
  assert.ok(magOnderbreken('emote', 'getup'));
});
t('de vogeltoestanden van wildlife.js staan in de tabel', () => {
  const bron = readFileSync(new URL('../game/js/wildlife.js', import.meta.url), 'utf8');
  const ids = new Set(alleDefinities().flatMap((d) => Object.keys(d.states)));
  for (const s of ['fly', 'land', 'ground', 'swim', 'duik', 'naarWater']) { assert.ok(bron.includes(`'${s}'`), s + ' ontbreekt in wildlife.js'); assert.ok(ids.has(s), s); }
});
console.log(`bewegingmachines: alle ${n} checks groen`);
