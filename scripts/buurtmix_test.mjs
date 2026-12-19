// Test van de buurtprofielen (game/data/buurtprofielen.json, CBS Wijk- en Buurtkaart 2024) en buurtMix(x, y) (game/js/buurtmix.js):
// de opzoeking op plek, de verdelingen op een steekproef, studentenwijken tegen dorpen, de plafonds en de privacy van de data.
import fs from 'node:fs';
import { setBuurtData, buurtDataGeladen, buurtMix, createBuurtIndex, mixVan, kiesLeeftijdsgroep, rolGewichten, aandeel15tot34, fietsAutoVerhouding, npcDichtheid, geluidVanBuurt, TEMPO, LEEFTIJDSGROEPEN, STANDAARD } from '../game/js/buurtmix.js';
let fails = 0, n = 0;
const check = (naam, ok, extra = '') => { n++; if (!ok) { fails++; console.error('FOUT', naam, extra); } };
const url = new URL('../game/data/buurtprofielen.json', import.meta.url);
const raw = fs.readFileSync(url, 'utf8');
const data = JSON.parse(raw);
const kB = Buffer.byteLength(raw) / 1024;
check('bestand 100-400 kB', kB > 100 && kB < 400, kB.toFixed(0));
check('meer dan 1000 buurten', data.buurten.length > 1000, String(data.buurten.length));
// privacy: alleen geaggregeerde velden, geen personen of adressen
const toegestaan = new Set(['c', 'n', 'g', 'x', 'y', 'r', 'i', 'h', 'd', 'a', 'hs', 'e1', 'hk', 'car', 'st', 'w', 'stu', 'ds', 'dsc', 'dh', 'dov', 'bz', 'bh', 'o']);
check('alleen toegestane velden', data.buurten.every((b) => Object.keys(b).every((k) => toegestaan.has(k))));
check('woningwaarde alleen als klasse', data.buurten.every((b) => b.w === null || (b.w >= 1 && b.w <= 5)));
check('geen postcodes in de data', !/\b\d{4}\s?[A-Z]{2}\b/.test(raw));
setBuurtData(data);
check('data geladen', buurtDataGeladen());
const idx = createBuurtIndex(data);
// een punt binnen de omtrek van een buurt
function binnen(b) {
  const o = idx.buurten.find((x) => x.c === b.c);
  if (!o.ring) return [b.x, b.y];
  const [x0, y0, x1, y1] = o.box;
  for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
    const x = x0 + ((x1 - x0) * i) / 40, y = y0 + ((y1 - y0) * j) / 40;
    if (idx.at(x, y) === o) return [x, y];
  }
  return [b.x, b.y];
}
const vind = (deel, gem) => data.buurten.filter((b) => b.n.includes(deel) && (!gem || b.g === gem) && b.i > 0);
// opzoeking: elke genoemde buurt vindt zichzelf terug
let teruggevonden = 0, totaal = 0;
for (const b of data.buurten.filter((x) => x.g === 'Groningen' && x.i > 0)) { totaal++; const [x, y] = binnen(b); if (buurtMix(x, y).code === b.c) teruggevonden++; }
check('stadsbuurten vinden zichzelf (>= 97%)', teruggevonden / totaal >= 0.97, `${teruggevonden}/${totaal}`);
// waar geen data is: de standaard
const buiten = buurtMix(-99999, -99999);
check('buiten de data: standaard', buiten.bekend === false && buiten.stedelijkheid === STANDAARD.st);
// de studentenwijken
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / (xs.length || 1);
const mixes = (namen, gem = 'Groningen') => namen.flatMap((nm) => vind(nm, gem)).map((b) => { const [x, y] = binnen(b); return buurtMix(x, y); });
const studenten = mixes(['Oosterpoort', 'Paddepoel', 'Binnenstad']);
const dorpen = [...mixes(['Hoogkerk']), ...mixes(['Haren'])];
check('studentenwijken gevonden', studenten.length >= 6 && dorpen.length >= 4, `${studenten.length}/${dorpen.length}`);
const s34 = mean(studenten.map(aandeel15tot34)), d34 = mean(dorpen.map(aandeel15tot34));
check('studentenwijken hebben meer 15-34-jarigen dan Hoogkerk en Haren', s34 > d34 + 0.1, `${s34.toFixed(2)} tegen ${d34.toFixed(2)}`);
check('en meer studenten', mean(studenten.map((m) => m.student)) > mean(dorpen.map((m) => m.student)) + 0.05);
check('Haren heeft meer ouderen', mean(mixes(['Haren']).map((m) => m.leeftijd.oud)) > mean(studenten.map((m) => m.leeftijd.oud)) + 0.05);
check('rolgewicht student hoger in de studentenwijk', mean(studenten.map((m) => rolGewichten(m).student)) > mean(dorpen.map((m) => rolGewichten(m).student)) * 2);
check('rolgewicht oudere hoger in Haren', mean(mixes(['Haren']).map((m) => rolGewichten(m).oudere)) > mean(studenten.map((m) => rolGewichten(m).oudere)));
check('de binnenstad heeft minder auto per huishouden dan Haren', mean(mixes(['Binnenstad']).map((m) => m.autoPerHuishouden)) < mean(mixes(['Haren']).map((m) => m.autoPerHuishouden)));
check('fietsverhouding hoger in de studentenwijk', mean(studenten.map((m) => fietsAutoVerhouding(m).ratio)) > mean(dorpen.map((m) => fietsAutoVerhouding(m).ratio)));
check('binnenstad stedelijker en drukker', mean(mixes(['Binnenstad']).map((m) => m.voetgangers)) > mean(dorpen.map((m) => m.voetgangers)) && mean(mixes(['Binnenstad']).map((m) => m.stedelijkheid)) < mean(dorpen.map((m) => m.stedelijkheid)));
check('winkeldichtheid binnenstad > Haren', mean(mixes(['Binnenstad']).map((m) => m.winkeldichtheid)) > mean(mixes(['Haren']).map((m) => m.winkeldichtheid)));
check('geluid stedelijk > dorps', mean(mixes(['Binnenstad']).map((m) => m.geluid)) > mean(dorpen.map((m) => m.geluid)));
// plafonds: nooit boven de prestatiegrens
const alle = data.buurten.map((b) => mixVan(b));
check('npcFactor altijd 0,7..1', alle.every((m) => m.npcFactor >= 0.7 && m.npcFactor <= 1));
check('alle aandelen 0..1', alle.every((m) => [m.student, m.gezin, m.eenpersoons, m.autoAandeel, m.fietsAandeel, m.voetgangers, m.winkeldichtheid, m.geluid].every((v) => v >= 0 && v <= 1)));
check('leeftijdsaandelen tellen op tot 1', alle.every((m) => Math.abs(Object.values(m.leeftijd).reduce((s, v) => s + v, 0) - 1) < 1e-9));
check('npcDichtheid en geluidVanBuurt hangen aan de plek', Math.abs(npcDichtheid(-99999, 0) - 0.775) < 1e-9 && geluidVanBuurt(-99999, 0) === 0.35);
check('tempo per groep: ouderen langzamer', TEMPO.oud < TEMPO.volwassen && TEMPO.kind < TEMPO.jong);
// steekproef: de keuze van de leeftijdsgroep volgt de verdeling (3 buurten, 20.000 trekkingen, vaste rng)
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
for (const nm of ['Oosterpoort', 'Hoogkerk Dorp', 'Haren-Centrum']) {
  const b = data.buurten.find((x) => x.n.includes(nm) && x.i > 0); if (!b) { check('steekproefbuurt ' + nm, false); continue; }
  const m = mixVan(b), r = rng(12345), tel = Object.fromEntries(LEEFTIJDSGROEPEN.map((g) => [g, 0]));
  const N = 20000;
  for (let i = 0; i < N; i++) tel[kiesLeeftijdsgroep(m, r())]++;
  const maxAfw = Math.max(...LEEFTIJDSGROEPEN.map((g) => Math.abs(tel[g] / N - m.leeftijd[g])));
  check(`steekproef ${nm}: verdeling binnen 1,5 procentpunt`, maxAfw < 0.015, maxAfw.toFixed(4));
}
// ontbrekende velden vallen terug zonder NaN
const leeg = mixVan({ c: 'x', n: 'leeg', g: 'g', x: 0, y: 0, r: 100, a: [null, null, null, null, null], st: null, car: null });
check('ontbrekende velden: geen NaN', Object.values(leeg).every((v) => typeof v !== 'number' || Number.isFinite(v)) && Object.values(leeg.leeftijd).every(Number.isFinite));
check('kiesLeeftijdsgroep rand', kiesLeeftijdsgroep(leeg, 0) === 'kind' && LEEFTIJDSGROEPEN.includes(kiesLeeftijdsgroep(leeg, 0.9999)));
if (fails) { console.error(`${fails} van ${n} fout`); process.exit(1); }
console.log(`buurtmix_test: ${n} gevallen ok`);
