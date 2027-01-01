// Zet de versie in godot/VERSION en project.godot (ADR 0114), en zolang het JavaScript-spel bestaat in zijn
// package-bestanden (desktop/package.json is dan de bron):
// de changelogsectie schrijf je zelf (`## [X.Y.Z] - datum`). Commit het resultaat en zet daarna de tag.
//   node scripts/release/bump_version.mjs minor|patch|major|<X.Y.Z>    (zelfde als `npm version` in release.sh)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = ['desktop/package.json', 'desktop/package-lock.json', 'android/package.json', 'android/package-lock.json'];

// not the launcher: it has its own number (launcher_version.mjs, ADR 0129)
const PROJECTS = ['godot/src/Gde.Game/project.godot'];

export function nextVersion(current, how) {
  if (/^\d+\.\d+\.\d+$/.test(how)) return how;
  const [a, b, c] = current.split('.').map(Number);
  if (how === 'major') return `${a + 1}.0.0`;
  if (how === 'minor') return `${a}.${b + 1}.0`;
  if (how === 'patch') return `${a}.${b}.${c + 1}`;
  throw new Error('gebruik: minor|patch|major|<X.Y.Z>');
}

export function main(argv = process.argv.slice(2)) {
  const files = FILES.filter((f) => fs.existsSync(path.join(ROOT, f)));
  const versionFile = path.join(ROOT, 'godot', 'VERSION');
  const cur = files.length
    ? JSON.parse(fs.readFileSync(path.join(ROOT, files[0]), 'utf8')).version
    : fs.readFileSync(versionFile, 'utf8').trim();
  const next = nextVersion(cur, argv[0] || '');
  for (const f of files) {
    const p = path.join(ROOT, f);
    const raw = fs.readFileSync(p, 'utf8');
    const j = JSON.parse(raw);
    j.version = next;
    if (j.packages && j.packages['']) j.packages[''].version = next;
    fs.writeFileSync(p, JSON.stringify(j, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
  }
  if (fs.existsSync(versionFile)) fs.writeFileSync(versionFile, next + '\n');
  const projects = PROJECTS.filter((name) => fs.existsSync(path.join(ROOT, name)));
  for (const name of projects) {
    const project = path.join(ROOT, name);
    fs.writeFileSync(project, fs.readFileSync(project, 'utf8').replace(/^config\/version="[^"]*"/m, `config/version="${next}"`));
  }
  const written = files.length + projects.length + Number(fs.existsSync(versionFile));
  console.log(`versie ${cur} -> ${next} in ${written} bestanden; schrijf nu de sectie "## [${next}] - datum" in CHANGELOG.md, commit en tag v${next}.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
