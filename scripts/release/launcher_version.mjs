// The version of the launcher (ADR 0129): godot/LAUNCHER_VERSION, its own number, not that of the game. It goes up only
// when the launcher itself changes. A release run tags the commit that first ships a number as launcher-vX.Y.Z, and the
// check compares the launcher sources with that tag (needs the tags: fetch-depth 0).
//
//   node scripts/release/launcher_version.mjs              checks; exit 1 when the sources changed without a bump
//   node scripts/release/launcher_version.mjs patch|minor|major|<X.Y.Z>    writes the new number
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { nextVersion } from './bump_version.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const VERSION_FILE = 'godot/LAUNCHER_VERSION';
export const PROJECT = 'godot/src/Gde.Launcher.App/project.godot';
export const TAG_PREFIX = 'launcher-v';

// What is the launcher's own. The pictures, fonts and icons it borrows from the game are left out on purpose: a new icon
// in the game is not a new launcher.
export const SOURCES = [
  'godot/src/Gde.Launcher',
  'godot/src/Gde.Launcher.App',
  'godot/text/launcher.nl.json',
  'godot/text/launcher-leesmij.txt',
  'godot/installer/launcher.iss',
  'godot/installer/info-voor.txt',
  'godot/scripts/package_launcher.sh',
];

export function launcherVersion(root = ROOT) {
  const version = fs.readFileSync(path.join(root, VERSION_FILE), 'utf8').trim();
  if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) throw new Error(`${VERSION_FILE} is geen X.Y.Z: ${version}`);
  return version;
}

const compare = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/** The problems, in Dutch; empty when all is well. */
export function check(root = ROOT) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  const version = launcherVersion(root);
  const problems = [];
  const project = /^config\/version="(.*)"$/m.exec(fs.readFileSync(path.join(root, PROJECT), 'utf8'))?.[1];
  if (project !== version)
    problems.push(`${PROJECT} heeft versie ${project}, ${VERSION_FILE} ${version} (node scripts/release/launcher_version.mjs ${version})`);
  // 1.0.0 is above every game number a launcher carried before it got its own (0.75.0 and up)
  if (compare(version, '1.0.0') < 0) problems.push(`launcherversie ${version} is lager dan 1.0.0: de installer zou teruggaan`);
  // a released number that this history already has
  const higher = git('tag', '--list', `${TAG_PREFIX}*`, '--merged', 'HEAD')
    .map((t) => t.slice(TAG_PREFIX.length))
    .filter((v) => /^\d+\.\d+\.\d+$/.test(v) && compare(v, version) > 0);
  if (higher.length) problems.push(`launcherversie ${version} is lager dan de al uitgebrachte ${higher.sort(compare).at(-1)}`);
  const tag = TAG_PREFIX + version;
  if (git('tag', '--list', tag).length) {
    // from where this history and the released one part, so an older branch is not blamed for what main did later
    const [base] = git('merge-base', tag, 'HEAD');
    const changed = [
      ...git('diff', '--name-only', base, '--', ...SOURCES),
      ...git('ls-files', '--others', '--exclude-standard', '--', ...SOURCES),
    ];
    if (changed.length)
      problems.push(
        `de launcher is veranderd sinds ${tag}, maar de versie niet (node scripts/release/launcher_version.mjs patch|minor):\n  ${changed.join('\n  ')}`,
      );
  }
  return problems;
}

export function write(how, root = ROOT) {
  const next = nextVersion(launcherVersion(root), how);
  fs.writeFileSync(path.join(root, VERSION_FILE), `${next}\n`);
  const project = path.join(root, PROJECT);
  fs.writeFileSync(project, fs.readFileSync(project, 'utf8').replace(/^config\/version="[^"]*"/m, `config/version="${next}"`));
  return next;
}

export function main(argv = process.argv.slice(2)) {
  if (argv[0]) {
    console.log(`launcherversie ${write(argv[0])}`);
    return 0;
  }
  const problems = check();
  for (const p of problems) console.error(p);
  if (!problems.length) console.log(`launcherversie ${launcherVersion()}: in orde`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
