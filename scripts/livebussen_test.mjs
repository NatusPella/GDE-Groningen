// Live bussen (#395, #922): protobuf lezen, de opvraag zonder spelergegevens, terugval bij fouten, koppelen aan een lijn
// met het juiste nummer, gladstrijken zonder sprong en het bijknippen in het main-proces. Geen netwerk: een nep-fetch en
// een opgenomen antwoord van de bron (scripts/fixtures/livebussen/vp-1..3.pb: drie opvragen van 11-12, ingekort tot het
// gebied rond Groningen met desktop/livebussen.cjs knipFeed). Met een gebouwde wereld (GAME_WORLD of game/world) rijdt
// het opgenomen antwoord ook over de echte lijnen van het spel.
// Gebruik: node scripts/livebussen_test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { prepareLine, prepareLines } from '../game/js/busroutes.js';
import { worldToWgs } from '../game/js/rdnew.js';
import { boardText } from '../game/js/busboard.js';
import { worldDirUrl } from './lib/worldlocator.mjs';
import { LIVE_BRON, VERZOEK, leesVoertuigen, leesFeed, haalLiveBussen, koppelAanLijn, lijnenBij, lijnNummers, lijnRef, peilNaarHoek, brugAlsFetch, inGebied, GEBIED } from '../game/js/livebussen.js';
import { maakLiveBussen, maakBusLive, kiesFetch, testBron, OPNAME_INTERVAL, BLEND_MS, EXTRA_MS, INHAAL, INHAAL_MIN, MAX_SNELHEID } from '../game/js/buslive.js';

// --- een kleine protobuf-schrijver voor nepbestanden in het formaat van de bron ---
const vi = (n) => { const o = []; while (n > 127) { o.push((n % 128) | 128); n = Math.floor(n / 128); } o.push(n); return o; };
const key = (f, w) => vi(f * 8 + w);
const len = (f, b) => [...key(f, 2), ...vi(b.length), ...b];
const f32 = (f, x) => { const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, x, true); return [...key(f, 5), ...new Uint8Array(d.buffer)]; };
const str = (f, s) => len(f, [...Buffer.from(s)]);
const int = (f, n) => [...key(f, 0), ...vi(n)];
// zoals de bron: entiteit-id "datum:VERVOERDER:planlijn:rit", rit met route_id en direction_id, plek zonder richting en snelheid,
// een label maar geen voertuig-id. Met bearing/speed: het oude formaat (andere bronnen).
function voertuig({ id, lat, lon, bearing, speed, ts = 1700000000, route = '', richting = null, label = '', vid = '' }) {
  const pos = [...f32(1, lat), ...f32(2, lon), ...(bearing != null ? f32(3, bearing) : []), ...(speed != null ? f32(5, speed) : [])];
  const trip = [...str(1, '4002' + String(id).length), ...(route ? str(5, route) : []), ...(richting != null ? int(6, richting) : [])];
  const veh = [...(vid ? str(1, vid) : []), ...(label ? str(2, label) : [])];
  const vp = [...len(1, trip), ...len(2, pos), ...int(3, 7), ...int(4, 2), ...int(5, ts), ...str(7, '3964271'), ...(veh.length ? len(8, veh) : [])];
  return len(2, [...str(1, id), ...len(4, vp)]);
}
const kop = (ts = 0) => len(1, [...str(1, '1.0'), ...int(2, 0), ...(ts ? int(3, ts) : [])]);
const feed = (...vs) => new Uint8Array([...kop(), ...vs.flat()]);
const feedOp = (ts, ...vs) => new Uint8Array([...kop(ts), ...vs.flat()]);
const respons = (bytes, { ok = true, status = 200, cl = null } = {}) => ({ ok, status, headers: { get: (k) => (k === 'content-length' && cl != null ? String(cl) : null) }, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });

// lijn 5 van west naar oost (3 km) en lijn 7 er pal naast (2 m), midden in het spelframe (bij Groningen)
const line = prepareLine({ id: 1, ref: '5', from: 'Groningen, Station', to: 'Winsum, Busstation', pts: [[0, 0], [1500, 0], [3000, 0]], stops: [{ x: 0, y: 0 }, { x: 1500, y: 0 }, { x: 3000, y: 0 }] });
const terug = prepareLine({ id: 2, ref: '5', from: 'Winsum, Busstation', to: 'Groningen, Station', pts: [[3000, 3], [1500, 3], [0, 3]], stops: [{ x: 3000, y: 3 }, { x: 0, y: 3 }] });
const zeven = prepareLine({ id: 3, ref: '07', from: 'Groningen, Station', to: 'Haren, Centrum', pts: [[0, 1], [3000, 1]], stops: [] });
const ll = (x, y) => worldToWgs(x, y);
const rit = (planlijn, nr) => `2026-12-11:VERV:${planlijn}:${nr}`;
const bus = (id, x, y, extra = {}) => { const [lat, lon] = ll(x, y); return { id, lat, lon, ...extra }; };

// --- lijnnummers uit het rit-id ---
{
  assert.deepStrictEqual(lijnNummers('2026-12-11:VERV:g510:44'), ['10', '510'], 'planlijn 510 is stadslijn 10');
  assert.deepStrictEqual(lijnNummers('2026-12-11:VERV:g171:27'), ['171']);
  assert.deepStrictEqual(lijnNummers('VERV:f315:1039'), ['315']);
  assert.deepStrictEqual(lijnNummers('2026-12-11:VERV:d001:22'), ['1']);
  assert.deepStrictEqual(lijnNummers('2026-09-30:VERV:g073:9913:1'), ['73']);
  assert.deepStrictEqual(lijnNummers('400270360'), [], 'een kaal rit-nummer: geen lijnnummer');
  assert.deepStrictEqual(lijnNummers(''), []);
  assert.strictEqual(lijnRef('027'), '27'); assert.strictEqual(lijnRef('n44'), 'N44');
}

// --- lezen ---
{
  const verre = { id: rit('g505', 1), lat: 51.9, lon: 4.5 };      // Rotterdam: buiten het gebied
  const b = feedOp(1700000030, voertuig(bus(rit('g505', 41), 1000, 3, { route: '152030', richting: 1, label: '7712' })), voertuig(verre), voertuig(bus('oud', 500, 0, { bearing: 90, speed: 8, vid: 'v9' })));
  const { kopTs, voertuigen: alle } = leesFeed(b);
  assert.strictEqual(kopTs, 1700000030, 'de tijd van de feed');
  assert.strictEqual(alle.length, 3);
  const v = alle[0];
  assert.strictEqual(v.id, rit('g505', 41), 'het entiteit-id is vast per rit (de bron geeft geen voertuig-id)');
  assert.deepStrictEqual(v.nummers, ['5', '505']);
  assert.ok(v.bearing === null && v.speed === null, 'de bron geeft geen richting en geen snelheid');
  assert.ok(v.richting === 1 && v.route === '152030' && v.label === '7712' && v.status === 2 && v.halteVolg === 7 && v.ts === 1700000000);
  assert.ok(Math.abs(alle[2].bearing - 90) < 0.01 && Math.abs(alle[2].speed - 8) < 0.01, 'het oude formaat met richting en snelheid leest ook');
  assert.ok(inGebied(alle[0]) && !inGebied(alle[1]));
  assert.strictEqual(leesFeed(b, GEBIED).voertuigen.length, 2, 'met een gebied alleen wat erin ligt');
  assert.strictEqual(leesVoertuigen(b).length, 3, 'de oude ingang');
  assert.throws(() => leesVoertuigen(new Uint8Array([0x12, 0xff, 0x01, 0x00])));   // lengte voorbij het einde
  assert.strictEqual(leesVoertuigen(new Uint8Array(0)).length, 0);
}

// --- het opgenomen antwoord van de bron ---
const fx = [1, 2, 3].map((i) => new Uint8Array(fs.readFileSync(new URL(`fixtures/livebussen/vp-${i}.pb`, import.meta.url))));
{
  const f1 = leesFeed(fx[0]);
  assert.ok(f1.kopTs > 1.7e9, 'de feed heeft een tijd');
  assert.ok(f1.voertuigen.length >= 150, `${f1.voertuigen.length} voertuigen rond Groningen`);
  assert.ok(f1.voertuigen.every((v) => inGebied(v) && v.id && v.ts > 0 && v.ts <= f1.kopTs), 'elk voertuig in het gebied, met een vast id en een tijd');
  assert.ok(f1.voertuigen.filter((v) => v.nummers.length).length >= f1.voertuigen.length * 0.95, 'bijna elk voertuig heeft een lijnnummer');
  assert.ok(f1.voertuigen.some((v) => v.nummers[0] === '10' && v.nummers[1] === '510'), 'stadslijn 10 staat erin als planlijn 510');
  const ids = new Set(f1.voertuigen.map((v) => v.id));
  assert.strictEqual(ids.size, f1.voertuigen.length, 'ids zijn uniek');
  const f2 = leesFeed(fx[1]);
  assert.ok(f2.voertuigen.filter((v) => ids.has(v.id)).length >= 80, 'dezelfde ritten in de volgende opvraag (zo volgt de richting uit de beweging)');
  assert.ok(f2.kopTs > f1.kopTs);
}

// --- het main-proces knipt het bestand bij (zelfde formaat, alleen het gebied) ---
{
  const cjs = createRequire(import.meta.url)('../desktop/livebussen.cjs');
  assert.deepStrictEqual(cjs.GEBIED, GEBIED, 'zelfde gebied in het main-proces');
  const verre = voertuig({ id: rit('g1', 1), lat: 51.9, lon: 4.5 });
  const heel = feedOp(1700000030, voertuig(bus(rit('g505', 41), 1000, 3, { richting: 1 })), verre, verre);
  const knip = cjs.knipFeed(heel);
  assert.ok(knip.length < heel.length, 'kleiner');
  assert.deepStrictEqual(leesFeed(knip), leesFeed(heel, GEBIED), 'geknipt leest hetzelfde als het hele bestand met het gebied');
  assert.deepStrictEqual(leesFeed(cjs.knipFeed(fx[0])), leesFeed(fx[0]), 'het opgenomen antwoord is al geknipt: knippen verandert niets');
  assert.strictEqual(leesFeed(cjs.knipFeed(feedOp(1700000030, verre))).voertuigen.length, 0, 'niets in het gebied: alleen de kop');
}

// --- de opvraag: niets van de speler ---
{
  let gezien = null;
  const f = async (url, o) => { gezien = { url, o }; return respons(feed(voertuig(bus(rit('g505', 7), 500, 2)), voertuig({ id: 'ver', lat: 51.9, lon: 4.5 }))); };
  const r = await haalLiveBussen({ fetchFn: f });
  assert.ok(r.ok && r.voertuigen.length === 1, 'alleen het gebied rond Groningen');
  assert.strictEqual(gezien.url, LIVE_BRON.url);
  assert.ok(/^https:\/\/[^?#]+$/.test(gezien.url), 'geen querystring: niets in de url');
  assert.strictEqual(gezien.o.method, 'GET');
  assert.strictEqual(gezien.o.credentials, 'omit');
  assert.strictEqual(gezien.o.referrerPolicy, 'no-referrer');
  assert.ok(!('body' in gezien.o), 'geen body');
  assert.deepStrictEqual(Object.keys(gezien.o.headers).sort(), ['Accept', 'User-Agent']);
  const alles = JSON.stringify([gezien.url, VERZOEK]);
  assert.ok(!/gde-|player|speler|naam|name|token|key|id=|cookie|authorization/i.test(alles.replace(/Accept|User-Agent|OpenDataLezer/g, '')), 'geen spelergegevens in de opvraag');
  // de module leest geen opslag, instellingen of speler
  const src = fs.readFileSync(new URL('../game/js/livebussen.js', import.meta.url), 'utf8');
  assert.ok(!/localStorage|sessionStorage|storagekeys|getSettings|document\.cookie|navigator\./.test(src), 'livebussen.js leest geen opslag of instellingen');
  assert.ok(!/^import .*(storagekeys|settings|save|coop)/m.test(src), 'geen import van opslag of coop');
  assert.ok(LIVE_BRON.timeout <= 6000, 'een trage bron: binnen enkele seconden de eigen dienst');
}

// --- terugval: status, netwerk, time-out, kapot, te groot, leeg ---
{
  const gooit = async () => { throw new Error('offline'); };
  assert.deepStrictEqual(await haalLiveBussen({ fetchFn: gooit }), { ok: false, reden: 'netwerk' });
  // geblokkeerd (CORS in de webversie, een firewall): fetch gooit een TypeError, ook 'netwerk'
  assert.deepStrictEqual(await haalLiveBussen({ fetchFn: async () => { throw new TypeError('Failed to fetch'); } }), { ok: false, reden: 'netwerk' });
  assert.deepStrictEqual(await haalLiveBussen({ fetchFn: async () => respons(new Uint8Array(0), { ok: false, status: 503 }) }), { ok: false, reden: 'status', status: 503 });
  assert.deepStrictEqual(await haalLiveBussen({}), { ok: false, reden: 'netwerk' });
  let afgebroken = false;
  const hangt = (u, o) => new Promise((_, no) => { o.signal.addEventListener('abort', () => { afgebroken = true; no(new Error('abort')); }); });
  assert.deepStrictEqual(await haalLiveBussen({ fetchFn: hangt, timeout: 30 }), { ok: false, reden: 'time-out' });
  assert.ok(afgebroken, 'de opvraag wordt afgebroken');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(new Uint8Array([1, 2, 3, 250, 250])) })).reden, 'ongeldig');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(new Uint8Array([0xff, 0xff])) })).reden, 'ongeldig');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(feed(voertuig(bus('1', 0, 0))), { cl: 99999999 }) })).reden, 'te-groot');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(feed(voertuig(bus('1', 0, 0))), {}), maxBytes: 10 })).reden, 'te-groot');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(feed(voertuig({ id: 'x', lat: 51.9, lon: 4.5 }))) })).reden, 'leeg');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(feedOp(1700000000)) })).reden, 'leeg', 'een geknipt bestand zonder bus in het gebied: leeg, geen fout');
  assert.strictEqual((await haalLiveBussen({ fetchFn: async () => respons(feed()) })).reden, 'ongeldig', 'een leeg bestand zonder tijd: niet bruikbaar');
  const maxN = await haalLiveBussen({ fetchFn: async () => respons(feed(...Array.from({ length: 50 }, (_, i) => voertuig(bus('b' + i, i * 10, 1))))), maxVoertuigen: 20 });
  assert.strictEqual(maxN.voertuigen.length, 20, 'begrensd aantal voertuigen');
  // de brug van Electron
  const viaBrug = await haalLiveBussen({ fetchFn: brugAlsFetch(async () => ({ ok: true, status: 200, bytes: feed(voertuig(bus('9', 100, 1))) })) });
  assert.ok(viaBrug.ok && viaBrug.voertuigen[0].id === '9');
  assert.strictEqual((await haalLiveBussen({ fetchFn: brugAlsFetch(async () => ({ ok: false, status: 0, bytes: new Uint8Array(0) })) })).reden, 'status');
}

// --- koppelen aan een lijn met het juiste nummer ---
{
  assert.ok(Math.abs(peilNaarHoek(90)) < 1e-9, 'oost = hoek 0');
  assert.ok(Math.abs(peilNaarHoek(180) - Math.PI / 2) < 1e-9, 'zuid = +y');
  const lijnen = [zeven, line];
  // lijn 7 ligt dichter bij, maar de bus is van lijn 5: dan lijn 5 (anders staat er een verkeerd nummer op het bord)
  const k5 = koppelAanLijn(lijnen, 1000, 1.2, null, undefined, ['5', '505']);
  assert.ok(k5 && k5.line === line, 'het nummer beslist, niet de dichtstbijzijnde lijn');
  assert.strictEqual(koppelAanLijn(lijnen, 1000, 1.2, null, undefined, ['7']).line, zeven, "'07' in de data is lijn 7");
  assert.strictEqual(koppelAanLijn(lijnen, 1000, 1.2, null, undefined, ['99']), null, 'een lijn die het spel niet heeft: geen bus met een verkeerd nummer');
  assert.strictEqual(koppelAanLijn(lijnen, 1000, 1.2).line, zeven, 'zonder nummer: de dichtstbijzijnde (oude koppeling)');
  const heen = koppelAanLijn([line], 1000, 5, peilNaarHoek(90));
  assert.ok(heen && heen.dir === 1 && Math.abs(heen.s - 1000) < 1);
  assert.strictEqual(koppelAanLijn([line], 1000, 5, peilNaarHoek(270)).dir, -1);
  assert.strictEqual(koppelAanLijn([line], 1000, 5, peilNaarHoek(0)), null, 'dwars op de lijn: niet dezelfde bus');
  assert.strictEqual(koppelAanLijn([line], 1000, 200, peilNaarHoek(90)), null, 'te ver van de lijn');
  assert.strictEqual(koppelAanLijn([], 1000, 5, null), null);
  assert.strictEqual(lijnenBij([line, terug], 1000, 1, ['5']).length, 2, 'heen en terug van dezelfde lijn liggen allebei dichtbij');
}

// --- de stand: richting uit de beweging, gladstrijken zonder sprong, nooit achteruit, en de eigen dienst ---
{
  const T0 = 1_000_000_000;
  let t = T0;
  const k = (s) => Math.round(s / 1000);   // feedtijd in s
  // A rijdt op lijn 5 naar Winsum (oost), B naar Groningen (west); C is lijn 5 zonder beweging; D rijdt op een lijn die het spel niet heeft
  const feeds = [
    feedOp(k(T0), voertuig(bus(rit('g505', 1), 1000, 1, { ts: k(T0) - 10, richting: 0 })), voertuig(bus(rit('g505', 2), 2000, 2, { ts: k(T0) - 5, richting: 1 })), voertuig(bus(rit('g099', 3), 500, 0, { ts: k(T0) }))),
    feedOp(k(T0 + 90000), voertuig(bus(rit('g505', 1), 1900, 1, { ts: k(T0 + 90000) - 10, richting: 0 })), voertuig(bus(rit('g505', 2), 1460, 2, { ts: k(T0 + 90000) - 5, richting: 1 })), voertuig(bus(rit('g505', 4), 300, 2, { ts: k(T0 + 90000), richting: 0 }))),
    feedOp(k(T0 + 180000), voertuig(bus(rit('g505', 1), 2500, 1, { ts: k(T0 + 180000) - 10, richting: 0 })), voertuig(bus(rit('g505', 2), 1300, 2, { ts: k(T0 + 180000) - 5, richting: 1 }))),
  ];
  let n = 0, aanroepen = 0;
  const f = async () => { aanroepen++; return respons(feeds[Math.min(n++, feeds.length - 1)]); };
  const lb = maakLiveBussen({ fetchFn: f, nu: () => t, opts: { jitter: () => 1 } });
  assert.strictEqual(lb.tick(false, [line, terug], t), null, 'uit: geen opvraag');
  assert.strictEqual(aanroepen, 0);
  await lb.tick(true, [line, terug, zeven], t);
  assert.strictEqual(aanroepen, 1);
  assert.strictEqual(lb.stand().onbekend, 1, 'lijn 99 rijdt niet op een lijn van het spel');
  assert.strictEqual(lb.stand().aantal, 0, 'één plek: nog geen richting en snelheid, dus nog geen live bus');
  assert.strictEqual(lb.positie(rit('g505', 1), t), null);
  assert.strictEqual(lb.tick(true, [line, terug, zeven], t + 30000), null, 'binnen het ritme geen tweede opvraag');
  assert.strictEqual(aanroepen, 1);
  t = T0 + 90000;
  await lb.tick(true, [line, terug, zeven], t);
  const A = lb.positie(rit('g505', 1), t), B = lb.positie(rit('g505', 2), t);
  assert.ok(A && A.line === line && A.dir === 1, 'A rijdt vooruit op de heen-relatie (de richting uit de beweging)');
  assert.ok(Math.abs(A.speed - 10) < 0.2, `gemiddelde snelheid 900 m in 90 s: ${A.speed}`);
  assert.ok(Math.abs(A.s - 2000) < 2, `de plek is 10 s oud (tijd van de bron): de bus is nu 100 m verder (${A.s})`);
  assert.ok(B && B.line === terug && B.dir === 1, 'B rijdt vooruit op de terug-relatie (bestemming Groningen)');
  assert.strictEqual(boardText(B.line, B.dir).dest, 'GRONINGEN');
  assert.strictEqual(boardText(A.line, A.dir).dest, 'WINSUM');
  assert.strictEqual(boardText(A.line, A.dir).ref, '5');
  // D (rit 4) is nieuw, maar een andere bus van lijn 5 met direction_id 0 rijdt al naar Winsum: de richting is meteen bekend
  assert.strictEqual(lb._bussen.get(rit('g505', 4)).dir, 1, 'geleerde richting voor een nieuwe bus van dezelfde lijn');
  assert.strictEqual(lb.positie(rit('g505', 4), t), null, 'maar zonder snelheid nog geen live bus (geen bus die blijft staan)');
  // gladstrijken: rijd tot na de derde opvraag in stappen van 100 ms; geen sprong, nooit achteruit
  let vorige = null, maxStap = 0, achteruit = 0;
  for (let tt = t; tt <= T0 + 180000 + BLEND_MS * 2; tt += 100) {
    if (tt === T0 + 180000) { t = tt; await lb.tick(true, [line, terug, zeven], t); }
    const p = lb.positie(rit('g505', 1), tt);
    if (vorige) { maxStap = Math.max(maxStap, Math.abs(p.s - vorige.s)); if ((p.s - vorige.s) * p.dir < 0) achteruit++; }
    vorige = p;
  }
  assert.ok(maxStap <= (10 * (1 + INHAAL) + INHAAL_MIN) * 0.1 + 1e-6, `geen sprong: hoogstens ${maxStap.toFixed(2)} m per 100 ms (de snelheid is 10 m/s, inhalen begrensd)`);
  assert.strictEqual(achteruit, 0, 'nooit achteruit, ook niet als de nieuwe plek achter de geschatte ligt');
  // de nieuwe plek van A (2500, 10 s oud) lag achter de geschatte baan: de bus wacht tot zijn nieuwe baan hem inhaalt
  const nu3 = lb.positie(rit('g505', 1), T0 + 180000 + BLEND_MS * 2 + 30000);
  assert.ok(nu3.s > 2500 && nu3.speed > 0, 'daarna rijdt hij op de nieuwe baan verder');
  // kandidaten in een ring, dichtstbij eerst, begrensd
  const ring = lb.kandidaten(2000, 0, 0, 2000, 3, T0 + 200000);
  assert.ok(ring.length === 2 && ring[0].d <= ring[1].d, 'twee live bussen in de ring');
  assert.strictEqual(lb.kandidaten(2000, 0, 0, 2000, 1, T0 + 200000).length, 1, 'begrensd aantal dichtbij');
  assert.strictEqual(lb.kandidaten(50000, 50000, 0, 500, 3, T0 + 200000).length, 0, 'ver weg: niets (en de voortoets slaat ze over)');
  // te lang geen verse plek: geen live bus meer (de bus rijdt zijn eigen dienst verder vanaf waar hij is, hij blijft niet hangen)
  const laatste = lb._bussen.get(rit('g505', 1)).baan.t0;
  assert.ok(lb.positie(rit('g505', 1), laatste + EXTRA_MS - 1000), 'binnen EXTRA_MS nog live');
  assert.strictEqual(lb.positie(rit('g505', 1), laatste + EXTRA_MS + 1000), null, 'na EXTRA_MS de eigen dienst');
  assert.ok(EXTRA_MS > LIVE_BRON.interval * (1 + LIVE_BRON.spreiding) + 30000, 'EXTRA_MS overbrugt een opvraag plus de leeftijd van een plek');
  // instelling uit: alles weg
  lb.tick(false, [line], t + 1);
  assert.strictEqual(lb.positie(rit('g505', 1), t), null);
  assert.strictEqual(lb.stand().aantal, 0);
}

// --- fouten: meteen de eigen dienst, uitstel, daarna weer proberen; een lege feed is geen fout; 429 houdt de gegevens ---
{
  const T0 = 5_000_000_000;
  let t = T0;
  let modus = 'goed', stap = 0;
  const k = (s) => Math.round(s / 1000);
  const goed = () => { stap++; return respons(feedOp(k(t), voertuig(bus(rit('g505', 1), 500 + stap * 600, 1, { ts: k(t) })))); };
  const f = async () => (modus === 'stuk' ? respons(new Uint8Array(0), { ok: false, status: 500 }) : modus === 'druk' ? respons(new Uint8Array(0), { ok: false, status: 429 }) : modus === 'traag' ? new Promise(() => {}) : modus === 'leeg' ? respons(feedOp(k(t))) : goed());
  const lb = maakLiveBussen({ fetchFn: f, nu: () => t, opts: { jitter: () => 1, timeout: 50 } });
  const id = rit('g505', 1);
  await lb.tick(true, [line], t); t += LIVE_BRON.interval; await lb.tick(true, [line], t);
  assert.ok(lb.positie(id, t), 'live na twee opvragen');
  // 429 (te vaak gevraagd): de gegevens blijven gelden, de volgende opvraag wacht langer
  modus = 'druk'; t += LIVE_BRON.interval; await lb.tick(true, [line], t);
  assert.ok(lb.positie(id, t), 'een enkele 429: de live bus rijdt door op zijn baan');
  assert.ok(lb.stand().volgendeOp - t > LIVE_BRON.interval, 'na 429 langer wachten, geen hamering');
  assert.ok(lb.stand().volgendeOp - t <= LIVE_BRON.maxInterval);
  // een fout: meteen terug naar de eigen dienst
  modus = 'stuk'; t = lb.stand().volgendeOp; await lb.tick(true, [line], t);
  assert.strictEqual(lb.positie(id, t), null, 'een fout: meteen de eigen dienst (geen hangende bus)');
  assert.strictEqual(lb.stand().aantal, 0);
  const eerste = lb.stand().volgendeOp - t;
  t += eerste; await lb.tick(true, [line], t);
  assert.ok(lb.stand().volgendeOp - t > eerste, 'uitstel groeit bij herhaalde fouten');
  for (let i = 0; i < 12; i++) { t = lb.stand().volgendeOp; await lb.tick(true, [line], t); }
  assert.ok(lb.stand().volgendeOp - t <= LIVE_BRON.maxInterval, 'uitstel is begrensd');
  // een trage bron: na de time-out de eigen dienst
  modus = 'goed'; t = lb.stand().volgendeOp; await lb.tick(true, [line], t); t += LIVE_BRON.interval; await lb.tick(true, [line], t);
  assert.strictEqual(lb.stand().fouten, 0); assert.ok(lb.positie(id, t), 'de bron is terug: weer live');
  modus = 'traag'; t += LIVE_BRON.interval; const r = await lb.tick(true, [line], t);
  assert.strictEqual(r.reden, 'time-out');
  assert.strictEqual(lb.positie(id, t), null, 'een trage bron: na de time-out de eigen dienst');
  modus = 'leeg'; t = lb.stand().volgendeOp; await lb.tick(true, [line], t);
  assert.strictEqual(lb.stand().fouten, 0, 'een lege feed is geen fout');
  assert.strictEqual(lb.stand().volgendeOp - t, LIVE_BRON.interval);
  // een lijnenlijst die nog leeg is (data niet geladen): geen opvraag
  let n = 0;
  const lb2 = maakLiveBussen({ fetchFn: async () => { n++; return respons(feed()); }, nu: () => t, opts: { jitter: () => 1 } });
  assert.strictEqual(lb2.tick(true, [], t), null); assert.strictEqual(n, 0);
  // 503: meteen de lange rust
  const lb3 = maakLiveBussen({ fetchFn: async () => respons(new Uint8Array(0), { ok: false, status: 503 }), nu: () => t, opts: { jitter: () => 1 } });
  await lb3.tick(true, [line], t);
  assert.strictEqual(lb3.stand().volgendeOp - t, LIVE_BRON.maxInterval, 'bij 503 meteen de lange rust');
  // met de standaardspreiding blijft het volgende moment binnen de grenzen, ook na veel fouten
  assert.ok(LIVE_BRON.spreiding > 0 && LIVE_BRON.spreiding <= 0.2, 'de spreiding is klein maar er');
  const ruim = maakLiveBussen({ fetchFn: async () => respons(new Uint8Array(0), { ok: false, status: 500 }), nu: () => t });
  for (let i = 0; i < 10; i++) {
    t = Math.max(t, ruim.stand().volgendeOp);
    await ruim.tick(true, [line], t);
    const wacht = ruim.stand().volgendeOp - t;
    assert.ok(wacht >= LIVE_BRON.interval * (1 - LIVE_BRON.spreiding) && wacht <= LIVE_BRON.maxInterval + 1, `wachttijd ${wacht}`);
  }
}

// --- de bedrading (buslive.js): de brug, de uitzetter en de terugval ---
{
  // de brug van Electron gaat voor de directe fetch, en zonder een van beide is er geen bron
  let viaBrug = 0, viaFetch = 0;
  const brug = async () => { viaBrug++; return { ok: true, status: 200, bytes: feed(voertuig(bus('9', 100, 1))) }; };
  const omg = { gdeDesktop: { liveBussen: brug }, fetch: async () => { viaFetch++; throw new Error('x'); } };
  const via = await haalLiveBussen({ fetchFn: kiesFetch(omg) });
  assert.ok(via.ok && via.voertuigen[0].id === '9');
  assert.strictEqual(viaBrug, 1); assert.strictEqual(viaFetch, 0, 'de brug gaat voor de directe fetch');
  let direct = 0;
  await haalLiveBussen({ fetchFn: kiesFetch({ fetch: async (u, o) => { direct++; return respons(feed(voertuig(bus('8', 100, 1)))); } }) });
  assert.strictEqual(direct, 1, 'zonder brug vraagt de webversie het zelf op');
  assert.strictEqual(kiesFetch({}), null, 'zonder netwerk geen bron');
  assert.strictEqual(kiesFetch({ __gteWeb: {}, fetch: async () => { throw new Error('mag niet'); } }), null, 'de webbuild slaat de opvraag over (CORS)');

  // de uitzetter: uit = geen opvraag; aan = wel; een devrun vraagt nooit op
  const T0 = 2_000_000_000;
  let t = T0, opgevraagd = 0, gezet = 'niets';
  const zonderNet = maakBusLive({ fetchFn: null, nu: () => t, instellingen: () => ({ liveBussen: true }), toegestaan: () => true });
  assert.strictEqual(zonderNet.tick([line], t), null, 'zonder netwerk geen opvraag');
  assert.strictEqual(zonderNet.bron.stand().aan, false);
  const f = async () => { opgevraagd++; return respons(feedOp(Math.round(t / 1000), voertuig(bus(rit('g505', 1), 400 + opgevraagd * 500, 1, { ts: Math.round(t / 1000) })))); };
  let inst = { liveBussen: false };
  const bl = maakBusLive({ fetchFn: f, nu: () => t, instellingen: () => inst, toegestaan: () => true, zetBron: (b) => { gezet = b; }, opts: { jitter: () => 1 } });
  assert.ok(gezet && typeof gezet.positie === 'function' && typeof gezet.kandidaten === 'function', 'de bron is aan de bus-AI gegeven');
  assert.strictEqual(bl.tick([line], t), null);
  assert.strictEqual(opgevraagd, 0, 'instelling uit: geen opvraag, de bussen rijden hun eigen dienst');
  inst = { liveBussen: true };
  await bl.tick([line], t); t += LIVE_BRON.interval; await bl.tick([line], t);
  assert.strictEqual(opgevraagd, 2);
  assert.ok(bl.bron.positie(rit('g505', 1), t), 'de echte bus is bekend');
  const bl2 = maakBusLive({ fetchFn: async () => { opgevraagd++; return respons(feed()); }, nu: () => t, instellingen: () => ({ liveBussen: true }), toegestaan: () => false });
  assert.strictEqual(bl2.tick([line], t), null);
  assert.strictEqual(opgevraagd, 2, 'een test- of devrun vraagt nooit op');
  // de speler zet de optie tijdens het spel uit: de bussen vallen terug op hun eigen dienst, en er gaat niets meer de deur uit
  inst = { liveBussen: false };
  bl.tick([line], t);
  assert.strictEqual(bl.bron.positie(rit('g505', 1), t), null);
  assert.strictEqual(bl.stand().aantal, 0);
  for (let i = 0; i < 5; i++) { t += LIVE_BRON.maxInterval; bl.tick([line], t); }
  assert.strictEqual(opgevraagd, 2, 'uit is uit: geen enkele opvraag meer');
  bl.stop();
  assert.strictEqual(gezet, null, 'stoppen geeft de eigen dienst terug');
  // buslive.js leest zelf geen opslag of instellingen en heeft geen eigen url: het krijgt alles van buiten
  const bron = fs.readFileSync(new URL('../game/js/buslive.js', import.meta.url), 'utf8');
  assert.ok(!/localStorage|sessionStorage|storagekeys|document\.cookie|navigator\./.test(bron), 'buslive.js leest geen opslag');
  assert.ok(!/https?:\/\//.test(bron), 'geen eigen url: de bron komt uit livebussen.js');
}

// --- testbronnen voor beeldruns (?livebus=...): opname, blok, traag; een onbekende waarde geeft geen bron ---
{
  const gevraagd = [];
  // twee bestanden naast het spel; een derde bestaat niet (404)
  const omg = { fetch: async (u) => { gevraagd.push(u); const i = Number(/opname-(\d+)/.exec(u)[1]); return i <= 2 ? respons(fx[i]) : respons(new Uint8Array(0), { ok: false, status: 404 }); } };
  const op = testBron('opname', omg);
  assert.strictEqual(op.opts.interval, OPNAME_INTERVAL);
  const kop = [];
  for (let i = 0; i < 4; i++) { const r = await op.fetchFn(); kop.push(leesFeed(new Uint8Array(await r.arrayBuffer())).kopTs); }
  assert.deepStrictEqual(gevraagd, ['livebus/opname-1.pb', 'livebus/opname-2.pb', 'livebus/opname-3.pb', 'livebus/opname-2.pb', 'livebus/opname-2.pb'], 'de opname in volgorde, daarna de laatste; nooit een url naar buiten');
  assert.ok(kop[0] < kop[1] && kop[1] === kop[2] && kop[2] === kop[3], 'na het laatste bestand steeds het laatste');
  assert.strictEqual((leesFeed(fx[2]).kopTs - leesFeed(fx[1]).kopTs) * 1000, OPNAME_INTERVAL, 'het ritme van de afspeelbron is dat van de opname (vp-2 en vp-3)');
  assert.strictEqual((await haalLiveBussen({ fetchFn: testBron('blok').fetchFn })).reden, 'netwerk', 'geblokkeerd');
  assert.strictEqual((await haalLiveBussen({ fetchFn: testBron('traag').fetchFn, timeout: 20 })).reden, 'time-out', 'traag');
  assert.strictEqual(testBron('iets'), null);
  assert.strictEqual(testBron('echt', {}).fetchFn, null, 'echt zonder netwerk: geen bron');
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  assert.ok(/const liveBussenToegestaan = !\(DEV \|\| FLAGS\.trailer\);/.test(main), 'een testrun vraagt zonder vlag nooit op');
}

// --- de desktop-opvraag (main-proces) heeft dezelfde url en grenzen ---
{
  const cjs = createRequire(import.meta.url)('../desktop/livebussen.cjs');
  assert.strictEqual(cjs.LIVE_URL, LIVE_BRON.url);
  assert.strictEqual(cjs.TIMEOUT, LIVE_BRON.timeout);
  assert.strictEqual(cjs.MAX_BYTES, LIVE_BRON.maxBytes);
  let gezien;
  const bytes = feedOp(1700000000, voertuig(bus('1', 0, 0)), voertuig({ id: 'ver', lat: 51.9, lon: 4.5 }));
  const nepFetch = async (url, o) => { gezien = { url, o }; let gedaan = false; return { ok: true, status: 200, body: { getReader: () => ({ read: async () => (gedaan ? { done: true } : ((gedaan = true), { done: false, value: bytes })) }) } }; };
  const r = await cjs.haalLiveBussen(nepFetch);
  assert.ok(r.ok && r.bytes.length < bytes.length && leesFeed(r.bytes).voertuigen.length === 1, 'het main-proces geeft alleen het gebied door');
  assert.strictEqual(gezien.url, LIVE_BRON.url); assert.strictEqual(gezien.o.method, 'GET'); assert.strictEqual(gezien.o.credentials, 'omit');
  assert.strictEqual((await cjs.haalLiveBussen(async () => { throw new Error('x'); })).ok, false);
  assert.strictEqual((await cjs.haalLiveBussen(async () => ({ ok: false, status: 404 }))).ok, false);
  assert.strictEqual((await cjs.haalLiveBussen(async () => ({ ok: false, status: 429 }))).status, 429, 'de status gaat mee (429: langer wachten)');
  const groot = async () => ({ ok: true, status: 200, body: { getReader: () => ({ read: async () => ({ done: false, value: new Uint8Array(cjs.MAX_BYTES + 1) }) }) } });
  assert.strictEqual((await cjs.haalLiveBussen(groot)).ok, false, 'te groot');
  // een kapot bestand gaat ongeknipt door; de renderer noemt het ongeldig
  const kapot = new Uint8Array([0x12, 0xff, 0x01, 0x00]);
  const rk = await cjs.haalLiveBussen(async () => { let gedaan = false; return { ok: true, status: 200, body: { getReader: () => ({ read: async () => (gedaan ? { done: true } : ((gedaan = true), { done: false, value: kapot })) }) } }; });
  assert.ok(rk.ok && rk.bytes.length === kapot.length);
  assert.strictEqual((await haalLiveBussen({ fetchFn: brugAlsFetch(async () => rk) })).reden, 'ongeldig');
  const pkg = JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
  assert.ok(JSON.stringify(pkg).includes('livebussen.cjs'), 'in het pakket');
  const pre = fs.readFileSync(new URL('../desktop/preload.js', import.meta.url), 'utf8');
  assert.ok(/liveBussen: \(\) => ipcRenderer\.invoke\('gde:live-bussen'\)/.test(pre), 'de brug neemt geen argumenten aan');
}

// review 21-11: de instellingstekst belooft niets wat niet klopt (het IP-adres gaat onvermijdelijk naar de bron)
{
  const menu = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
  assert.ok(!/geen gegevens van jou/.test(menu), 'geen te sterke privacybelofte bij Live bussen');
  assert.ok(/de bron ziet alleen dat er een verzoek komt/.test(menu), 'de tekst zegt eerlijk wat de bron ziet');
}

// --- het opgenomen antwoord over de echte lijnen van het spel (alleen met een gebouwde wereld) ---
const lijnenBestand = new URL('provincie-bus.json', worldDirUrl());
if (fs.existsSync(lijnenBestand)) {
  const lines = prepareLines(JSON.parse(fs.readFileSync(lijnenBestand, 'utf8')).bus);
  const kopTs = fx.map((b) => leesFeed(b).kopTs * 1000);
  let t = kopTs[0], n = 0;
  const lb = maakLiveBussen({ fetchFn: async () => respons(fx[n++]), nu: () => t, opts: { jitter: () => 1 } });
  const t0 = performance.now();
  await lb.tick(true, lines, t);
  t = kopTs[1]; await lb.tick(true, lines, t);
  const st = lb.stand();
  assert.ok(st.aantal >= 60, `${st.aantal} echte bussen op de lijnen van het spel`);
  // elk nummer op het bord is het nummer uit de bron
  let goed = 0;
  for (const [id, b] of lb._bussen) {
    if (!b.baan) continue;
    const nummers = lijnNummers(id);
    assert.ok(nummers.includes(lijnRef(b.line.ref)), `${id}: lijn ${b.line.ref} op het bord`);
    goed++;
  }
  assert.strictEqual(goed, st.aantal);
  // de stad: de stadslijnen staan erin
  const stad = [...lb._bussen.values()].filter((b) => b.baan && Math.hypot(b.x, b.y) < 4000);
  assert.ok(stad.length >= 20 && new Set(stad.map((b) => lijnRef(b.line.ref))).size >= 8, `${stad.length} live bussen in de stad op ${new Set(stad.map((b) => b.line.ref)).size} lijnen`);
  // vloeiend tot de derde opvraag (eens per 100 ms), en bij de derde opvraag geen sprong
  const vorige = new Map(); let maxSprong = 0, achteruit = 0;
  for (let tt = kopTs[1]; tt <= kopTs[2] + BLEND_MS; tt += 100) {
    if (tt >= kopTs[2] && n < 3) { t = tt; await lb.tick(true, lines, t); }
    for (const [id] of lb._bussen) {
      const p = lb.positie(id, tt); if (!p) { vorige.delete(id); continue; }   // even geen live bus (eigen dienst): geen sprong van dezelfde bus
      const v = vorige.get(id);
      if (v && v.line === p.line) { maxSprong = Math.max(maxSprong, Math.hypot(p.x - v.x, p.y - v.y)); if ((p.s - v.s) * p.dir < -1e-6) achteruit++; }
      vorige.set(id, p);
    }
  }
  assert.ok(maxSprong <= (MAX_SNELHEID * (1 + INHAAL) + INHAAL_MIN) * 0.1 + 0.05, `hoogstens ${maxSprong.toFixed(2)} m per 100 ms (snelheid plus begrensd inhalen)`);
  assert.strictEqual(achteruit, 0, 'geen bus rijdt achteruit');
  // kosten: koppelen van een opvraag en de per-beeld-vraag (ring rond de speler plus de kaart)
  const kost = performance.now() - t0;
  const tb = performance.now();
  for (let i = 0; i < 300; i++) { lb.kandidaten(0, 1000, 90, 220, 6, t + i * 16); lb.kandidaten(0, 1000, 0, 900, 4, t + i * 16); }
  const perBeeld = (performance.now() - tb) / 300;
  console.log(`livebussen_test: echte lijnen: ${st.aantal} live bussen (stad ${stad.length}); koppelen ${lb.stand().verwerkMs} ms per opvraag; ${perBeeld.toFixed(3)} ms per beeld; alles ${kost.toFixed(0)} ms`);
  assert.ok(perBeeld < 0.5, `per beeld ${perBeeld.toFixed(3)} ms`);
} else console.log('livebussen_test: SKIP echte lijnen (geen gebouwde wereld; zet GAME_WORLD)');

console.log('livebussen_test: ok');
