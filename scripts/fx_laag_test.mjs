// #1670: Laag verlaagt ook wat de processor bijhoudt: minder rook en vonken, minder losse lichamen.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fxCap, fxShare } from '../game/js/qualityladder.js';
import { bodyBudget } from '../game/js/impactclasses.js';

assert.equal(fxCap(420, 'hoog'), 420);
assert.equal(fxCap(420, 'laag'), 210);
assert.ok(fxCap(420, 'laag') < fxCap(420, 'middel') && fxCap(420, 'middel') < fxCap(420, 'hoog'), 'strikt oplopend');
assert.equal(fxCap(10, 'laag'), 8, 'nooit onder het minimum');
assert.equal(fxCap(100, 'onbekend'), 100, 'onbekende stand = vol');
assert.ok(bodyBudget('laag').maxBodies < bodyBudget('middel').maxBodies && bodyBudget('middel').maxBodies < bodyBudget('hoog').maxBodies);
assert.equal(bodyBudget('hoog').maxBodies, 40, 'Hoog houdt de oude grens');
assert.equal(fxShare('laag'), 0.5);

const src = (f) => fs.readFileSync(new URL(`../game/js/${f}.js`, import.meta.url), 'utf8');
assert.match(src('fx3d'), /fxCap\(SMOKE_MAX/, 'rook volgt de stand');
assert.match(src('fx3d'), /fxCap\(SPARK_MAX/, 'vonken volgen de stand');
assert.match(src('breakables'), /bodyBudget\(getSettings\(\)\.quality\)/, 'losse lichamen volgen de stand');
console.log('fx_laag_test OK');
