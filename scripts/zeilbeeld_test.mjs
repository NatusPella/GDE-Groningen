// #1636: het zeil leeft: helling en omslaan zichtbaar in de rol van de romp, doelstreep op de trimbalk.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { zeilRol, HELLING_ROL, OMSLAG_ROL, zeilFladder, wimpelHoek } from '../game/js/zeilbeeld.js';
import { besteTrim } from '../game/js/zeilrules.js';

assert.equal(zeilRol(null), 0);
assert.equal(zeilRol({}), 0, 'zonder helling geen rol');
assert.equal(zeilRol({ helling: 0.4 }), 0.4 * HELLING_ROL);
assert.equal(zeilRol({ helling: -0.4 }), -0.4 * HELLING_ROL, 'andere kant, andere teken');
assert.ok(Math.abs(zeilRol({ helling: 0.55 })) < 0.3, 'net voor het omslaan: nog rechtop genoeg');
assert.equal(zeilRol({ helling: 0.6, omgeslagen: 3 }), OMSLAG_ROL, 'omgeslagen: plat op het water');
assert.equal(zeilRol({ helling: -0.6, omgeslagen: 3 }), -OMSLAG_ROL);
assert.ok(zeilRol({ helling: 0.05, omgeslagen: 0.3 }) < OMSLAG_ROL && zeilRol({ helling: 0.05, omgeslagen: 0.3 }) > 0, 'de boot komt geleidelijk overeind');
assert.equal(zeilRol({ helling: 5 }), 0.8 * HELLING_ROL, 'begrensd');
assert.ok(OMSLAG_ROL < Math.PI / 2 + 0.01, 'nooit over de kop');

const src = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
assert.match(src('scene3d/boatbuoy3d.js'), /zeilRol\(v\)/, 'de rol van de romp telt de helling');
const zv = src('zeilvaren.js');
assert.ok(zv.includes('ww-doel'), 'de trimbalk heeft een doelstreep');
assert.match(zv, /besteTrim\(hoek\)/, 'de doelstreep volgt de windhoek');
assert.match(src('menu.css'), /\.ww-doel/, 'de streep heeft stijl');
assert.ok(besteTrim(0) > besteTrim(Math.PI / 2) && besteTrim(Math.PI / 2) > besteTrim(Math.PI), 'aan de wind strak, voor de wind los');

// Het zeil klappert hoorbaar (#1636): zeilFladder vult v.sailLuff, dat audio/water.js al leest
const gr = (d) => (d * Math.PI) / 180;
assert.equal(zeilFladder(gr(20), 0.9), 1, 'in de dode hoek klappert het zeil, hoe de schoot ook staat');
assert.equal(zeilFladder(gr(90), besteTrim(gr(90))), 0, 'de juiste schoot geeft een rustig zeil');
assert.equal(zeilFladder(gr(90), 1), 0, 'een strakke schoot klappert niet');
assert.ok(zeilFladder(gr(60), 0) > 0.5, 'veel te los: het zeil slaat');
assert.ok(zeilFladder(gr(90), besteTrim(gr(90)) - 0.1) < zeilFladder(gr(90), besteTrim(gr(90)) - 0.4), 'hoe losser, hoe harder');
assert.equal(zeilFladder(gr(90), 0.5, 2), 1, 'omgeslagen: het zeil is los');
assert.equal(zeilFladder(NaN, 0.5), 0, 'rommel geeft rust');
{ const zv = await import('../game/js/zeilvaren.js'); const v = { angle: 0, zeilTrim: 0.6, speed: 0 }; zv.zeilStap(v, { dir: 0.1, speed: 5 }, { trim: 0 }, 0.1); assert.equal(v.sailLuff, 1, 'zeilStap zet sailLuff in de dode hoek'); const w = { angle: 0, zeilTrim: 0.6, speed: 3 }; zv.zeilStap(w, { dir: Math.PI / 2, speed: 5 }, { trim: 0 }, 0.1); assert.ok(w.sailLuff < 0.2, 'halve wind met passende schoot: rustig ' + w.sailLuff); }
// de wimpel wappert met de wind mee
assert.ok(Math.abs(wimpelHoek(0, 0) - Math.PI) < 1e-9 && Math.abs(wimpelHoek(Math.PI, 0)) < 1e-9, 'wind van voren: de wimpel wijst naar achteren; wind van achteren: naar voren');
assert.ok(Math.abs(wimpelHoek(Math.PI / 2, 0) + Math.PI / 2) < 1e-9, 'wind van stuurboord: de wimpel wijst naar bakboord');
assert.ok(wimpelHoek(7, -3) >= -Math.PI && wimpelHoek(7, -3) <= Math.PI && wimpelHoek(NaN, 0) === Math.PI, 'altijd binnen een halve slag');
assert.match(src('zeilvaren.js'), /zeilFladder\(/, 'zeilStap gebruikt de fladderregel');
console.log('zeilbeeld_test OK');
