// The download page for GitHub Pages (web/start/downloads.html): links from update/latest.json and the switch that keeps it off.
//   node scripts/pages_downloadpagina_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { downloadKnoppen } from '../web/seo.mjs';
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
assert.match(read('web/build.mjs'), /kort === 'true' && !\/"tag":\\s\*"godot-v\//);
assert.match(read('.github/workflows/pages-deploy.yml'), /GDE_PAGES_DOWNLOADPAGINA: \$\{\{ vars\.GDE_PAGES_DOWNLOADPAGINA \}\}/);
console.log('pages_downloadpagina_test: ok');
