// Anonieme paginatelling (ADR 0055, game/js/webcount.js): de beslislogica, de URL, de uitvoerder en de oude instellingen.
// Geen netwerk: de uitvoerder krijgt een nepvenster.
import assert from 'node:assert/strict';

// opslag blokkeren: de test schrijft nooit naar echte opslag (AGENTS.md, Testen)
const geheugen = new Map();
globalThis.localStorage = { getItem: (k) => (geheugen.has(k) ? geheugen.get(k) : null), setItem: (k, v) => geheugen.set(k, String(v)), removeItem: (k) => geheugen.delete(k) };
const { decideWebCount, countUrl, cleanCounterCode, runWebCount, resetWebCountForTest, COUNT_TITLE } = await import('../game/js/webcount.js');

let fails = 0;
const t = (naam, f) => { try { f(); console.log('ok   ' + naam); } catch (e) { fails++; console.log('FAAL ' + naam + ': ' + e.message); } };

const basis = { code: 'gde-test', hostname: 'natuspella.github.io', protocol: 'https:', doNotTrack: null, gpc: false, desktop: false, android: false, setting: true, alreadySent: false };
const beslis = (o) => decideWebCount({ ...basis, ...o });

t('de gewone Pages-bezoeker wordt geteld', () => assert.deepEqual(beslis({}), { send: true, reden: 'ok' }));
t('zonder code (leeg, ontbrekend of ongeldig) niets', () => {
  for (const code of ['', undefined, null, 'a', 'Slecht Adres', 'x.evil.com/', 'a'.repeat(40)]) assert.equal(beslis({ code }).send, false, String(code));
});
t('Do-Not-Track en Global Privacy Control tellen niet', () => {
  assert.equal(beslis({ doNotTrack: '1' }).reden, 'dnt-gpc');
  assert.equal(beslis({ doNotTrack: 'yes' }).reden, 'dnt-gpc');
  assert.equal(beslis({ gpc: true }).reden, 'dnt-gpc');
  assert.equal(beslis({ doNotTrack: '0' }).send, true);
  assert.equal(beslis({ doNotTrack: 'unspecified' }).send, true);
});
t('localhost, 127.0.0.1, ::1, *.localhost en file:// tellen niet', () => {
  for (const hostname of ['localhost', '127.0.0.1', '[::1]', 'dev.localhost']) assert.equal(beslis({ hostname }).reden, 'lokaal', hostname);
  assert.equal(beslis({ protocol: 'file:', hostname: '' }).reden, 'file');
});
t('de desktop-app en Android tellen niet', () => {
  assert.equal(beslis({ desktop: true }).reden, 'desktop');
  assert.equal(beslis({ android: true }).reden, 'android');
});
t('een andere host dan *.github.io telt niet (ook geen lookalike)', () => {
  for (const hostname of ['example.com', 'github.io.evil.com', 'itch.io', 'evilgithub.io']) assert.equal(beslis({ hostname }).send, false, hostname);
});
t('uit in Instellingen telt niet; een ontbrekende instelling (oud bestand) wel', () => {
  assert.equal(beslis({ setting: false }).reden, 'uit-in-instellingen');
  assert.equal(beslis({ setting: undefined }).send, true);
});
t('een keer per sessie', () => assert.equal(beslis({ alreadySent: true }).reden, 'al-geteld'));

t('de URL: exact pad "/web" (kanaal GitHub Pages) en de vaste titel, geen versie of andere gegevens', () => {
  const u = new URL(countUrl('gde-test'));
  assert.equal(u.protocol, 'https:');
  assert.equal(u.host, 'gde-test.goatcounter.com');
  assert.equal(u.pathname, '/count');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['p', 't']);
  assert.equal(u.searchParams.get('p'), '/web');
  assert.equal(u.searchParams.get('t'), COUNT_TITLE);
  assert.equal(countUrl('gde-test'), 'https://gde-test.goatcounter.com/count?p=/web&t=GDE%20Groningen');
  assert.equal(u.hash, '');
});
t('geen URL voor een ongeldige code', () => { assert.equal(countUrl('a.b'), null); assert.equal(countUrl(''), null); assert.equal(cleanCounterCode(' GDE-Test '), 'gde-test'); });

// de uitvoerder met een nepvenster
function nepVenster(o = {}) {
  const beelden = [], opslag = new Map();
  const win = {
    location: { hostname: 'natuspella.github.io', protocol: 'https:' }, navigator: { userAgent: 'Mozilla/5.0 Chrome' },
    __gteWeb: { counter: 'gde-test' },
    sessionStorage: { getItem: (k) => (opslag.has(k) ? opslag.get(k) : null), setItem: (k, v) => opslag.set(k, String(v)) },
    Image: class { constructor() { beelden.push(this); } },
    ...o,
  };
  return { win, beelden, opslag };
}
t('de uitvoerder stuurt precies een pixel, zonder referrer, en bewaart alleen een vlag', () => {
  resetWebCountForTest();
  const { win, beelden, opslag } = nepVenster();
  assert.equal(runWebCount(win, { webTelling: true }).send, true);
  assert.equal(beelden.length, 1);
  assert.equal(beelden[0].src, 'https://gde-test.goatcounter.com/count?p=/web&t=GDE%20Groningen');
  assert.equal(beelden[0].referrerPolicy, 'no-referrer');
  assert.deepEqual([...opslag.values()], ['1']);
  assert.equal(runWebCount(win, { webTelling: true }).reden, 'al-geteld');
  assert.equal(beelden.length, 1);
});
t('zonder sessionStorage telt hij toch hoogstens een keer per paginalading', () => {
  resetWebCountForTest();
  const { win, beelden } = nepVenster({ sessionStorage: { getItem() { throw new Error('geblokkeerd'); }, setItem() { throw new Error('geblokkeerd'); } } });
  runWebCount(win, { webTelling: true }); runWebCount(win, { webTelling: true });
  assert.equal(beelden.length, 1);
});
t('de uitvoerder doet niets zonder code, in de desktop-app, met DNT en met de instelling uit', () => {
  for (const [naam, o, inst] of [
    ['zonder code', { __gteWeb: { counter: '' } }, { webTelling: true }],
    ['zonder __gteWeb (desktop of Android)', { __gteWeb: undefined }, { webTelling: true }],
    ['gdeDesktop', { gdeDesktop: { isDesktop: true } }, { webTelling: true }],
    ['Electron-UA', { navigator: { userAgent: 'Electron/30' } }, { webTelling: true }],
    ['Capacitor', { Capacitor: {} }, { webTelling: true }],
    ['DNT', { navigator: { doNotTrack: '1', userAgent: 'x' } }, { webTelling: true }],
    ['GPC', { navigator: { globalPrivacyControl: true, userAgent: 'x' } }, { webTelling: true }],
    ['instelling uit', {}, { webTelling: false }],
    ['localhost', { location: { hostname: 'localhost', protocol: 'http:' } }, { webTelling: true }],
  ]) {
    resetWebCountForTest();
    const { win, beelden } = nepVenster(o);
    assert.equal(runWebCount(win, inst).send, false, naam);
    assert.equal(beelden.length, 0, naam);
  }
});

// settings-compat: een oud gde-settings zonder het veld geeft de standaard (aan); een bewaarde uit blijft uit
{
  geheugen.set('gde-settings', JSON.stringify({ v: 1, masterVolume: 0.5 }));
  const s = await import('../game/js/settings.js?oud');
  t('een oud bestand zonder het veld laadt zonder fout en geeft aan', () => { assert.equal(s.getSettings().webTelling, true); assert.equal(s.getSettings().masterVolume, 0.5); });
}
{
  geheugen.set('gde-settings', JSON.stringify({ masterVolume: 0.5, webTelling: false }));
  const s = await import('../game/js/settings.js?uit');
  t('een bewaarde uit blijft uit', () => assert.equal(s.getSettings().webTelling, false));
}
{
  geheugen.set('gde-settings', JSON.stringify({ webTelling: 'nee' }));
  const s = await import('../game/js/settings.js?kapot');
  t('een kapotte waarde valt terug op de standaard', () => assert.equal(s.getSettings().webTelling, true));
}

console.log(fails ? `\n${fails} gefaald` : '\nalles groen');
process.exit(fails ? 1 : 0);
