// #1636: het zeil leeft: helling en omslaan zichtbaar in de rol van de romp, doelstreep op de trimbalk.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { zeilRol, HELLING_ROL, OMSLAG_ROL } from '../game/js/zeilbeeld.js';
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
console.log('zeilbeeld_test OK');
