// #1654: tests_voor vindt bij een gewijzigd bestand de tests die het raken, ook via een tussenmodule.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { importsVan, testsVoor } from './lib/testsvoor.mjs';

const files = {
  'game/js/a.js': "export const a = 1;",
  'game/js/b.js': "import { a } from './a.js';\nexport const b = a;",
  'game/js/c.js': "export const c = 3;",
  'scripts/b_test.mjs': "import { b } from '../game/js/b.js';",
  'scripts/c_test.mjs': "const m = await import('../game/js/c.js');",
  'scripts/lib/h.mjs': "import '../../game/js/a.js';",
  'scripts/h_test.mjs': "import './lib/h.mjs';",
};
assert.deepEqual([...importsVan('scripts/b_test.mjs', files['scripts/b_test.mjs'])], ['game/js/b.js']);
const r = testsVoor(['game/js/a.js'], files);
assert.deepEqual(r.tests, ['scripts/b_test.mjs', 'scripts/h_test.mjs'], 'via een tussenmodule en een hulpbestand');
assert.deepEqual(r.direct, [], 'a.js wordt door geen test zelf geimporteerd');
assert.deepEqual(testsVoor(['game/js/c.js'], files).direct, ['scripts/c_test.mjs'], 'dynamische import telt');
assert.deepEqual(testsVoor(['scripts/b_test.mjs'], files).tests, ['scripts/b_test.mjs'], 'een gewijzigde test draait zichzelf');
assert.deepEqual(testsVoor(['docs/x.md'], files).tests, []);

// Op de echte repo: seededrandom.js wordt geraakt door zijn eigen test.
const out = execFileSync(process.execPath, ['scripts/tests_voor.mjs', 'game/js/seededrandom.js'], { encoding: 'utf8', cwd: new URL('..', import.meta.url) });
assert.match(out, /scripts\/seededrandom_test\.mjs/);
console.log('tests_voor_test OK');
