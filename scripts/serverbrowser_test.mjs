// Serverbrowser (docs/COOP-LOBBY-FLOW.md): lijst, vernieuwen, lege en onbereikbare stand, hosten, join met code, keuzes.
// Nagebootste brokers, geen netwerk en geen DOM.   node scripts/serverbrowser_test.mjs
import assert from 'node:assert/strict';
import { codeer } from '../game/js/net/serverlijst.js';
import { PROTO } from '../game/js/net/protocol.js';
import { createBrowser, reduceBrowser, leesCode, leesHost, lijstStatus, lijstOverzicht, zichtbaar, rolVan, savegameHint, browserToets, REFRESH_MS, ONBEREIKBAAR_NA_MS, TEKST } from '../game/js/serverbrowser.js';
import { startLijstBron } from '../game/js/serverbrowserbron.js';
import { LijstSignaler } from '../game/js/net/brokers.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
let klok = 1_000_000;
const nu = () => klok;
// een geldige hostsleutel: 65 bytes, base64url (zie net/sigcrypto.js SLEUTEL_BYTES)
const sleutel = Buffer.from(new Uint8Array(65).map((_, i) => (i === 0 ? 4 : (i * 7) % 256))).toString('base64url');
const regel = (o = {}) => codeer({ naam: 'Zomeravond', spelers: 1, max: 8, versie: '0.76.0', proto: PROTO, id: 'abcdefghij', hostKey: sleutel, nu: klok, ...o });

// een nagebootste broker: bewaart de luisteraar, levert aankondigingen af op commando
function nepSignaler({ status = 'wacht' } = {}) {
  const s = { luisteraar: null, dicht: false, status, topic: null,
    luister(topic, cb) { s.topic = topic; s.luisteraar = cb; },
    bereikbaar: () => s.status === 'ok', alleFout: () => s.status === 'fout',
    close() { s.dicht = true; },
    lever(tekst) { s.luisteraar(tekst); } };
  return s;
}
const bron = (sig, onStand, extra = {}) => {
  let tik = null;
  const h = startLijstBron({ maakSignaler: () => sig, versie: '0.76.0', nu, topic: 'testtopic', setInterval: (f) => { tik = f; return 1; }, clearInterval: () => { tik = null; }, ...extra }, onStand);
  return { ...h, tik: () => tik && tik() };
};

const stand = []; const sig = nepSignaler({ status: 'ok' });
const b = bron(sig, (s) => stand.push(s));
await new Promise((r) => setImmediate(r));
t('geen sessies bij een bereikbare broker is "leeg" (en niet "laden" of "offline")', () => {
  const s = stand.at(-1); assert.equal(s.rijen.length, 0); assert.equal(lijstStatus(s), 'leeg');
});
t('een aankondiging komt bij de volgende vernieuwing in de lijst, met naam, spelers, max en versie', () => {
  sig.lever(regel()); klok += 1000; b.tik();
  const s = stand.at(-1); assert.equal(s.rijen.length, 1);
  const r = s.rijen[0]; assert.equal(r.naam, 'Zomeravond'); assert.equal(r.spelers, 1); assert.equal(r.max, 8); assert.equal(r.versie, '0.76.0'); assert.equal(r.kan, true);
  assert.equal(r.room, '@abcdefghij', 'de rij draagt geen kamercode, alleen een verwijzing naar het id');
  assert.ok(!/hostKey.*ip|\d+\.\d+\.\d+\.\d+/i.test(JSON.stringify(r)), 'geen IP-adres in een rij');
});
t('de lijst volgt de tijd: een sessie die niet meer aankondigt verdwijnt na het verloop', () => {
  klok += 60000; b.tik(); assert.equal(stand.at(-1).rijen.length, 0); assert.equal(lijstStatus(stand.at(-1)), 'leeg');
});
t('een kapotte of vervalste regel komt er niet in', () => {
  sig.lever('niet json'); sig.lever(regel().replace('Zomeravond', 'Zomeravond2')); klok += 1000; b.tik();
  assert.equal(stand.at(-1).rijen.length, 0);
});
t('handmatig vernieuwen geeft meteen een stand', () => {
  const k = stand.length; b.ververs(); assert.equal(stand.length, k + 1);
});
t('stoppen sluit de broker en geeft geen standen meer', () => {
  const k = stand.length; b.stop(); b.tik(); assert.equal(sig.dicht, true); assert.equal(stand.length, k);
});

t('brokers onbereikbaar: alleFout of te lang zonder antwoord geeft "offline"; eerst "laden"', () => {
  assert.equal(lijstStatus({ rijen: [], bereikbaar: false, alleFout: false, sindsMs: 1000 }), 'laden');
  assert.equal(lijstStatus({ rijen: [], bereikbaar: false, alleFout: true, sindsMs: 1000 }), 'offline');
  assert.equal(lijstStatus({ rijen: [], bereikbaar: false, alleFout: false, sindsMs: ONBEREIKBAAR_NA_MS }), 'offline');
  assert.equal(lijstStatus({ rijen: [{}], bereikbaar: false, alleFout: true, sindsMs: 99999 }), 'ok', 'wat we al zagen blijft zichtbaar');
});
t('een bron zonder werkende signaler valt niet om: de stand is gewoon "laden"/"offline"', () => {
  const s2 = []; const h = startLijstBron({ maakSignaler: () => { throw new Error('geen websocket'); }, versie: '0.76.0', nu, topic: 'x', setInterval: () => 1, clearInterval() {} }, (x) => s2.push(x));
  return Promise.resolve().then(() => { assert.ok(s2.length >= 1); assert.equal(lijstStatus(s2.at(-1)), 'laden'); h.stop(); });
});

// de toestandsmachine
const rij = (o = {}) => ({ id: 'aaaaaaaaaa', naam: 'Zomeravond', spelers: 2, max: 8, versie: '0.76.0', hostKey: sleutel, kan: true, vol: false, anders: false, gezien: 1, ...o });
const lees = (rijen, extra = {}) => reduceBrowser(createBrowser({ rtc: true, direct: false }), { t: 'lijst', rijen, bereikbaar: true, nu: 5, ...extra });
t('Hosten is standaard privé en spelerslimiet staat tussen de grenzen', () => {
  const s = createBrowser({ rtc: true }); assert.equal(s.host.openbaar, false); assert.ok(s.host.max >= 4 && s.host.max <= 16);
  const r = reduceBrowser(reduceBrowser(s, { t: 'host-max', n: 99 }), { t: 'host-ga' });
  assert.equal(r.keuze.soort, 'host'); assert.equal(r.keuze.host.openbaar, false); assert.equal(r.keuze.host.max, 16);
});
t('een openbare sessie vraagt een naam en die gaat door het filter', () => {
  let s = reduceBrowser(createBrowser({ rtc: true }), { t: 'host-openbaar', aan: true });
  s = reduceBrowser(s, { t: 'host-ga' }); assert.ok(!s.keuze); assert.match(s.hostFout, /naam/);
  s = reduceBrowser(reduceBrowser(s, { t: 'host-naam', tekst: 'Kanker' }), { t: 'host-ga' }); assert.ok(!s.keuze); assert.ok(s.hostFout.length > 0);
  s = reduceBrowser(reduceBrowser(s, { t: 'host-naam', tekst: 'Gezellige avond' }), { t: 'host-ga' });
  assert.deepEqual(s.keuze, { soort: 'host', host: { naam: 'Gezellige avond', openbaar: true, max: s.host.max } });
});
t('een privé sessie zonder naam krijgt een standaardnaam', () => {
  const s = reduceBrowser(createBrowser({ rtc: true }), { t: 'host-ga' }); assert.equal(s.keuze.host.naam, 'Open spel');
});
t('Join met code: leeg, onzin, te kort en plakken met uitleg geven duidelijke fouten', () => {
  const s0 = createBrowser({ rtc: true });
  assert.match(reduceBrowser(s0, { t: 'code-ga' }).codeFout, /code/i);
  assert.ok(reduceBrowser(reduceBrowser(s0, { t: 'code-typ', tekst: 'hallo' }), { t: 'code-ga' }).codeFout.length > 5);
  const s = reduceBrowser(reduceBrowser(s0, { t: 'code-typ', tekst: 'Kamercode: K3J9D-8F2MN.' }), { t: 'code-ga' });
  assert.equal(s.codeFout, ''); assert.equal(s.keuze.soort, 'code'); assert.equal(s.keuze.invoer.room, 'K3J9D8F2MN');
});
t('de fout van het codeveld verdwijnt zodra je verder typt', () => {
  let s = reduceBrowser(createBrowser({ rtc: true }), { t: 'code-ga' }); assert.ok(s.codeFout);
  s = reduceBrowser(s, { t: 'code-typ', tekst: 'K' }); assert.equal(s.codeFout, '');
});
t('een IP-koppelcode werkt alleen in de desktop-app, met uitleg', () => {
  assert.equal(leesCode('GDE2-abc', { rtc: true, direct: false }).ok, false);
});
t('een rij kiezen geeft een keuze met id en naam; een volle of andere versie niet; een verdwenen rij vraagt vernieuwen', () => {
  const s = lees([rij(), rij({ id: 'bbbbbbbbbb', vol: true, kan: false }), rij({ id: 'cccccccccc', anders: true, kan: false })]);
  assert.equal(reduceBrowser(s, { t: 'rij-kies', id: 'aaaaaaaaaa' }).keuze.rij.naam, 'Zomeravond');
  assert.match(reduceBrowser(s, { t: 'rij-kies', id: 'bbbbbbbbbb' }).fout, /vol/);
  assert.match(reduceBrowser(s, { t: 'rij-kies', id: 'cccccccccc' }).fout, /versie/);
  assert.match(reduceBrowser(s, { t: 'rij-kies', id: 'dddddddddd' }).fout, /Vernieuw/);
});
t('zoeken filtert de lijst en de volgorde zet aansluitbare sessies eerst', () => {
  const s = lees([rij({ id: 'bbbbbbbbbb', naam: 'Vol spel', vol: true, kan: false }), rij(), rij({ id: 'cccccccccc', naam: 'Zomerkamp' })]);
  assert.equal(zichtbaar(s)[0].kan, true);
  assert.deepEqual(zichtbaar(reduceBrowser(s, { t: 'zoek', tekst: 'kamp' })).map((r) => r.naam), ['Zomerkamp']);
});
t('de rol voor het savegame-plan volgt de keuze (host kiest de wereld, de rest zijn eigen spel)', () => {
  assert.equal(rolVan({ soort: 'host' }), 'host'); assert.equal(rolVan({ soort: 'code' }), 'gast'); assert.equal(rolVan({ soort: 'lijst' }), 'lijst'); assert.equal(rolVan(null), 'gast');
  assert.match(savegameHint({ soort: 'lijst', rij: { naam: 'Zomeravond' } }), /eigen spel/);
  assert.match(savegameHint({ soort: 'host', host: { naam: 'X' } }), /meespelen/);
});
t('toetsen: Escape en Backspace gaan terug, maar Backspace in een veld wist alleen een teken', () => {
  assert.deepEqual(browserToets('Escape', { inVeld: true }), { terug: true });
  assert.equal(browserToets('Backspace', { inVeld: true }), null);
  assert.deepEqual(browserToets('Backspace'), { terug: true });
  assert.deepEqual(browserToets('F5'), { ververs: true });
  assert.equal(browserToets('r', { inVeld: true }), null, 'een r typen in het zoekveld vernieuwt niet');
});
t('de teksten zijn Nederlands en noemen geen merk of IP-adres', async () => {
  const { TEKST: teksten } = await import('../game/js/serverbrowser.js');
  const alles = JSON.stringify(teksten); assert.ok(!/\bkick\b|\bhost-?only\b/i.test(alles));
  assert.equal(teksten.aantalTreffers(0, 4), '0 van 4 sessies');
  assert.equal(teksten.aantalTreffers(1, 1), '1 van 1 sessie');
  assert.equal(teksten.geenTreffers(4), 'Geen van de 4 openbare sessies past bij je zoekterm.');
});

t('toestandsmachine: herverbinden, geen-treffers, zoek-wis en verouderde lijst bij uitval', () => {
  assert.equal(lijstStatus({ rijen: [], bereikbaar: false, alleFout: false, herverbinden: true, sindsMs: 500 }), 'herverbinden');
  assert.equal(lijstStatus({ rijen: [], bereikbaar: false, alleFout: false, herverbinden: true, sindsMs: ONBEREIKBAAR_NA_MS }), 'offline');
  assert.equal(lijstStatus({ rijen: [rij()], bereikbaar: true, zoek: 'fietsrace', zichtbaarAantal: 0 }), 'geen-treffers');

  let s = lees([rij({ id: 'a1', naam: 'Rondje Stad' }), rij({ id: 'a2', naam: 'Zomeravond' }), rij({ id: 'a3', naam: 'Noorderplantsoen' }), rij({ id: 'a4', naam: 'Martinitoren' })]);
  assert.equal(s.status, 'ok');
  assert.equal(s.verouderd, false);
  let ov = lijstOverzicht(s);
  assert.deepEqual([ov.aantal, ov.totaal, ov.filterActief, ov.status], [4, 4, false, 'ok']);

  // Zoekfilter met 1 treffer
  s = reduceBrowser(s, { t: 'zoek', tekst: 'stad' });
  ov = lijstOverzicht(s);
  assert.deepEqual([ov.aantal, ov.totaal, ov.filterActief, ov.status], [1, 4, true, 'ok']);

  // Zoekfilter zonder treffers -> geen-treffers
  s = reduceBrowser(s, { t: 'zoek', tekst: 'fietsrace' });
  ov = lijstOverzicht(s);
  assert.deepEqual([ov.aantal, ov.totaal, ov.filterActief, ov.status], [0, 4, true, 'geen-treffers']);
  assert.equal(s.status, 'geen-treffers');

  // Zoekfilter wissen -> terug naar ok met alle rijen
  s = reduceBrowser(s, { t: 'zoek-wis' });
  ov = lijstOverzicht(s);
  assert.deepEqual([ov.aantal, ov.totaal, ov.filterActief, ov.status], [4, 4, false, 'ok']);
  assert.equal(s.zoek, '');

  // Cached sessions blijven zichtbaar maar worden als verouderd gemarkeerd zodra brokers uitvallen
  s = reduceBrowser(s, { t: 'lijst', rijen: s.lijst, bereikbaar: false, alleFout: true, sindsMs: 12000, nu: 20 });
  assert.equal(s.status, 'ok');
  assert.equal(s.verouderd, true);
  assert.equal(lijstOverzicht(s).verouderd, true);

  // Herverbinden terwijl cached sessions zichtbaar zijn wist de verouderd-vlag en zet herverbinden aan
  s = reduceBrowser(s, { t: 'lijst', rijen: s.lijst, bereikbaar: false, alleFout: false, herverbinden: true, sindsMs: 100, nu: 21 });
  assert.equal(s.status, 'ok');
  assert.equal(s.verouderd, false);
  assert.equal(lijstOverzicht(s).herverbinden, true);
});

t('startLijstBron: ververs() en online-event herverbinden, resetten de klok en ruimen netjes op bij stop()', () => {
  let herverbindKeer = 0;
  let status = 'fout';
  const sig = {
    luister() {},
    bereikbaar: () => status === 'ok',
    alleFout: () => status === 'fout',
    herverbindend: () => status === 'herverbinden',
    herverbind() { herverbindKeer++; status = 'herverbinden'; return true; },
    close() { sig.dicht = true; },
    dicht: false,
  };
  const listeners = new Map();
  const onlineTarget = {
    addEventListener(ev, fn) { listeners.set(ev, fn); },
    removeEventListener(ev, fn) { if (listeners.get(ev) === fn) listeners.delete(ev); },
  };
  const standen = [];
  const h = bron(sig, (st) => standen.push(st), { onlineTarget });
  assert.equal(listeners.has('online'), true, 'luistert naar online-event');

  // Na 10 s offline -> ververs() roept herverbind() aan, reset sindsMs en meldt herverbinden
  klok += 10000;
  h.tik();
  assert.equal(lijstStatus(standen.at(-1)), 'offline');
  h.ververs();
  assert.equal(herverbindKeer, 1);
  assert.equal(standen.at(-1).sindsMs, 0);
  assert.equal(standen.at(-1).herverbinden, true);
  assert.equal(lijstStatus(standen.at(-1)), 'herverbinden');

  // Browser online-event na nieuwe uitval herverbindt ook meteen
  status = 'fout';
  klok += 12000;
  h.tik();
  assert.equal(lijstStatus(standen.at(-1)), 'offline');
  listeners.get('online')();
  assert.equal(herverbindKeer, 2);
  assert.equal(standen.at(-1).sindsMs, 0);
  assert.equal(lijstStatus(standen.at(-1)), 'herverbinden');

  // Stoppen verwijdert de online-listener en sluit de signaler
  h.stop();
  assert.equal(listeners.has('online'), false, 'online-listener opgeruimd');
  assert.equal(sig.dicht, true);
});

t('LijstSignaler: automatisch herstel met begrensde backoff, handmatig herverbind() en schone close()', () => {
  // Deterministische fake-timers om backoff-wachttijden, plafond, limiet en herstel exact te controleren
  let tid = 0;
  const timeouts = new Map();
  const intervals = new Map();
  const timers = {
    setTimeout(fn, ms) { const id = ++tid; timeouts.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timeouts.delete(id); },
    setInterval(fn, ms) { const id = ++tid; intervals.set(id, { fn, ms }); return id; },
    clearInterval(id) { intervals.delete(id); },
  };
  let online = false;
  let socketsGeopend = 0;
  const openedSockets = [];
  const socket = () => {
    socketsGeopend++;
    const ws = { readyState: 1, closed: false, onopen: null, onmessage: null, onerror: null, onclose: null, send() {}, close() { ws.closed = true; ws.readyState = 3; } };
    openedSockets.push(ws);
    return ws;
  };
  const cfg = { TRACKERS: ['wss://t1.test'], MQTT_BROKERS: [] };
  const sig = new LijstSignaler(cfg, { socket, timers, rand: () => 0.5 }, { brokerTimeout: 6000, retryBaseMs: 1000, retryMaxMs: 3000, maxRetries: 3 });
  sig.luister('aabbccddeeff00112233445566778899aabbccdd', () => {});

  // Poging 0 faalt -> backoff 1000 ms
  openedSockets.at(-1).onerror(new Error('weg'));
  assert.equal(sig.alleFout(), true);
  assert.equal(sig.bereikbaar(), false);
  const retryDelays = [];
  const runNextRetry = () => {
    const entry = [...timeouts.entries()].find(([, v]) => v.ms !== 6000);
    assert.ok(entry, 'er staat een backoff-timer klaar');
    retryDelays.push(entry[1].ms);
    timeouts.delete(entry[0]);
    entry[1].fn();
  };

  // Poging 1 faalt -> backoff 2000 ms
  runNextRetry();
  assert.equal(sig.herverbindend(), true);
  openedSockets.at(-1).onerror(new Error('weg'));
  assert.equal(sig.alleFout(), true);

  // Poging 2 faalt -> backoff geplafonneerd op 3000 ms
  runNextRetry();
  openedSockets.at(-1).onerror(new Error('weg'));
  assert.equal(sig.alleFout(), true);

  // Poging 3 (laatste automatische poging) faalt -> geen 4e automatische timer (begrensd op maxRetries)
  runNextRetry();
  openedSockets.at(-1).onerror(new Error('weg'));
  assert.deepEqual(retryDelays, [1000, 2000, 3000], 'exponentiele backoff met plafond');
  const nogRetry = [...timeouts.values()].some((v) => v.ms !== 6000);
  assert.equal(nogRetry, false, 'stopt na maxRetries pogingen');

  // Handmatig herverbind() probeert meteen opnieuw en herstelt naar bereikbaar() === true zodra de broker antwoordt
  online = true;
  assert.equal(sig.herverbind(), true);
  assert.equal(sig.herverbindend(), true);
  const ws = openedSockets.at(-1);
  ws.onopen();
  ws.onmessage({ data: JSON.stringify({ action: 'announce', info_hash: sig.backends[0].hash, interval: 120 }) });
  assert.equal(sig.bereikbaar(), true);
  assert.equal(sig.alleFout(), false);
  assert.equal(sig.herverbindend(), false);

  // close() ruimt alle timers en sockets op
  const voorClose = socketsGeopend;
  sig.close();
  assert.equal(timeouts.size, 0, 'geen openstaande timers na close()');
  assert.equal(intervals.size, 0, 'geen openstaande intervallen na close()');
  assert.equal(sig.herverbind(), false, 'herverbind() na close() doet niets');
  assert.equal(socketsGeopend, voorClose);
});

assert.ok(REFRESH_MS >= 2000 && REFRESH_MS <= 10000, 'auto-refresh elke paar seconden');
console.log(`serverbrowser_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
