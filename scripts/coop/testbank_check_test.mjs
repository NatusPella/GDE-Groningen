// Test van de keuring van de overige testbank-suites (F3e, #1474): een volledige run slaagt, een stap die niet gebeurde faalt.
// Draaien: node scripts/coop/testbank_check_test.mjs
import assert from 'node:assert/strict';
import * as K from './testbank_check.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const heeft = (r, re) => r.fouten.some((m) => re.test(m));
const schoon = (r, wat) => assert.deepEqual(r.fouten, [], wat + ': ' + r.fouten.join(' | '));
const metType = (lijst, type, f) => lijst.map((e) => (e.type === type ? f(e) : e));
const zonder = (lijst, type) => lijst.filter((e) => e.type !== type);

// ---------------------------------------------------------------- een gewone run: host + 1 gast (route direct)
const net0 = { ws: 0, rtc: 0, fetch: 0 };
const smp = (role, i, extra = {}) => ({ type: 'sample', role, ph: 'wacht', t: i, wall: 1000 + i * 1000, uur: 9 + i / 3600, slot: role === 'host' ? 0 : 1, status: 'ok', desyncN: 0,
  roster: [[0, 'ok'], [1, 'Sanne', 'ok']], partners: [[role === 'host' ? 1 : 0, role === 'host' ? 'Sanne' : 'Wout', 'voet', 0, 0]], me: { char: role === 'host' ? 'tammo' : 'tammo', x: 0, y: 0 },
  companion: role === 'host' ? { char: 'anita', x: 1, y: 1 } : { x: 0.5, y: 0.5 }, ...extra });
const basisE = () => ({
  host: [{ type: 'toestemming', tekst: 'Je IP-adres gaat naar je medespelers', knoppen: ['akkoord', 'nee'], net: net0 }, { type: 'toestemming-wacht', net: net0 }, { type: 'verbonden', net: net0 }, { type: 'hoofdmenu', items: 'verder,samen,instellingen' },
    ...Array.from({ length: 12 }, (_, i) => smp('host', i))],
  gast: [{ type: 'toestemming', net: net0 }, { type: 'toestemming-wacht', net: net0 }, { type: 'verbonden', net: net0 }, { type: 'hoofdmenu', items: 'verder,samen' },
    ...Array.from({ length: 12 }, (_, i) => smp('client', i))],
  gast2: [], gast3: [],
});
const ctxVan = (o = {}) => K.testbankContext({ suite: 'basis', route: 'direct', gasten: 1, expect: 2, namen: ['host', 'gast'], tweede: 'gast', res: [{ result: 'KLAAR', fasen: { wacht: 'ok' } }, { result: 'KLAAR', fasen: {} }], menu: false, ...o });

t('basis: een volledige run slaagt, elke ontbrekende stap faalt', () => {
  schoon(K.keurTestbank('basis', basisE(), ctxVan()), 'basis goed');
  const E = basisE();
  assert.ok(heeft(K.keurTestbank('basis', { ...E, gast: zonder(E.gast, 'verbonden') }, ctxVan()), /beide kanten bereiken/), 'niet verbonden faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, gast: metType(E.gast, 'toestemming', (e) => ({ ...e, net: { ws: 1, rtc: 0, fetch: 0 } })) }, ctxVan()), /vóór akkoord al netwerkverkeer/), 'verkeer vóór akkoord faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, host: metType(E.host, 'sample', (s) => ({ ...s, roster: [[0, 'ok'], [1, 'tammo', 'ok']] })) }, ctxVan()), /als eigen figuur/), 'de gast als Tammo bij de host faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, gast: metType(E.gast, 'sample', (s) => ({ ...s, uur: s.uur + 2 })) }, ctxVan()), /speelklok gast/), 'een klok die 2 u afwijkt faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, gast: metType(E.gast, 'sample', (s) => ({ ...s, companion: { x: 40, y: 0 } })) }, ctxVan()), /ziet Tammo op 40/), 'Tammo op 40 m faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, gast: E.gast.map((e, i) => (e.type === 'sample' && i > 8 ? { ...e, desyncN: 1, desync: ['stage'] } : e)) }, ctxVan()), /desync buiten de afwijkingsfase/), 'een desync faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, gast: metType(E.gast, 'sample', (s) => ({ ...s, partners: [] })) }, ctxVan()), /ziet niet alle 1 medespelers/), 'de medespeler niet zien faalt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, host: [...E.host, { type: 'jserror', msg: 'x is undefined', file: 'a.js', line: 3 }] }, ctxVan()), /host jserror/), 'een jserror faalt');
  assert.ok(heeft(K.keurTestbank('basis', E, ctxVan({ res: [{ result: 'KLAAR' }, { result: 'TIME-OUT' }] })), /gast: TIME-OUT/), 'een venster dat niet klaar is faalt');
  assert.ok(heeft(K.keurTestbank('basis', E, ctxVan({ res: [{ result: 'KLAAR', fasen: { wacht: 'fout' } }, { result: 'KLAAR' }] })), /fase wacht fout/), 'een fase-fout faalt');
});

t('kamer en lijst: de route over de nep-tracker en de nep-broker, zonder IP-adres of kamercode', () => {
  const E = basisE(); const rtc = { ws: 0, rtc: 2, fetch: 0 };
  for (const n of ['host', 'gast']) E[n] = metType(E[n], 'verbonden', (e) => ({ ...e, net: rtc }));
  const kamer = ctxVan({ suite: 'kamer', route: 'kamer', gastCode: 'ABCD-1234', tracker: { gezien: ['{"action":"announce","info_hash":"x"}'], spoor: [] } });
  schoon(K.keurTestbank('kamer', E, kamer), 'kamer goed');
  assert.ok(heeft(K.keurTestbank('kamer', E, { ...kamer, tracker: { gezien: [], spoor: [] } }), /zag niets/), 'geen trackerverkeer faalt');
  assert.ok(heeft(K.keurTestbank('kamer', E, { ...kamer, tracker: { gezien: ['{"ip":"192.168.1.20"}'], spoor: [] } }), /IP-adres/), 'een IP-adres bij de tracker faalt');
  assert.ok(heeft(K.keurTestbank('kamer', E, { ...kamer, tracker: { gezien: ['ABCD1234'], spoor: [] } }), /kamercode/), 'de kamercode bij de tracker faalt');
  assert.ok(heeft(K.keurTestbank('kamer', basisE(), kamer), /kamerroute zonder WebRTC/), 'de kamerroute zonder WebRTC faalt');
  const lijst = { ...kamer, suite: 'lijst', mqtt: [{ topic: 'gde/lijst/abc', bytes: 120, tekst: '{"naam":"Samen","n":2}' }] };
  schoon(K.keurTestbank('lijst', E, lijst), 'lijst goed');
  assert.ok(heeft(K.keurTestbank('lijst', E, { ...lijst, mqtt: null }), /geen nep-MQTT-broker/), 'de lijst zonder broker faalt (was stil)');
  assert.ok(heeft(K.keurTestbank('lijst', E, { ...lijst, mqtt: [{ topic: 'gde/lijst/abc', bytes: 120, tekst: '10.0.0.4:41234' }] }), /IP-adres in de aankondiging/));
});

// ---------------------------------------------------------------- de suites met eigen stappen
t('verhaal: de host haalt M08 en de gasten zien de opdrachten', () => {
  const E = basisE();
  E.host.push(...['M01', 'M02', 'M05', 'M08'].map((id) => ({ type: 'step', event: 'begin', id })));
  E.gast = E.gast.map((e, i) => (e.type === 'sample' ? { ...e, hm: ['-', 'M01 | weg', 'M02 | bus', 'M05 | markt'][i % 4] } : e));
  const ctx = ctxVan({ suite: 'verhaal' });
  schoon(K.keurTestbank('verhaal', E, ctx), 'verhaal goed');
  assert.ok(heeft(K.keurTestbank('verhaal', { ...E, host: E.host.filter((e) => !(e.type === 'step' && e.id === 'M08')) }, ctx), /haalde M08 niet/));
  assert.ok(heeft(K.keurTestbank('verhaal', { ...E, gast: metType(E.gast, 'sample', (s) => ({ ...s, hm: '-' })) }, ctx), /te weinig opdrachtmeldingen/));
});

t('F3i: na een overdracht is de gastheer zelf gast; hoe hij zijn gast zag, telt van vóór de wissel', () => {
  const E = basisE();
  E.host.push(...Array.from({ length: 4 }, (_, i) => smp('client', 20 + i, { slot: 1, partners: [[0, 'Sanne', 'voet', 0, 0]] }))); // na de wissel: plek 0 is de nieuwe host
  assert.ok(!heeft(K.keurTestbank('basis', E, ctxVan()), /ziet de gast als zichzelf/), 'de stand van vóór de wissel telt');
  assert.ok(heeft(K.keurTestbank('basis', { ...E, host: metType(E.host, 'sample', (q) => (q.role === 'host' ? { ...q, partners: [[1, 'Tessa', 'voet', 0, 0]] } : q)) }, ctxVan()), /ziet de gast als zichzelf/), 'de gast als Tessa faalt nog steeds');
});

t('overdracht: de gast wordt host, de oude host gast, iedereen ziet iedereen; alleen meespelende gasten tellen', () => {
  const E = basisE();
  E.host.push({ type: 'overdracht-bod', r: { ok: true } }, { type: 'gastbijbaan-stand', rol: 'host' }, { type: 'gastbijbaan-stand', rol: 'client' });
  E.gast.push({ type: 'overdracht-j' }, { type: 'gastbijbaan-stand', rol: 'host' });
  const ctx = ctxVan({ suite: 'overdracht', route: 'kamer', tracker: { gezien: ['x'], spoor: [] } });
  const r = K.keurOverdracht(E, ctx);
  schoon(r, 'overdracht goed');
  assert.ok(heeft(K.keurOverdracht({ ...E, gast: E.gast.filter((e) => e.type !== 'overdracht-j') }, ctx), /kreeg de vraag niet/));
  assert.ok(heeft(K.keurOverdracht({ ...E, gast: [...E.gast, { type: 'gastbijbaan-stand', rol: 'client' }] }, ctx), /geen host geworden/));
  assert.ok(heeft(K.keurOverdracht({ ...E, gast: metType(E.gast, 'sample', (s) => ({ ...s, partners: [[0, 'Wout'], [2, 'Wout']] })) }, ctx), /dubbele speler/));
  assert.ok(heeft(K.keurOverdracht(E, { ...ctx, namen: ['host', 'gast', 'gast2'], expect: 3 }), /gast2 is niet bij de nieuwe host/), 'een meespelende gast2 die niet volgt faalt');
});

t('langweg: terug na het hervatvenster, de wereld loopt en de host ziet de gast', () => {
  const E = basisE();
  E.gast.push({ type: 'herverbind-lang-weg' }, { type: 'herverbind-klaar', t: 2, wall: 3000, coopNet: true, hold: false });
  E.gast = metType(E.gast, 'sample', (s) => ({ ...s, clock: 100 + s.t }));
  const r = K.keurLangweg(E);
  schoon(r, 'langweg goed');
  assert.ok(heeft(K.keurLangweg({ ...E, gast: zonder(E.gast, 'herverbind-lang-weg') }), /niet lang genoeg weg/));
  assert.ok(heeft(K.keurLangweg({ ...E, gast: metType(E.gast, 'sample', (s) => ({ ...s, clock: 100 })) }), /bevroren wereld/));
  assert.ok(heeft(K.keurLangweg({ ...E, host: metType(E.host, 'sample', (s) => ({ ...s, roster: [[0, 'ok']] })) }), /niet terug als verbonden/));
  assert.ok(heeft(K.keurLangweg({ ...E, gast: zonder(E.gast, 'herverbind-klaar') }), /kwam niet terug/));
});

t('touch: halve en volle stick komen bij de host aan en de gast beweegt', () => {
  const E = basisE();
  E.gast.push({ type: 'touch', ui: true }, { type: 'touch-half', axis: [0.5, 0] }, { type: 'touch-vol', axis: [1, 0] }, { type: 'touch-los', axis: [0, 0] });
  E.host = E.host.map((e, i) => (e.type === 'sample' ? { ...e, ph: 'kijk', ri: [i < 6 ? 0.5 : 1, 0], f1: { x: i, y: 0 } } : e));
  schoon(K.keurTouch(E), 'touch goed');
  assert.ok(heeft(K.keurTouch({ ...E, gast: metType(E.gast, 'touch-los', (e) => ({ ...e, axis: [0.2, 0] })) }), /na loslaten niet nul/));
  assert.ok(heeft(K.keurTouch({ ...E, host: metType(E.host, 'sample', (s) => ({ ...s, f1: { x: 0, y: 0 } })) }), /bewoog niet op de host/));
});

t('ritreis: beide taxiritten komen aan en de ander ziet de rijder zonder gaten', () => {
  const kijk = (wie) => Array.from({ length: 12 }, (_, i) => ({ type: 'rit-zie', wie, tag: 'kijk', f: [i * 10, 0, true], status: 'ok', gap: 50, fps: 50 }));
  const E = { host: [{ type: 'rit-eigen', res: { aangekomen: true } }, ...kijk('gast')], gast: [{ type: 'rit-eigen', res: { aangekomen: true } }, ...kijk('host')] };
  schoon(K.keurRitreis(E), 'ritreis goed');
  assert.ok(heeft(K.keurRitreis({ ...E, gast: metType(E.gast, 'rit-eigen', () => ({ type: 'rit-eigen', res: { aangekomen: false } })) }), /van de gast kwam niet aan/));
  assert.ok(heeft(K.keurRitreis({ ...E, gast: metType(E.gast, 'rit-zie', (e) => ({ ...e, gap: 9000 })) }), /stond 9000 ms stil/));
});

t('alles: elke stap van de rooktest per venster', () => {
  const namen = ['host', 'gast', 'gast2'];
  const per = (n) => [
    { type: 'alles-ping', marks: n === 'gast' ? 0 : 1 }, { type: 'alles-waypoint', heeftDoel: n === 'gast' }, { type: 'alles-zinnen', regels: n === 'gast' ? [] : ['Hier!'] }, { type: 'alles-doel', voorstel: n !== 'gast' },
    { type: 'alles-outfit', codes: ['k3---2'] }, { type: 'alles-tuning' }, { type: 'alles-bezit', skip: true, reden: 'test' }, { type: 'opslagcheck', gde2: false, ip: false }, { type: 'alles-radio' }, { type: 'alles-geld', voor: 100, na: 100 },
    ...(n === 'gast' ? [{ type: 'gastbijbaan-eind', deelde: true }] : []), ...(n === 'host' ? [{ type: 'gastbijbaan-beloning', ok: true }] : [{ type: 'filmpje-gast' }]),
  ];
  const E = Object.fromEntries(namen.map((x) => [x, per(x)]));
  const ctx = ctxVan({ suite: 'alles', namen, expect: 3 });
  schoon(K.keurAlles(E, ctx), 'alles goed');
  assert.ok(heeft(K.keurAlles({ ...E, gast2: metType(E.gast2, 'alles-outfit', () => ({ type: 'alles-outfit', codes: ['k30000'] })) }, ctx), /postuur breed/));
  assert.ok(heeft(K.keurAlles({ ...E, host: [...E.host, { type: 'gastbijbaan-eind', geldWinst: 150 }] }, ctx), /host \(zonder J\) kreeg geld/));
  assert.ok(heeft(K.keurAlles({ ...E, gast: zonder(E.gast, 'alles-tuning') }, ctx), /alles tuning: gast logde niets/));
});

t('net (Electron-gasten): de draaiboekstappen; een rit die niet lukt faalt nu (was "niet beoordeeld")', () => {
  const E = basisE();
  E.gast.push({ type: 'netsim' }, { type: 'netsim', drops: [{ in: 3, out: 2 }] }, ...Array.from({ length: 10 }, (_, i) => smp('client', 20 + i, { ph: 'netsim' })));
  const ctx = ctxVan({ suite: 'net' });
  const r = K.keurNet(E, ctx);
  assert.ok(heeft(r, /rit: de host kon niet instappen/), 'zonder rit-in faalt de rit');
  assert.ok(heeft(r, /late mockgast is niet verbonden/), 'zonder late gast faalt');
  assert.ok(!heeft(r, /netsim op gast liet pakketten vallen/), 'de netsim-stap zelf klopt');
});

t('gasten = 0 (alleen de host in Electron): algemeen en per suite', () => {
  const H = Array.from({ length: 12 }, (_, i) => ({ type: 'sample', t: i }));
  const mock = (slot, extra = {}) => ({ slot, status: 'ok', samples: Array.from({ length: 25 }, (_, i) => ({ t: i, status: 'ok', players: [{ slot: 0, x: 0, y: 0 }, { slot, x: 3, y: 0 }] })), events: [{ k: 'klok' }, { k: 'hash' }], statussen: ['ok'], resync: 0, transport: {}, sim: {}, bot: null, ...extra });
  const ctx = (suite, mocks, o = {}) => K.testbankContext({ suite, gasten: 0, res: [{ result: 'KLAAR', fasen: {} }], mocks, ...o });
  schoon(K.keurTestbank('basis', { host: H }, ctx('basis', [mock(1)])), 'mock-basis goed');
  assert.ok(heeft(K.keurTestbank('basis', { host: H }, ctx('basis', [])), /geen enkele headless gast/), 'zonder gasten faalt (was stil)');
  assert.ok(heeft(K.keurTestbank('basis', { host: H }, ctx('basis', [mock(1, { events: [] })])), /geen klok- en hashberichten/));
  // meerijden: in, rijden, uit naast de deur
  const sam = [{ type: 'meerijden-sample', regel: true, snelheid: 4, nan: [] }];
  const Hm = [...H, { type: 'meerijden-auto' }, { type: 'meerijden-in', regel: true, inVeh: true, bestuurt: true, drv: 'player', b: 1 }, { type: 'meerijden-uit', inVeh: false, bestuurt: false, voertuig: null, rijders: [], drv: null, b: null, deurAfstand: 0.4, uitAfstand: 1.4, halfWid: 0.9 }, { type: 'meerijden-eind', rijders: [], regel: false, gz: 0, z: 0, gereden: 12 }, ...sam];
  const bot = { inOp: true, uitOp: true, nan: 0 };
  schoon(K.keurTestbank('meerijden', { host: Hm }, ctx('meerijden', [mock(1, { bot })])), 'meerijden goed');
  assert.ok(heeft(K.keurTestbank('meerijden', { host: Hm.filter((e) => e.type !== 'meerijden-sample') }, ctx('meerijden', [mock(1, { bot })])), /geen enkele meting/), 'zonder metingen faalt (was stil)');
  assert.ok(heeft(K.keurTestbank('meerijden', { host: metType(Hm, 'meerijden-uit', (e) => ({ ...e, deurAfstand: 3 })) }, ctx('meerijden', [mock(1, { bot })])), /niet naast de deur/));
  // uitelkaar zonder fps-meting faalt nu
  const He = [...H, { type: 'uitelkaar-start', slots: [2, 3] }, { type: 'uitelkaar-a', gezet: true }, { type: 'uitelkaar-b', gezet: true, geladenNa: 4 }, { type: 'uitelkaar-meet', teruggezet: false, fociN: 3, minA: 2, minB: 1, snapshotRondA: 3, snapshotRondB: 2 }, { type: 'uitelkaar-bijgroep', gelukt: true, afstand: 2 }, { type: 'uitelkaar-uit', bTerugNa: 3, fociN: 1 }];
  const m3 = [mock(1), mock(2), mock(3)];
  assert.ok(heeft(K.keurTestbank('uitelkaar', { host: He }, ctx('uitelkaar', m3)), /geen beeldsnelheidsmeting/));
  schoon(K.keurTestbank('uitelkaar', { host: [...He, { type: 'uitelkaar-basis', fps: 60 }, { type: 'uitelkaar-last', fps: 45 }] }, ctx('uitelkaar', m3)), 'uitelkaar goed');
  assert.ok(heeft(K.keurTestbank('uitelkaar', { host: [...He, { type: 'uitelkaar-basis', fps: 60 }, { type: 'uitelkaar-last', fps: 20 }] }, ctx('uitelkaar', m3)), /viel in elkaar/));
  // figuren: een plek die niet gevonden werd is nu een fout (was een notitie)
  const Hf = [...H, { type: 'figuren-start', slots: [2, 3] }, { type: 'figuur-weg', maxD: 140, terugNa: null, eind: 140 }, { type: 'figuur-gebouw', binnen: 0, inWater: 0, gelopen: 5 }];
  const mf = [mock(1), mock(2, { events: [{ k: 'klok' }, { k: 'hash' }, { k: 'melding', tekst: 'Je bent aan het lopen.' }] }), mock(3)];
  assert.ok(heeft(K.keurTestbank('figuren', { host: Hf }, ctx('figuren', mf)), /figuur-water: geen geschikte plek/));
  schoon(K.keurTestbank('figuren', { host: [...Hf, { type: 'figuur-water', binnen: 0, inWater: 0, gelopen: 3 }] }, ctx('figuren', mf)), 'figuren goed');
  // bestuur zonder metingen faalt (was "elke meting" over een lege lijst)
  assert.ok(heeft(K.keurTestbank('bestuur', { host: H }, ctx('bestuur', [mock(1), mock(2)])), /geen enkele meting/));
  // net (headless): gast B met de beloning van A faalt (was `|| true`)
  const nr = K.keurMockNet({ host: H }, ctx('net', [mock(1, { events: [{ k: 'beloning', geld: 250 }] }), mock(2, { events: [{ k: 'beloning', geld: 250 }] })]));
  assert.ok(heeft(nr, /gast B kreeg de beloning van gast A/));
  // verhaal met alleen de host: M08 en de meldingen per headless gast
  const mv = mock(1, { events: [{ k: 'klok' }, { k: 'hash' }, { k: 'weer' }, { k: 'weer' }, { k: 'beloning' }, { k: 'uitslag' }, ...['a', 'b', 'c'].map((l) => ({ k: 'missie', actief: true, label: l }))] });
  schoon(K.keurTestbank('verhaal', { host: [...H, { type: 'step', event: 'begin', id: 'M08' }] }, ctx('verhaal', [mv])), 'verhaal (headless) goed');
  assert.ok(heeft(K.keurTestbank('verhaal', { host: [...H, { type: 'step', event: 'begin', id: 'M08' }] }, ctx('verhaal', [mock(1)])), /te weinig opdrachtmeldingen/));
});

t('opening, borden, overname-klok en wedstrijd: een lege run faalt op de eerste stap, zonder te crashen', () => {
  const leeg = { host: [], gast: [], gast2: [], gast3: [] }, ctx = ctxVan({ suite: 'opening' });
  assert.ok(heeft(K.keurOpening(leeg, ctx), /Samen spelen opent niet de keuze/));
  assert.ok(heeft(K.keurOpening(leeg, { ...ctx, hostSave: true }), /opgeslagen spel van de gastheer ontbreekt/));
  assert.ok(heeft(K.keurBorden(leeg, ctx), /de host brak niets/));
  const E = { host: [{ type: 'borden-host', gebroken: ['bord@1,2'] }], gast: [{ type: 'borden-gast', kapot: [['bord@1,2', true]] }] };
  schoon(K.keurBorden(E, ctx), 'borden goed');
  assert.ok(heeft(K.keurBorden({ ...E, gast: [{ type: 'borden-gast', kapot: [['bord@1,2', false]] }] }, ctx), /nog heel/));
  assert.ok(heeft(K.keurPrivacy({ host: [{ type: 'opslagcheck', gde2: true }], gast: [{ type: 'opslagcheck' }] }, ctx), /privacy: host bewaart/));
  schoon(K.keurOvernameKlok(leeg, ctxVan({ suite: 'overname', namen: ['host', 'gast', 'gast2'] })), 'zonder opvolger geen klokvergelijking');
  assert.ok(heeft(K.keurWedstrijd({ host: [] }, K.testbankContext({ suite: 'wedstrijd', gasten: 0, mocks: [] })), /niet bij de kassa/));
});

t('mockSamenvatting maakt van een headless gast data', () => {
  const m = { session: { slot: 2, status: 'ok' }, log: { samples: [{ t: 1 }], events: [[0.5, { k: 'klok' }]], status: [[0, 'ok'], [3, 'lag']], resync: 1 }, transport: { recv: 5, droppedIn: 0, dropped: 0, bytesIn: 100, bytesOut: 10, socket: {} }, sim: { latency: 0.1 }, bot: { inOp: true } };
  const s = K.mockSamenvatting(m);
  assert.deepEqual(s.events, [{ k: 'klok' }]); assert.deepEqual(s.statussen, ['ok', 'lag']); assert.equal(s.slot, 2); assert.ok(!('socket' in s.transport));
  assert.equal(K.mockSamenvatting(null), null);
  assert.ok(K.TESTBANK_SUITES.length >= 14);
});

t('hoofdmenu (vier spelers, gasten één voor één): geen oud toestemmingsscherm, en de gast blijft zichtbaar als de gasten later vertrekken', () => {
  const E = basisE();
  const zonderToestemming = { ...E, host: E.host.filter((e) => !/^toestemming/.test(e.type)).concat([{ type: 'naamkaart', naam: 'Bouwer', vink: true }]), gast: E.gast.filter((e) => !/^toestemming/.test(e.type)) };
  schoon(K.keurTestbank('basis', zonderToestemming, ctxVan({ hoofdmenu: true })), 'hoofdmenu zonder oud toestemmingsscherm');
  assert.ok(heeft(K.keurTestbank('basis', zonderToestemming, ctxVan({})), /toestemmingsscherm/), 'zonder hoofdmenu blijft het scherm verplicht');
  assert.ok(heeft(K.keurTestbank('basis', { ...zonderToestemming, host: zonderToestemming.host.filter((e) => e.type !== 'naamkaart') }, ctxVan({ hoofdmenu: true })), /naamkaart/), 'het hoofdmenu eist de naamkaart');
  // de host stopt vóór de laatste gast klaar is: zijn laatste samples hebben geen medespeler meer; de keuring neemt de laatste stand mét gast
  schoon(K.keurTestbank('basis', { ...zonderToestemming, host: [...zonderToestemming.host, smp('host', 20, { roster: [[0, 'tammo', 'ok']], partners: [] })] }, ctxVan({ hoofdmenu: true })), 'host zonder gasten aan het eind');
});

console.log(`testbank_check_test: ${n}/${n} ok`);
