// Test voor de bundelstap (#1072 fase 3): een kopie van game/js bundelen, daarna controleren dat
//   - elke relatieve import en elk new URL('./x.js', import.meta.url)-pad nog bestaat,
//   - de workers en worklets eigen bestanden zijn gebleven,
//   - er veel minder bestanden zijn dan modules,
//   - het resultaat in Node te parsen is (node --check per uitvoerbestand).
// Zonder esbuild (niet geïnstalleerd) slaat de test zichzelf over: de bundelstap is optioneel.
//   GDE_ESBUILD_DIR=<map met node_modules/esbuild> node scripts/esbuildbundle_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { loadEsbuild } from './lib/esbuildstep.mjs';
import { reachableFromMain } from '../web/preload.mjs';
import { bundleGame, verifyBundle, standaloneEntries, resolveMarks } from './lib/esbuildbundle.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. de markering wordt een pad vanaf de plek van het uitvoerbestand
{
  const root = path.resolve('/x/game');
  const code = 'const a=new URL("./h.css","GDEURL:js/sfx/dsp.js");';
  assert.equal(resolveMarks(code, path.join(root, 'js', 'chunk-1.js'), root), 'const a=new URL("./h.css",new URL("./sfx/dsp.js",import.meta.url).href);');
  assert.equal(resolveMarks('f("GDEURL:js/a.js")', path.join(root, 'js', 'sfx', 'w.js'), root), 'f(new URL("../a.js",import.meta.url).href)');
}

const esbuild = await loadEsbuild(ROOT);
if (!esbuild) { console.log('esbuildbundle_test: esbuild niet gevonden, bundelstap is optioneel: overgeslagen'); process.exit(0); }

const tmp = fs.mkdtempSync(path.join(process.env.GDE_TEST_TMP || os.tmpdir(), 'gde-bundle-'));
try {
  fs.cpSync(path.join(ROOT, 'game', 'js'), path.join(tmp, 'js'), { recursive: true });
  const before = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : before.push(p); } };
  walk(path.join(tmp, 'js'));
  const workers = standaloneEntries(path.join(tmp, 'js')).map((f) => path.relative(tmp, f).split(path.sep).join('/'));
  assert.ok(workers.includes('js/geoworker.js') && workers.includes('js/simworker.js') && workers.includes('js/tileworker.js'), 'workers worden herkend: ' + workers.join(','));
  const r = await bundleGame(esbuild, tmp, { mode: 'veilig' });
  const bad = verifyBundle(tmp);
  assert.deepEqual(bad.slice(0, 5), [], 'alle relatieve paden bestaan');
  for (const w of workers) assert.ok(fs.existsSync(path.join(tmp, w)), 'worker blijft eigen bestand: ' + w);
  const after = [];
  const walk2 = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk2(p) : after.push(p); } };
  walk2(path.join(tmp, 'js'));
  const jsAfter = after.filter((f) => /\.m?js$/.test(f));
  assert.ok(jsAfter.length < before.filter((f) => /\.m?js$/.test(f)).length / 4, `veel minder bestanden: ${before.length} -> ${jsAfter.length}`);
  // de modulepreload-golf volgt de chunks van de bundel (ook als er geen spaties voor from staan)
  {
    const rels = jsAfter.map((f) => path.relative(tmp, f).split(path.sep).join('/'));
    const reach = reachableFromMain(rels, (f) => fs.readFileSync(path.join(tmp, f), 'utf8'));
    assert.ok(reach.has('js/main.js') && reach.has('js/boot.js') && [...reach].filter((f) => f.includes('chunk-')).length >= 20, 'statische chunks bereikbaar: ' + reach.size);
    assert.ok(![...reach].some((f) => /geoworker|simworker/.test(f)), 'workers horen niet in de statische golf');
    const bootReach = reachableFromMain(rels, (f) => fs.readFileSync(path.join(tmp, f), 'utf8'), 'js/boot.js');
    assert.ok(!bootReach.has('js/main.js'), 'gebundelde boot.js importeert main.js niet statisch (laadt pas na await activateBootScope)');
  }
  // geen import.meta.url-markering over
  for (const f of jsAfter) assert.ok(!fs.readFileSync(f, 'utf8').includes('GDEURL:'), 'markering opgelost in ' + f);
  // syntaxis van elk uitvoerbestand
  for (const f of jsAfter.slice(0, 40)) {
    const c = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(f), encoding: 'utf8' });
    assert.equal(c.status, 0, 'syntaxis ' + f + ': ' + c.stderr);
  }
  console.log(`esbuildbundle_test OK: ${before.length} bestanden -> ${jsAfter.length} (${r.chunks} chunks, ${workers.length} workers); ${(r.rawBytes / 1e6).toFixed(2)} -> ${(r.outBytes / 1e6).toFixed(2)} MB`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
