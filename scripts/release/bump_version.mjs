// Zet de versie van desktop/package.json (de bron) in de andere package-bestanden en in project.godot (ADR 0114):
// de changelogsectie schrijf je zelf (`## [X.Y.Z] - datum`). Commit het resultaat en zet daarna de tag.
//   node scripts/release/bump_version.mjs minor|patch|major|<X.Y.Z>    (zelfde als `npm version` in release.sh)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = ['desktop/package.json', 'desktop/package-lock.json', 'android/package.json', 'android/package-lock.json'];

const PROJECTS = ['godot/src/Gde.Game/project.godot', 'godot/src/Gde.Launcher.App/project.godot'];

export function nextVersion(current, how) {
  if (/^\d+\.\d+\.\d+$/.test(how)) return how;
  const [a, b, c] = current.split('.').map(Number);
  if (how === 'major') return `${a + 1}.0.0`;
  if (how === 'minor') return `${a}.${b + 1}.0`;
  if (how === 'patch') return `${a}.${b}.${c + 1}`;
  throw new Error('gebruik: minor|patch|major|<X.Y.Z>');
}

export function main(argv = process.argv.slice(2)) {
  const cur = JSON.parse(fs.readFileSync(path.join(ROOT, FILES[0]), 'utf8')).version;
  const next = nextVersion(cur, argv[0] || '');
  for (const f of FILES) {
    const p = path.join(ROOT, f);
    const raw = fs.readFileSync(p, 'utf8');
    const j = JSON.parse(raw);
    j.version = next;
    if (j.packages && j.packages['']) j.packages[''].version = next;
    fs.writeFileSync(p, JSON.stringify(j, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
  }
  for (const name of PROJECTS) {
    const project = path.join(ROOT, name);
    if (fs.existsSync(project)) fs.writeFileSync(project, fs.readFileSync(project, 'utf8').replace(/^config\/version="[^"]*"/m, `config/version="${next}"`));
  }
  console.log(`versie ${cur} -> ${next} in ${FILES.length + PROJECTS.length} bestanden; schrijf nu de sectie "## [${next}] - datum" in CHANGELOG.md, commit en tag v${next}.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
