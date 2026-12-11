// vaarnet_na_wereld (G2, #1460): de drie stappen na een nieuwe wereld in de goede volgorde, --check zet de bestanden terug,
// het draait mee in test_all zwaar en de releasedocs noemen het.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAPPEN, BESTANDEN, vergelijk } from './world/vaarnet_na_wereld.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// volgorde: eerst de fixes, dan de graaf (leest de fixes), dan de audit (leest de fixes)
assert.deepEqual(STAPPEN.map((s) => s[1]), ['scripts/world/vaarnet.mjs', 'scripts/world/vaarnet_graph.mjs', 'scripts/world/gaten_paden_audit.mjs']);
assert.deepEqual(STAPPEN.map((s) => s[2][0]), ['--fixes', '--write', '--max=0']);
for (const [, s] of STAPPEN) assert.ok(fs.existsSync(path.join(ROOT, s)), s);
assert.deepEqual(BESTANDEN, ['game/vaarnet_fixes.json', 'game/vaarnet.json']);

// vergelijk: regeleinde telt niet, inhoud wel
assert.deepEqual(vergelijk({ a: 'x\r\ny\n', b: '1' }, { a: 'x\ny\n', b: '1' }), []);
assert.deepEqual(vergelijk({ a: 'x', b: '1' }, { a: 'x', b: '2' }), ['b']);

// --check zet de bestanden altijd terug (finally), ook bij een fout; niet hier gedraaid: op de bouwmachine herbouwt het het hele vaarnet
const src = lees('scripts/world/vaarnet_na_wereld.mjs');
assert.match(src, /finally \{\s*if \(check\) for \(const f of BESTANDEN\)/);

// test_all zwaar draait de check; de releasedocs noemen het commando
assert.match(lees('scripts/test_all.mjs'), /\['vaarnet_na_wereld', 'scripts\/world\/vaarnet_na_wereld\.mjs', \['--check'\]/);
for (const d of ['docs/RELEASEN.md', 'docs/RELEASEGATE.md']) assert.match(lees(d), /vaarnet_na_wereld\.mjs/, d);

console.log('vaarnet_na_wereld_test: ok');
