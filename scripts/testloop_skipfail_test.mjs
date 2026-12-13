// Audit 13-12 (bug 11): een echte fout met toevallig een wereldpad in de melding is een FAIL, geen SKIP. node scripts/testloop_skipfail_test.mjs
import assert from 'node:assert/strict';
import { classify } from './run_tests.mjs';
import { statusVan } from './test_all.mjs';
import { skipToegestaan } from './lib/testloop.mjs';

const c = (code, out) => ({ code, out, timedOut: false });
for (const f of [classify, statusVan]) {
  assert.equal(f(c(1, "Error: ENOENT: no such file or directory, open 'game/world/x.gdt'")), 'SKIP', 'alleen een ontbrekende wereld: SKIP');
  assert.equal(f(c(1, "Cannot find package 'three' imported from vendor/three")), 'SKIP', 'three ontbreekt: SKIP');
  assert.equal(f(c(1, "AssertionError [ERR_ASSERTION]: kapot\n  at game/world/x.gdt not found")), 'FAIL', 'een assert met een wereldpad erin blijft FAIL');
  assert.equal(f(c(1, "FAIL ringen kloppen niet\nvendor/three not vendored")), 'FAIL', 'een FAIL-regel wint van de ontbrekende vendor');
  assert.equal(f(c(1, "TypeError: x is not a function\n game/world not found")), 'FAIL');
  assert.equal(f(c(0, "SKIP geen wereld")), 'SKIP'); assert.equal(f(c(0, 'ok')), 'PASS');
}
assert.equal(skipToegestaan(''), true); assert.equal(skipToegestaan(undefined), true);
console.log('testloop_skipfail_test: ok');
