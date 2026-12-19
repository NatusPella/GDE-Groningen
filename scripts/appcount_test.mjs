// Anonieme apptelling (ADR 0059, game/js/appcount.js en desktop/appcount.cjs): beslislogica, url's en de uitvoerder met nepvensters. Geen netwerk.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const geheugen = new Map();
globalThis.localStorage = { getItem: (k) => (geheugen.has(k) ? geheugen.get(k) : null), setItem: (k, v) => geheugen.set(k, String(v)), removeItem: (k) => geheugen.delete(k) };
const { decideAppCount, appCountUrl, appPlatform, runAppCount, resetAppCountForTest } = await import('../game/js/appcount.js');
const require = createRequire(import.meta.url);
const { stuurAppTelling, COUNT_URL, countUrlFor } = require('../desktop/appcount.cjs');

let fails = 0;
const t = async (naam, f) => { try { await f(); console.log('ok   ' + naam); } catch (e) { fails++; console.log('FAAL ' + naam + ': ' + e.message); } };
const basis = { platform: 'desktop', dev: false, trailer: false, web: false, setting: true, alreadySent: false };
const beslis = (o) => decideAppCount({ ...basis, ...o });

await t('een gewone start van de app telt', () => { assert.deepEqual(beslis({}), { send: true, reden: 'ok' }); assert.equal(beslis({ platform: 'android' }).send, true); });
await t('web, dev, trailer, onbekend platform en uitgezet tellen niet', () => {
  assert.equal(beslis({ web: true }).reden, 'web');
  assert.equal(beslis({ dev: true }).reden, 'dev');
  assert.equal(beslis({ trailer: true }).reden, 'trailer');
  assert.equal(beslis({ platform: '' }).reden, 'geen-app');
  assert.equal(beslis({ platform: 'ios' }).reden, 'geen-app');
  assert.equal(beslis({ setting: false }).reden, 'uit-in-instellingen');
  assert.equal(beslis({ setting: undefined }).send, true);
  assert.equal(beslis({ alreadySent: true }).reden, 'al-geteld');
});
await t('de url: vast pad per kanaal, vaste titel, geen versie of ander veld; desktop gelijk aan het main-proces', () => {
  const paden = { windows: '/desktop/windows', macos: '/desktop/macos', linux: '/desktop/linux', android: '/android' };
  for (const [kanaal, pad] of Object.entries(paden)) {
    const u = new URL(appCountUrl(kanaal));
    assert.equal(u.host, 'natuspella.goatcounter.com');
    assert.deepEqual([...u.searchParams.keys()].sort(), ['p', 't'], kanaal);
    assert.equal(u.searchParams.get('p'), pad);
    assert.equal(u.searchParams.get('t'), 'GDE Groningen');
    assert.equal(u.hash, '');
  }
  // het main-proces kiest het kanaal uit process.platform en moet exact dezelfde url geven als het spel
  assert.equal(countUrlFor('win32'), appCountUrl('windows'));
  assert.equal(countUrlFor('darwin'), appCountUrl('macos'));
  assert.equal(countUrlFor('linux'), appCountUrl('linux'));
  assert.equal(countUrlFor('freebsd'), null);
  assert.equal(COUNT_URL, countUrlFor(process.platform));
  assert.equal(appCountUrl('desktop'), null); // zonder OS geen pad: de renderer kiest het kanaal niet
  assert.equal(appCountUrl('steam'), null);
  assert.equal(appCountUrl('desktop', 'a.b'), null);
});
await t('platform: de brug is desktop, Capacitor is android, anders niets', () => {
  assert.equal(appPlatform({ gdeDesktop: { appTelling() {} } }), 'desktop');
  assert.equal(appPlatform({ Capacitor: {}, Image: class {} }), 'android');
  assert.equal(appPlatform({}), '');
});
await t('desktop: een aanroep van de brug, daarna niet meer; geen pixel', async () => {
  resetAppCountForTest();
  let n = 0; const beelden = [];
  const win = { gdeDesktop: { appTelling: () => { n++; return Promise.resolve(true); } }, Image: class { constructor() { beelden.push(this); } } };
  assert.equal(runAppCount(win, { webTelling: true }).send, true);
  assert.equal(runAppCount(win, { webTelling: true }).reden, 'al-geteld');
  assert.equal(n, 1); assert.equal(beelden.length, 0);
});
await t('android: een pixel zonder referrer', () => {
  resetAppCountForTest();
  const beelden = [];
  const win = { Capacitor: {}, Image: class { constructor() { beelden.push(this); } } };
  const d = runAppCount(win, { webTelling: true });
  assert.equal(d.send, true);
  assert.equal(beelden[0].src, 'https://natuspella.goatcounter.com/count?p=/android&t=GDE%20Groningen');
  assert.equal(beelden[0].referrerPolicy, 'no-referrer');
});
await t('niets bij uitgezet, dev, web of trailer', () => {
  for (const [o, inst] of [[{ dev: true }, {}], [{ web: true }, {}], [{ trailer: true }, {}], [{}, { webTelling: false }]]) {
    resetAppCountForTest();
    let n = 0;
    const win = { gdeDesktop: { appTelling: () => { n++; } } };
    assert.equal(runAppCount(win, { webTelling: true, ...inst }, o).send, false);
    assert.equal(n, 0);
  }
});
await t('main-proces: vaste url, GET, zonder cookies en referrer, geen omleiding; fouten geven false', async () => {
  let gezien;
  const ok = await stuurAppTelling(async (url, opt) => { gezien = { url, opt }; return { ok: true }; });
  assert.equal(ok, true);
  assert.equal(gezien.url, COUNT_URL);
  assert.equal(gezien.opt.method, 'GET'); assert.equal(gezien.opt.credentials, 'omit'); assert.equal(gezien.opt.referrerPolicy, 'no-referrer'); assert.equal(gezien.opt.redirect, 'error');
  for (const [plat, pad] of [['win32', '/desktop/windows'], ['darwin', '/desktop/macos'], ['linux', '/desktop/linux']]) {
    let u2;
    assert.equal(await stuurAppTelling(async (url) => { u2 = url; return { ok: true }; }, plat), true);
    assert.equal(new URL(u2).searchParams.get('p'), pad);
  }
  let aangeroepen = 0;
  assert.equal(await stuurAppTelling(async () => { aangeroepen++; return { ok: true }; }, 'freebsd'), false);
  assert.equal(aangeroepen, 0);
  assert.equal(await stuurAppTelling(async () => { throw new Error('offline'); }), false);
  assert.equal(await stuurAppTelling(async () => ({ ok: false })), false);
});
await t('bedrading: preload, main, package.json, spel en regelaudit kennen de apptelling', () => {
  const lees = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(lees('desktop/preload.js'), /appTelling: \(\) => ipcRenderer\.invoke\('gde:app-telling'\)/);
  assert.match(lees('desktop/main.js'), /gde:app-telling/);
  assert.match(lees('desktop/package.json'), /appcount\.cjs/);
  assert.match(lees('game/js/main.js'), /runAppCount\(window/);
  assert.match(lees('scripts/release/rules_audit.mjs'), /game\/js\/appcount\.js/);
});
if (fails) { console.log(fails + ' mislukt'); process.exit(1); }
console.log('appcount_test klaar');
