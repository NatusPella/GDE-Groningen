// Blokseinen (#492): de pure regels van game/js/blokseinen.js. Een baanvak tussen twee seinen is
// bezet zolang er een trein in staat (met een marge voor zijn lengte); een trein op een ander
// spoor, achter de eigen trein of in een ander vak blokkeert niet. Beide rijrichtingen.
//   node scripts/blokseinen_test.mjs
import assert from 'node:assert/strict';
import {
  SEIN_OP_ETAPPE, SEIN_MARGE, SEIN_HALF_W, blokgrenzen, baanvakken, vakPunten, wagenOpPunt, vakBezet, seinBeeld, seinKleur, seinPalen, stopMarkers, SEIN_OPZIJ, seinBeeldInBuurt,
} from '../game/js/blokseinen.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const bijna = (a, b, marge = 1e-6) => Math.abs(a - b) <= marge;

// Een recht spoor: booglengte == x, dus punten en wagens zijn eenvoudig na te rekenen.
const recht = (at) => [at, 0];
const stops = [{ name: 'A', s: 0 }, { name: 'B', s: 3000 }, { name: 'C', s: 6000 }];
const vakken = baanvakken(stops, 6000);
const punten = vakken.map((b) => vakPunten(b, recht));
const wagen = (x, len = 20, y = 0, angle = 0) => ({ x, y, angle, len });
const trein = (...cars) => ({ cars });

// --- 1. de grenzen: bij elke halte een sein, op een lange etappe daartussen nog seinen
{
  const g = blokgrenzen(stops, 6000);
  ok(g[0] === 0 && g[g.length - 1] === 6000, `de grenzen lopen van 0 tot 6000: ${g}`);
  ok(g.includes(3000), 'bij halte B staat een sein');
  ok(g.every((s, i) => i === 0 || s > g[i - 1]), 'de grenzen staan in volgorde en zijn uniek');
  ok(g.length > 5, `een etappe van 3000 m krijgt tussenliggende seinen: ${g.length - 1} vakken`);
  let langste = 0;
  for (let i = 1; i < g.length; i++) langste = Math.max(langste, g[i] - g[i - 1]);
  ok(langste <= SEIN_OP_ETAPPE, `geen baanvak langer dan ${SEIN_OP_ETAPPE} m: ${langste.toFixed(0)}`);
  ok(baanvakken([], 0).length === 0 && baanvakken([], -1).length === 0, 'zonder baan geen vakken');
  // de vakken sluiten op elkaar aan en bedekken de hele route
  ok(vakken.length === g.length - 1, 'elk paar grenzen is een vak');
  for (let i = 0; i < vakken.length; i++) {
    if (vakken[i].tot !== g[i + 1] || vakken[i].van !== g[i]) ok(false, `vak ${i} sluit niet aan`);
    if (i) ok(vakken[i].van === vakken[i - 1].tot, `vak ${i} begint niet waar het vorige eindigde`);
  }
}

// --- 2. de punten van een vak: de uiteinden doen mee, fijn genoeg om een trein te raken
{
  const b = { van: 100, tot: 400 };
  const p = vakPunten(b, recht, 10);
  ok(p[0][0] === 100 && p[p.length - 1][0] === 400, 'de punten lopen van het ene tot het andere uiteinde');
  ok(p.every((q, i) => i === 0 || q[0] > p[i - 1][0]), 'de punten staan op volgorde');
  ok(p.every((q, i) => i === 0 || q[0] - p[i - 1][0] <= 10 + 1e-9), 'de punten liggen hooguit 10 m uit elkaar');
}

// --- 3. een wagen raakt een punt binnen zijn lengte plus de marge, zijdelings alleen op zijn eigen spoor
{
  const w = wagen(0, 20);
  ok(wagenOpPunt(w, 0, 0), 'de wagen raakt zijn eigen midden');
  ok(wagenOpPunt(w, 10 + SEIN_MARGE - 0.01, 0), 'net binnen de marge telt mee');
  ok(!wagenOpPunt(w, 10 + SEIN_MARGE + 0.01, 0), 'net buiten de marge telt niet');
  ok(!wagenOpPunt(w, 10 + SEIN_MARGE, -SEIN_HALF_W - 0.01), 'naast het spoor blokkeert niet');
  ok(wagenOpPunt(w, 0, SEIN_HALF_W), 'de rand van het eigen spoor telt mee');
  ok(!wagenOpPunt(null, 0, 0) && !wagenOpPunt({ x: NaN, y: 0, angle: 0, len: 10 }, 0, 0), 'een wagen zonder plek raakt niets');
}

// --- 4. de bezetting: de trein in het vak bezet het, een trein in een ander vak of op een ander spoor niet
{
  // het tweede vak van de route, van 750 tot 1500
  const b = vakken[1];
  const p = punten[1];
  const midden = (b.van + b.tot) / 2;
  ok(!vakBezet(p, []), 'een leeg vak is vrij');
  ok(!vakBezet(p, [trein(wagen(vakken[0].van + (vakken[0].tot - vakken[0].van) / 2, 20))]), 'een trein in het vorige vak bezet dit vak niet');
  ok(!!vakBezet(p, [trein(wagen(midden, 20))]), 'een trein in het vak bezet het');
  ok(!vakBezet(p, [trein(wagen(midden, 20, 6))]), 'een trein op een ander spoor bezet het vak niet');
  // een lange trein met twee wagens die net over de grens steekt, bezet het vak ook
  ok(!!vakBezet(p, [trein(wagen(b.van - 20, 20), wagen(b.van + 5, 20))]), 'een trein die net over de grens steekt, bezet het vak');
  ok(!!vakBezet(p, [trein(wagen(b.tot + 10 + SEIN_MARGE - 0.5, 20))]), 'binnen de marge na het einde telt mee');
  ok(!vakBezet(p, [trein(wagen(b.tot + 10 + SEIN_MARGE + 1, 20))]), 'ver na het einde telt niet mee');
}

// --- 5. het seinbeeld: het eerstvolgende sein voor de neus, rood als het vak erachter bezet is
{
  const c = 1200; // midden in het tweede vak (750..1500); het volgende sein staat op 1500
  const sein = 1500;
  const leeg = seinBeeld({ vakken, punten, treinen: [], c, halfLen: 15, dir: 1 });
  ok(leeg.sein === sein, `het eerstvolgende sein staat op 1500: ${leeg.sein}`);
  ok(bijna(leeg.afstand, sein - (c + 15)), `de afstand telt vanaf de neus: ${leeg.afstand}`);
  ok(!leeg.rood, 'zonder treinen is het sein groen');
  // de trein in het derde vak (1500..2250) maakt het sein op 1500 rood
  const bezet = seinBeeld({ vakken, punten, treinen: [trein(wagen(1700, 20))], c, halfLen: 15, dir: 1 });
  ok(bezet.rood && bezet.bezetter, 'een trein in het vak achter het sein maakt het rood');
  // een trein achter de eigen trein (in het eigen vak) laat het groen
  ok(!seinBeeld({ vakken, punten, treinen: [trein(wagen(1100, 20))], c, halfLen: 15, dir: 1 }).rood, 'een trein achter je laat het sein groen');
  // een trein op een ander spoor naast het bezette vak maakt het niet rood
  ok(!seinBeeld({ vakken, punten, treinen: [trein(wagen(1700, 20, 6))], c, halfLen: 15, dir: 1 }).rood, 'een trein op een ander spoor laat het groen');

  // de andere richting: van 1200 terug naar beneden; het sein is de grens op 750 en het vak erachter is 0..750
  const terug = seinBeeld({ vakken, punten, treinen: [], c, halfLen: 15, dir: -1 });
  ok(terug.sein === 750, `terug is het eerstvolgende sein 750: ${terug.sein}`);
  ok(bijna(terug.afstand, 1200 - 15 - 750), `terug telt de afstand naar beneden: ${terug.afstand}`);
  ok(!terug.rood, 'terug is het sein groen zonder treinen');
  ok(seinBeeld({ vakken, punten, treinen: [trein(wagen(300, 20))], c, halfLen: 15, dir: -1 }).rood, 'terug maakt een trein in het vak onder het sein rood');
  ok(!seinBeeld({ vakken, punten, treinen: [trein(wagen(1700, 20))], c, halfLen: 15, dir: -1 }).rood, 'terug telt een trein boven je niet mee');

  // het einde van de lijn: voorbij het laatste sein is er geen sein meer
  const eind = seinBeeld({ vakken, punten, treinen: [trein(wagen(5000, 20))], c: 5990, halfLen: 15, dir: 1 });
  ok(eind.sein === null && !eind.rood, `na het laatste sein is er geen sein meer: ${eind.sein}`);
  // een trein precies op het sein bezet het vak erachter
  ok(seinBeeld({ vakken, punten, treinen: [trein(wagen(1510, 20))], c, halfLen: 15, dir: 1 }).rood, 'een trein vlak na het sein maakt het rood');
}

// --- 6. de halve treinlengte telt mee: een lange trein ziet het sein eerder
{
  const kort = seinBeeld({ vakken, punten, treinen: [], c: 1400, halfLen: 5, dir: 1 });
  const lang = seinBeeld({ vakken, punten, treinen: [], c: 1400, halfLen: 40, dir: 1 });
  ok(lang.afstand < kort.afstand && bijna(kort.afstand - lang.afstand, 35), `een langere trein staat dichter bij het sein: ${kort.afstand} tegen ${lang.afstand}`);
  // en de neus kan al in het volgende vak staan: dan telt het sein daarna
  const voorbij = seinBeeld({ vakken, punten, treinen: [], c: 1505, halfLen: 40, dir: 1 });
  ok(voorbij.sein === 2250, `met de neus in het volgende vak is het sein daarna aan de beurt: ${voorbij.sein}`);
}

// --- 6. #1632 (G5): geel sein: groen voor jou, maar het sein daarna staat op rood
{
  const c = 1200, a = { vakken, punten, c, halfLen: 15 };
  ok(seinKleur({ ...a, treinen: [], dir: 1 }).kleur === 'groen', 'een vrije lijn: groen');
  ok(seinKleur({ ...a, treinen: [trein(wagen(2600, 20))], dir: 1 }).kleur === 'geel', 'een trein twee vakken verder: geel');
  const g = seinKleur({ ...a, treinen: [trein(wagen(2600, 20))], dir: 1 });
  ok(!g.rood && g.volgendeBezetter, 'geel is niet rood en kent de bezetter erachter');
  ok(seinKleur({ ...a, treinen: [trein(wagen(1700, 20))], dir: 1 }).kleur === 'rood', 'een trein in het vak achter het sein: rood (geen geel)');
  ok(seinKleur({ ...a, treinen: [trein(wagen(2600, 20, 6))], dir: 1 }).kleur === 'groen', 'een trein op een ander spoor: groen');
  ok(seinKleur({ ...a, treinen: [trein(wagen(2600, 20))], dir: -1 }).kleur === 'groen', 'de andere kant op telt een trein die achter je rijdt niet');
  ok(seinKleur({ vakken, punten, c: 3500, halfLen: 15, treinen: [trein(wagen(1800, 20))], dir: -1 }).kleur === 'geel', 'terug: een trein een vak voorbij het volgende sein geeft geel');
  ok(seinKleur({ vakken, punten, c: 6000, halfLen: 0, treinen: [], dir: 1 }).kleur === null, 'voorbij het laatste sein: geen kleur');
}

// --- 7. #1632 (G4, G6): seinpalen en stopmarkers staan naast het spoor, aan de kant van de rijrichting
{
  const palen = seinPalen(vakken, recht);
  ok(palen.length === vakken.length * 2, 'elk vak heeft een paal voor elke rijrichting');
  const omhoog = palen.find((p) => p.dir === 1 && p.vak === vakken[1]);
  ok(bijna(omhoog.at, vakken[1].van) && bijna(omhoog.x, vakken[1].van), 'een paal omhoog staat bij het begin van het vak');
  ok(bijna(Math.abs(omhoog.y), SEIN_OPZIJ), 'de paal staat naast het spoor');
  const terug = palen.find((p) => p.dir === -1 && p.vak === vakken[1]);
  ok(bijna(terug.at, vakken[1].tot) && Math.sign(terug.y) === -Math.sign(omhoog.y), 'een paal terug staat aan de overkant (rechts van zijn eigen rijrichting)');
  const m = stopMarkers(stops, recht);
  ok(m.length === stops.length * 2 && m.filter((x) => x.name === 'B').every((x) => bijna(x.x, 3000)), 'bij elke halte een marker per rijrichting, op de plek van de neus');
  ok(stopMarkers([null, { name: 'x' }], recht).length === 0, 'een halte zonder plek krijgt geen marker');
}

// --- 8. #1695: het beeld langs de baan kiest de palen in de buurt en geeft elke paal de kleur van zijn sein
{
  const palen = seinPalen(vakken, recht), markers = stopMarkers(stops, recht);
  const basis = { palen, markers, vakken, punten, px: 3000, py: 0, straal: 400 };
  const leeg = seinBeeldInBuurt({ ...basis, treinen: [] });
  ok(leeg.palen.length > 0 && leeg.palen.every((p) => Math.abs(p.x - 3000) <= 400 + 1), 'alleen palen binnen de straal');
  ok(leeg.palen.every((p) => p.kleur === 'groen' || p.kleur === null), 'zonder treinen is elk sein groen');
  ok(leeg.markers.length === 2 && leeg.markers.every((m) => m.name === 'B'), 'de markers van halte B staan in de buurt, de andere niet');
  const bezet = seinBeeldInBuurt({ ...basis, straal: 2000, treinen: [trein(wagen(2900, 20))] });
  const naarVak = (dir, sein) => bezet.palen.find((p) => p.dir === dir && bijna(p.at, sein));
  const vakB = vakken.find((v) => v.van <= 2900 && v.tot > 2900);
  ok(naarVak(1, vakB.van).kleur === 'rood', 'het sein voor een bezet vak staat op rood');
  const vorig = vakken.find((v) => bijna(v.tot, vakB.van));
  ok(vorig && naarVak(1, vorig.van) && naarVak(1, vorig.van).kleur === 'geel', 'het sein daarvoor staat op geel');
  ok(seinBeeldInBuurt({ ...basis, treinen: [], max: 3 }).palen.length <= 3, 'het aantal palen is begrensd');
  ok(seinBeeldInBuurt({ ...basis, treinen: [], px: 0, py: 5000 }).palen.length === 0, 'ver van het spoor: niets te tekenen');
}

console.log(fails ? `${fails} failure(s) van ${n}` : `blokseinen: ${n} checks ok`);
process.exit(fails ? 1 : 0);
