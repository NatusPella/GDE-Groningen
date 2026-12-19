// #1616: de analoge heli-stick (heliaxis.js): dode zone en gevoelscurve als instelling, en de bedrading naar heliflight.js en gamepad.js.
//   node scripts/heliaxis_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asDood, heliCurve, heliStick, HELI_CURVES, HELI_DOOD, heliCurveKeuze, heliDoodKeuze } from '../game/js/heliaxis.js';
import { getSettings } from '../game/js/settings.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const bijna = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is niet ${b}`);

t('de dode zone: onder de grens niets, erboven stijgt de uitslag weer vanaf 0 tot 1', () => {
  assert.equal(asDood(0.1, 0.12), 0);
  assert.equal(asDood(-0.1, 0.12), 0);
  bijna(asDood(1, 0.12), 1);
  bijna(asDood(-1, 0.12), -1);
  assert.ok(asDood(0.5, 0.12) > 0.4 && asDood(0.5, 0.12) < 0.5);
  assert.equal(asDood(NaN, 0.1), 0);
  bijna(asDood(7, 0.1), 1);
});
t('elke curve loopt monotoon van 0 naar 1 en is puntsymmetrisch', () => {
  for (const c of HELI_CURVES) {
    let vorige = -1;
    for (let x = -1; x <= 1.0001; x += 0.05) { const y = heliCurve(Math.min(1, x), c); assert.ok(y >= vorige - 1e-12, c); vorige = y; bijna(heliCurve(-Math.min(1, x), c), -y); }
    bijna(heliCurve(1, c), 1); bijna(heliCurve(0, c), 0);
  }
});
t('zacht is fijner in het midden, scherp reageert eerder dan lineair', () => {
  assert.ok(heliCurve(0.3, 'zacht') < heliCurve(0.3, 'lineair'));
  assert.ok(heliCurve(0.3, 'scherp') > heliCurve(0.3, 'lineair'));
  assert.equal(heliCurveKeuze('rommel'), 'zacht');
  assert.equal(heliDoodKeuze('rommel'), 'normaal');
});
t('een stick in het midden doet niets, vooruit geeft vooruit en rechts geeft rechtsom draaien', () => {
  const rust = heliStick(0.05, -0.04, 0, 0);
  assert.deepEqual([rust.fwd, rust.yaw, rust.up, rust.actief], [0, 0, 0, false]);
  const vooruit = heliStick(0, -1, 0, 0);
  bijna(vooruit.fwd, 1); assert.equal(vooruit.actief, true);
  const achteruit = heliStick(0, 1, 0, 0);
  bijna(achteruit.fwd, -1);
  const rechts = heliStick(1, 0, 0, 0);
  bijna(rechts.yaw, 1);
});
t('de triggers geven stijgen en dalen, tegen elkaar op heffen ze elkaar op', () => {
  bijna(heliStick(0, 0, 1, 0).up, 1);
  bijna(heliStick(0, 0, 0, 1).up, -1);
  assert.equal(heliStick(0, 0, 0.8, 0.8).up, 0);
  assert.equal(heliStick(0, 0, NaN, undefined).up, 0);
});
t('de instellingen bepalen de gevoeligheid: een grote dode zone vangt een lichte duw op', () => {
  assert.notEqual(heliStick(0, -0.17, 0, 0, { dood: 'klein' }).fwd, 0);
  assert.equal(heliStick(0, -0.17, 0, 0, { dood: 'groot' }).fwd, 0);
  assert.ok(Object.keys(HELI_DOOD).length === 3);
  assert.ok(heliStick(0, -0.6, 0, 0, { curve: 'scherp' }).fwd > heliStick(0, -0.6, 0, 0, { curve: 'zacht' }).fwd);
});
t('de nieuwe instellingen hebben standaardwaarden', () => {
  const s = getSettings();
  assert.equal(s.heliCurve, 'zacht');
  assert.equal(s.heliDood, 'normaal');
});
t('bedrading: gamepad.js zet heliAxis in de heli-situatie, heliflight.js leest hem, het menu kent beide instellingen', () => {
  const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.match(lees('gamepad.js'), /input\.heliAxis = ctx === 'heli' \? heliStick\(/);
  assert.match(lees('gamepad.js'), /input\.heliAxis = null/);
  assert.match(lees('heliflight.js'), /inp\.heliAxis && inp\.heliAxis\.actief/);
  assert.match(lees('pausemenu.js'), /picker\('heliCurve'/);
  assert.match(lees('pausemenu.js'), /picker\('heliDood'/);
});
console.log(`heliaxis: alle ${n} checks groen`);
