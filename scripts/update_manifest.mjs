// Schrijft update/latest.json: het bestand waaruit het spel leest dat er een nieuwe versie is (ADR 0058, Gde.Net/Release/ReleaseNotice.cs).
// Het komt uit wat er echt aan bijlagen op de GitHub-release staat, zodat een link nooit naar een bestand wijst dat er niet is.
// Een bijlage die later bijkomt (macOS, Linux, Android uit de Actions) komt erbij als dit script opnieuw draait (release_builds.mjs doet dat).
//
//   node scripts/update_manifest.mjs v0.69.0            schrijft update/latest.json (alleen als deze tag nieuwer of gelijk is aan wat erin staat)
//   node scripts/update_manifest.mjs v0.69.0 --droog    toont alleen wat erin zou komen
//   node scripts/update_manifest.mjs v0.69.0 --push     schrijft, commit en pusht naar main als er iets verandert
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseVersie, isNieuwer, RELEASE_PREFIX } from './lib/releaseversion.mjs';
import { viaPr } from './release/via_pr.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BESTAND = path.join(ROOT, 'update', 'latest.json');
const REPO = 'NatusPella/GDE-Groningen';

// naam van de bijlage -> platform; alleen de bestanden die een speler downloadt.
// Windows (ADR 0061 en 0127): 'windows' is de installer, want oude versies kennen alleen die sleutel. Sinds 0127 is dat de
// installer van de launcher; bij een oudere release die van het spel. De zip en de portable hebben een eigen sleutel.
export function platformVanBijlage(naam) {
  if (/-Launcher-/.test(naam)) return /-windows-setup\.exe$/.test(naam) ? 'windows' : null; // ADR 0127: alleen zijn installer
  if (/-windows-setup\.exe$/.test(naam)) return 'windows';
  if (/-windows\.zip$/.test(naam) && !/-server-windows\.zip$/.test(naam)) return 'windows-zip'; // #1614: dedicated server zip is geen spelerdownload
  if (/-windows-portable\.exe$/.test(naam)) return 'windows-portable';
  if (/-mac\.dmg$/.test(naam)) return 'mac';
  if (/-(?:x86_64|linux)\.AppImage$/.test(naam)) return 'linux'; // -x86_64 sinds 0.70 (AppImage-catalogus), -linux daarvoor
  if (/-mac\.tar\.gz$/.test(naam)) return 'mac'; // Godot-port (godot-release.yml)
  if (/-android(-debug)?\.apk$/.test(naam)) return 'android';
  return null;
}

// vX.Y.Z, of godot-vX.Y.Z van de Godot-port
const versieVanTag = (tag) => parseVersie(String(tag).replace(/^godot-/, ''));

// Puur: de inhoud van het bestand uit tag, datum en bijlagen.
export function bouwManifest({ tag, datum, assets = [], pre = true }) {
  const v = versieVanTag(tag);
  if (!v) throw new Error(`geen versie in tag ${tag}`);
  const versie = v.join('.');
  const downloads = {};
  // the installer of the launcher goes before the game installer of an older release
  for (const a of [...assets].sort((x, y) => Number(/-Launcher-/.test(y)) - Number(/-Launcher-/.test(x)))) {
    const p = platformVanBijlage(a);
    if (p && !downloads[p]) downloads[p] = `${RELEASE_PREFIX}download/${tag}/${encodeURIComponent(a)}`;
  }
  // with the data in separate zips (Godot), the archive for macOS or Linux alone is not the game: then the release page
  if (assets.some((a) => /-data-\d+\.zip$/.test(a))) {
    // the same for the AppImage and the macOS archive
    delete downloads.mac;
    delete downloads.linux;
    // the zip alone has no world, and the APK cannot replace a 0.74 app (other signing key): the release page says
    // to export the saves first. Set explicitly, or an old zip install would fall back to the installer.
    for (const p of ['windows-zip', 'android']) if (downloads[p]) downloads[p] = `${RELEASE_PREFIX}tag/${tag}`;
  }
  // zonder AppImage wijst Linux naar de tar.gz
  const tar = assets.find((a) => /-linux\.tar\.gz$/.test(a) && !/-Launcher-/.test(a));
  if (!downloads.linux && tar && !assets.some((a) => /-data-\d+\.zip$/.test(a))) downloads.linux = `${RELEASE_PREFIX}download/${tag}/${encodeURIComponent(tar)}`;
  // een release zonder installer (zoals tot en met 0.69): 'windows' wijst dan naar de zip of de portable, zodat oude versies een link houden
  if (!downloads.windows && (downloads['windows-zip'] || downloads['windows-portable'])) downloads.windows = downloads['windows-zip'] || downloads['windows-portable'];
  // the disk image of the game (ADR 0133), for the loose files of the download page
  const dmg = assets.find((n) => /-mac\.dmg$/.test(n) && !/-Launcher-/.test(n));
  // the launcher (ADR 0115) is not the game: its own field, only for the download page (the games ignore it)
  const launcher = {};
  for (const [platform, end] of [['windows', '-windows-setup.exe'], ['windows-zip', '-windows.zip'], ['mac', '-mac.dmg'], ['mac', '-mac.tar.gz'], ['linux', '-linux.tar.gz'], ['android', '-android.apk']]) {
    const a = assets.find((n) => /-Launcher-/.test(n) && n.endsWith(end));
    if (a && !launcher[platform]) launcher[platform] = `${RELEASE_PREFIX}download/${tag}/${encodeURIComponent(a)}`;
  }
  // on a Mac the disk image of the launcher is the download, like its installer on Windows (ADR 0133)
  if (/-mac\.dmg$/.test(launcher.mac)) downloads.mac = launcher.mac;
  // the APK for the download page; downloads.android stays the release page (export the saves of 0.74 first)
  const apk = assets.find((n) => /-android\.apk$/.test(n) && !/-Launcher-/.test(n));
  return { schema: 1, versie, tag, datum, voorlopig: !!pre, pagina: `${RELEASE_PREFIX}tag/${tag}`, downloads, ...(Object.keys(launcher).length ? { launcher } : {}), ...(apk ? { apk: `${RELEASE_PREFIX}download/${tag}/${encodeURIComponent(apk)}` } : {}), ...(dmg ? { dmg: `${RELEASE_PREFIX}download/${tag}/${encodeURIComponent(dmg)}` } : {}) };
}

export function main(argv = process.argv.slice(2)) {
  const tag = argv.find((a) => !a.startsWith('--'));
  if (!tag || !versieVanTag(tag)) { console.error('Gebruik: node scripts/update_manifest.mjs v0.69.0 [--droog] [--push]'); return 2; }
  const gh = process.env.GH_BIN || 'gh';
  const info = JSON.parse(execFileSync(gh, ['release', 'view', tag, '--repo', REPO, '--json', 'assets,isPrerelease,publishedAt'], { encoding: 'utf8' }));
  const nieuw = bouwManifest({ tag, datum: String(info.publishedAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10), assets: (info.assets || []).map((a) => a.name), pre: info.isPrerelease });
  let oud = null;
  try { oud = JSON.parse(fs.readFileSync(BESTAND, 'utf8')); } catch { /* nog geen bestand */ }
  if (oud && isNieuwer(oud.versie, nieuw.versie)) { console.log(`update/latest.json staat al op ${oud.versie}, nieuwer dan ${nieuw.versie}: niets gedaan.`); return 0; }
  const tekst = JSON.stringify(nieuw, null, 2) + '\n';
  if (argv.includes('--droog')) { process.stdout.write(tekst); return 0; }
  if (oud && JSON.stringify(oud) === JSON.stringify(nieuw)) { console.log('update/latest.json is al goed.'); return 0; }
  fs.mkdirSync(path.dirname(BESTAND), { recursive: true });
  fs.writeFileSync(BESTAND, tekst);
  console.log(`update/latest.json: ${nieuw.versie}, ${Object.keys(nieuw.downloads).join(', ') || 'alleen de releasepagina'}`);
  if (argv.includes('--push')) {
    execFileSync('git', ['add', 'update/latest.json'], { cwd: ROOT, stdio: 'inherit' });
    execFileSync('git', ['commit', '-q', '-m', `Updatebestand voor ${tag}`, '--', 'update/latest.json'], { cwd: ROOT, stdio: 'inherit' });
    viaPr(`updatebestand-${tag}`, `Updatebestand voor ${tag}`);
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = main();
