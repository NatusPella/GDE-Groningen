// Samen spelen: hoe een prop kapotging gaat mee naar de gast (kapotrichting.js, MISC_KAPOTSLAG in coopextra.js): richting en snelheid heen en terug,
// de hele weg verzamelen -> coderen -> lezen -> toepassen, een oud bericht zonder het stukje, en dat de gast er ook echt mee breekt.
//   node scripts/kapotrichting_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import * as X from '../game/js/coopextra.js';
import { hoekByte, richtingVanByte, snelheidByte, snelheidVanByte, codeerKapotslag, leesKapotslag, MAX_KAPOTSLAG } from '../game/js/kapotrichting.js';

let n = 0;
const lopend = [];
const fout = (naam, e) => { console.log('FAIL', naam, '\n  ', String(e && e.message).split('\n')[0]); process.exitCode = 1; };
const t = (naam, f) => { n++; try { const r = f(); if (r && r.then) lopend.push(r.catch((e) => fout(naam, e))); } catch (e) { fout(naam, e); } };

t('richting en snelheid: heen en terug binnen één stap', () => {
  for (const hoek of [0, 0.7, 1.57, 3.14, 4.4, 6.2]) {
    const r = richtingVanByte(hoekByte(Math.cos(hoek), Math.sin(hoek)));
    assert.ok(Math.hypot(r.nx - Math.cos(hoek), r.ny - Math.sin(hoek)) < 0.03, 'hoek ' + hoek);
  }
  assert.equal(snelheidVanByte(snelheidByte(7.5)), 7.5);
  assert.equal(snelheidVanByte(snelheidByte(99)), 25, 'afgekapt op 25 m/s');
  assert.equal(snelheidByte(-3), 0); assert.equal(snelheidByte(NaN), 0);
  assert.equal(hoekByte(0, 0), 0, 'geen richting: nul');
});

t('het stukje: heen en terug, grens, kapotte bytes', () => {
  const l = [{ soort: X.KAPOT_SOORTEN.indexOf('lamp'), x10: -55, y10: 60, nx: 0, ny: 1, speed: 8 }, { soort: X.KAPOT_SOORTEN.indexOf('bin'), x10: 1000, y10: 2000, nx: -1, ny: 0, speed: 2.5 }];
  const m = leesKapotslag(codeerKapotslag(l), X.KAPOT_SOORTEN);
  assert.equal(m.size, 2);
  const lamp = m.get('lamp@-55,60');
  assert.ok(Math.abs(lamp.ny - 1) < 0.03 && lamp.speed === 8, JSON.stringify(lamp));
  assert.ok(m.get('bin@1000,2000').nx < -0.99);
  assert.equal(leesKapotslag(Uint8Array.of(3, 1, 2), X.KAPOT_SOORTEN), null, 'afgekapt stukje');
  assert.equal(leesKapotslag(new Uint8Array(0), X.KAPOT_SOORTEN), null);
  assert.equal(leesKapotslag(Uint8Array.of(0), X.KAPOT_SOORTEN).size, 0, 'het lege stukje is een lege lijst');
  const veel = Array.from({ length: 40 }, (_, i) => ({ soort: 0, x10: i, y10: 0, nx: 1, ny: 0, speed: 1 }));
  const b = codeerKapotslag(veel);
  assert.equal(b[0], MAX_KAPOTSLAG); assert.ok(b.length <= 255, 'past in één stukje');
});

t('de hele weg: de host verzamelt, het bericht gaat over, de gast leest richting en snelheid', () => {
  const w = { time: 100, pedestrians: [], wildlife: [] };
  const deps = { gebroken: () => [
    { key: 'lamp@-55,60', kind: 'lamp', x10: -55, y10: 60, nx: 0.6, ny: 0.8, speed: 9, age: 1 },
    { key: 'bin@1000,2000', kind: 'bin', x10: 1000, y10: 2000, nx: 1, ny: 0, speed: 4, age: 30 }, // te oud: geen nieuws meer
    { key: 'bench@5,5', kind: 'bench', x10: 5, y10: 5, age: 1 }, // zonder richting (bv. door een speler opgepakt)
  ] };
  const g = X.nieuwGeheugen();
  const uit = X.verzamelExtra(w, [{ x: 0, y: 0 }], g, deps);
  const stand = X.nieuweStand();
  X.pasExtraToe(stand, X.leesExtra(X.codeerExtra(uit, { x: 0, y: 0 })), 100);
  assert.equal(stand.kapot.length, 3, 'de gewone kapotlijst blijft zoals hij was');
  const s = X.standKapotslag(stand, 100);
  assert.ok(s && s.size === 1 && s.has('lamp@-55,60'), 'alleen wat net kapotging en een richting heeft');
  const r = s.get('lamp@-55,60');
  assert.ok(Math.abs(r.nx - 0.6) < 0.03 && Math.abs(r.ny - 0.8) < 0.03 && r.speed === 9);
  assert.equal(X.standKapotslag(X.nieuweStand(), 100), null, 'een oude host zonder het stukje: de gast breekt met de vaste richting');
  assert.ok(X.standKapotslag(stand, 100 + 60) === null, 'een verlopen stukje telt niet meer');
});

t('de gast breekt met de richting en snelheid van de host (breakPropByKey)', async () => {
  const B = await import('../game/js/breakables.js');
  const world = { player: { x: 10, y: 10 }, time: 1, vehicles: [], particles: [], audioEvents: [], addMessage() {} };
  B.resolvePropCollisions([], world);
  const p = B.makeProp('lamp', 10, 10, { key: 'lamp@100,100' }); B.addProp(p);
  const geziene = [];
  const af = B.onPropBroken ? B.onPropBroken((q, hit) => geziene.push(hit)) : null;
  try { B.breakPropByKey('lamp@100,100', 10, 10, 0, 1, 12); } catch (e) { /* spawnBody zonder scène */ }
  assert.ok(B.isPropBroken('lamp@100,100'));
  const rij = B.brokenKeysNear([{ x: 10, y: 10 }], 5)[0];
  assert.ok(Math.abs(rij.ny - 1) < 1e-9 && rij.speed === 12, 'richting en snelheid worden bewaard: ' + JSON.stringify(rij));
  if (af) af();
});
Promise.all(lopend).then(() => console.log('kapotrichting_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok')));
