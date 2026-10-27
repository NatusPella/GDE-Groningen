// The worktree helper (scripts/agent_worktree.mjs): the pure parts, so a change
// in the parser or the removal rule fails here instead of on the owner's disk.
//   node scripts/agent_worktree_test.mjs
// The rule itself lives in AGENTS.md; this test only guards that the helper and
// the docs stay in step.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkName, dirSize, envFiles, formatBytes, isRemovable, parseWorktrees, REPO } from './agent_worktree.mjs';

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

// The size walk: nested directories count, a junction or symlink is skipped
// instead of followed.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-worktree-'));
try {
  fs.mkdirSync(path.join(tmp, 'a', 'b'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'een.txt'), 'x'.repeat(10));
  fs.writeFileSync(path.join(tmp, 'a', 'b', 'twee.txt'), 'y'.repeat(5));
  eq(dirSize(tmp), 15, 'grootte van een kleine map');
  eq(dirSize(path.join(tmp, 'bestaat-niet')), 0, 'onbekende map telt als nul');
  eq(envFiles(tmp).length, 0, 'geen .env in een schone map');
  fs.writeFileSync(path.join(tmp, '.env'), 'x');
  fs.writeFileSync(path.join(tmp, '.env.local'), 'x');
  fs.writeFileSync(path.join(tmp, 'env.txt'), 'x');
  eq(envFiles(tmp).join(','), '.env,.env.local', 'een .env en een .env.local, geen env.txt');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// The rule points at the helper; the helper is listed in the developer docs.
const agents = fs.readFileSync(path.join(REPO, 'AGENTS.md'), 'utf8');
ok(agents.includes('scripts/agent_worktree.mjs'), 'AGENTS.md noemt scripts/agent_worktree.mjs');
const docs = fs.readFileSync(path.join(REPO, 'docs', 'ONTWIKKELEN.md'), 'utf8');
ok(docs.includes('scripts/agent_worktree.mjs'), 'docs/ONTWIKKELEN.md noemt scripts/agent_worktree.mjs');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
