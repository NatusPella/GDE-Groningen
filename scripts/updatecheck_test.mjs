// Test voor de nieuwe-versie-melding (ADR 0058): versies vergelijken, het bestand nakijken (alleen links naar de eigen releases), de opvraag met een nep-fetch
// (fout, te groot, time-out, ongeldig), de uitzetter, de melding een keer per versie, het manifest uit de bijlagen en de bedrading. Geen netwerk.
// Gebruik: node scripts/updatecheck_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  UPDATE_URL, UPDATE_MAX_BYTES, parseVersie, isNieuwer, leesManifest, bepaalUpdate, haalManifest, magControleren, kiesFetch, platformVan,
  _zetStand, updateStand, updateMelding, updateHtml, openUpdate, startUpdateControle, veiligeLink, updateInstelling,
} from '../game/js/updatecheck.js';
import { SETTINGS_VERSION } from '../game/js/savemigrate.js';
import { bouwManifest, platformVanBijlage } from './update_manifest.mjs';

const rd = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
let n = 0;
const ok = (naam, f) => { f(); n++; };
const goed = JSON.stringify({ schema: 1, versie: '0.69.0', datum: '2026-12-01', pagina: 'https://github.com/NatusPella/GDE-Groningen/releases/tag/v0.69.0',
  downloads: { windows: 'https://github.com/NatusPella/GDE-Groningen/releases/download/v0.69.0/GDE-Groningen-0.69.0-windows-portable.exe', mac: 'https://evil.example/x.dmg' } });

ok('versies', () => {
  assert.deepEqual(parseVersie('v0.69.0'), [0, 69, 0]);
  assert.deepEqual(parseVersie('0.69.0-beta.1'), [0, 69, 0]);
  for (const s of ['dev', '', null, undefined, '1.2', '1.2.3.4', 'x.y.z']) assert.equal(parseVersie(s), null, String(s));
  assert.ok(isNieuwer('0.69.0', '0.68.0') && isNieuwer('0.68.1', '0.68.0') && isNieuwer('1.0.0', '0.99.99'));
  assert.ok(!isNieuwer('0.68.0', '0.68.0') && !isNieuwer('0.67.9', '0.68.0') && !isNieuwer('0.69.0', 'dev') && !isNieuwer('kapot', '0.1.0'));
  assert.ok(isNieuwer('0.100.0', '0.99.0'), 'numeriek, niet als tekst');
});

ok('manifest: alleen eigen links', () => {
  const r = leesManifest(goed);
  assert.ok(r.ok);
  assert.equal(r.manifest.versie, '0.69.0');
  assert.ok(r.manifest.downloads.windows && !r.manifest.downloads.mac, 'een link naar een andere site valt weg');
  for (const slecht of ['{', '[]', 'null', JSON.stringify({ schema: 2, versie: '1.0.0', pagina: 'https://github.com/NatusPella/GDE-Groningen/releases/tag/v1.0.0' }),
    JSON.stringify({ schema: 1, versie: 'dev', pagina: 'https://github.com/NatusPella/GDE-Groningen/releases/tag/v1' }),
    JSON.stringify({ schema: 1, versie: '1.0.0', pagina: 'https://evil.example/releases/' }),
    JSON.stringify({ schema: 1, versie: '1.0.0', pagina: 'javascript:alert(1)' })]) assert.equal(leesManifest(slecht).ok, false, slecht);
  assert.ok(!veiligeLink('https://github.com/NatusPella/GDE-Groningen/releases/x" onclick="y'));
});

ok('bepaalUpdate en platform', () => {
  const m = leesManifest(goed).manifest;
  assert.equal(bepaalUpdate({ huidig: '0.69.0', manifest: m }), null);
  assert.equal(bepaalUpdate({ huidig: '0.70.0', manifest: m }), null);
  assert.equal(bepaalUpdate({ huidig: 'dev', manifest: m }), null);
  const w = bepaalUpdate({ huidig: '0.68.0', manifest: m, platform: 'windows' });
  assert.ok(/windows-portable\.exe$/.test(w.link) && /0\.69\.0/.test(w.tekst));
  assert.equal(bepaalUpdate({ huidig: '0.68.0', manifest: m, platform: 'mac' }).link, m.pagina, 'zonder eigen bestand: de releasepagina');
  assert.equal(platformVan({ navigator: { userAgent: 'x Windows NT', platform: 'Win32' } }), 'windows');
  assert.equal(platformVan({ navigator: { userAgent: 'Mozilla Android', platform: 'Linux armv8' } }), 'android');
  assert.equal(platformVan({ navigator: { userAgent: 'Mac', platform: 'MacIntel' } }), 'mac');
  assert.equal(platformVan(null), null);
});

ok('uitzetter en omgevingen', () => {
  assert.ok(magControleren({}));
  assert.ok(!magControleren({ instelling: false }) && !magControleren({ dev: true }) && !magControleren({ trailer: true }) && !magControleren({ web: true }));
  assert.ok(/^  updateControle: true,/m.test(rd('../game/js/settings.js')), 'standaard aan');
});

const res = (tekst, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => tekst });
ok('opvraag', () => {});
{
  let gezien = null;
  const f = async (url, o) => { gezien = { url, o }; return res(goed); };
  const r = await haalManifest({ fetchFn: f });
  assert.ok(r.ok && gezien.url === UPDATE_URL);
  assert.equal(gezien.o.method, 'GET'); assert.equal(gezien.o.credentials, 'omit'); assert.equal(gezien.o.referrerPolicy, 'no-referrer');
  assert.ok(!('body' in gezien.o) && !gezien.o.headers, 'niets van de speler mee');
  assert.equal((await haalManifest({ fetchFn: async () => res('', 404) })).reden, 'status');
  assert.equal((await haalManifest({ fetchFn: async () => res('x'.repeat(UPDATE_MAX_BYTES + 1)) })).reden, 'te-groot');
  assert.equal((await haalManifest({ fetchFn: async () => res('geen json') })).reden, 'ongeldig');
  assert.equal((await haalManifest({ fetchFn: async () => { throw new Error('weg'); } })).reden, 'netwerk');
  assert.equal((await haalManifest({})).reden, 'netwerk');
  assert.equal((await haalManifest({ fetchFn: () => new Promise(() => {}), timeout: 20 })).reden, 'time-out');
  n++;
}

ok('start, melding een keer, knop', () => {});
{
  _zetStand(null);
  const huidig = '0.68.0';
  assert.equal(await startUpdateControle({ huidig, instelling: false, fetchFn: async () => res(goed) }), null, 'uit = geen opvraag');
  let aantal = 0;
  assert.equal(await startUpdateControle({ huidig, web: true, fetchFn: async () => { aantal++; return res(goed); } }), null);
  assert.equal(aantal, 0, 'web vraagt niets op');
  assert.equal(await startUpdateControle({ huidig: 'dev', fetchFn: async () => { aantal++; return res(goed); } }), null);
  assert.equal(aantal, 0, 'ontwikkelbouw vraagt niets op');
  assert.equal(await startUpdateControle({ huidig, fetchFn: async () => res('kapot') }), null);
  assert.equal(updateStand(), null);
  assert.equal(updateHtml(), '', 'geen stand = geen knop');
  _zetStand(null);
  const s = await startUpdateControle({ huidig, platform: 'windows', fetchFn: async () => res(goed) });
  assert.equal(s.versie, '0.69.0');
  const gez = new Set();
  const opt = { gezien: (id) => gez.has(id), zetGezien: (id) => gez.add(id) };
  assert.match(updateMelding(opt), /0\.69\.0/);
  assert.equal(updateMelding(opt), null, 'één keer per versie');
  assert.match(updateHtml(), /data-action="update"/);
  const geopend = [];
  assert.ok(openUpdate({ win: { open: (...a) => geopend.push(a) } }));
  assert.match(geopend[0][0], /^https:\/\/github\.com\/NatusPella\/GDE-Groningen\/releases\//);
  assert.equal(geopend[0][2], 'noopener,noreferrer');
  assert.ok(!openUpdate({ win: { open: () => {} }, film: true }), 'niet tijdens een film');
  _zetStand(null);
  n++;
}

// Besluit eigenaar 11-12 (constitution 4): uit = geen enkele opvraag, op geen enkele weg. Telt elke aanroep van de nep-fetch.
ok('uitzetter: uit haalt echt niets op', () => {});
{
  _zetStand(null);
  let aantal = 0;
  const tel = async () => { aantal++; return res(goed); };
  const omg = { fetch: tel, gdeDesktop: { updateControle: async () => { aantal++; return { ok: true, status: 200, tekst: goed }; } } };
  // de start met de instelling uit: niet via een meegegeven fetch, niet via de brug van het main-proces en niet via window.fetch
  assert.equal(await startUpdateControle({ huidig: '0.68.0', instelling: false, fetchFn: tel }), null);
  assert.equal(await startUpdateControle({ huidig: '0.68.0', instelling: false, omgeving: omg }), null);
  assert.equal(await startUpdateControle({ huidig: '0.68.0', instelling: false, omgeving: { fetch: tel } }), null);
  assert.equal(aantal, 0, 'uit: nul opvragen');
  // uitzetten tijdens het spelen: geen opvraag, en de stand van een eerdere opvraag verdwijnt (geen menu-rij, geen knop, geen melding)
  assert.equal(updateInstelling(false, { huidig: '0.68.0', fetchFn: tel }), null);
  assert.equal(aantal, 0);
  const s = await startUpdateControle({ huidig: '0.68.0', fetchFn: tel });
  assert.ok(s && aantal === 1, 'aan: precies één opvraag');
  assert.equal(await startUpdateControle({ huidig: '0.68.0', fetchFn: tel }), s, 'nooit een tweede opvraag in dezelfde sessie');
  assert.equal(aantal, 1);
  updateInstelling(false);
  assert.equal(updateStand(), null, 'uit wist de stand');
  assert.equal(updateHtml(), '');
  assert.equal(updateMelding({ gezien: () => false, zetGezien: () => {} }), null, 'geen melding meer');
  assert.equal(await updateInstelling(true, { huidig: '0.68.0', fetchFn: tel }), null, 'weer aan: de opvraag was er al, geen tweede');
  assert.equal(aantal, 1);
  // weer aan na een start met de instelling uit: de ene opvraag alsnog; vóór de start (opties null) niets (main.js leest hem dan zelf)
  _zetStand(null);
  assert.equal(await startUpdateControle({ huidig: '0.68.0', instelling: false, fetchFn: tel }), null);
  assert.equal(updateInstelling(true, null), null);
  assert.equal(aantal, 1);
  assert.ok(await updateInstelling(true, { huidig: '0.68.0', platform: 'windows', fetchFn: tel }));
  assert.equal(aantal, 2);
  // weer aan in de web- of ontwikkelbouw blijft zonder opvraag
  _zetStand(null);
  assert.equal(await updateInstelling(true, { huidig: '0.68.0', web: true, fetchFn: tel }), null);
  assert.equal(await updateInstelling(true, { huidig: 'dev', fetchFn: tel }), null);
  assert.equal(aantal, 2);
  _zetStand(null);
  n++;
}

// gde-settings: de sleutel komt uit het bestand van de speler; een oud bestand zonder de sleutel (of van een oudere versie, door de migraties)
// valt op aan terug, een gekozen uit blijft uit, een kapotte waarde wordt de standaard. Eigen opslag: schrijft nooit naar echte opslag.
ok('instelling in gde-settings met migratie', () => {});
{
  const KEY = 'gde-settings';
  const opslag = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: {
    getItem: (k) => (k === KEY && opslag.has(k) ? opslag.get(k) : null),
    setItem: (k, v) => { if (k !== KEY) throw new Error(`test schreef naar ${k}`); opslag.set(k, String(v)); },
    removeItem: (k) => opslag.delete(k),
  } });
  const laad = async (o) => { opslag.clear(); if (o) opslag.set(KEY, JSON.stringify(o)); return (await import(`../game/js/settings.js?update=${Math.random()}`)).getSettings(); };
  try {
    assert.equal((await laad(null)).updateControle, true, 'nieuw: aan');
    assert.equal((await laad({ v: SETTINGS_VERSION, masterVolume: 0.4 })).updateControle, true, 'bestand zonder de sleutel: aan');
    const st = await laad({ v: SETTINGS_VERSION, updateControle: false, masterVolume: 0.4 });
    assert.equal(st.updateControle, false, 'uit blijft uit');
    assert.equal(st.masterVolume, 0.4, 'de rest blijft staan');
    assert.equal((await laad({ v: 1, updateControle: false })).updateControle, false, 'uit overleeft de migraties van een oud bestand');
    assert.equal(JSON.parse(opslag.get(KEY)).updateControle, false, 'en wordt zo teruggeschreven');
    assert.equal((await laad({ v: SETTINGS_VERSION, updateControle: 'nee' })).updateControle, true, 'een kapotte waarde wordt de standaard');
    const S = await import(`../game/js/settings.js?update=${Math.random()}`);
    S.setSetting('updateControle', false); S.flushSettings();
    assert.equal(JSON.parse(opslag.get(KEY)).updateControle, false, 'uitzetten wordt bewaard');
  } finally {
    delete globalThis.localStorage; // de rest van de test gebruikt geen opslag
  }
  n++;
}

ok('brug van het main-proces', () => {});
{
  const omg = { gdeDesktop: { updateControle: async () => ({ ok: true, status: 200, tekst: goed }) } };
  assert.ok((await haalManifest({ fetchFn: kiesFetch(omg) })).ok);
  const stuk = { gdeDesktop: { updateControle: async () => ({ ok: false, status: 0, tekst: '' }) } };
  assert.equal((await haalManifest({ fetchFn: kiesFetch(stuk) })).reden, 'status');
  assert.equal(kiesFetch({}), null);
  n++;
}

ok('manifest uit bijlagen', () => {
  const m = bouwManifest({ tag: 'v0.69.0', datum: '2026-12-01', assets: ['GDE-Groningen-0.69.0-windows-portable.exe', 'gde-world.tgz', 'SHA256SUMS.txt', 'GDE-Groningen-0.69.0-android-debug.apk'] });
  assert.deepEqual(Object.keys(m.downloads).sort(), ['android', 'windows', 'windows-portable']);
  assert.equal(m.downloads.windows, m.downloads['windows-portable'], 'zonder installer houdt een oude versie een link (de portable)');
  const metServer = bouwManifest({ tag: 'v0.71.2', datum: '2026-12-21', assets: ['GDE-Groningen-0.71.2-server-windows.zip', 'GDE-Groningen-0.71.2-windows-portable.exe'] });
  assert.equal(metServer.downloads['windows-zip'], undefined, 'server-windows.zip is geen spelerdownload (#1614)');
  assert.equal(metServer.downloads.windows, metServer.downloads['windows-portable'], 'standaard windows-link wijst naar de portable exe, niet naar de server-zip');
  assert.equal(leesManifest(JSON.stringify(m)).ok, true, 'het spel leest wat het script schrijft');
  assert.equal(platformVanBijlage('gde-world.tgz'), null);
  assert.throws(() => bouwManifest({ tag: 'latest', datum: 'x' }));
});

ok('Windows: installer, zip en portable (ADR 0061)', () => {
  const V = '0.70.0';
  const m = bouwManifest({ tag: 'v' + V, datum: '2026-12-09', assets: [`GDE-Groningen-${V}-windows-portable.exe`, `GDE-Groningen-${V}-windows.zip`, `GDE-Groningen-${V}-windows-setup.exe`, `GDE-Groningen-${V}-windows-arm64-portable.exe`, 'gde-world.tgz'] });
  assert.match(m.downloads.windows, /-windows-setup\.exe$/, 'oude versies (alleen de sleutel windows) krijgen de installer');
  assert.match(m.downloads['windows-zip'], /-windows\.zip$/);
  assert.match(m.downloads['windows-portable'], /-windows-portable\.exe$/, 'de ARM-portable telt niet als de gewone');
  const zipOnly = bouwManifest({ tag: 'v' + V, datum: '2026-12-09', assets: [`GDE-Groningen-${V}-windows.zip`, `GDE-Groningen-${V}-windows-portable.exe`] });
  assert.match(zipOnly.downloads.windows, /-windows\.zip$/, 'zonder installer: de zip voor de oude versies');
  const gelezen = leesManifest(JSON.stringify(m)).manifest;
  assert.deepEqual(Object.keys(gelezen.downloads).sort(), ['windows', 'windows-portable', 'windows-zip'], 'het spel leest alle drie');
  // de melding wijst naar hetzelfde soort bestand als wat de speler draait
  assert.match(bepaalUpdate({ huidig: '0.69.0', manifest: gelezen, platform: 'windows' }).link, /-windows-setup\.exe$/);
  assert.match(bepaalUpdate({ huidig: '0.69.0', manifest: gelezen, platform: 'windows-zip' }).link, /-windows\.zip$/);
  assert.match(bepaalUpdate({ huidig: '0.69.0', manifest: gelezen, platform: 'windows-portable' }).link, /-windows-portable\.exe$/);
  const alleenInstaller = { ...gelezen, downloads: { windows: gelezen.downloads.windows } };
  assert.match(bepaalUpdate({ huidig: '0.69.0', manifest: alleenInstaller, platform: 'windows-zip' }).link, /-windows-setup\.exe$/, 'zonder zip: de installer');
  assert.equal(bepaalUpdate({ huidig: '0.69.0', manifest: { ...gelezen, downloads: {} }, platform: 'windows-zip' }).link, gelezen.pagina, 'zonder bestand: de pagina');
  // welke bouw draait er (de brug van het main-proces)
  const win = (soort) => ({ navigator: { userAgent: 'x Windows NT', platform: 'Win32' }, gdeDesktop: { windowsDistro: () => soort } });
  assert.equal(platformVan(win('setup')), 'windows');
  assert.equal(platformVan(win('zip')), 'windows-zip');
  assert.equal(platformVan(win('portable')), 'windows-portable');
  assert.equal(platformVan(win(null)), 'windows', 'ontwikkelrun: de installer');
  assert.equal(platformVan({ navigator: { userAgent: 'x Windows NT', platform: 'Win32' }, gdeDesktop: { windowsDistro: () => { throw new Error('x'); } } }), 'windows');
  const { windowsDistro, UNINSTALLER } = createRequire(import.meta.url)('../desktop/windistro.cjs');
  const exe = 'C:\\Spellen\\gde-groningen\\GDE Groningen.exe';
  const naast = (p) => p === 'C:\\Spellen\\gde-groningen\\' + UNINSTALLER;
  assert.equal(windowsDistro({ platform: 'win32', env: {}, execPath: exe, packaged: true, exists: naast }), 'setup');
  assert.equal(windowsDistro({ platform: 'win32', env: {}, execPath: exe, packaged: true, exists: () => false }), 'zip');
  assert.equal(windowsDistro({ platform: 'win32', env: { PORTABLE_EXECUTABLE_FILE: 'D:\\x.exe' }, execPath: exe, packaged: true, exists: naast }), 'portable');
  assert.equal(windowsDistro({ platform: 'win32', env: {}, execPath: exe, packaged: false, exists: naast }), null, 'ontwikkelrun');
  assert.equal(windowsDistro({ platform: 'darwin', env: {}, execPath: '/x', packaged: true, exists: () => true }), null);
  assert.equal(windowsDistro({ platform: 'win32', env: {}, execPath: exe, packaged: true, exists: () => { throw new Error('x'); } }), 'zip');
  // de bouwinstellingen: drie doelen, eigen namen, de installer in het Nederlands en zonder het wissen van saves
  const b = JSON.parse(rd('../desktop/package.json')).build;
  assert.deepEqual(b.win.target.map((t) => t.target).sort(), ['nsis', 'portable', 'zip']);
  assert.equal(b.win.artifactName, 'GDE-Groningen-${version}-windows.${ext}');
  assert.equal(b.nsis.artifactName, 'GDE-Groningen-${version}-windows-setup.${ext}');
  assert.equal(b.portable.artifactName, 'GDE-Groningen-${version}-windows-portable.exe');
  assert.equal(b.nsis.deleteAppDataOnUninstall, false, 'verwijderen laat saves staan');
  assert.deepEqual(b.nsis.installerLanguages, ['nl_NL']);
  assert.ok(b.files.includes('windistro.cjs'), 'in het pakket');
  assert.equal(UNINSTALLER, `Uninstall ${b.productName}.exe`, 'de naam die electron-builder de uninstaller geeft');
});

ok('bedrading', () => {
  assert.ok(/gde:windows-distro/.test(rd('../desktop/main.js')) && /gde:windows-distro/.test(rd('../desktop/preload.js')), 'brug voor de Windows-bouw');
  const cjs = createRequire(import.meta.url)('../desktop/updatecheck.cjs');
  assert.equal(cjs.UPDATE_URL, UPDATE_URL, 'desktop en spel gebruiken dezelfde url');
  assert.equal(cjs.MAX_BYTES, UPDATE_MAX_BYTES);
  assert.ok(/redirect: 'error'/.test(rd('../desktop/updatecheck.cjs')), 'geen omleiding in het main-proces');
  assert.ok(/gde:update-controle/.test(rd('../desktop/main.js')) && /gde:update-controle/.test(rd('../desktop/preload.js')));
  assert.ok(JSON.stringify(JSON.parse(rd('../desktop/package.json'))).includes('updatecheck.cjs'), 'in het pakket');
  assert.ok(/startUpdateControle/.test(rd('../game/js/main.js')));
  // de instelling wordt gelezen als de opvraag komt (in de timer), niet bij het laden van main.js; de schakelaar volgt de instelling tijdens het spelen
  assert.ok(/setTimeout\(\(\) => \{ updateStartGeweest = true; startUpdateControle\(\{ \.\.\.updateOpties\(\), instelling: getSettings\(\)\.updateControle \}\)/.test(rd('../game/js/main.js')), 'de instelling in de timer');
  assert.ok(/key === 'updateControle'\) Promise\.resolve\(updateInstelling\(s\.updateControle/.test(rd('../game/js/main.js')), 'de schakelaar tijdens het spelen');
  assert.ok(/data-action="update"|updateHtml/.test(rd('../game/js/pausemenu.js')) && /a === 'update'/.test(rd('../game/js/pausemenu.js')));
  assert.ok(/'updateControle'/.test(rd('../game/js/settingsrules.js')), 'een rij onder Instellingen, Spel');
  assert.ok(/update_manifest/.test(rd('../desktop/release.sh')), 'release.sh schrijft het bestand');
  const bron = rd('../game/js/updatecheck.js');
  assert.ok(!/cookie|localStorage|VERSION/.test(bron.replace(/\/\/.*$/gm, '')), 'niets van de speler in de opvraag');
  const b = JSON.parse(rd('../update/latest.json'));
  assert.ok(leesManifest(JSON.stringify(b)).ok, 'update/latest.json is geldig');
});

console.log(`updatecheck_test: ${n} blokken groen`);
