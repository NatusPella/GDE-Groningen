// #1670: Laag verlaagt ook wat de processor bijhoudt: minder rook en vonken, minder losse lichamen.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fxCap, bodyCap, fxShare } from '../game/js/qualityladder.js';

assert.equal(fxCap(420, 'hoog'), 420);
assert.equal(fxCap(420, 'laag'), 210);
assert.ok(fxCap(420, 'laag') < fxCap(420, 'middel') && fxCap(420, 'middel') < fxCap(420, 'hoog'), 'strikt oplopend');
assert.equal(fxCap(10, 'laag'), 8, 'nooit onder het minimum');
assert.equal(fxCap(100, 'onbekend'), 100, 'onbekende stand = vol');
assert.ok(bodyCap('laag') < bodyCap('middel') && bodyCap('middel') < bodyCap('hoog'));
assert.equal(bodyCap('hoog'), 40, 'Hoog houdt de oude grens');
assert.equal(fxShare('laag'), 0.5);

const src = (f) => fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
assert.match(src('fx3d'), /fxCap\(SMOKE_MAX/, 'rook volgt de stand');
assert.match(src('fx3d'), /fxCap\(SPARK_MAX/, 'vonken volgen de stand');
assert.match(src('breakables'), /bodyCap\(getSettings\(\)\.quality\)/, 'losse lichamen volgen de stand');
console.log('fx_laag_test OK');
