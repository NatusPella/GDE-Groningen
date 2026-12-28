// The download page for GitHub Pages (web/start/downloads.html): links from update/latest.json and the switch that keeps it off.
//   node scripts/pages_downloadpagina_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { downloadKnoppen, noemtGodotRelease } from '../web/seo.mjs';
import { bouwManifest } from './update_manifest.mjs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('web/start/downloads.html');
const assets = ['setup.exe', 'portable.exe'].map((n) => `GDE-Groningen-1.0.0-windows-${n}`);
assets.push('GDE-Groningen-1.0.0-windows.zip', 'GDE-Groningen-1.0.0-linux.tar.gz', 'GDE-Groningen-1.0.0-mac.tar.gz');
const manifest = bouwManifest({ tag: 'godot-v1.0.0', datum: '2027-01-01', assets });
const uit = downloadKnoppen(html, JSON.stringify(manifest));
const link = (dl, s = uit) => s.match(new RegExp(`data-dl="${dl}" href="([^"]*)"`))[1];

assert.match(link('windows-setup'), /-windows-setup\.exe$/);
assert.match(link('windows-zip'), /-windows\.zip$/);
assert.match(link('linux'), /-linux\.tar\.gz$/);
assert.match(link('macos'), /-mac\.tar\.gz$/);
assert.equal(link('android'), manifest.pagina);
assert.equal(link('pagina'), manifest.pagina);
assert.ok(!/portable/i.test(uit), 'no portable version on the download page');
// without an installer the main button goes to the release page, not to the zip
const zonder = bouwManifest({ tag: 'godot-v1.0.0', datum: '2027-01-01', assets: assets.slice(1) });
assert.equal(link('windows-setup', downloadKnoppen(html, JSON.stringify(zonder))), zonder.pagina);
assert.equal(downloadKnoppen(html, 'kapot'), html);

assert.match(html, /href="play\/">Speel de oude webversie</);
assert.ok(!/goatcounter|web\.js/.test(html), 'the download page does not count');
assert.match(read('web/build.mjs'), /kort === 'true' && !noemtGodotRelease\(manifest\)/);
for (const [tag, godot] of [
  ['v0.75.0', true],
  ['v1.0.0', true],
  ['godot-v0.74.1', true],
  ['v0.74.0', false],
])
  assert.equal(noemtGodotRelease(JSON.stringify({ tag })), godot, tag);
assert.equal(noemtGodotRelease('kapot'), false);
// the release line itself: installer, zip, data zips and Android as godot-release.yml names them
const echt = [
  'windows-setup.exe',
  'windows.zip',
  'data-1.zip',
  'data-2.zip',
  'mac.tar.gz',
  'linux.tar.gz',
  'android.apk',
  'android-audio.zip',
  'server-windows.zip',
].map((n) => `GDE-Groningen-0.75.0-${n}`);
const rel = bouwManifest({ tag: 'v0.75.0', datum: '2027-01-01', assets: echt });
const pag = downloadKnoppen(html, JSON.stringify(rel));
assert.match(link('windows-setup', pag), /v0\.75\.0\/GDE-Groningen-0\.75\.0-windows-setup\.exe$/);
assert.match(link('windows-zip', pag), /-0\.75\.0-windows\.zip$/);
assert.match(link('android', pag), /-android\.apk$/);
assert.equal(link('linux', pag), rel.pagina);
assert.match(
  read('.github/workflows/pages-deploy.yml'),
  /GDE_PAGES_DOWNLOADPAGINA: \$\{\{ vars\.GDE_PAGES_DOWNLOADPAGINA \}\}/,
);
console.log('pages_downloadpagina_test: ok');
