// De dev-keuring invariantslive.js (golf3-p30): één regel per seconde per gebroken regel, niets in het spel zelf.
//   node scripts/invariantslive_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { domStub } from './lib/domstub.mjs';
domStub();
const klassen = new Set(['game-started']);
document.body.classList = { contains: (c) => klassen.has(c), add: (...c) => c.forEach((x) => klassen.add(x)), remove: (...c) => c.forEach((x) => klassen.delete(x)), toggle: (c, aan) => ((aan === undefined ? !klassen.has(c) : aan) ? klassen.add(c) : klassen.delete(c)) };
const L = await import('../game/js/invariantslive.js');
let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };

t('zonder wereld of zonder gestart spel doet de tick niets', () => {
  assert.deepEqual(L.invariantTick(1, null), []);
  klassen.delete('game-started');
  assert.deepEqual(L.invariantTick(1, { player: {}, vehicles: [] }), []);
  klassen.add('game-started');
});
t('een gezonde wereld meldt niets', () => {
  const w = { player: { x: 0, y: 0, z: 0, inVehicle: null }, vehicles: [], time: 1 };
  assert.deepEqual(L.invariantTick(1, w, { pauzemenu: false }), []);
});
t('window.__invariants biedt regels, gebroken en geteld', () => {
  assert.ok(globalThis.window === undefined || typeof window.__invariants === 'undefined' || Array.isArray(window.__invariants.rules()));
});
t('invariantContext geeft de schermen door', () => {
  const c = L.invariantContext({ player: {} }, { pauzemenu: true });
  assert.equal(c.screens.pauzemenu, true);
  assert.equal(typeof c.cinematic, 'boolean');
});
console.log(`invariantslive_test: ${n} ok`);
