// Elke Electron-start in scripts/ krijgt --no-sandbox en --in-process-gpu via één helper (G2, #1460).
// Zonder --no-sandbox stopt Electron in de agentomgeving met exitcode 3, en sinds 10-12 start hij op deze machine alleen met
// --in-process-gpu (anders exit 0x80000003). scripts/qa/stadbugs.mjs en een stuk of honderd andere starters gaven die vlaggen niet
// (of maar één van de twee) mee. Nu gaat elke start via electronArgs() van scripts/lib/electronrunner.cjs; deze test keurt de bron:
// in een bestand dat Electron zoekt (ELECTRON_EXE, GDE_ELECTRON, findElectron, electron.exe of de map 'electron' van desktop/node_modules)
// moet een spawn/spawnSync met een binary (ELECTRON, electron, exe, bin) als eerste argument electronArgs( als tweede hebben.
// (Een bestand dat alleen Chrome of Python start, valt erbuiten.)
// Uitzonderingen met een eigen, geteste vlaggenlijst staan in EIGEN.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { electronArgs } from './lib/electronrunner.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EIGEN = new Map([
  ['lib/electronrunner.cjs', 'de runner zelf: runElectron zet electronArgs() op de argumenten'],
  ['coop/testbank.mjs', 'EXTRA_ARGS zet --no-sandbox en --in-process-gpu zelf (GDE_COOP_GPU=apart laat de tweede weg)'],
]);
const CALL = /\b(?:spawn|spawnSync)\(\s*(?:ELECTRON|electron|exe|bin)\s*,\s*/g;
const ELECTRON_BESTAND = /'electron'|'Electron'|ELECTRON_EXE|GDE_ELECTRON|findElectron|electron\.exe|electronArgs/;

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(mjs|cjs)$/.test(e.name)) yield p;
  }
}

let n = 0, starters = 0;
const fout = [];
for (const f of walk(HERE)) {
  const rel = path.relative(HERE, f).split(path.sep).join('/');
  if (rel === 'electron_start_test.mjs') continue;
  const src = fs.readFileSync(f, 'utf8');
  n++;
  if (!ELECTRON_BESTAND.test(src)) continue;
  let m, hier = 0;
  CALL.lastIndex = 0;
  while ((m = CALL.exec(src))) {
    hier++;
    if (EIGEN.has(rel)) continue;
    if (!src.startsWith('electronArgs(', m.index + m[0].length)) fout.push(`${rel}:${src.slice(0, m.index).split('\n').length}`);
  }
  if (hier) starters++;
}
assert.ok(n > 500, 'de scripts zijn gevonden: ' + n);
assert.ok(starters >= 100, 'de Electron-starters zijn gevonden: ' + starters);
assert.deepEqual(fout, [], 'Electron-start zonder electronArgs() (--no-sandbox, --in-process-gpu):\n  ' + fout.join('\n  '));

// test_all geeft dezelfde vlaggen mee aan zijn Electron-stappen
const testAll = fs.readFileSync(path.join(HERE, 'test_all.mjs'), 'utf8');
assert.match(testAll, /const basis = electronArgs\(\[/, 'test_all: basis via electronArgs');

// de helper zelf
const gpu = process.env.GDE_ELECTRON_GPU;
delete process.env.GDE_ELECTRON_GPU;
assert.deepEqual(electronArgs(['.', '--windowed']), ['.', '--windowed', '--no-sandbox', '--in-process-gpu']);
assert.deepEqual(electronArgs(['.', '--in-process-gpu', '--no-sandbox']), ['.', '--in-process-gpu', '--no-sandbox'], 'nooit dubbel');
process.env.GDE_ELECTRON_GPU = 'apart';
assert.deepEqual(electronArgs(['.']), ['.', '--no-sandbox'], 'GDE_ELECTRON_GPU=apart');
if (gpu === undefined) delete process.env.GDE_ELECTRON_GPU; else process.env.GDE_ELECTRON_GPU = gpu;

console.log(`electron_start_test: ${starters} bestanden met een Electron-start, alle via electronArgs (${n} scripts gelezen)`);
