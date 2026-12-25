// Puts the current HEAD on main through a pull request: the ruleset on main allows no direct push
// (owner decision 25-12). The merge commit keeps the release commit, and so the tag, in the history of main.
// Usage: node scripts/release/via_pr.mjs <branch> "<title>"
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const REPO = 'NatusPella/GDE-Groningen';

const sh = (cmd, args) =>
  execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

export function viaPr(
  branch,
  title,
  { run = sh, wacht = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms) } = {},
) {
  const gh = process.env.GH_BIN || 'gh';
  const git = (...a) => run('git', a);
  git('fetch', '-q', 'origin', 'main');
  if (git('rev-list', '--count', 'origin/main..HEAD') === '0') return false; // niets te mergen
  git('push', '-q', '--force', 'origin', `HEAD:refs/heads/${branch}`);
  run(gh, [
    'pr',
    'create',
    '--repo',
    REPO,
    '--base',
    'main',
    '--head',
    branch,
    '--title',
    title,
    '--body',
    `${title}. Automatisch gemaakt door het releasescript.`,
  ]);
  // alleen met groene checks; vlak na het aanmaken kent GitHub de checks en de samenvoegbaarheid soms nog niet
  // --admin: de regelset op main laat alleen de eigenaar bijwerken, ook via een pull request (eigenaar, 25-12)
  for (let poging = 1; ; poging++) {
    try {
      run(gh, ['pr', 'checks', branch, '--repo', REPO, '--watch', '--fail-fast', '--interval', '60']);
      run(gh, ['pr', 'merge', branch, '--repo', REPO, '--merge', '--admin', '--delete-branch']);
      break;
    } catch (e) {
      if (poging >= 10) throw e;
      wacht(15000);
    }
  }
  git('fetch', '-q', 'origin', 'main');
  if (git('rev-parse', '--abbrev-ref', 'HEAD') === 'main') git('merge', '-q', '--ff-only', 'origin/main');
  return true;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [branch, title] = process.argv.slice(2);
  if (!branch || !title) {
    console.error('Gebruik: node scripts/release/via_pr.mjs <branch> "<titel>"');
    process.exit(2);
  }
  viaPr(branch, title);
}
