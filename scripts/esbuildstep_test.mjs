// De optionele esbuild-stap (#1072, ADR 0066): de standen, en (als esbuild er is) dat een module per bestand kleiner wordt zonder dat
// importpaden, exportnamen, import.meta.url of dynamische import() veranderen. Zonder esbuild slaat het tweede deel over.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEsbuild, minifyMode, minifyFiles, transformOptions } from './lib/esbuildstep.mjs';

// standen
assert.equal(minifyMode([], {}), 'auto');
assert.equal(minifyMode(['--minify'], {}), 'veilig');
assert.equal(minifyMode(['--minify=namen'], {}), 'namen');
assert.equal(minifyMode(['--no-minify'], { GDE_MINIFY: '1' }), 'uit');
assert.equal(minifyMode([], { GDE_MINIFY: '0' }), 'uit');
assert.equal(minifyMode([], { GDE_MINIFY: '1' }), 'veilig');
assert.equal(minifyMode([], { GDE_MINIFY: 'namen' }), 'namen');
assert.equal(transformOptions('veilig').minifyIdentifiers, false);
assert.equal(transformOptions('namen').minifyIdentifiers, true);
assert.equal(transformOptions('veilig').keepNames, false);
console.log('standen ok');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = await loadEsbuild(ROOT);
if (!esbuild) { console.log('SKIP esbuild niet geïnstalleerd (npm install --no-save --prefix .tools esbuild): alleen de standen zijn getoetst'); process.exit(0); }

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-esb-'));
const src = `// commentaar
import { b } from './b.js';
export const LEEG = 1;
export function groet(naam) {
  const prefix = 'Hallo ';
  if (naam === undefined) { return prefix + 'wereld'; }
  return prefix + naam + b;
}
export const hier = import.meta.url;
export const later = () => import('./later.js');
export default class Ding { wat() { return 'ding'; } }
`;
const f = path.join(dir, 'a.js');
for (const mode of ['veilig', 'namen']) {
  fs.writeFileSync(f, src);
  const r = await minifyFiles(esbuild, [f], mode);
  assert.equal(r.n, 1);
  assert.equal(r.skipped.length, 0);
  const out = fs.readFileSync(f, 'utf8');
  assert.ok(out.length < src.length * 0.8, `${mode}: kleiner (${out.length} van ${src.length})`);
  assert.ok(out.includes("'./b.js'") || out.includes('"./b.js"'), `${mode}: importpad`);
  assert.ok(out.includes('import.meta.url'), `${mode}: import.meta.url`);
  assert.ok(/import\(["']\.\/later\.js["']\)/.test(out), `${mode}: dynamische import`);
  for (const n of ['LEEG', 'groet', 'hier', 'later']) assert.ok(new RegExp(`\\b${n}\\b`).test(out), `${mode}: export ${n}`);
  assert.ok(/export\{[^}]*as default/.test(out) || out.includes('export default'), `${mode}: default-export`);
  if (mode === 'veilig') assert.ok(out.includes('prefix'), 'veilig: lokale namen blijven');
}
// een kapot bestand blijft zoals het was
fs.writeFileSync(f, 'export const = ;');
const bad = await minifyFiles(esbuild, [f], 'veilig');
assert.equal(bad.skipped.length, 1);
assert.equal(fs.readFileSync(f, 'utf8'), 'export const = ;');
fs.rmSync(dir, { recursive: true, force: true });
console.log('esbuildstep_test ok');
