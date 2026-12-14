// #1676: klant dichtbij, lopende fooi, Soepel-teller en de nieuwe klanten van de taxi.
//   node scripts/taxiklanten_test.mjs
import { readFileSync } from 'node:fs';
const { kiesKlantDichtbij, DICHTBIJ_M, fooiBereik, fooiTekst, fooiWaarde, soepelTeller, soepelTekst } = await import('../game/js/taxiklanten.js');
const { taxiHudModel } = await import('../game/js/taxistatus.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// klant dichtbij: over 2000 trekkingen wint de nabije klant veel vaker, ver weg blijft mogelijk
const dicht = { id: 'dicht' }, ver = { id: 'ver' }, onbekend = { id: '?' };
const afst = (k) => (k === dicht ? 100 : k === ver ? 3000 : null);
let teller = { dicht: 0, ver: 0, '?': 0 };
let s = 12345; const rng = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
for (let i = 0; i < 3000; i++) teller[kiesKlantDichtbij([dicht, ver, onbekend], afst, rng).id]++;
ok(teller.dicht > teller.ver * 2.5 && teller.dicht > teller['?'] * 2.5, 'de nabije klant wordt veel vaker gekozen', JSON.stringify(teller));
ok(teller.ver > 100, 'een klant ver weg blijft mogelijk', JSON.stringify(teller));
ok(kiesKlantDichtbij([dicht, ver], afst, () => 0.5, dicht) === ver, 'nooit dezelfde klant twee keer achter elkaar');
ok(kiesKlantDichtbij([dicht], afst, () => 0.5, dicht) === dicht, 'bij één klant is de laatste toch de enige keus');
ok(kiesKlantDichtbij([], afst) === null, 'lege lijst geeft null');
ok(kiesKlantDichtbij([dicht, ver], () => NaN, () => 0.99) === ver, 'zonder afstanden gewoon alles even zwaar');
ok(DICHTBIJ_M > 0, 'de dichtbijgrens is een getal');

// lopende fooi volgt het comfort en komt overeen met de drempels van de taxi
ok(fooiBereik(100).max === 16 && fooiBereik(80).min === 8, 'vanaf 80 een grote fooi');
ok(fooiBereik(79).max === 6 && fooiBereik(50).min === 2, 'van 50 tot 79 een kleine fooi');
ok(fooiBereik(49).max === 0 && fooiBereik(NaN).max === 0, 'onder 50 niets');
ok(fooiTekst(90) === 'Grote fooi €8 tot €16', fooiTekst(90));
ok(fooiTekst(20) === 'Geen fooi: rij rustiger', fooiTekst(20));
ok(!/[A-Za-z]*(?:tip|score)\b/.test(fooiTekst(60)), 'geen Engelse woorden', fooiTekst(60));

// Soepel-teller
let t = 0;
t = soepelTeller(t, 'foutloos'); t = soepelTeller(t, 'foutloos'); t = soepelTeller(t, 'foutloos');
ok(t === 3, 'drie foutloze ritten tellen op');
ok(soepelTeller(t, 'pech') === 3, 'pech laat de teller staan');
ok(soepelTeller(t, 'gewoon') === 0, 'een gewone rit zet hem terug');
ok(soepelTekst(1) === '' && soepelTekst(3) === 'Soepel: 3 ritten achter elkaar', 'de tekst begint bij twee');

// bedrading: de taxi gebruikt de nieuwe bron, de strook krijgt de fooiregel en er zijn meer klanten
const taxi = readFileSync(new URL('../game/js/sidejob_taxi.js', import.meta.url), 'utf8');
ok(/kiesKlantDichtbij\(/.test(taxi), 'round() kiest de klant op afstand');
ok(/fooiBereik\(d\.comfort\)/.test(taxi), 'de fooi komt uit fooiBereik');
ok(/soepelTeller\(/.test(taxi), 'de Soepel-teller loopt mee');
const klanten = (taxi.match(/^\s+who: /gm) || []).length;
ok(klanten >= 11, 'minstens elf soorten klanten', String(klanten));
const m = taxiHudModel({ fase: 'meerijden', comfort: 90, afstand: 400, fooi: fooiWaarde(90) });
ok(m.cijfers.some((c) => c.label === 'Fooi' && c.waarde === '€8 tot €16'), 'de strook toont de lopende fooi', JSON.stringify(m.cijfers.map((c) => c.label)));
ok(!taxiHudModel({ fase: 'meerijden', comfort: 90, afstand: 400 }).cijfers.some((c) => c.label === 'Fooi'), 'zonder fooi geen chip');
console.log(`taxiklanten_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
