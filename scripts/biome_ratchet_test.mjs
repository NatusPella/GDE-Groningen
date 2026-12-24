// Tests voor scripts/biome_ratchet.mjs: eenheidstests voor de vergelijkingslogica
// plus end-to-end tests tegen een tijdelijke git-repo met echte Biome-aanroepen.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareRatchet, findBiome, isBiomeTarget, parseNameStatusZ, runBiomeRatchet } from './biome_ratchet.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIOME = findBiome(ROOT);

// 1. Eenheidstests voor pad- en diff-parsing
assert.equal(isBiomeTarget('game/js/foo.js'), true);
assert.equal(isBiomeTarget('scripts/bar.mjs'), true);
assert.equal(isBiomeTarget('desktop/baz.cjs'), true);
assert.equal(isBiomeTarget('game/style.css'), true);
assert.equal(isBiomeTarget('wasm/src/lib.rs'), false);
assert.equal(isBiomeTarget('desktop/node_modules/pkg/index.js'), false);

const parsed = parseNameStatusZ('M\0scripts/a.mjs\0A\0game/b.js\0R100\0old/c.js\0new/c.js\0M\0README.md\0');
assert.deepEqual(parsed, [
  { status: 'M', oldPath: 'scripts/a.mjs', path: 'scripts/a.mjs' },
  { status: 'A', oldPath: null, path: 'game/b.js' },
  { status: 'R', oldPath: 'old/c.js', path: 'new/c.js' },
]);

// 2. Eenheidstests voor de ratelvergelijking
{
  const entries = [{ status: 'M', oldPath: 'a.js', path: 'a.js' }];
  const base = [
    { severity: 'error', category: 'format', location: { path: 'a.js' }, message: 'format' },
    { severity: 'error', category: 'lint/suspicious/noAssignInExpressions', location: { path: 'a.js' }, message: 'x' },
    { severity: 'warning', category: 'lint/complexity/useOptionalChain', location: { path: 'a.js' }, message: 'w' },
  ];
  // Zelfde fouten + extra waarschuwing/info: geen nieuwe fouten -> groen
  const curSame = [
    ...base,
    { severity: 'warning', category: 'lint/complexity/useOptionalChain', location: { path: 'a.js' }, message: 'w2' },
    { severity: 'info', category: 'lint/style/useTemplate', location: { path: 'a.js' }, message: 'i' },
  ];
  const rSame = compareRatchet(entries, base, curSame);
  assert.equal(rSame.ok, true);
  assert.equal(rSame.existingTolerated, 2);
  assert.equal(rSame.fixedCount, 0);

  // Een extra fout in een bestaande categorie -> rood
  const curMore = [
    ...base,
    { severity: 'error', category: 'lint/suspicious/noAssignInExpressions', location: { path: 'a.js' }, message: 'x2' },
  ];
  const rMore = compareRatchet(entries, base, curMore);
  assert.equal(rMore.ok, false);
  assert.equal(rMore.regressions.length, 1);
  assert.equal(rMore.regressions[0].added, 1);

  // Een bestaande fout opgelost, maar een nieuwe categorie geintroduceerd -> rood
  const curSwap = [
    { severity: 'error', category: 'format', location: { path: 'a.js' }, message: 'format' },
    { severity: 'error', category: 'lint/correctness/noConstAssign', location: { path: 'a.js' }, message: 'const' },
  ];
  const rSwap = compareRatchet(entries, base, curSwap);
  assert.equal(rSwap.ok, false);
  assert.equal(rSwap.regressions.length, 1);
  assert.equal(rSwap.regressions[0].category, 'lint/correctness/noConstAssign');

  // Hernoemd bestand met bestaande fouten -> groen
  const renamed = compareRatchet(
    [{ status: 'R', oldPath: 'old.js', path: 'new.js' }],
    [{ severity: 'error', category: 'format', location: { path: 'old.js' }, message: 'format' }],
    [{ severity: 'error', category: 'format', location: { path: 'new.js' }, message: 'format' }],
  );
  assert.equal(renamed.ok, true);
}

// 3. End-to-end test met echte Biome-binary in een tijdelijke git-repo
if (BIOME) {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-biome-ratchet-e2e-'));
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: tmpRepo,
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      },
    });
  try {
    git('init');
    fs.copyFileSync(path.join(ROOT, 'biome.json'), path.join(tmpRepo, 'biome.json'));
    // Bestaand bestand met zowel opmaakfout als lintfout (noAssignInExpressions)
    fs.writeFileSync(
      path.join(tmpRepo, 'legacy.js'),
      'let x=0;let y=0;if(x=1){y=x;}\nexport function ok(v){return v+y;}\n',
    );
    git('add', 'biome.json', 'legacy.js');
    git('commit', '-m', 'basis');

    // A) Bestaand bestand aanraken zonder nieuwe fouten -> ratel slaagt
    fs.writeFileSync(
      path.join(tmpRepo, 'legacy.js'),
      'let x=0;let y=0;if(x=1){y=x;}\nexport function ok(v){return v+y+1;}\n',
    );
    git('add', 'legacy.js');
    const resKeep = runBiomeRatchet({ root: tmpRepo, staged: true, biomeBin: BIOME });
    assert.equal(resKeep.ok, true, 'bestaande fouten in aangeraakt bestand mogen niet blokkeren');
    assert.ok(resKeep.existingTolerated >= 2);

    // B) Nieuwe fout toevoegen aan hetzelfde bestaande bestand -> ratel blokkeert
    fs.writeFileSync(
      path.join(tmpRepo, 'legacy.js'),
      'let x=0;let y=0;if(x=1){y=x;}\nconst c = 1;\nc = 2;\nexport function ok(v){return v+y+c;}\n',
    );
    git('add', 'legacy.js');
    const resNewErr = runBiomeRatchet({ root: tmpRepo, staged: true, biomeBin: BIOME });
    assert.equal(resNewErr.ok, false, 'nieuwe fout in bestaand bestand moet blokkeren');
    assert.ok(resNewErr.regressions.some((r) => r.category === 'lint/correctness/noConstAssign'));

    // C) Nieuw bestand met een fout -> ratel blokkeert
    git('checkout', '--', 'legacy.js');
    git('reset', 'HEAD', 'legacy.js');
    fs.writeFileSync(path.join(tmpRepo, 'fresh.js'), 'const   bad =   1\n');
    git('add', 'fresh.js');
    const resFresh = runBiomeRatchet({ root: tmpRepo, staged: true, biomeBin: BIOME });
    assert.equal(resFresh.ok, false, 'nieuw bestand met fout moet blokkeren');
    assert.ok(resFresh.regressions.some((r) => r.file === 'fresh.js'));
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
}

console.log('PASS biome_ratchet_test');
