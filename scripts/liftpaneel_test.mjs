// Het liftpaneel van een flat (#1556): openen, met R kiezen, E rijdt, weglopen sluit.
//   node scripts/liftpaneel_test.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./lib/threemock_loader.mjs', import.meta.url);
const { liftGebruik, liftTik, liftKeuze, sluitLiftPaneel } = await import('../game/js/liftpaneel.js');

const flat = {};
let r = false;
const w = { input: { wasPressed: (k) => r && k === 'r', consume: () => { r = false; } } };
const bij = { x: 10, y: 10 };
assert.equal(liftGebruik(flat, 0, 5, 10, 10), null);
assert.equal(liftKeuze(), 1, 'standaard de volgende verdieping');
r = true; liftTik(w, flat, bij);
assert.equal(liftKeuze(), 2);
assert.equal(liftGebruik(flat, 0, 5, 10, 10), 2);
assert.equal(liftKeuze(), null);
liftGebruik(flat, 4, 5, 10, 10);
assert.equal(liftKeuze(), 0, 'vanaf de bovenste naar beneden');
r = true; liftTik(w, flat, bij); r = true; liftTik(w, flat, bij); r = true; liftTik(w, flat, bij); r = true; liftTik(w, flat, bij);
assert.equal(liftKeuze(), 0, 'de eigen verdieping wordt overgeslagen');
liftTik(w, flat, { x: 20, y: 10 });
assert.equal(liftKeuze(), null, 'weglopen sluit');
liftGebruik(flat, 0, 5, 10, 10); liftTik(w, {}, bij);
assert.equal(liftKeuze(), null, 'een ander pand sluit');
sluitLiftPaneel();
console.log('liftpaneel_test: ok');
