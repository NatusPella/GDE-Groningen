// Kaartlabels op het canvas volgen de Tekstgrootte en blijven onder 12 px weg (#1617, B012).   node scripts/canvaspx_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { canvasPx, textScale } from '../game/js/a11ylogic.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(canvasPx(11, 'normaal') === 12, '11 px wordt 12 px');
ok(canvasPx(12, 'normaal') === 12 && canvasPx(14, 'normaal') === 14, '12 en groter blijven staan');
ok(canvasPx(12, 'groot') === Math.round(12 * textScale('groot')) && canvasPx(12, 'groot') > 12, 'Groot is groter');
ok(canvasPx(12, 'extragroot') > canvasPx(12, 'groot'), 'Extra groot is nog groter');
ok(canvasPx(12, 'onzin') === 12 && canvasPx(NaN, 'normaal') === 12, 'onbekende stand en NaN vallen terug');
const src = fs.readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
ok(!/ctx\.font = '(bold|600) 1[12]px sans-serif'/.test(src), 'geen vaste 11 of 12 px op de kaartlabels');
ok((src.match(/kaartPx\(12\)/g) || []).length === 3, 'de drie kaartlabels (strook, strook-lijst, clustertelling) gebruiken kaartPx');
console.log(`canvaspx_test: ${n} ok`);
