// scripts/tts_dayroutine_extract.mjs schrijft precies wat in scripts/tts_dayroutine.json staat (AI-review 30-11: het script overschreef het bestand met
// file null en lang gro).   node scripts/tts_dayroutine_extract_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const r = spawnSync(process.execPath, ['scripts/tts_dayroutine_extract.mjs'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const nieuw = JSON.parse(r.stdout);
const bewaard = JSON.parse(fs.readFileSync(new URL('./tts_dayroutine.json', import.meta.url), 'utf8'));
assert.equal(nieuw.length, bewaard.length, 'zelfde aantal regels');
for (let i = 0; i < bewaard.length; i++) assert.deepEqual(nieuw[i], bewaard[i], `regel ${i} wijkt af van scripts/tts_dayroutine.json`);
console.log(`tts_dayroutine_extract_test: ${nieuw.length} regels gelijk aan het gecommitte bestand`);
