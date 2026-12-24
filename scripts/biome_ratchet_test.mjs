// Toets voor de Biome-ratel: bestaande fouten mogen blijven, nieuwe niet.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gewijzigd, ratel, tel } from './ci/biome_ratchet.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

assert.deepEqual(gewijzigd('M\0a.mjs\0A\0b.js\0R090\0c.css\0d.css\0D\0e.js\0M\0f.md\0'), [
  { pad: 'a.mjs', oud: 'a.mjs' },
  { pad: 'b.js', oud: null },
  { pad: 'd.css', oud: 'c.css' },
]);
assert.equal(
  tel({
    diagnostics: [{ severity: 'error', category: 'format', location: { path: 'x\\y.js' } }, { severity: 'warning' }],
  }).get('x/y.js|format'),
  1,
);

if (!fs.existsSync(path.join(REPO, 'desktop', 'node_modules', '@biomejs', 'biome'))) {
  console.log('biome_ratchet_test: parsertoetsen groen; Biome niet geinstalleerd, repotoets overgeslagen');
  process.exit(0);
}

const map = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-ratel-'));
const git = (...a) => execFileSync('git', a, { cwd: map, stdio: 'pipe' });
try {
  git('init', '-q');
  git('config', 'user.name', 'test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'core.autocrlf', 'false');
  fs.writeFileSync(path.join(map, 'oud.mjs'), 'export const f = (a) => a == 1;\n');
  git('add', '.');
  git('commit', '-qm', 'basis');

  fs.appendFileSync(path.join(map, 'oud.mjs'), 'export const g = 2;\n');
  git('add', '.');
  assert.deepEqual(ratel({ cwd: map, staged: true }).erger, [], 'bestaande fout blokkeert niet');

  fs.appendFileSync(path.join(map, 'oud.mjs'), 'export const h = (a) => a == 2;\n');
  fs.writeFileSync(path.join(map, 'nieuw.mjs'), 'export const i = (a) => a == 3;\n');
  git('add', '.');
  const paden = ratel({ cwd: map, staged: true }).erger.map((e) => e.pad);
  assert.deepEqual(paden.sort(), ['nieuw.mjs', 'oud.mjs'], 'nieuwe fout en fout in nieuw bestand blokkeren');
  assert.equal(ratel({ cwd: map, basis: 'HEAD' }).erger.length, 2, 'ook werkboom tegen basis');
} finally {
  fs.rmSync(map, { recursive: true, force: true });
}
console.log('biome_ratchet_test: groen');
