// Hoe vol de parkeerplekken staan (docs/ECHTE-DATA-PARKEREN.md). Puur en deterministisch: of een plek bezet is hangt alleen van
// (plek, speldag, uur, soort plek) af, nooit van wie kijkt of van een toevalsgetal. Zo zien alle spelers (ook een gast, die de auto's
// van wie het spel opende tekent) dezelfde straat. parkedcars.js vraagt het per plek vlak voor het spawnen en bij het wegrijden.
//
// De bezetting loopt per soort plek door het etmaal (en per werkdag, zaterdag en zondag):
//   woonwijk 's nachts vol (ca. 90%), overdag leger (ca. 55%); kantoor- en bedrijfsterreinen overdag vol, 's nachts leeg;
//   binnenstad en winkelstraten bij openingstijden druk; garages en P+R volgen werk en winkelen; een dorp is rustiger.
// Een plek is bezet als zijn dagwaarde u = h32(plek, dag) kleiner is dan de kans van dat uur. Met een stijgende kans komen er dus
// auto's bij en met een dalende gaan er weg, zonder dat een auto heen en weer springt.
// buurtMix (CBS-profielen) is niet in deze basis: modelGewicht neemt een optionele `mix`-functie (klasse -> gewichten) aan, zodat dat later
// aan te sluiten is zonder dit bestand te wijzigen.
export const KLASSEN = ['woon', 'wijk', 'schil', 'centrum', 'winkel', 'station', 'evenement', 'kantoor', 'terrein', 'garage', 'pr', 'dorp',
  'laad', 'deelauto', 'invalide', 'laden', 'taxi', 'kiss'];

// [uur, kans] knikpunten per soort en dagsoort (werk, za, zo); lineair daartussen, rond om middernacht.
const W = (...p) => p;
const CURVE = {
  woon:     { werk: W([0, .92], [6, .9], [8, .72], [11, .55], [16, .55], [18, .72], [21, .86], [24, .92]), za: W([0, .9], [8, .82], [12, .66], [17, .68], [21, .84], [24, .9]), zo: W([0, .9], [9, .84], [14, .72], [18, .78], [22, .88], [24, .9]) },
  wijk:     { werk: W([0, .85], [6, .83], [8, .6], [11, .45], [16, .45], [18, .64], [21, .78], [24, .85]), za: W([0, .84], [9, .74], [13, .58], [18, .62], [22, .8], [24, .84]), zo: W([0, .84], [10, .76], [15, .62], [20, .74], [24, .84]) },
  schil:    { werk: W([0, .9], [6, .88], [8, .7], [11, .6], [16, .62], [19, .8], [22, .88], [24, .9]), za: W([0, .88], [9, .74], [13, .7], [18, .76], [22, .86], [24, .88]), zo: W([0, .88], [10, .7], [16, .7], [21, .82], [24, .88]) },
  centrum:  { werk: W([0, .45], [6, .36], [8, .55], [10, .84], [13, .94], [17, .92], [20, .78], [23, .55], [24, .45]), za: W([0, .5], [7, .32], [10, .86], [14, .97], [18, .92], [22, .75], [24, .5]), zo: W([0, .46], [8, .3], [12, .6], [15, .8], [18, .7], [22, .55], [24, .46]) },
  winkel:   { werk: W([0, .06], [7, .08], [9, .45], [11, .84], [16, .86], [18, .6], [20, .22], [24, .06]), za: W([0, .06], [8, .12], [10, .72], [13, .96], [17, .86], [19, .4], [24, .06]), zo: W([0, .05], [11, .12], [13, .42], [17, .4], [19, .12], [24, .05]) },
  station:  { werk: W([0, .38], [5, .34], [7, .72], [9, .86], [16, .8], [18, .84], [21, .62], [24, .38]), za: W([0, .4], [8, .5], [14, .62], [21, .55], [24, .4]), zo: W([0, .4], [10, .44], [17, .6], [21, .56], [24, .4]) },
  evenement: { werk: W([0, .12], [8, .22], [12, .34], [17, .3], [20, .5], [23, .22], [24, .12]), za: W([0, .15], [10, .3], [14, .44], [20, .62], [24, .15]), zo: W([0, .1], [12, .3], [18, .4], [24, .1]) },
  kantoor:  { werk: W([0, .04], [6, .05], [7.5, .45], [9, .88], [16, .86], [18, .34], [20, .08], [24, .04]), za: W([0, .03], [9, .12], [14, .16], [20, .05], [24, .03]), zo: W([0, .03], [12, .06], [24, .03]) },
  terrein:  { werk: W([0, .22], [6, .2], [9, .6], [13, .72], [17, .66], [20, .4], [24, .22]), za: W([0, .22], [9, .45], [13, .7], [18, .55], [24, .22]), zo: W([0, .2], [12, .38], [17, .36], [24, .2]) },
  garage:   { werk: W([0, .46], [6, .42], [9, .76], [14, .82], [18, .7], [22, .55], [24, .46]), za: W([0, .5], [9, .6], [14, .86], [20, .72], [24, .5]), zo: W([0, .46], [11, .5], [16, .66], [22, .5], [24, .46]) },
  pr:       { werk: W([0, .1], [6, .16], [8, .8], [16, .82], [19, .46], [22, .16], [24, .1]), za: W([0, .1], [9, .36], [16, .42], [21, .16], [24, .1]), zo: W([0, .1], [12, .3], [17, .3], [24, .1]) },
  dorp:     { werk: W([0, .58], [6, .55], [9, .36], [16, .34], [19, .46], [22, .56], [24, .58]), za: W([0, .56], [9, .44], [15, .42], [21, .54], [24, .56]), zo: W([0, .56], [11, .46], [17, .48], [22, .56], [24, .56]) },
  laad:     { werk: W([0, .72], [7, .66], [10, .44], [17, .46], [21, .64], [24, .72]), za: W([0, .7], [12, .48], [24, .7]), zo: W([0, .7], [12, .5], [24, .7]) },
  deelauto: { werk: W([0, .55], [24, .55]), za: W([0, .55], [24, .55]), zo: W([0, .55], [24, .55]) },
  invalide: { werk: W([0, .3], [9, .4], [15, .4], [24, .3]), za: W([0, .3], [24, .34]), zo: W([0, .28], [24, .3]) },
  laden:    { werk: W([0, .03], [6, .06], [8, .34], [12, .3], [17, .22], [19, .08], [24, .03]), za: W([0, .03], [9, .22], [14, .18], [24, .03]), zo: W([0, .02], [24, .04]) },
  taxi:     { werk: W([0, .55], [5, .35], [9, .3], [18, .34], [23, .6], [24, .55]), za: W([0, .7], [6, .4], [20, .45], [24, .7]), zo: W([0, .68], [8, .35], [24, .6]) },
  kiss:     { werk: W([0, .02], [7.5, .06], [8.5, .4], [9.2, .08], [14.5, .06], [15.5, .4], [16.3, .08], [24, .02]), za: W([0, .02], [24, .03]), zo: W([0, .02], [24, .03]) },
};
export const dagSoort = (jsDag) => (jsDag === 0 ? 'zo' : jsDag === 6 ? 'za' : 'werk'); // JS-weekdag: 0 = zondag

// De kans (0..1) dat een plek van deze soort bezet is op dit uur (0..24) van deze dagsoort.
export function bezettingKans(klasse, uur, soort = 'werk') {
  const c = (CURVE[klasse] || CURVE.woon)[soort] || CURVE.woon.werk;
  const h = ((uur % 24) + 24) % 24;
  for (let i = 1; i < c.length; i++) {
    if (h <= c[i][0]) {
      const a = c[i - 1], b = c[i];
      return a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0] || 1);
    }
  }
  return c[c.length - 1][1];
}

// Geheeltallige hash (0..1), overal gelijk (geen Math.sin): dezelfde uitkomst in elke browser en elke Electron.
export function h32(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA6B) ^ Math.imul(c | 0, 0xC2B2AE35);
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// Bezet deze plek (pid: vast nummer van de plek) op deze speldag en dit uur? De waarde van de plek voor de dag is vast.
export function plekBezet(pid, dag, uur, klasse, soort) {
  return h32(pid, dag | 0, 11) < bezettingKans(klasse, uur, soort);
}

// De kans (0..1) dat een auto op een plek van een soort een bepaald type is: gewicht per modelnaam (hatch, sedan, wagon, van, sport).
// mix(klasse) mag een object met afwijkende gewichten geven (later: buurtMix.js met de CBS-profielen).
const GEWICHT = {
  woon: { wagon: 1.6, sport: 0.6 }, wijk: { wagon: 1.5, sport: 0.5 }, schil: { hatch: 1.4, sport: 0.9 }, centrum: { hatch: 1.5, sport: 1.1, van: 0.8 },
  winkel: { hatch: 1.2, van: 1.4 }, kantoor: { sedan: 1.5, van: 2.2, sport: 0.5 }, terrein: { van: 1.5 }, laden: { van: 5, sport: 0.1, hatch: 0.3 },
  taxi: { sedan: 3, wagon: 2, sport: 0.1, van: 0.4 }, invalide: { wagon: 1.6, hatch: 1.4, sport: 0.2, van: 0.6 }, dorp: { wagon: 1.4, van: 1.1, sport: 0.4 },
  laad: { sedan: 1.6, hatch: 1.4, van: 0.3 }, deelauto: { hatch: 2.5, van: 0.3, sport: 0.1 },
};
// namen: de modelnamen in de volgorde van MODELS; geeft de index voor u in 0..1.
export function kiesModel(u, klasse, namen, mix = null) {
  const g = (mix && mix(klasse)) || GEWICHT[klasse] || null;
  let tot = 0;
  for (let i = 0; i < namen.length; i++) tot += (g && g[namen[i]]) || 1;
  let t = u * tot;
  for (let i = 0; i < namen.length; i++) { t -= (g && g[namen[i]]) || 1; if (t < 0) return i; }
  return namen.length - 1;
}

// De klasse van een plek, uit wat de data weet. groep: naam uit parkeerdata.GROEPEN; zone: een zone van de gemeente of null;
// terrein: een OSM-terrein (parkeerdata.terreinOp) of null; stedelijk: ligt de plek in de stad (false: dorp of platteland).
export function klasseVan({ groep = 'betaald', zone = null, terrein = null, stedelijk = true }) {
  if (groep === 'invalide') return 'invalide';
  if (groep === 'laden') return 'laden';
  if (groep === 'taxi') return 'taxi';
  if (groep === 'laad') return 'laad';
  if (groep === 'deelauto') return 'deelauto';
  if (groep === 'kiss') return 'kiss';
  if (zone) return zone.klasse && KLASSEN.includes(zone.klasse) ? zone.klasse : 'wijk';
  if (terrein) {
    if (terrein.parkRide) return 'pr';
    if (terrein.type === 2 || terrein.type === 3 || terrein.type === 5 || terrein.type === 7) return 'garage'; // multi-storey, underground, garage, rooftop
    if (terrein.prive || terrein.toegang === 4 || terrein.toegang === 5) return 'kantoor';
    if (terrein.toegang === 2) return 'winkel';
    return stedelijk ? 'terrein' : 'dorp';
  }
  return stedelijk ? 'woon' : 'dorp';
}
