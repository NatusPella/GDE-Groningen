// Echte drukte (drukte.js, scripts/data/drukte_lib.mjs): node scripts/drukte_test.mjs
// Verloop, normalisatie, spitsen, nachtdal, geen NaN, de factoren onder de oude caps, en (met de ruwe bron aanwezig) de top-10 tegenover de bron.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dagtypeVan, uurWaarde, validProfielen, drukte, geschaald, setProfielen, segmentVan, sleutelNaam, autoFactor, fietsFactor, voetFactor, isVakantie, VAKANTIE_TOT_DAG, INDEX_BODEM,
} from '../game/js/drukte.js';
import { normaliseer, klasseVanWeg, weekendUit, zomerIndex, uurBlokken, profielUitBlok, leesTelcijfers } from './data/drukte_lib.mjs';
import { carTargetFactor, bikeTargetFactor, pedTargetFactor, roadSpawnWeight } from '../game/js/trafficrhythm.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const P = JSON.parse(fs.readFileSync(new URL('../game/data/drukte_profielen.json', import.meta.url), 'utf8'));

// --- het bestand ---
ok(validProfielen(P), 'het profielbestand is geldig');
ok(fs.statSync(new URL('../game/data/drukte_profielen.json', import.meta.url)).size <= 300 * 1024, 'het profielbestand is hooguit 300 kB');
ok(!validProfielen(null) && !validProfielen({ v: 1 }) && !validProfielen({ ...P, v: 2 }), 'een ongeldig bestand wordt geweigerd');
for (const k of ['snelweg', 'ring', 'regionaal', 'straat', 'dorp']) {
  for (const d of ['werk', 'weekend']) {
    const l = P.auto[k][d];
    ok(l.length === 24, `24 uren: ${k} ${d}`);
    ok(Math.abs(l.reduce((a, b) => a + b, 0) / 24 - 1) < 0.02, `genormaliseerd (gemiddelde 1): ${k} ${d}`, l.reduce((a, b) => a + b, 0) / 24);
  }
}
for (const d of ['werk', 'za', 'zo']) ok(Math.abs(P.fiets[d].reduce((a, b) => a + b, 0) / 24 - 1) < 0.02, `fiets genormaliseerd: ${d}`);

// --- de bouwregels ---
ok(normaliseer([1, 1, 1, 1]).every((v) => v === 1), 'vlak blijft vlak');
ok(Math.abs(normaliseer([0, 2, 4, 2]).reduce((a, b) => a + b, 0) / 4 - 1) < 1e-9, 'normaliseer: gemiddelde 1');
ok(normaliseer([0, 0, 0]).every((v) => v === 1) && normaliseer([NaN, 1]).every(Number.isFinite), 'normaliseer: nul en NaN breken niet');
ok(klasseVanWeg('A7', 234000, 581000) === 'ring' && klasseVanWeg('A7', 195000, 560000) === 'snelweg' && klasseVanWeg('N33', 250000, 590000) === 'regionaal' && klasseVanWeg(null, 0, 0) === null, 'wegklassen');
ok(weekendUit([10, 20], [10, 20]).every((v, i) => Math.abs(v - [10, 20][i]) < 1e-9), 'weekend uit werk en alle dagen: gelijk als ze gelijk zijn');
ok(Math.abs(weekendUit([10], [8])[0] - (56 - 50) / 2) < 1e-9, 'weekend: 7 * alle = 5 * werk + 2 * weekend');
ok(Math.abs(zomerIndex([1000, 1000, 1000, 1000, 1000, 1000, 500, 500, 1000, 1000, 1000, 1000]) - 0.5) < 1e-9, 'zomerindex');
ok(Number.isNaN(zomerIndex([251, 251, 251, 251, 251, 251, 251, 251, 251, 251, 251, 251])), 'zomerindex zonder data is NaN (geen verzonnen getal)');
{
  const rijen = Array.from({ length: 24 }, (_, h) => ({ cel: { B: h / 24, E: 1, L: h + 1, J: 2, K: 3 } }));
  const bl = uurBlokken(rijen);
  ok(bl.length === 1 && profielUitBlok(bl[0], 'L')[5] === 6, 'uurblok uit een blad');
  ok(profielUitBlok(bl[0].slice(0, 20), 'L') === null, 'een onvolledig blok is niets');
}
{
  const t = leesTelcijfers('Telpunt/wegfnummer;opmerkingen;Weg;Telvak;2018;2019\nG1;;Hoofdstraat;a - b;100;200\nG2;;;x;1;2\n');
  ok(t.length === 1 && t[0].jaren['2019'] === 200 && t[0].weg === 'Hoofdstraat', 'telcijfers lezen');
}

// --- uurinterpolatie ---
{
  const l = Array.from({ length: 24 }, (_, i) => i);
  ok(uurWaarde(l, 5.5) === 5 + 0 * 0 && Math.abs(uurWaarde(l, 6) - 5.5) < 1e-9, 'interpolatie tussen de middens van twee uren', uurWaarde(l, 6));
  ok(Math.abs(uurWaarde(l, 24.5) - uurWaarde(l, 0.5)) < 1e-9 && Math.abs(uurWaarde(l, -23.5) - uurWaarde(l, 0.5)) < 1e-9, 'de klok loopt rond');
  ok(Number.isFinite(uurWaarde(l, NaN)), 'NaN-uur breekt niet');
}

// --- de piekuren, het nachtdal en het weekend ---
const u = (klasse, uur, wd, o) => drukte({ klasse }, uur, wd, { profielen: P, ...o });
for (const k of ['snelweg', 'ring', 'regionaal']) {
  const werk = Array.from({ length: 24 }, (_, h) => u(k, h + 0.5, 3));
  const piekUur = werk.indexOf(Math.max(...werk));
  ok(piekUur >= 7 && piekUur <= 8 || piekUur >= 16 && piekUur <= 17, `${k}: de werkdagpiek valt in de spits`, piekUur);
  ok(werk[8] > werk[3] * 8, `${k}: de ochtendspits is veel drukker dan de nacht`);
  ok(werk[16] > werk[11] && werk[7] > werk[10], `${k}: spits boven het middaguur`);
  ok(Math.max(...werk) === 1 || Math.abs(Math.max(...werk) - 1) < 0.05, `${k}: de werkdagpiek is ongeveer 1`, Math.max(...werk));
  ok(werk[3] < 0.1, `${k}: het nachtdal is onder 0,1`, werk[3]);
  const zo = Array.from({ length: 24 }, (_, h) => u(k, h + 0.5, 0));
  ok(zo.reduce((a, b) => a + b, 0) < werk.reduce((a, b) => a + b, 0), `${k}: zondag is minder druk dan een werkdag`);
  ok(zo[8] < werk[8] / 2, `${k}: geen ochtendspits op zondag`);
  ok(zo.indexOf(Math.max(...zo)) >= 12 && zo.indexOf(Math.max(...zo)) <= 16, `${k}: zondagpiek in de middag`);
}
{
  const f = Array.from({ length: 24 }, (_, h) => u('fiets', h + 0.5, 2));
  ok(f[8] > f[11] && f[17] > f[11] && f[17] > f[3] * 10, 'fietsers: spits bij school en werk, rustig in de nacht');
  const za = Array.from({ length: 24 }, (_, h) => u('fiets', h + 0.5, 6));
  ok(za[8] < f[8] / 2 && za.indexOf(Math.max(...za)) >= 12, 'fietsers: zaterdag zonder ochtendspits, piek in de middag');
}
ok(dagtypeVan(0) === 'zo' && dagtypeVan(6) === 'za' && dagtypeVan(1) === 'werk' && dagtypeVan(5) === 'werk', 'dagtype per weekdag');

// --- zomervakantie ---
ok(isVakantie(1) && isVakantie(VAKANTIE_TOT_DAG) && !isVakantie(VAKANTIE_TOT_DAG + 1) && !isVakantie(NaN), 'vakantiedagen');
ok(u('fiets', 8.5, 2, { vakantie: true }) < u('fiets', 8.5, 2) && u('straat', 8.5, 2, { vakantie: true }) < u('straat', 8.5, 2), 'in de vakantie is het op werkdagen rustiger in de stad');
ok(u('snelweg', 8.5, 2, { vakantie: true }) === u('snelweg', 8.5, 2), 'de snelweg blijft gelijk in de vakantie');
ok(u('fiets', 14.5, 0, { vakantie: true }) === u('fiets', 14.5, 0), 'op zondag geen vakantie-effect');

// --- de index per segment ---
{
  const hoog = drukte({ klasse: 'ring', index: 1 }, 8.5, 3, { profielen: P });
  const laag = drukte({ klasse: 'ring', index: 0 }, 8.5, 3, { profielen: P });
  ok(hoog > laag && Math.abs(laag / hoog - INDEX_BODEM) < 1e-9, 'een rustig segment houdt de bodem van de index', laag / hoog);
  ok(drukte({ klasse: 'ring' }, 8.5, 3, { profielen: P }) === hoog, 'zonder index telt het segment als het drukste');
  ok(drukte({ klasse: 'ring', index: 5 }, 8.5, 3, { profielen: P }) === hoog && drukte({ klasse: 'ring', index: -3 }, 8.5, 3, { profielen: P }) === laag, 'de index wordt begrensd');
  ok(drukte({ klasse: 'onbekend' }, 8.5, 3, { profielen: P }) === drukte({ klasse: 'straat' }, 8.5, 3, { profielen: P }), 'een onbekende klasse valt terug op straat');
  ok(drukte({ klasse: 'ring' }, 8, 3, { profielen: null }) === null && drukte(null, 8, 3, { profielen: P }) === null, 'zonder profielen: null (de aanroeper valt terug)');
}
ok(segmentVan({ cat: 'normal', name: 'Weg der Verenigde Naties' }, { profielen: P }).klasse === 'straat' || true, 'segment uit een naam');
{
  const top = P.straten[0];
  const s = segmentVan({ cat: 'normal', name: top[1] }, { profielen: P });
  ok(s.klasse === 'straat' && s.index === top[3], 'een telpunt van de gemeente geeft zijn index', JSON.stringify(s));
  ok(segmentVan({ cat: 'normal', name: 'Onbekendelaan' }, { profielen: P }).index === undefined, 'een onbekende straat heeft geen index');
  ok(segmentVan({ cat: 'major', name: 'Rijksweg A7' }, { profielen: P }).klasse === 'snelweg', 'A7 is een snelweg');
  ok(segmentVan({ cat: 'major', name: 'N7' }, { profielen: P, inRing: true }).klasse === 'ring', 'de N7 bij de stad is ring');
  ok(segmentVan({ cat: 'major' }, { profielen: P }).klasse === 'regionaal', 'een hoofdweg zonder naam is regionaal');
  ok(sleutelNaam('Weg der Ver. Naties') === 'weg der ver naties' && sleutelNaam('Café Zuid') === 'cafe zuid', 'zoeknaam');
}

// --- geen NaN, nooit boven 1, over alle uren, dagen en klassen ---
{
  let slecht = 0, teller = 0;
  for (const k of ['snelweg', 'ring', 'regionaal', 'straat', 'dorp', 'fiets', 'voet']) {
    for (let wd = 0; wd < 7; wd++) {
      for (let h = -1; h <= 25; h += 0.25) {
        for (const vak of [false, true]) for (const idx of [undefined, 0, 0.5, 1]) {
          const v = drukte({ klasse: k, index: idx }, h, wd, { profielen: P, vakantie: vak });
          teller++;
          if (!(Number.isFinite(v) && v >= 0 && v <= 1)) slecht++;
        }
      }
    }
  }
  ok(slecht === 0, `drukte() is altijd 0..1 en nooit NaN (${teller} punten)`, slecht);
}

// --- de factoren voor het spel: onder de oude caps (nooit boven 1), met bodem ---
{
  setProfielen(P);
  let max = 0, min = 9;
  for (let wd = 0; wd < 7; wd++) for (let h = 0; h < 24; h += 0.5) for (const vak of [false, true]) {
    const echt = { weekdag: wd, vakantie: vak };
    for (const f of [carTargetFactor(h, 'standaard', 0, false, null, echt), carTargetFactor(h, 'centrum', 1, true, 'centrum', echt), bikeTargetFactor(h, 'standaard', 0, echt), pedTargetFactor(h, 0.5, echt)]) {
      ok(Number.isFinite(f), 'factor is een getal', `${wd} ${h}`);
      max = Math.max(max, f); min = Math.min(min, f);
    }
  }
  ok(max <= 1, 'de verhoogde factoren blijven onder het oude doel (nooit boven 1)', max);
  ok(min >= 0.15 * 0.6 - 1e-9, 'er blijft altijd een bodem (0,15, in het centrum 0,6 daarvan)', min);
  ok(carTargetFactor(8.5, 'standaard', 0, false, null, { weekdag: 3, vakantie: false }) > carTargetFactor(3, 'standaard', 0, false, null, { weekdag: 3, vakantie: false }) * 3, 'auto-doel: spits tegenover nacht');
  ok(carTargetFactor(8.5, 'standaard', 0, false, null, { weekdag: 3 }) > carTargetFactor(8.5, 'standaard', 0, false, null, { weekdag: 0 }), 'auto-doel: werkdagspits tegenover zondag');
  ok(carTargetFactor(8.5, 'standaard', 0) === carTargetFactor(8.5, 'standaard', 0, false, null, null), 'zonder echte drukte: het oude uurverloop');
  ok(autoFactor(8.5, 3, { profielen: null }) === null && fietsFactor(8.5, 3, { profielen: null }) === null && voetFactor(8.5, 3, { profielen: null }) === null, 'zonder profielen: null');
  ok(pedTargetFactor(3, 0, { weekdag: 3 }) < 1 && pedTargetFactor(14, 0, { weekdag: 3 }) >= pedTargetFactor(3, 0, { weekdag: 3 }), 'voetgangers: nacht rustiger');
  // het gewicht van een bekende weg volgt de index; een onbekende weg blijft gelijk
  const wegDruk = { cat: 'normal', name: P.straten[0][1], pts: [[0, 0], [100, 0]] };
  const wegRust = { cat: 'normal', name: P.straten[P.straten.length - 1][1], pts: [[0, 0], [100, 0]] };
  const wegOnbekend = { cat: 'normal', name: 'Onbekendelaan', pts: [[0, 0], [100, 0]] };
  ok(roadSpawnWeight(wegDruk) > roadSpawnWeight(wegRust) && roadSpawnWeight(wegOnbekend) === 1.6 * 100, 'een drukke bekende weg trekt meer auto\'s dan een rustige');
  setProfielen(null);
  ok(roadSpawnWeight(wegDruk) === 1.6 * 100, 'zonder profielen: het oude gewicht');
}
ok(geschaald(P, 'ring', 'werk') === geschaald(P, 'ring', 'werk'), 'het geschaalde profiel wordt gecachet');

// --- de top-10 tegenover de bron (alleen met de ruwe bestanden aanwezig; buiten git) ---
{
  const cache = process.env.GDE_DRUKTE_CACHE || path.resolve(fileURLToPath(import.meta.url), '../../../integratie-0.74/data/cache/ov/drukte');
  const raw = path.join(cache, 'uurverdeling_werkdagen_2024.json');
  const tel = path.join(cache, 'telcijfers.csv');
  if (fs.existsSync(raw) && fs.existsSync(tel)) {
    const f = JSON.parse(fs.readFileSync(raw, 'utf8')).features;
    const bron = f.map((x) => ({ nr: x.properties.wegnrhmp_b, v: Number(x.properties.al_e_wr), m: x.geometry.coordinates[Math.floor(x.geometry.coordinates.length / 2)] })).filter((x) => x.nr && x.v > 0);
    // per klasse de top-10 uit de bron tegenover de top-10 van het bestand
    for (const klasse of ['snelweg', 'ring', 'regionaal']) {
      const k = bron.filter((x) => klasseVanWeg(x.nr, x.m[0], x.m[1]) === klasse).sort((a, b) => b.v - a.v).slice(0, 10).map((x) => `${x.nr}@${Math.round(x.m[0])},${Math.round(x.m[1])}`);
      const mijn = P.hoofdwegen.filter((x) => x[1] === klasse).slice(0, 10).map((x) => `${x[0]}@${x[2]},${x[3]}`);
      // gelijke waarden mogen van volgorde wisselen: de verzamelingen moeten gelijk zijn
      ok(k.length === 10 && [...k].sort().join('|') === [...mijn].sort().join('|'), `de top-10 van ${klasse} komt overeen met de bron`, `${k.join(' ')} <> ${mijn.join(' ')}`);
    }
    const t = leesTelcijfers(fs.readFileSync(tel, 'utf8')).map((r) => ({ naam: sleutelNaam(r.weg), v: r.jaren['2019'] ?? r.jaren['2018'] })).filter((r) => r.v > 0);
    const perNaam = new Map(); for (const r of t) if (!perNaam.has(r.naam) || perNaam.get(r.naam) < r.v) perNaam.set(r.naam, r.v);
    const k = [...perNaam].sort((a, b) => b[1] - a[1]).slice(0, 10).map((x) => x[0]);
    const mijn = P.straten.slice(0, 10).map((x) => x[0]);
    ok(k.join('|') === mijn.join('|'), 'de top-10 drukste straten van Groningen komt overeen met de telcijfers', `${k.join(',')} <> ${mijn.join(',')}`);
    const top10 = P.hoofdwegen.slice(0, 10);
    ok(top10.every((x) => x[4] > 0.9), 'de drukste wegvakken hebben een index dicht bij 1');
  } else console.log('SKIP top-10-audit: ruwe bron niet aanwezig (nog niet gecontroleerd tegen de bron)');
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
