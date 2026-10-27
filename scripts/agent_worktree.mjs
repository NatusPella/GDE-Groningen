// One worktree per chat that changes code (AGENTS.md, "Werkwijze"): make one
// before the first edit and clean it up once the branch is merged. Run from
// anywhere:
//   node scripts/agent_worktree.mjs <naam>                  worktree + branch vanaf main
//   node scripts/agent_worktree.mjs --prune                 elke worktree met staat en schijfgebruik
//   node scripts/agent_worktree.mjs --prune --remove --yes  verwijder wat schoon en gemerged is
// Name a worktree w<nn>-<issue>-<onderwerp> (`w75-512-geld`); the issue number is
// what the next chat reads from the branch. A fresh worktree has no node_modules
// and no game/world: the hint after creating one says what to install or point at.
// A worktree with uncommitted work or an unmerged branch is never removed here;
// it stays in the report until its branch lands in main (the coordinator merges).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const NAME_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;

// A branch name is also a directory name and a name in `git worktree list`, so
// keep it to what survives all three: lowercase, digits, dashes.
export function checkName(name) {
  if (!name) return 'geef een naam, bijvoorbeeld w75-512-geld (w<nn>-<issue>-<onderwerp>)';
  if (name === 'main') return 'kies een andere naam dan main';
  if (!NAME_RE.test(name)) return `ongeldige naam "${name}": kleine letters, cijfers en streepjes, 2 tot 41 tekens`;
  return null;
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['kB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value.toFixed(1).replace('.', ',')} ${units[unit]}`;
}

// `git worktree list --porcelain`: one block per worktree, a blank line between.
// The first block is the main worktree. Detached, locked and prunable worktrees
// are flagged instead of named, so they never look like a normal branch.
export function parseWorktrees(text) {
  const out = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const w = { path: null, head: null, branch: null, detached: false, bare: false, locked: false, prunable: false };
    for (const line of block.split(/\r?\n/)) {
      if (!line) continue;
      const [key, ...rest] = line.split(' ');
      const value = rest.join(' ');
      if (key === 'worktree') w.path = value;
      else if (key === 'HEAD') w.head = value;
      else if (key === 'branch') w.branch = value.replace(/^refs\/heads\//, '');
      else if (key === 'detached') w.detached = true;
      else if (key === 'bare') w.bare = true;
      else if (key === 'locked') w.locked = true;
      else if (key === 'prunable') w.prunable = true;
    }
    if (w.path) out.push(w);
  }
  out.forEach((w, i) => { w.isMain = i === 0; });
  return out;
}

// Node reports junctions and symlinks as neither file nor directory, so the walk
// skips them: that is what keeps node_modules/.bin from looping.
export function dirSize(dir) {
  let total = 0;
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) { try { total += fs.statSync(full).size; } catch { /* net verdwenen */ } }
    }
  }
  return total;
}

// Only a worktree with a branch, without uncommitted work, inside main can go
// without losing anything. Tracked changes count; ignored build output does not
// — but an ignored `.env` does: git deletes it with the directory, and secrets
// never leave a worktree silently (AGENTS.md, constitution 5).
export function isRemovable(w) {
  return !!w.branch && !w.isMain && !w.isSelf && !w.locked && !w.prunable && !w.detached
    && !(w.env || []).length && w.dirty === 0 && w.merged === true;
}

export function envFiles(dir) {
  try {
    return fs.readdirSync(dir).filter((n) => n === '.env' || n.startsWith('.env.'));
  } catch {
    return [];
  }
}

function git(args, opts = {}) {
  return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], ...opts });
}

function samePath(a, b) {
  const norm = (p) => path.resolve(p).replace(/[\\/]+$/, '');
  return process.platform === 'win32'
    ? norm(a).toLowerCase() === norm(b).toLowerCase()
    : norm(a) === norm(b);
}

function worktreeBase(flagBase) {
  const base = flagBase || process.env.GDE_WORKTREES || path.join(path.dirname(REPO), 'gde-worktrees');
  return path.resolve(base);
}

function create(name, flags) {
  const problem = checkName(name);
  if (problem) { console.error(problem); return 2; }
  const base = worktreeBase(flags.get('base'));
  const dir = path.join(base, name);
  const branch = flags.get('branch') || name;
  if (fs.existsSync(dir)) { console.error(`bestaat al: ${dir}`); return 1; }
  try {
    git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
    console.error(`branch ${branch} bestaat al; kies een andere naam of --branch=<naam>`);
    return 1;
  } catch { /* vrij, dat is de bedoeling */ }
  fs.mkdirSync(base, { recursive: true });
  try {
    git(['worktree', 'add', dir, '-b', branch, 'main']);
  } catch (e) {
    console.error(`git worktree add viel om: ${String(e.stderr || e.message).trim()}`);
    return 1;
  }
  const short = git(['rev-parse', '--short', 'main']).trim();
  console.log(`Worktree klaar: ${dir}`);
  console.log(`  branch ${branch} vanaf main (${short})`);
  console.log('');
  console.log('Volgende stappen:');
  console.log(`  cd ${dir}`);
  console.log('  npm --prefix desktop ci          # node_modules staat niet in een worktree');
  console.log('  # tests met een gestagede wereld: GDE_PREBUILT_WORLD=<pad>/game/world, of eerst');
  console.log('  npm --prefix desktop run stage');
  console.log('');
  console.log('Opruimen als de branch in main staat:');
  console.log(`  node scripts/agent_worktree.mjs --prune        # dan zie je hem als schoon en gemerged`);
  return 0;
}

function mergedIntoMain(head, mainTip) {
  try {
    git(['merge-base', '--is-ancestor', head, mainTip], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function changedFiles(dir) {
  try {
    const status = git(['-C', dir, 'status', '--porcelain']).trim();
    return status ? status.split(/\r?\n/).length : 0;
  } catch {
    return null;
  }
}

function prune(flags) {
  const list = parseWorktrees(git(['worktree', 'list', '--porcelain']));
  const mainTip = git(['rev-parse', 'main']).trim();
  const dates = new Map();
  for (const line of git(['for-each-ref', '--format=%(refname:short) %(committerdate:short)', 'refs/heads']).split(/\r?\n/)) {
    const [branch, date] = line.trim().split(' ');
    if (branch) dates.set(branch, date);
  }
  const withSize = !flags.has('no-size');
  const rows = [];
  for (const w of list) {
    const row = { ...w, isSelf: samePath(w.path, REPO) };
    if (!w.isMain && !row.isSelf) {
      row.merged = mergedIntoMain(w.head, mainTip);
      row.dirty = changedFiles(w.path);
      row.env = envFiles(w.path);
      row.date = w.branch ? dates.get(w.branch) || '' : '';
      if (withSize) row.size = dirSize(w.path);
    }
    row.removable = isRemovable(row);
    rows.push(row);
  }
  const shown = rows.slice().sort((a, b) => (b.size || 0) - (a.size || 0) || a.path.localeCompare(b.path));
  const state = (w) => {
    if (w.isMain) return 'hoofdwerkboom';
    if (w.isSelf) return 'deze worktree';
    const parts = [w.dirty === null ? 'map onbereikbaar' : w.dirty ? `${w.dirty} gewijzigd` : 'schoon'];
    if (w.detached) parts.push('los');
    parts.push(w.merged ? 'gemerged' : 'niet gemerged');
    if (w.locked) parts.push('vergrendeld');
    if (w.prunable) parts.push('weg te vegen');
    if ((w.env || []).length) parts.push(`heeft ${w.env.join(', ')}`);
    return parts.join(', ');
  };
  const columns = [
    { name: 'pad', value: (w) => w.path },
    { name: 'branch', value: (w) => w.branch || '(geen)' },
    { name: 'staat', value: state },
    { name: 'laatste', value: (w) => w.date || '' },
    ...(withSize ? [{ name: 'grootte', value: (w) => (w.size === undefined ? '' : formatBytes(w.size)), right: true }] : []),
  ];
  const widths = columns.map((c) => Math.max(c.name.length, ...shown.map((w) => c.value(w).length)));
  const print = (cells) => columns
    .map((c, i) => (c.right ? cells[i].padStart(widths[i]) : cells[i].padEnd(widths[i])))
    .join('  ')
    .trimEnd();
  console.log(print(columns.map((c) => c.name)));
  for (const w of shown) console.log(print(columns.map((c) => c.value(w))));
  const total = rows.reduce((sum, w) => sum + (w.size || 0), 0);
  const only = typeof flags.get('only') === 'string' ? flags.get('only') : '';
  const gone = rows.filter((w) => w.removable && (!only || w.path.includes(only) || (w.branch || '').includes(only)));
  const goneSize = gone.reduce((sum, w) => sum + (w.size || 0), 0);
  console.log('');
  console.log(withSize
    ? `${rows.length} worktrees, ${formatBytes(total)}; ${gone.length} schoon en gemerged (${formatBytes(goneSize)}) kunnen weg${only ? ` — alleen "${only}"` : ''}`
    : `${rows.length} worktrees; ${gone.length} schoon en gemerged kunnen weg${only ? ` — alleen "${only}"` : ''} (--no-size: geen schijfgebruik)`);
  if (!gone.length) return 0;
  if (!flags.has('remove')) {
    console.log('Verwijderen: node scripts/agent_worktree.mjs --prune --remove --yes');
    return 0;
  }
  if (!flags.has('yes')) {
    console.error('verwijderen vraagt --yes; alleen schone, gemergede worktrees gaan weg');
    return 2;
  }
  let removed = 0;
  for (const w of gone) {
    try {
      git(['worktree', 'remove', w.path]);
      removed++;
      console.log(`weg: ${w.path}${w.branch ? ` (branch ${w.branch} blijft)` : ''}`);
    } catch (e) {
      console.error(`niet weg: ${w.path} — ${String(e.stderr || e.message).trim().split(/\r?\n/)[0]}`);
    }
  }
  git(['worktree', 'prune']);
  console.log(`${removed} van ${gone.length} verwijderd`);
  return removed === gone.length ? 0 : 1;
}

function main(argv) {
  const flags = new Map();
  const rest = [];
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      flags.set(key, value === undefined ? true : value);
    } else if (arg === '-h') {
      flags.set('help', true);
    } else {
      rest.push(arg);
    }
  }
  if (flags.has('help') || (!rest.length && !flags.has('prune'))) {
    console.log('node scripts/agent_worktree.mjs <naam>                  worktree + branch vanaf main');
    console.log('node scripts/agent_worktree.mjs --prune                 elke worktree met staat en schijfgebruik');
    console.log('node scripts/agent_worktree.mjs --prune --remove --yes  verwijder wat schoon en gemerged is');
    console.log('  --base=<map>     waar de worktree komt (standaard ../gde-worktrees of $GDE_WORKTREES)');
    console.log('  --branch=<naam>  andere branchnaam dan de worktreenaam');
    console.log('  --only=<deel>    beperk --remove tot worktrees waarvan het pad of de branch dit bevat');
    console.log('  --no-size        sla het schijfgebruik over (veel sneller)');
    return flags.has('help') ? 0 : 2;
  }
  if (flags.has('prune')) return prune(flags);
  return create(rest[0], flags);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
