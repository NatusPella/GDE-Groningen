// #1650: de inspreeklijst van v077 is actueel, blijft onder het budget, heeft geen dubbele bestanden en is Nederlands zonder Gronings of merken.
//   node scripts/tts_v077_rest_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakJobs } from './tts_v077_rest_maak.mjs';

const jobs = JSON.parse(fs.readFileSync(new URL('./tts_v077_rest.json', import.meta.url), 'utf8'));
assert.deepEqual(jobs, JSON.parse(JSON.stringify(maakJobs())), 'tts_v077_rest.json is niet actueel');
assert.equal(new Set(jobs.map((j) => j.file)).size, jobs.length, 'dubbele bestandsnamen');
assert.ok(jobs.reduce((n, j) => n + j.kosten_usd, 0) <= 30, 'boven het budget van $30');
assert.equal(jobs.filter((j) => j.file.startsWith('police/')).length, 18, 'zes bevelen x drie extra stemmen');
assert.equal(jobs.filter((j) => j.file.startsWith('npc/')).length, 72, 'vierentwintig zinnen x drie stemmen');
for (const j of jobs) {
  assert.equal(j.lang, 'own', j.file);
  assert.ok(/standard Dutch/.test(j.style) && !/Gronings dialect/.test(j.style), 'geen dialect: ' + j.file);
  assert.ok(!/\b(sneeuw|winter|ijs op)\b/i.test(j.text), 'altijd zomer: ' + j.file);
  assert.ok(j.text.length > 3 && j.text.length < 80, j.file);
}
console.log(`tts_v077_rest_test: ${jobs.length} opdrachten ok`);
