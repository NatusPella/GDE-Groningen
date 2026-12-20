// Test voor de directe downloadknoppen op de keuzepagina (#1614): knop naar het bestand als het manifest een link heeft, anders naar de nieuwste uitgave.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { directeKnoppen, RELEASES_LATEST } from '../web/seo.mjs';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const pagina = fs.readFileSync(new URL('../web/start/index.html', import.meta.url), 'utf8');
const U = (f) => `https://github.com/NatusPella/GDE-Groningen/releases/download/v1.2.3/${f}`;
const href = (html, blok) => new RegExp(`<div class="dl-pf ${blok}">[^<]*<a class="dl-knop" href="([^"]*)"`).exec(html)[1];

const uit = directeKnoppen(pagina, JSON.stringify({ downloads: { windows: U('w.exe'), mac: U('m.dmg'), android: U('a.apk') } }));
ok(href(uit, 'pf-windows') === U('w.exe') && href(uit, 'pf-macos') === U('m.dmg') && href(uit, 'pf-android') === U('a.apk'), 'platforms met een link gaan direct naar het bestand');
ok(href(uit, 'pf-linux') === RELEASES_LATEST, 'een platform zonder link blijft naar de nieuwste uitgave wijzen');
ok(directeKnoppen(pagina, 'geen json') === pagina && directeKnoppen(pagina, '{}') === pagina, 'een kapot of leeg manifest laat de pagina ongemoeid');
const kwaad = directeKnoppen(pagina, JSON.stringify({ downloads: { windows: 'https://evil.example/w.exe', mac: U('x" onclick="y') } }));
ok(kwaad === pagina, 'links buiten de eigen releases of met aanhalingstekens worden genegeerd');
ok(fs.readFileSync(new URL('../web/build.mjs', import.meta.url), 'utf8').includes('directeKnoppen(start'), 'de build past ze toe');
const echt = directeKnoppen(pagina, fs.readFileSync(new URL('../update/latest.json', import.meta.url), 'utf8'));
// Direct de macOS-dmg of de Windows-bestanden: de macOS-bouw komt pas na de lokale release (release_builds), dus het manifest heeft soms nog geen mac-link.
const echtManifest = JSON.parse(fs.readFileSync(new URL('../update/latest.json', import.meta.url), 'utf8'));
const echtBlok = echtManifest.downloads.mac ? 'pf-macos' : 'pf-windows';
ok(href(echt, echtBlok).includes('/download/'), 'met het echte update/latest.json krijgt een platform met een link een directe link');
console.log(`downloadknoppen_test: ${n} controles in orde`);
