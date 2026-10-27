// The worktree helper (scripts/agent_worktree.mjs): the pure parts, so a change
// in the parser or the removal rule fails here instead of on the owner's disk.
//   node scripts/agent_worktree_test.mjs
// The rule itself lives in AGENTS.md; this test only guards that the helper and
// the docs stay in step.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkName, dirSize, findEnv, formatBytes, isRemovable, parseArgs, parseWorktrees, REPO, resolveBase } from './agent_worktree.mjs';

let fails = 0, n = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
const eq = (got, want, name) => ok(got === want, `${name}: ${JSON.stringify(got)} !== ${JSON.stringify(want)}`);

// Names end up as a branch, a directory and a row in `git worktree list`.
eq(checkName('w75-512-geld'), null, 'naam met issue');
eq(checkName('w75-worktree-regel'), null, 'naam zonder issue');
ok(checkName('') !== null, 'lege naam is fout');
ok(checkName('main') !== null, 'main is verboden');
ok(checkName('w75-512-geld!') !== null, 'leesteken is fout');
ok(checkName('W75-Geld') !== null, 'hoofdletters zijn fout');
ok(checkName('w75 512') !== null, 'spatie is fout');
ok(checkName('w') !== null, 'een letter is te kort');

eq(formatBytes(0), '0 B', 'nul');
eq(formatBytes(1023), '1023 B', 'bijna een kB');
eq(formatBytes(1024), '1,0 kB', 'een kB');
eq(formatBytes(1536), '1,5 kB', 'anderhalve kB');
eq(formatBytes(1048576), '1,0 MB', 'een MB');
eq(formatBytes(Math.round(24.5 * 1024 ** 3)), '24,5 GB', 'de gemeten stapel');

// The shape of `git worktree list --porcelain` on this machine: the main
// worktree first, then a branch, a detached one, a locked one and one whose
// directory is gone, plus a path with spaces.
const porcelain = [
  'worktree C:/GIT/GDE-Groningen',
  'HEAD 395b036f0000000000000000000000000000000',
  'branch refs/heads/main',
  '',
  'worktree C:/GIT/gde-worktrees/w75-512-geld',
  'HEAD aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  'branch refs/heads/w75-512-geld',
  '',
  'worktree C:/GIT/gde-worktrees/los',
  'HEAD bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'detached',
  '',
  'worktree C:/GIT/gde-worktrees/met ruimte',
  'HEAD cccccccccccccccccccccccccccccccccccccccc',
  'branch refs/heads/w74-stage-win',
  'locked reden',
  '',
  'worktree C:/GIT/gde-worktrees/weg',
  'HEAD dddddddddddddddddddddddddddddddddddddddd',
  'branch refs/heads/w73-oud',
  'prunable gitdir file points to non-existent location',
].join('\n');
const parsed = parseWorktrees(porcelain);
eq(parsed.length, 5, 'vijf worktrees');
ok(parsed[0].isMain, 'de eerste is de hoofdwerkboom');
ok(!parsed[1].isMain, 'de tweede is dat niet');
eq(parsed[1].branch, 'w75-512-geld', 'branch zonder refs/heads/');
ok(parsed[2].detached && parsed[2].branch === null, 'losse HEAD zonder branch');
eq(parsed[3].path, 'C:/GIT/gde-worktrees/met ruimte', 'pad met een spatie');
ok(parsed[3].locked, 'vergrendeld');
eq(parsed[3].branch, 'w74-stage-win', 'branch van de vergrendelde');
ok(parsed[4].prunable, 'weg te vegen');
eq(parseWorktrees('').length, 0, 'lege invoer');

// Only a branch that landed in main, without uncommitted work, may go.
const clean = { branch: 'w75-512-geld', dirty: 0, merged: true };
ok(isRemovable(clean), 'schoon en gemerged mag weg');
ok(!isRemovable({ ...clean, isMain: true }), 'de hoofdwerkboom nooit');
ok(!isRemovable({ ...clean, isSelf: true }), 'de eigen worktree nooit');
ok(!isRemovable({ ...clean, dirty: 1 }), 'oncommitted werk houdt hem');
ok(!isRemovable({ ...clean, dirty: null }), 'onbereikbare map houdt hem');
ok(!isRemovable({ ...clean, merged: false }), 'niet gemerged houdt hem');
ok(!isRemovable({ ...clean, detached: true, branch: null }), 'losse HEAD houdt hem');
ok(!isRemovable({ ...clean, locked: true }), 'vergrendeld houdt hem');
ok(!isRemovable({ ...clean, prunable: true }), 'prunable gaat via git worktree prune');
ok(!isRemovable({ ...clean, env: ['.env'] }), 'een genegeerde .env houdt hem: git gooit hem mee weg');

// Arguments are parsed before anything is scanned: a typo or a switch without a
// value must stop the run, not delete every worktree.
ok(parseArgs(['--prune']).flags.has('prune'), '--prune');
ok(parseArgs(['--prune', '--no-size']).flags.has('no-size'), '--no-size');
eq(parseArgs(['w75-512-geld']).rest[0], 'w75-512-geld', 'de naam is een argument');
ok(parseArgs(['-h']).flags.has('help'), '-h');
eq(parseArgs(['--only']).error, '--only vraagt een waarde (--only=...)', '--only zonder waarde is een fout');
ok(parseArgs(['--prune', '--only=']).error !== null, '--only= is een fout');
ok(parseArgs(['--prune', '--remvoe', '--yes']).error !== null, 'een typefout in een optie is een fout');
ok(parseArgs(['--prune', '--remove']).error !== null, '--remove zonder --yes is een fout');
ok(parseArgs(['--remove', '--yes']).error !== null, '--remove zonder --prune is een fout');
ok(parseArgs(['--prune', '--remove', '--yes']).error === undefined, 'opruimen zoals bedoeld');
eq(parseArgs(['--prune', '--remove', '--yes', '--only=geld']).flags.get('only'), 'geld', '--only met een waarde');
ok(parseArgs(['w75-a', 'w75-b']).error !== null, 'twee namen is een fout');

// The worktrees folder sits next to the main checkout, also when the script runs
// from inside a worktree: dirname(REPO) would nest gde-worktrees/gde-worktrees.
const mainPath = path.join(path.sep, 'git', 'GDE-Groningen');
eq(resolveBase({ mainPath }), path.resolve(path.join(path.sep, 'git', 'gde-worktrees')), 'standaard naast de hoofdwerkboom');
eq(resolveBase({ mainPath, env: path.join(path.sep, 'wt') }), path.resolve(path.join(path.sep, 'wt')), '$GDE_WORKTREES wint');
eq(resolveBase({ mainPath, env: path.join(path.sep, 'wt'), flagBase: path.join(path.sep, 'anders') }), path.resolve(path.join(path.sep, 'anders')), '--base wint van $GDE_WORKTREES');

// The size walk: nested directories count, a junction or symlink is skipped
// instead of followed.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-worktree-'));
try {
  fs.mkdirSync(path.join(tmp, 'a', 'b'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'een.txt'), 'x'.repeat(10));
  fs.writeFileSync(path.join(tmp, 'a', 'b', 'twee.txt'), 'y'.repeat(5));
  eq(dirSize(tmp), 15, 'grootte van een kleine map');
  eq(dirSize(path.join(tmp, 'bestaat-niet')), 0, 'onbekende map telt als nul');
  eq(findEnv(tmp).length, 0, 'geen .env in een schone map');
  fs.writeFileSync(path.join(tmp, '.env'), 'x');
  fs.mkdirSync(path.join(tmp, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'sub', '.env.local'), 'y');
  fs.mkdirSync(path.join(tmp, 'node_modules'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'node_modules', '.env'), 'z');
  eq(findEnv(tmp).sort().join(','), ['.env', path.join('sub', '.env.local')].sort().join(','),
    'een .env in een submap telt mee, een .env in node_modules niet');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// The exit codes a caller relies on, through the real command line. Both cases
// stop before any worktree is read, so this cannot delete anything.
const run = (args) => {
  try {
    execFileSync(process.execPath, [path.join(REPO, 'scripts', 'agent_worktree.mjs'), ...args], { stdio: 'ignore' });
    return 0;
  } catch (e) {
    return e.status;
  }
};
eq(run(['-h']), 0, '-h geeft 0');
eq(run(['--prune', '--remove']), 2, 'opruimen zonder --yes geeft 2');
eq(run(['--prune', '--remvoe']), 2, 'een onbekende optie geeft 2');

// The rule points at the helper; the helper is listed in the developer docs.
const agents = fs.readFileSync(path.join(REPO, 'AGENTS.md'), 'utf8');
ok(agents.includes('scripts/agent_worktree.mjs'), 'AGENTS.md noemt scripts/agent_worktree.mjs');
const docs = fs.readFileSync(path.join(REPO, 'docs', 'ONTWIKKELEN.md'), 'utf8');
ok(docs.includes('scripts/agent_worktree.mjs'), 'docs/ONTWIKKELEN.md noemt scripts/agent_worktree.mjs');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
