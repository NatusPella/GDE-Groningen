// Echte data, omgevingsgeluid: game/data/geluid_lden.bin (RIVM-geluidskaarten, docs/GELUID-LDEN.md) en sfx/omgevingsgeluid.js. Puur.
//   node scripts/omgevingsgeluid_test.mjs
import fs from 'node:fs';
import { parseGeluid, lden, omgevingsNiveaus, dbNaarNiveau, klasseNaarDb, BRONNEN, FLOOR_DB, WEG_NABIJ_MIN } from '../game/js/sfx/omgevingsgeluid.js';
import { wgsToWorld } from '../game/js/rdnew.js';
let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${i ? ' (' + i + ')' : ''}`); } };

const file = new URL('../game/data/geluid_lden.bin', import.meta.url);
const buf = fs.readFileSync(file);
ok(buf.length <= 400 * 1024, 'het raster is hoogstens 400 kB', String(buf.length));
const d = parseGeluid(buf);
ok(d.cell === 250 && d.cols * d.rows > 50000, 'rastergrootte 250 m over de provincie', `${d.cols}x${d.rows}`);
ok(Object.keys(d.bronnen).join() === BRONNEN.join(), 'vier bronnen: weg, spoor, industrie, lucht');
let max = 0, met = 0;
for (const b of BRONNEN) { for (const k of d.bronnen[b]) { if (k > max) max = k; if (k) met++; } }
ok(max > 0 && klasseNaarDb(max, d) <= 100, 'klassen binnen het dB-bereik', `max klasse ${max} = ${klasseNaarDb(max, d)} dB`);
ok(met > 20000, 'er zit echt geluid in het raster', String(met));
ok(klasseNaarDb(0, d) === FLOOR_DB && klasseNaarDb(1, d) === 37.5 && klasseNaarDb(10, d) === 60, 'klasse naar dB: 0 = onder 35, 1 = 37,5, 10 = 60');

// mapping naar niveau is monotoon in dB
let vorig = -1, mono = true;
for (let db = 20; db <= 90; db += 0.5) { const v = dbNaarNiveau(db, 42, 72); if (v < vorig) mono = false; vorig = v; }
ok(mono && dbNaarNiveau(30, 42, 72) === 0 && dbNaarNiveau(80, 42, 72) === 1, 'niveau stijgt monotoon met de dB, 0 stil en 1 vol');

// echte punten (WGS84 naar spelframe)
const pt = (la, lo) => wgsToWorld(la, lo);
const a7 = pt(53.202, 6.470);          // de snelweg A7 bij Groningen-Hoogkerk
const akker = pt(53.38, 6.62);         // open akkerland op het Hogeland bij Warffum
const station = pt(53.2112, 6.5640);   // het hoofdstation: spoor en verkeer
const eelde = pt(53.119, 6.579);       // Groningen Airport Eelde
const hoog = omgevingsNiveaus(a7[0], a7[1], 12, { data: d });
const stil = omgevingsNiveaus(akker[0], akker[1], 12, { data: d });
ok(lden('weg', a7[0], a7[1], d) > 65, 'A7: wegverkeer boven 65 dB', lden('weg', a7[0], a7[1], d).toFixed(1));
ok(hoog.weg > 0.8 && hoog.weg > WEG_NABIJ_MIN, 'A7: wegruis klinkt (nooit stilte)', hoog.weg.toFixed(2));
ok(hoog.bed < 0.1, 'A7: het plattelandsbed is zo goed als weg', hoog.bed.toFixed(2));
ok(stil.bed > 0.8 && stil.vogels > 0.8, 'akkerland op het Hogeland: hoog stilte-bed met vogels en wind', `${stil.bed.toFixed(2)}`);
ok(stil.weg < 0.05 && stil.spoor === 0 && stil.industrie === 0 && stil.lucht === 0, 'akkerland: wegruis en de rest ~0');
const sta = omgevingsNiveaus(station[0], station[1], 12, { data: d });
ok(sta.spoor > 0.3, 'hoofdstation: spoorzoem', sta.spoor.toFixed(2));
ok(omgevingsNiveaus(eelde[0], eelde[1], 12, { data: d }).lucht > 0.8, 'Eelde: vliegtuigen');
ok(omgevingsNiveaus(eelde[0], eelde[1], 3, { data: d }).lucht < omgevingsNiveaus(eelde[0], eelde[1], 12, { data: d }).lucht, 'Eelde: \'s nachts minder vliegtuigen');

// nabij een snelweg nooit stilte, ook 's nachts: elk punt boven de nabij-drempel houdt een minimum
let slecht = 0, gezien = 0;
for (let uur = 0; uur < 24; uur += 1) {
  for (let i = 0; i < 40; i++) {
    const x = a7[0] + (i - 20) * 40, y = a7[1] + (i % 7) * 30 - 90;
    if (lden('weg', x, y, d) >= 58) { gezien++; if (omgevingsNiveaus(x, y, uur, { data: d }).weg < WEG_NABIJ_MIN - 1e-9) slecht++; }
  }
}
ok(gezien > 100 && slecht === 0, 'rond de A7 is de wegruis op elk uur minstens het minimum', `${slecht}/${gezien}`);

// bilineair: tussen twee celmiddens ligt de waarde ertussen; buiten het raster FLOOR_DB
const dx = 125, v0 = lden('weg', a7[0], a7[1], d), v1 = lden('weg', a7[0] + dx, a7[1], d);
ok(Number.isFinite(v0) && Number.isFinite(v1) && lden('weg', -1e6, 1e6, d) === FLOOR_DB, 'buiten het raster is het stil');
ok(lden('weg', a7[0], a7[1]) === FLOOR_DB, 'zonder geladen data: stil, geen fout');

// deterministisch en out wordt hergebruikt
const o1 = JSON.stringify(omgevingsNiveaus(a7[0], a7[1], 8.25, { data: d })), o2 = JSON.stringify(omgevingsNiveaus(a7[0], a7[1], 8.25, { data: d }));
ok(o1 === o2, 'deterministisch');
const out = {}; ok(omgevingsNiveaus(a7[0], a7[1], 8, { data: d }, out) === out, 'out wordt hergebruikt');
let alles = true;
for (let uur = 0; uur < 24; uur += 0.5) for (const p of [a7, akker, station, eelde]) { const o = omgevingsNiveaus(p[0], p[1], uur, { data: d }); for (const k in o) if (!(o[k] >= 0 && o[k] <= 1)) alles = false; }
ok(alles, 'alle niveaus liggen tussen 0 en 1');

// koppeling en instelling
const rd = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
ok(/omgevingsgeluid: true/.test(rd('game/js/settings.js')) && /typeof out\.omgevingsgeluid !== 'boolean'/.test(rd('game/js/settings.js')), 'instelling Omgevingsgeluid staat standaard aan en een oud bestand valt terug');
ok(/'omgevingsgeluid'/.test(rd('game/js/settingsrules.js')) && /toggle\('omgevingsgeluid'/.test(rd('game/js/pausemenu.js')), 'de instelling staat in het Geluid-tabblad en heeft een rij');
const amb = rd('game/js/sfx/ambience.js');
ok(/perfOff\('omgevingsgeluid'\)/.test(amb) && /getSettings\(\)\.omgevingsgeluid !== false/.test(amb), 'ambience.js leest de instelling en ?perfoff=omgevingsgeluid');
ok(!/coop|socket|send\(/i.test(rd('game/js/sfx/omgevingsgeluid.js')), 'geen netwerkberichten (lokaal per speler)');

console.log(`omgevingsgeluid_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
