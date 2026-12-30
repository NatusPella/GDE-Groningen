// Test voor de directe downloadknoppen op de keuzepagina (#1614): knop naar het bestand als het manifest een link heeft, anders naar m.pagina of RELEASES_ALL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { directeKnoppen, RELEASES_ALL, RELEASES_LATEST } from '../web/seo.mjs';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const pagina = fs.readFileSync(new URL('../web/start/index.html', import.meta.url), 'utf8');
const U = (f) => `https://github.com/NatusPella/GDE-Groningen/releases/download/v1.2.3/${f}`;
const TAG = 'https://github.com/NatusPella/GDE-Groningen/releases/tag/v1.2.3';
const href = (html, blok) => new RegExp(`<div class="dl-pf ${blok}">[^<]*<a class="dl-knop" href="([^"]*)"`).exec(html)[1];
const winTekst = (html) => /<div class="dl-pf pf-windows">[\s\S]*?<p>([\s\S]*?)<\/p>/.exec(html)[1];

const uit = directeKnoppen(pagina, JSON.stringify({ downloads: { windows: U('w-windows-setup.exe'), mac: U('m.dmg'), android: U('a.apk') } }));
ok(href(uit, 'pf-windows') === U('w-windows-setup.exe') && href(uit, 'pf-macos') === U('m.dmg') && href(uit, 'pf-android') === U('a.apk'), 'platforms met een link gaan direct naar het bestand');
ok(href(uit, 'pf-linux') === RELEASES_ALL, 'een platform zonder link en zonder m.pagina blijft op RELEASES_ALL staan');

const metPagina = directeKnoppen(pagina, JSON.stringify({ pagina: TAG, downloads: { windows: U('GDE-Groningen-1.2.3-windows-portable.exe') } }));
ok(href(metPagina, 'pf-windows') === U('GDE-Groningen-1.2.3-windows-portable.exe'), 'Windows krijgt de directe link uit het manifest');
ok(href(metPagina, 'pf-macos') === TAG && href(metPagina, 'pf-linux') === TAG && href(metPagina, 'pf-android') === TAG, 'ontbrekende platforms vallen terug op de releasepagina (m.pagina)');
ok(winTekst(metPagina).includes('windows-portable.exe') && !winTekst(metPagina).includes('windows-setup.exe'), 'Windows-tekst past zich aan als de portable-versie wordt gelinkt');

const metZip = directeKnoppen(pagina, JSON.stringify({ pagina: TAG, downloads: { windows: U('GDE-Groningen-1.2.3-windows.zip') } }));
ok(winTekst(metZip).includes('windows.zip') && winTekst(metZip).includes('GDE Groningen.exe') && !winTekst(metZip).includes('windows-setup.exe'), 'Windows-tekst past zich aan als de zip-versie wordt gelinkt');

ok(winTekst(uit).includes('windows-setup.exe') && winTekst(uit).includes('windows.zip'), 'Windows-tekst noemt de installer en zip bij windows-setup.exe');

ok(directeKnoppen(pagina, 'geen json') === pagina && directeKnoppen(pagina, '{}') === pagina, 'een kapot of leeg manifest laat de pagina ongemoeid');
const kwaad = directeKnoppen(pagina, JSON.stringify({ pagina: 'https://evil.example/tag/v1', downloads: { windows: 'https://evil.example/w.exe', mac: U('x" onclick="y'), linux: RELEASES_LATEST } }));
ok(kwaad === pagina, 'links buiten de eigen releases, met aanhalingstekens of /releases/latest worden genegeerd');
ok(/downloadKnoppen : directeKnoppen\)\(start, manifest\)/.test(fs.readFileSync(new URL('../web/build.mjs', import.meta.url), 'utf8')), 'de build past ze toe');

const echt = directeKnoppen(pagina, fs.readFileSync(new URL('../update/latest.json', import.meta.url), 'utf8'));
const echteLinks = JSON.parse(fs.readFileSync(new URL('../update/latest.json', import.meta.url), 'utf8')).downloads || {};
for (const [blok, sleutel] of [['pf-windows', 'windows'], ['pf-macos', 'mac'], ['pf-linux', 'linux'], ['pf-android', 'android']]) {
  // a platform whose game needs the separate data files points at the release page (/tag/), by design of update_manifest.mjs
  if (echteLinks[sleutel]) ok(href(echt, blok) === echteLinks[sleutel], `met het echte update/latest.json wijst ${blok} naar de link uit het manifest`);
}
ok(!echt.includes(RELEASES_LATEST), 'de gebouwde keuzepagina bevat geen /releases/latest');
console.log(`downloadknoppen_test: ${n} controles in orde`);
