// Wie loopt waar en wanneer (#1460): de verdeling over de vier leeftijdscategorieën (leeftijd.js) per buurt, uur, weekdag en soort plek.
// Pure functies; de buurt komt uit het buurtprofiel (CBS, geaggregeerde klassen per buurt, game/data/buurtprofielen.json): `a` = [0-15, 15-25, 25-45, 45-65, 65+] in procenten,
// `stu` = studenten in % van de inwoners; of de uitkomst van buurtMix (`leeftijd: { kind, jong, volwassen, midden, oud }`, `student` 0..1). Geen buurt: het landelijk gemiddelde.
// weekdag: 0 = zondag .. 6 = zaterdag (calendar.js weekdayOf). Schoolvakantie: dagen 1 tot en met 3 van de verzonnen kalender (opties.dag) of opties.vakantie.
// Hard: kinderen en tieners zijn er niet 's nachts, niet in kroegen, uitgaansgebieden en op industrieterreinen; een bejaarde in het uitgaanscentrum om 02:00 is een kleine kans.

import { CATEGORIEEN, STANDAARD_VERDELING, hulpmiddelVan } from './leeftijd.js';

export const PLEKKEN = Object.freeze(['standaard', 'woonwijk', 'binnenstad', 'studentenwijk', 'universiteit', 'school', 'speelplek', 'park', 'plein', 'zwembad', 'strand',
  'cafe', 'kroeg', 'uitgaan', 'industrie', 'zorgcentrum', 'markt', 'kerk', 'supermarkt', 'station', 'winkelstraat', 'sport',
  'terras', 'studentenstraat', 'academiegebouw', 'roeiclub', 'grotemarkt', 'bankje', 'skatepark']);   // de laatste vier: sfeerbeelden van de eigenaar (19-12) voor de student
// plekken waar nooit een kind of tiener staat (kroegen, clubs, uitgaansgebieden, industrie; ook casino, sekshop, wapenwinkel, politieverhoor: geen straatplek, zie kindveilig.js)
export const PLEKKEN_ZONDER_KINDEREN = Object.freeze(['cafe', 'kroeg', 'uitgaan', 'industrie']);
export const SCHOOLVAKANTIE_DAGEN = 3;
const LANDELIJK = [16, 11, 24, 28, 21];

export const isSchoolvakantie = (dag) => Number.isFinite(dag) && dag >= 1 && dag <= SCHOOLVAKANTIE_DAGEN;
const isWeekend = (wd) => wd === 0 || wd === 6;
// Een schooldag: werkdag buiten de vakantie. School uit rond 15:00.
export const isSchooldag = (weekdag, opties = {}) => !isWeekend(weekdag) && !opties.vakantie && !isSchoolvakantie(opties.dag);
export const isSchooltijd = (uur, weekdag, opties = {}) => isSchooldag(weekdag, opties) && uur >= 8.5 && uur < 15;

// Het grondgetal uit de buurt (aandelen die samen 1 zijn).
export function basisVerdeling(buurt) {
  let k, j, v, m, o, stu = 0;
  if (buurt && buurt.leeftijd) { k = buurt.leeftijd.kind; j = buurt.leeftijd.jong; v = buurt.leeftijd.volwassen; m = buurt.leeftijd.midden; o = buurt.leeftijd.oud; stu = buurt.student || 0; }
  else {
    const a = buurt && Array.isArray(buurt.a) && buurt.a.every(Number.isFinite) ? buurt.a : LANDELIJK;
    const som = a.reduce((s, x) => s + x, 0) || 100;
    [k, j, v, m, o] = a.map((x) => x / som);
    stu = buurt && Number.isFinite(buurt.stu) ? buurt.stu / 100 : 0;
  }
  // 0 tot 15 bevat peuters (ca. 6 van de 16 jaar buiten bereik); 15 tot 25: 2 van de 10 zijn 16-17, 8 van de 10 zijn student; 25 tot 45: ca. 15% is nog 25-27
  const kind = k * 0.62 + j * 0.2;
  const student = Math.max(j * 0.8 + v * 0.15, Math.min(0.6, stu));
  return norm({ kind, student, volwassen: v * 0.85 + m, bejaard: o });
}

function norm(w) {
  let tot = 0;
  for (const c of CATEGORIEEN) tot += Math.max(0, w[c] || 0);
  if (!(tot > 0)) return { ...STANDAARD_VERDELING };
  const o = {};
  for (const c of CATEGORIEEN) o[c] = Math.max(0, w[c] || 0) / tot;
  return o;
}

// Tijdfactoren per categorie. uur 0..24.
function tijdFactor(cat, uur, weekdag, opties) {
  const nacht = uur >= 23 || uur < 5.5, laat = uur >= 21 && uur < 23, ochtend = uur >= 5.5 && uur < 8;
  const vrij = isWeekend(weekdag) || !isSchooldag(weekdag, opties);
  if (cat === 'kind') {
    if (uur >= 22 || uur < 6.5) return 0;                       // nooit 's nachts buiten
    if (uur >= 21) return 0.1;                                  // een tiener op weg naar huis
    if (vrij) return uur < 9 ? 0.25 : uur < 19 ? 1.5 : 0.5;     // weekend en vakantie: de hele dag buiten
    if (uur < 8.5) return uur >= 7.75 ? 2.2 : 0.3;              // naar school
    if (uur < 15) return 0.08;                                  // op school
    if (uur < 16.5) return 2.4;                                 // uit school rond 15:00
    return uur < 19 ? 1.3 : 0.4;
  }
  if (cat === 'student') {
    if (nacht) return 0.5; if (laat) return 1.2; if (ochtend) return 0.5;
    // zomermiddag en -avond meer dan 's ochtends (altijd zomer, constitution 3); vrijdag- en zaterdagavond bij het uitgaan (plekfactor)
    return uur < 11 ? 0.7 : uur >= 14 && uur < 21 ? 1.3 : 1;
  }
  if (cat === 'bejaard') {
    if (nacht) return 0.05; if (laat) return 0.25; if (ochtend) return 0.8;
    return uur >= 9 && uur < 17 ? 1.4 : 1;
  }
  // volwassen
  if (nacht) return 0.5; if (laat) return 0.8;
  return 1;
}

// Plekfactoren: [kind, student, volwassen, bejaard], eventueel met een uurfunctie.
const PLEK = {
  standaard: () => [1, 1, 1, 1],
  woonwijk: () => [1.3, 0.7, 1, 1.2],
  binnenstad: (u) => [0.7, 1.6, 1, 0.9 * (u >= 20 ? 0.5 : 1)],
  studentenwijk: () => [0.4, 3.2, 0.8, 0.4],
  universiteit: (u, wd) => [0.1, isWeekend(wd) ? 1.2 : 4.5, isWeekend(wd) ? 0.4 : 1.2, 0.2],
  school: (u, wd, o) => [isSchooltijd(u, wd, o) ? 1.2 : u >= 14.75 && u < 16 && isSchooldag(wd, o) ? 6 : u >= 7.75 && u < 8.75 && isSchooldag(wd, o) ? 5 : 1, 0.2, 0.9, 0.3],
  speelplek: (u, wd, o) => [isSchooltijd(u, wd, o) ? 0.2 : 6, 0.15, 0.9, 0.4],
  park: (u, wd) => [1.4, (u >= 13 && u < 22 ? 2.4 : 1.2) * (isWeekend(wd) ? 1.3 : 1), 1, 1.8],   // picknickgroepen in het Noorderplantsoen en Stadspark
  plein: () => [1.1, 1.6, 1, 1.1],
  zwembad: (u, wd) => [isWeekend(wd) ? 3.5 : 2.2, 1.3, 1, 0.5],
  strand: () => [2.6, 1.4, 1, 0.8],
  cafe: (u, wd) => [0, (u >= 17 ? 3 : 1) * (u >= 20 && (wd === 5 || wd === 6) ? 1.3 : 1), 1, u >= 20 ? 0.3 : 0.9],
  kroeg: (u) => [0, u >= 17 ? 3.5 : 1.2, 1, u >= 20 ? 0.25 : 0.7],
  uitgaan: (u, wd) => [0, (u >= 21 || u < 5 ? 3.5 : 1.5) * ((wd === 5 || wd === 6 || wd === 0) && (u >= 21 || u < 5) ? 1.3 : 1), 1, u >= 22 || u < 6 ? 0.12 : 0.4],
  industrie: () => [0, 0.5, 1.9, 0.2],
  zorgcentrum: () => [0.1, 0.6, 1.1, 6],
  markt: (u) => [0.8, 0.9, 1, u >= 8 && u < 14 ? 2.5 : 1.1],
  kerk: (u, wd) => [wd === 0 ? 0.9 : 0.4, 0.3, 0.8, wd === 0 ? 4 : 2],
  supermarkt: (u) => [0.5, 0.9, 1.1, u >= 9 && u < 17 ? 1.8 : 1],
  station: () => [0.5, 1.4, 1.3, 0.5],
  winkelstraat: () => [0.8, 1.1, 1.1, 1.2],
  sport: () => [1.6, 1.4, 1, 0.3],
  skatepark: () => [3.5, 1.2, 0.5, 0.1],
  grotemarkt: (u) => [0.6, 1.3, 1, u >= 9 && u < 17 ? 2.2 : 1],   // bankjes en terrassen op de Grote Markt
  bankje: (u) => [0.5, 1, 1, u >= 9 && u < 18 ? 2.6 : 1],
  terras: (u) => [0.5, u >= 12 ? 2.6 : 1.2, 1.1, 0.8],
  studentenstraat: () => [0.3, 3.6, 0.7, 0.3],
  academiegebouw: (u, wd) => [0.1, isWeekend(wd) ? 1.5 : 4, 0.8, 0.5],
  roeiclub: (u, wd) => [0.1, isWeekend(wd) || u >= 16 ? 4 : 2.5, 0.8, 0.1],
};

// De hoofdfunctie. buurt: zie boven (of null); uur: 0..24; weekdag: 0 = zondag; plek: een sleutel uit PLEKKEN; opties: { dag, vakantie }.
// -> { kind, student, volwassen, bejaard }, samen 1. Een plek zonder kinderen geeft altijd kind 0.
export function leeftijdVerdeling(buurt, uur, weekdag, plek = 'standaard', opties = {}) {
  const u = Number.isFinite(uur) ? ((uur % 24) + 24) % 24 : 12;
  const wd = Number.isFinite(weekdag) ? weekdag : 3;
  const basis = basisVerdeling(buurt);
  const f = (PLEK[plek] || PLEK.standaard)(u, wd, opties);
  const w = {};
  CATEGORIEEN.forEach((c, i) => { w[c] = basis[c] * tijdFactor(c, u, wd, opties) * f[i]; });
  if (PLEKKEN_ZONDER_KINDEREN.includes(plek)) w.kind = 0;
  return norm(w);
}

// De soort plek uit het wijkprofiel van de verkeersvloot (trafficfleet.js: student, centrum, industrie, chic, bakfiets, monument, standaard) en wat er in de buurt is.
// nabij: { horeca, school, speelplek, zorg, ... } (booleans of afstanden in m: waar < 40 telt) of null.
export function plekVoorWijk(wijkSleutel, uur, nabij = null) {
  const n = nabij || {};
  const dichtbij = (v) => v === true || (Number.isFinite(v) && v < 40);
  if (dichtbij(n.school)) return 'school';
  if (dichtbij(n.speelplek)) return 'speelplek';
  if (dichtbij(n.zorg)) return 'zorgcentrum';
  if (dichtbij(n.zwembad)) return 'zwembad';
  if (dichtbij(n.strand)) return 'strand';
  if (dichtbij(n.horeca) && (uur >= 22 || uur < 5)) return 'uitgaan';
  switch (wijkSleutel) {
    case 'student': return 'studentenwijk';
    case 'centrum': return 'binnenstad';
    case 'industrie': return 'industrie';
    case 'monument': return 'park';
    case 'chic': case 'bakfiets': return 'woonwijk';
    default: return 'standaard';
  }
}

// De student als groep (sfeerbeelden van de eigenaar, 19-12; alleen afgeleide regels, geen foto's in git): studenten komen vaker in groepjes van 2 tot 6 dan alleen, en doen op een plek
// en tijd iets herkenbaars. Pure functie uit het zaad: { grootte, gedrag, zit }. gedrag: lopen | zitten | picknick | biertafel | lezen | roeien | fietsen | terras;
// zit: waar ze zitten (bank, gras, trap, terras, biertafel). 'picknick' en 'biertafel' vragen een picknick- of biertafelset als rekwisiet: ontbreekt die, dan zitten ze op gras of trap
// (aanbeveling voor de props-agent in docs/LEEFTIJDEN.md). Dranken en eten zijn merkloze flesjes en bekers, geen sigaretten.
const hashg = (seed, k) => { const x = Math.sin(Number(seed) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
export function studentGroep(seed, plek = 'standaard', uur = 14, weekdag = 3) {
  const r = (k) => hashg(seed, 400 + k);
  const avond = uur >= 17 && uur < 24, dag = uur >= 11 && uur < 17;
  const grootte = plek === 'roeiclub' ? 4 + Math.floor(r(1) * 3) : r(1) < 0.18 ? 1 : 2 + Math.floor(Math.pow(r(2), 1.3) * 5);   // 2 tot 6; een op de zes of zeven alleen
  const k = (lijst) => lijst[Math.min(lijst.length - 1, Math.floor(r(3) * lijst.length))];
  let gedrag, zit = null;
  if (plek === 'park') { gedrag = k(dag || avond ? ['picknick', 'picknick', 'zitten', 'lezen', 'lopen'] : ['lopen', 'lezen', 'zitten']); zit = gedrag === 'lopen' ? null : 'gras'; }
  else if (plek === 'studentenstraat') { gedrag = k(avond || dag ? ['biertafel', 'biertafel', 'zitten', 'fietsen', 'lopen'] : ['fietsen', 'lopen']); zit = gedrag === 'biertafel' ? 'biertafel' : gedrag === 'zitten' ? 'trap' : null; }
  else if (plek === 'terras' || plek === 'cafe' || plek === 'kroeg') { gedrag = 'terras'; zit = 'terras'; }
  else if (plek === 'academiegebouw' || plek === 'universiteit') { gedrag = k(['lopen', 'zitten', 'lezen', 'fietsen']); zit = gedrag === 'zitten' || gedrag === 'lezen' ? k(['bank', 'trap']) : null; }
  else if (plek === 'roeiclub') { gedrag = 'roeien'; }
  else if (plek === 'plein' || plek === 'binnenstad') { gedrag = k(['lopen', 'lopen', 'zitten', 'fietsen']); zit = gedrag === 'zitten' ? k(['bank', 'trap']) : null; }
  else { gedrag = k(['lopen', 'lopen', 'fietsen', 'zitten']); zit = gedrag === 'zitten' ? 'bank' : null; }
  if ((plek === 'uitgaan') || (avond && uur >= 22)) { gedrag = 'lopen'; zit = null; }   // 's avonds laat: kleine groepen op weg naar het uitgaan
  return { grootte, gedrag, zit, zomer: true, vrijdagavond: weekdag === 5 && avond };
}

// De bejaarde als groep (sfeerbeelden van de eigenaar, 19-12; alleen afgeleide regels, rookwaren blijven weg): 2 tot 4 samen, overdag en in de zomer, op een bankje of muurtje bij een terras, plein, markt, park of
// zorgcentrum, of langzaam lopend (gang 0,6 tot 0,8) met rollator of stok. Pure functie uit het zaad: { grootte, gedrag, zit, houding, hulpmiddel }.
// gedrag: zitten | lopen_langzaam | rusten (stoppen en even op de rollator zitten) | oversteken (rustig, het verkeer geeft extra marge) | praten.
// houding (zitpose-suggestie voor de animatie-agent, 'bankzitting bejaard'): licht voorovergebogen, handen op de knieen of in de schoot, benen gekruist.
// Wie een hulpmiddel gebruikt is een kwetsbare voetganger (kindveilig.js pedBeschermd).
export function bejaardenGroep(seed, plek = 'standaard', uur = 12, weekdag = 3) {
  const r = (k) => hashg(seed, 500 + k);
  const overdag = uur >= 9 && uur < 18;
  const zorg = plek === 'zorgcentrum';
  const grootte = zorg || plek === 'park' ? 2 + Math.floor(r(1) * 2) : 2 + Math.floor(r(1) * 3);   // zorg en park: 2 tot 3 (met rollator); elders 2 tot 4
  const zitplek = ['terras', 'plein', 'grotemarkt', 'markt', 'park', 'bankje', 'zorgcentrum', 'binnenstad', 'kerk'].includes(plek);
  const kansZit = zitplek && overdag ? 0.55 : 0.1;
  let gedrag = r(2) < kansZit ? 'zitten' : r(3) < 0.5 ? 'lopen_langzaam' : r(3) < 0.75 ? 'rusten' : 'oversteken';
  if (!overdag && gedrag === 'zitten') gedrag = 'lopen_langzaam';
  const hulpmiddel = hulpmiddelVan(seed, zorg ? 4 : 1);
  if (gedrag === 'rusten' && hulpmiddel !== 'rollator') gedrag = 'lopen_langzaam';   // rusten op de rollator kan alleen met een rollator
  const zit = gedrag === 'zitten' ? (plek === 'terras' ? 'terras' : r(4) < 0.5 ? 'bank' : 'muurtje') : gedrag === 'rusten' ? 'rollator' : null;
  const houding = zit ? (r(5) < 0.4 ? 'handen_knie' : r(5) < 0.75 ? 'handen_schoot' : 'benen_gekruist') : null;
  return { grootte, gedrag, zit, houding, hulpmiddel, tempo: hulpmiddel ? 0.6 + 0.2 * r(6) : 0.7 + 0.1 * r(6), voorovergebogen: true, zomer: true };
}

// De tiener als groep (besluit 19-12): groepjes van 2 tot 4 bij school, op pleinen, skate- en sportplekken, bij het zwembad of strand; in de schoolvakantie ook overdag. Pure functie uit het zaad.
export function tienerGroep(seed, plek = 'standaard', uur = 15, weekdag = 3) {
  const r = (k) => hashg(seed, 700 + k);
  const gedrag = plek === 'skatepark' ? 'skaten' : plek === 'sport' ? 'sporten' : plek === 'zwembad' || plek === 'strand' ? 'zwemmen' : r(1) < 0.5 ? 'lopen' : 'zitten';
  return { grootte: 2 + Math.floor(r(2) * 3), gedrag, zit: gedrag === 'zitten' ? (r(3) < 0.5 ? 'bank' : 'trap') : null };
}
