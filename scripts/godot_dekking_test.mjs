// The guard of the coverage register itself, and then the register in this repository. --partial as in the check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { branchesIn, check, pathsIn, PARTS } from './godot_dekking_check.mjs';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-dekking-'));
try {
  const dir = path.join(temp, 'godot', 'dekking');
  fs.mkdirSync(dir, { recursive: true });
  const write = (file, ...rows) => fs.writeFileSync(path.join(dir, file), rows.map((r) => r.join('\t')).join('\n'));
  write('modules.txt', ['game/js/a.js'], ['game/js/b.js']);
  write('overig.tsv', ['module', 'feature', 'status', 'bewijs', 'reden', 'vraag']);
  for (const part of PARTS) write(part);
  write(
    'deel-1.tsv',
    ['game/js/a.js', 'x', 'csharp', 'godot/dekking/modules.txt:1'],
    ['b.js', 'y', 'niet-overgenomen', '', 'reden', 'vraag?'],
  );
  assert.deepEqual(check(temp).errors, []);
  assert.equal(check(temp).coverage, 50);
  assert.equal(check(temp).registered, 100);

  write('deel-1.tsv', ['game/js/a.js', 'x', 'csharp', 'godot/nergens.cs']);
  assert.match(check(temp).errors.join('\n'), /bewijs bestaat niet/);
  assert.match(check(temp).errors.join('\n'), /geen regel voor game\/js\/b\.js/);
  write('deel-1.tsv', ['game/js/a.js', 'x', 'klaar'], ['game/js/b.js', 'y', 'godot', '']);
  assert.match(check(temp).errors.join('\n'), /ongeldige status/);
  assert.match(check(temp).errors.join('\n'), /godot zonder bewijs/);
  write('deel-1.tsv', ['game/js/a.js', 'x', 'niet-overgenomen', '', 'reden'], ['game/js/b.js', 'y', 'ontbreekt']);
  assert.match(check(temp).errors.join('\n'), /zonder reden of vraag/);

  fs.rmSync(path.join(dir, 'deel-2.tsv'));
  write('deel-1.tsv', ['game/js/a.js', 'x', 'ontbreekt']);
  assert.match(check(temp).errors.join('\n'), /deel-2\.tsv ontbreekt/);
  assert.deepEqual(check(temp, { partial: true }).errors, []);

  assert.deepEqual(pathsIn('a/b.cs:12 (Naam); c.json, zie ook'), ['a/b.cs', 'c.json']);
  assert.deepEqual(pathsIn('tak origin/godot/x-y: a/b.cs : B (branch godot/x-y) + Engine.MaxFps'), ['a/b.cs']);
  assert.deepEqual(branchesIn('a.cs (branch godot/x-y); b.cs [z-w]'), ['x-y', 'z-w']);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const real = check(root, { partial: process.argv.includes('--partial') });
assert.equal(
  real.errors.length,
  0,
  `register klopt niet (${real.errors.length}):\n${real.errors.slice(0, 20).join('\n')}`,
);
console.log(`godot_dekking_test: ok (dekking ${real.coverage}%, ${real.modulesCovered} van ${real.modules} modules)`);
