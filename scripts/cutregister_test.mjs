// Audit 13-12 (#1598): het register van deelbare scenes is vers en dekt wat het spel zelf bouwt. node scripts/cutregister_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bouwIds, render } from './cutregister_gen.mjs';
import { DEEL_SCENE_IDS, deelSceneBekend } from '../game/js/cutregister.js';
import { OPENING_ACTS, END_CARD, flatScene } from '../game/js/cutscenes.js';

const nu = fs.readFileSync(new URL('../game/js/cutregister.js', import.meta.url), 'utf8').replace(/\r/g, '');
assert.equal(nu, render(await bouwIds()), 'cutregister.js is verouderd: node scripts/cutregister_gen.mjs --write');
assert.ok(DEEL_SCENE_IDS.size > 300, 'het register is gevuld: ' + DEEL_SCENE_IDS.size);
for (const a of OPENING_ACTS) assert.ok(deelSceneBekend((a.def || a).id), 'openingscene bekend');
assert.ok(deelSceneBekend(END_CARD.id)); assert.ok(deelSceneBekend(flatScene('avond', []).id));
for (const slecht of ['', 'x'.repeat(200), '../../etc', '<script>', 'door-gast-verzonnen', 42, undefined]) assert.equal(deelSceneBekend(slecht), false, String(slecht));
console.log('cutregister_test: ok');
