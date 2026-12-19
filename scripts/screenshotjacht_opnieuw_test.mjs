// De controle van de jacht-herhaling (#1284): past de wereld bij de JS, ligt de uitvoer buiten een worktree, staan de open punten in de opdracht.
//   node scripts/screenshotjacht_opnieuw_test.mjs
// Mutatiebewijs (#1298, 19-12): een wereld die ouder is dan de generator die toch groen is, of een uitvoermap in een worktree die toch mag, laat een controle falen.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { wereldPastBijJs, uitvoerProblemen, beoordelingsOpdracht, OPEN_PUNTEN } from './screenshotjacht_opnieuw.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const dag = 86400000, nu = Date.parse('2026-12-19T12:00:00Z');
t('een wereld ouder dan de laatste generatorwijziging past niet (de fout van 22-11)', () => {
  const oud = wereldPastBijJs({ indexMtimeMs: nu - 3 * dag, bronCommitMs: nu - dag });
  assert.ok(!oud.ok && /bouw de wereld opnieuw/.test(oud.redenen[0]), JSON.stringify(oud));
  assert.ok(wereldPastBijJs({ indexMtimeMs: nu, bronCommitMs: nu - dag }).ok);
  assert.ok(!wereldPastBijJs({ indexMtimeMs: NaN, bronCommitMs: nu }).ok, 'geen datum is geen groen');
  assert.ok(wereldPastBijJs({ indexMtimeMs: nu, bronCommitMs: NaN }).ok && wereldPastBijJs({ indexMtimeMs: nu, bronCommitMs: NaN }).opmerking);
});
t('de uitvoermap mag niet in een worktree of de repo liggen', () => {
  const home = os.homedir();
  assert.ok(uitvoerProblemen('C:/Users/user/GIT/GDE/.claude/worktrees/w1/desktop/build/jacht', { repoRoot: 'C:/Users/user/GIT/GDE/.claude/worktrees/w1', home: 'C:/Users/user' }).length >= 1);
  assert.ok(uitvoerProblemen('C:/Users/user/GIT/GDE/desktop/build/jacht', { repoRoot: 'C:/Users/user/GIT/GDE', home: 'C:/Users/user' }).some((p) => /in de repo/.test(p)));
  assert.deepEqual(uitvoerProblemen(path.join(home, 'gde-jacht', 'seed-1'), { repoRoot: 'C:/ergens/anders', home }), []);
  assert.ok(uitvoerProblemen('D:/willekeurig', { repoRoot: 'C:/r', home: 'C:/Users/user' }).length >= 1);
});
t('de opdracht noemt galerij, direct beoordelen en elk open punt', () => {
  const o = beoordelingsOpdracht({ seed: 1, out: 'C:/Users/user/gde-jacht/seed-1', datum: '2026-12-19' });
  assert.match(o, /galerij\.html/); assert.match(o, /DIRECT na de run/); assert.match(o, /nog niet bekeken/);
  for (const p of OPEN_PUNTEN) assert.ok(o.includes(p.wat), p.wat);
  assert.ok(OPEN_PUNTEN.some((p) => /Bourtange/.test(p.wat)) && OPEN_PUNTEN.some((p) => /Hoofdstation/.test(p.wat)) && OPEN_PUNTEN.some((p) => /Coendersborg/.test(p.wat)));
});
t('de CLI start niets zonder gestagede game en bij een uitvoermap in een worktree', () => {
  const HERE = path.dirname(fileURLToPath(import.meta.url));
  const r = spawnSync(process.execPath, [path.join(HERE, 'screenshotjacht_opnieuw.mjs'), '--droog'], { encoding: 'utf8', env: { ...process.env, GDE_GAME_DIR: '' } });
  assert.equal(r.status, 2); assert.match(r.stderr, /--game=/);
  const r2 = spawnSync(process.execPath, [path.join(HERE, 'screenshotjacht_opnieuw.mjs'), '--droog', '--game=' + HERE, `--out=${path.join(HERE, '..', '.claude', 'worktrees', 'x', 'jacht')}`, '--negeer-wereld'], { encoding: 'utf8' });
  assert.equal(r2.status, 2); assert.match(r2.stderr, /worktree/);
});
console.log(`screenshotjacht_opnieuw_test: ${n}/${n} ok`);
