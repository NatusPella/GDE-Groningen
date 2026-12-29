// The world bake still runs the JavaScript game (desktop/build.mjs and the exporters of tools/Gde.Baker, until the
// world builder in C# is complete, ADR 0119). Prints the root that holds it: the repository while game/js is in the
// tree, else godot/.legacy-js, filled from the commit in godot/legacy-js.ref (written by remove_js_game.mjs).
//   node godot/scripts/legacy_js.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIR = path.join(ROOT, 'godot', '.legacy-js');
// what the build and the exporters read; data/cache is never in git, so a re-extract leaves it alone
const PATHS = ['game', 'desktop', 'scripts', 'data', 'web', 'wasm', 'update', 'CHANGELOG.md', 'LICENSE', 'LICENSE-CONTENT.md', 'NOTICE.md', 'licenses', 'docs/AUDIO-LICENTIES.md', 'docs/LICENTIES.md'];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const has = (ref, file) => {
  try {
    git('cat-file', '-e', file ? `${ref}:${file}` : `${ref}^{commit}`);
    return true;
  } catch {
    return false;
  }
};

/** The current exporters and the current shared data go over the frozen tree, so later fixes count. */
function overlay() {
  const copy = (from, filter) => {
    const source = path.join(ROOT, from);
    if (!fs.existsSync(source)) return;
    fs.cpSync(source, path.join(DIR, from), {
      recursive: true,
      filter: (f) => fs.statSync(f).isDirectory() || filter(f),
    });
  };
  copy('godot/tools', (f) => f.endsWith('.mjs') && !/[\\/](bin|obj)[\\/]/.test(f));
  copy('godot/data-src/landmarks', () => true);
  copy('data/world', () => true);
  copy('game/data', () => true);
  copy('game/storydata', () => true);
  for (const name of fs.readdirSync(path.join(ROOT, 'game')))
    if (name.endsWith('.json')) fs.copyFileSync(path.join(ROOT, 'game', name), path.join(DIR, 'game', name));
}

export function legacyRoot() {
  if (fs.existsSync(path.join(ROOT, 'game', 'js'))) return ROOT;
  const ref = fs.readFileSync(path.join(ROOT, 'godot', 'legacy-js.ref'), 'utf8').trim();
  if (!/^[0-9a-f]{40}$/.test(ref)) throw new Error('godot/legacy-js.ref bevat geen commit');
  const marker = path.join(DIR, '.ref');
  if (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== ref) {
    // a shallow checkout (CI) does not have it yet
    if (!has(ref)) git('fetch', '--depth', '1', 'origin', ref);
    fs.mkdirSync(DIR, { recursive: true });
    const tar = path.join(DIR, '.archive.tar');
    git('archive', '--format=tar', `--output=${tar}`, ref, '--', ...PATHS.filter((p) => has(ref, p)));
    // relative names: GNU tar reads "C:..." as a remote host
    execFileSync('tar', ['-xf', '.archive.tar'], { cwd: DIR, stdio: ['ignore', 'ignore', 'inherit'] });
    fs.rmSync(tar);
    fs.writeFileSync(marker, ref);
  }
  overlay();
  return DIR;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log(legacyRoot().replaceAll('\\', '/'));
