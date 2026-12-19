// Samen spelen (G17, #1460): wrakduiken is iedereen lokaal. Een gast duikt op zijn eigen scherm (coopgastlokaal.js), de vondst gaat in
// zijn eigen album; vanaf een boot mag het, ook die van een ander (world.coopBoot), maar niet vanuit een auto van een ander.
//   node scripts/multiplayer_wrakduik_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kanDuiken } from '../game/js/wrakduiken.js';
import { samenStatus } from '../game/js/coopstatus.js';

const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
let n = 0;
const t = (name, f) => { f(); n++; console.log('ok', name); };

t('wie mag duiken: te voet, zwemmend of vanaf een boot', () => {
  assert.equal(kanDuiken({}, { x: 0, y: 0 }), true, 'te voet');
  assert.equal(kanDuiken({}, { swimming: true }), true, 'zwemmend');
  assert.equal(kanDuiken({}, { inVehicle: { isBoat: true } }), true, 'eigen boot');
  assert.equal(kanDuiken({}, { inVehicle: { isBoat: false } }), false, 'niet uit een auto');
  assert.equal(kanDuiken({}, { climb: {} }), false, 'niet klimmend');
  assert.equal(kanDuiken({}, null), false);
});

t('een gast duikt ook, vanaf de boot van een ander maar niet uit diens auto', () => {
  assert.equal(kanDuiken({ coopRole: 'client' }, { x: 0, y: 0 }), true, 'gast te voet');
  assert.equal(kanDuiken({ coopRole: 'client', coopInVoertuig: { id: 3 }, coopBoot: { x: 0, y: 0 } }, {}), true, 'gast in een boot van een ander');
  assert.equal(kanDuiken({ coopRole: 'client', coopInVoertuig: { id: 3 }, coopBoot: null }, {}), false, 'gast in een auto van een ander');
});

t('de bedrading: geen gastblokkade meer, coopgastlokaal roept de duik aan, het register zegt werkt', () => {
  const live = lees('wrakduikenlive.js');
  assert.doesNotMatch(live, /ALLEEN_EIGEN_SPEL/, 'de gast krijgt niet meer "alleen in je eigen spel"');
  assert.doesNotMatch(live, /coopRole === 'client'\) return null/, 'de prompt verschijnt ook bij een gast');
  assert.match(live, /recordUnique\(world, WRAKVONDSTEN_SET, id\)/, 'de vondst gaat in de eigen prestaties');
  assert.match(lees('coopgastlokaal.js'), /if \((?:mag\('wrakduik'\) && )?tryWrakduikInteract\(world\)\) return true;/);
  assert.equal(samenStatus('activiteit', 'wrakduik'), 'werkt');
});

console.log(`multiplayer_wrakduik_test: ${n}/${n} ok`);
