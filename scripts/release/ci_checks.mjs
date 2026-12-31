// Controles die release.yml vóór het bouwen doet (#1505): klopt de tag, kloppen de versies in de package-bestanden
// en heeft CHANGELOG.md een gevulde `## [X.Y.Z]`-sectie. Puur (de CLI leest de bestanden); getest in release_workflow_test.
//   node scripts/release/ci_checks.mjs --tag=v0.71.0        exit 1 bij een probleem, JSON op stdout
// Een proeftag (`v0.71.0-proef.1`) of droogloop (`v0.71.0-droog`) heeft dezelfde versiecontroles, maar is geen echte release.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { changelogSection } from './release_notes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** -> { ok, version, proef, soort } met soort 'echt' | 'proef' | 'droog'. */
export function parseTag(tag) {
  const m = /^v(\d+\.\d+\.\d+)(?:-(proef\.\d+|droog))?$/.exec(String(tag || ''));
  if (!m) return { ok: false, version: '', proef: false, soort: '' };
  const soort = !m[2] ? 'echt' : m[2] === 'droog' ? 'droog' : 'proef';
  return { ok: true, version: m[1], proef: soort !== 'echt', soort };
}

/** Geeft een lijst problemen (leeg = in orde). */
export function checkRelease({ tag, version = null, desktop, desktopLock, android, androidLock, changelog, project = null, presets = null }) {
  const p = [];
  const t = parseTag(tag);
  if (!t.ok) return [`tag "${tag}" is geen vX.Y.Z (proef: vX.Y.Z-proef.N, droog: vX.Y.Z-droog)`];
  const v = t.version;
  // godot/VERSION once the JavaScript game is gone, its package files before that
  if (version !== null) { if (version !== v) p.push(`godot/VERSION heeft versie ${version}, de tag is ${v}`); }
  else if (!desktop || desktop.version !== v) p.push(`desktop/package.json heeft versie ${desktop && desktop.version}, de tag is ${v}`);
  if (desktopLock && (desktopLock.version !== v || (desktopLock.packages && desktopLock.packages[''] && desktopLock.packages[''].version !== v))) p.push(`desktop/package-lock.json loopt niet gelijk met ${v}`);
  if (android && android.version !== v) p.push(`android/package.json heeft versie ${android.version}, de tag is ${v}`);
  if (androidLock && (androidLock.version !== v || (androidLock.packages && androidLock.packages[''] && androidLock.packages[''].version !== v))) p.push(`android/package-lock.json loopt niet gelijk met ${v}`);
  // the Godot release (--godot): the version in project.godot, and four platforms for a real release
  if (project !== null && /^config\/version="(.*)"$/m.exec(project)?.[1] !== v) p.push(`project.godot heeft niet versie ${v} (node scripts/release/bump_version.mjs ${v})`);
  if (presets !== null && t.soort === 'echt' && !/^platform="Android"$/m.test(presets)) p.push('export_presets.cfg heeft geen preset "Android": de release heeft vier platformen');
  const sec = changelogSection(changelog || '', v);
  if (!sec.trim()) p.push(`CHANGELOG.md heeft geen gevulde sectie "## [${v}]" (verplaats de [Unreleased]-regels erheen)`);
  return p;
}

const tekst = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const lees = (p) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')); } catch { return null; } };

export function main(argv = process.argv.slice(2)) {
  const tag = (argv.find((a) => a.startsWith('--tag=')) || '').slice(6);
  const godot = argv.includes('--godot');
  const problemen = checkRelease({
    tag,
    version: fs.existsSync(path.join(ROOT, 'godot/VERSION')) ? tekst('godot/VERSION').trim() : null,
    project: godot ? tekst('godot/src/Gde.Game/project.godot') : null,
    presets: godot ? tekst('godot/src/Gde.Game/export_presets.cfg') : null,
    desktop: lees('desktop/package.json'), desktopLock: lees('desktop/package-lock.json'),
    android: lees('android/package.json'), androidLock: lees('android/package-lock.json'),
    changelog: fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'),
  });
  const t = parseTag(tag);
  console.log(JSON.stringify({ tag, ...t, problemen }));
  for (const x of problemen) console.error('PROBLEEM: ' + x);
  return problemen.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
