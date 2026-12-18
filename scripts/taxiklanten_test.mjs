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

// klanten die terugkomen (#1676): tevreden wordt stamgast, boos niet; nooit de klant van de vorige rit; hoogstens drie; zonder extra loon
const { onthoudKlant, kiesTerugkeerder, terugkeerTekst, STAMGAST_MAX, TERUG_KANS } = await import('../game/js/taxiklanten.js');
let sg = onthoudKlant([], 'A', 90);
ok(sg.length === 1 && sg[0] === 'A', 'een tevreden klant wordt stamgast');
ok(onthoudKlant(sg, 'A', 30).length === 0, 'een klant die bleek uitstapte komt niet terug');
ok(onthoudKlant(sg, 'B', 60).length === 1, 'een gewone rit maakt geen stamgast');
ok(onthoudKlant(onthoudKlant(onthoudKlant(onthoudKlant([], 'A', 95), 'B', 95), 'C', 95), 'D', 95).join() === 'B,C,D' && STAMGAST_MAX === 3, 'hoogstens drie, de oudste valt eraf');
ok(onthoudKlant(['A', 'B'], 'A', 95).join() === 'B,A', 'dezelfde klant staat maar een keer in de lijst');
ok(kiesTerugkeerder(['A'], 'A', () => 0) === null, 'nooit de klant van de vorige rit');
ok(kiesTerugkeerder([], null, () => 0) === null, 'zonder stamgasten niemand');
ok(kiesTerugkeerder(['A', 'B'], null, () => 0.9) === null, 'boven de kans komt niemand terug');
ok(kiesTerugkeerder(['A', 'B'], null, () => 0.01) === 'A', 'onder de kans komt een stamgast terug');
let terug = 0, sr = 7; const rr = () => (sr = (sr * 1664525 + 1013904223) % 4294967296) / 4294967296;
for (let i = 0; i < 4000; i++) if (kiesTerugkeerder(['A', 'B'], null, rr)) terug++;
ok(Math.abs(terug / 4000 - TERUG_KANS) < 0.04, 'ongeveer drie op de tien keer', String(terug / 4000));
ok(/Terugkerende klant: Oma/.test(terugkeerTekst('Oma')) && !/[A-Za-z]*(?:customer|regular)/.test(terugkeerTekst('Oma')), 'Nederlandse melding');
ok(/kiesTerugkeerder\(/.test(taxi) && /onthoudKlant\(/.test(taxi), 'de taxidienst gebruikt de terugkeer');
console.log(`taxiklanten_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
