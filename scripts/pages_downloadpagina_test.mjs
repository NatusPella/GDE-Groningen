// The download page for GitHub Pages (web/start/downloads.html): links from update/latest.json and the switch that keeps it off.
//   node scripts/pages_downloadpagina_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { downloadKnoppen, noemtGodotRelease } from '../web/seo.mjs';
import { bouwManifest } from './update_manifest.mjs';
import { downloadPage } from '../web/download_page.mjs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('web/start/downloads.html');
const assets = ['setup.exe', 'portable.exe'].map((n) => `GDE-Groningen-1.0.0-windows-${n}`);
assets.push('GDE-Groningen-1.0.0-windows.zip', 'GDE-Groningen-1.0.0-linux.tar.gz', 'GDE-Groningen-1.0.0-mac.tar.gz');
const manifest = bouwManifest({ tag: 'godot-v1.0.0', datum: '2027-01-01', assets });
const uit = downloadKnoppen(html, JSON.stringify(manifest));
const link = (dl, s = uit) => s.match(new RegExp(`data-dl="${dl}" href="([^"]*)"`))[1];

assert.match(link('windows'), /-windows-setup\.exe$/);
assert.match(link('windows-zip'), /-windows\.zip$/);
assert.match(link('linux'), /-linux\.tar\.gz$/);
assert.match(link('macos'), /-mac\.tar\.gz$/);
assert.equal(link('android'), manifest.pagina); // no APK in this release
assert.equal(link('pagina'), manifest.pagina);
assert.ok(!/portable/i.test(uit), 'no portable version on the download page');
// without an installer the main button goes to the release page, not to the zip
const zonder = bouwManifest({ tag: 'godot-v1.0.0', datum: '2027-01-01', assets: assets.slice(1) });
assert.equal(link('windows', downloadKnoppen(html, JSON.stringify(zonder))), zonder.pagina);
assert.equal(downloadKnoppen(html, 'kapot'), html);

assert.match(html, /href="play\/">Speel de oude webversie</);
assert.ok(!/goatcounter|web\.js/.test(html), 'the download page does not count');
// the web build of the old version lives in its tag once the JavaScript game left the tree
if (fs.existsSync(new URL('../web/build.mjs', import.meta.url))) assert.match(read('web/build.mjs'), /kort === 'true' && !noemtGodotRelease\(manifest\)/);
for (const [tag, godot] of [
  ['v0.75.0', true],
  ['v1.0.0', true],
  ['godot-v0.74.1', true],
  ['v0.74.0', false],
])
  assert.equal(noemtGodotRelease(JSON.stringify({ tag })), godot, tag);
assert.equal(noemtGodotRelease('kapot'), false);
// the release line before ADR 0127, which stays downloadable: game installer, zip, data zips and Android as godot-release.yml names them
const echt = [
  'windows-setup.exe',
  'windows.zip',
  'data-1.zip',
  'data-2.zip',
  'mac.tar.gz',
  'linux.tar.gz',
  'x86_64.AppImage',
  'android.apk',
  'android-audio.zip',
  'server-windows.zip',
].map((n) => `GDE-Groningen-0.75.0-${n}`);
for (const n of ['windows.zip', 'mac.tar.gz', 'linux.tar.gz']) echt.push(`GDE-Groningen-Launcher-0.75.0-${n}`);
const rel = bouwManifest({ tag: 'v0.75.0', datum: '2027-01-01', assets: echt });
const pag = downloadKnoppen(html, JSON.stringify(rel));
assert.match(link('windows', pag), /v0\.75\.0\/GDE-Groningen-0\.75\.0-windows-setup\.exe$/);
// neither is enough on its own with separate data zips: the release page
assert.equal(link('windows-zip', pag), rel.pagina);
assert.match(link('android', pag), /-0\.75\.0-android\.apk$/);
assert.equal(link('linux', pag), rel.pagina);
assert.match(link('launcher-windows-zip', pag), /-Launcher-0\.75\.0-windows\.zip$/);
assert.match(link('launcher-macos', pag), /-Launcher-0\.75\.0-mac\.tar\.gz$/);
assert.match(link('launcher-linux', pag), /-Launcher-0\.75\.0-linux\.tar\.gz$/);
// its committed manifest has the zip of the launcher under launcher.windows: the button keeps to the game installer
const oud = { ...rel, launcher: { windows: rel.launcher['windows-zip'] } };
assert.match(link('windows', downloadKnoppen(html, JSON.stringify(oud))), /0\.75\.0-windows-setup\.exe$/);
assert.equal(link('launcher-windows-zip', downloadKnoppen(html, JSON.stringify(oud))), oud.launcher.windows);
// since ADR 0127: the installer of the launcher first, the APK for Android, no game installer
const nieuw = bouwManifest({
  tag: 'v0.76.0',
  datum: '2027-01-01',
  assets: echt
    .filter((n) => !n.endsWith('-windows-setup.exe'))
    .concat('GDE-Groningen-Launcher-0.75.0-windows-setup.exe'),
});
const nu = downloadKnoppen(html, JSON.stringify(nieuw));
assert.match(link('windows', nu), /-Launcher-0\.75\.0-windows-setup\.exe$/);
assert.match(link('android', nu), /-android\.apk$/);
assert.equal(nieuw.downloads.windows, nieuw.launcher.windows);
assert.ok(html.indexOf('data-dl="launcher-linux"') < html.indexOf('Losse bestanden'));
assert.ok(html.indexOf('data-dl="windows-zip"') > html.indexOf('Losse bestanden'));
// a release without a launcher: the release page
assert.equal(link('launcher-linux'), manifest.pagina);
assert.match(
  read('.github/workflows/pages-deploy.yml'),
  /GDE_PAGES_DOWNLOADPAGINA: \$\{\{ vars\.GDE_PAGES_DOWNLOADPAGINA \}\}/,
);
// the overlay used by pages-deploy.yml on a site built from an older ref
const over = downloadPage(html, JSON.stringify(rel));
assert.ok(over.includes('rel="canonical"') && !over.includes('<!--GDE_SEO-->'));
assert.match(link('windows', over), /-0\.75\.0-windows-setup\.exe$/);
assert.throws(() => downloadPage(html, JSON.stringify({ tag: 'v0.74.0' })), /Godot release/);
assert.ok(downloadPage(html, '{}', { proef: true }).includes('data-dl="windows"'));
// ADR 0134: the disk images. The launcher's is the download of a Mac; the game's is among the loose files
const beeld = bouwManifest({
  tag: 'v0.81.0',
  datum: '2027-01-01',
  assets: echt.concat('GDE-Groningen-0.75.0-mac.dmg', 'GDE-Groningen-Launcher-0.75.0-mac.dmg'),
});
assert.match(beeld.downloads.mac, /-Launcher-0\.75\.0-mac\.dmg$/);
assert.equal(beeld.launcher.mac, beeld.downloads.mac);
const mac = downloadKnoppen(html, JSON.stringify(beeld));
assert.match(link('launcher-macos', mac), /-Launcher-0\.75\.0-mac\.dmg$/);
assert.match(link('macos', mac), /\/GDE-Groningen-0\.75\.0-mac\.dmg$/);
// without the game's image the loose button does not offer the launcher
const { dmg, ...zonderSpel } = beeld;
assert.equal(link('macos', downloadKnoppen(html, JSON.stringify(zonderSpel))), beeld.pagina);
// the button for Android is the launcher, the game's APK is among the loose files
const telefoon = bouwManifest({ tag: 'v0.81.0', datum: '2027-01-01', assets: echt.concat('GDE-Groningen-Launcher-1.2.0-android.apk') });
const tel = downloadKnoppen(html, JSON.stringify(telefoon));
assert.match(link('android', tel), /-Launcher-1\.2\.0-android\.apk$/);
assert.match(link('android-spel', tel), /\/GDE-Groningen-0\.75\.0-android\.apk$/);
console.log('pages_downloadpagina_test: ok');
