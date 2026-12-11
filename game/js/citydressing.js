// De stad verandert zichtbaar (G44, #1499, besluit eigenaar 11-12): wat citystate.js als doorgevoerd rekent (een poster, een bord, een
// kraam, een bankje, een buurtfeest), staat nu echt op zijn plek. citystate rekende de dressing al uit (world.stadDressing), maar niemand
// zette hem in de wereld. Dit is het pure deel: waar elke plek ligt, welk prop erbij hoort en welke plekken geprobeerd worden. Geen THREE,
// geen DOM; citydressing3d.js bouwt het, scripts/citydressing_test.mjs bewaakt dat elke plek en elk prop bestaat.
//
// Een verandering is dressing, geen geometrie (citystate.js): een los prop op open grond naast de weg (stadsplan.js kerbSpot, zoals de
// borden van stadsleven.js), alleen in de buurt van de speler gebouwd en weer weggehaald. Niets wordt weggenomen wat er stond.
//
// Samen spelen: de stand is van de speler (zijn eigen verhaal); de wereld is van wie het spel opende. De gastheer zet zijn dressing in
// zijn wereld; een gast bouwt geen dressing (hij ziet zijn veranderingen als herinnering in zijn dagboek, citystate.js) en krijgt die
// van de gastheer (nog) niet over het net: een gedeelde dressing vraagt een veld in de extra wereldstand (coopextra.js).
import { wgsToWorld } from './rdnew.js';
import { FLAT_AT } from './flat_location.js';

// at: [lat, lon] (een echte plek); shop: het soort winkel waarvan de dichtstbijzijnde bij `at` de plek is (shops.js getShopsForRender).
export const PLEKKEN = {
  flatplein: { at: [FLAT_AT[0] + 0.00025, FLAT_AT[1] + 0.0004], naam: 'het plein bij de flat' },
  kiosk_paddepoel: { at: [53.22905, 6.54160], naam: 'winkelcentrum Paddepoel' },
  pinautomaat_paddepoel: { at: [53.22870, 6.54230], naam: 'de pinautomaat in Paddepoel' },
  taxistandplaats: { at: [53.21115, 6.56380], naam: 'de taxistandplaats bij het Hoofdstation' },
  fietsenwinkel: { at: [53.21912, 6.56318], shop: 'fietsen', naam: 'de fietsenwinkel' },
  academiegebouw: { at: [53.21885, 6.56300], naam: 'het Academiegebouw' },
  vismarkt: { at: [53.21720, 6.56420], naam: 'de Vismarkt' },
  warffum_kerkplein: { at: [53.39255, 6.56060], naam: 'het kerkplein van Warffum' },
  bushalte: { at: [53.21060, 6.56780], naam: 'het busstation' },
  grotemarkt: { at: [53.21850, 6.56720], naam: 'de Grote Markt' },
};

// Het prop per soort dressing (ommelandprops3d.js TOWN_BUILD) en een voetafdruk die stadsplan.js kent (PROP_FOOTPRINT) om vrij te zoeken.
export const PROP_OF = {
  poster: { build: 'stad_poster', footprint: 'bloembak' },
  bord: { build: 'stad_bord', footprint: 'bank' },
  kraam: { build: 'stad_kraam', footprint: 'container' },
  bankje: { build: 'stad_bank', footprint: 'bank' },
  buurtfeest: { build: 'stad_buurtfeest', footprint: 'container' },
  extra_bus: { build: 'stad_bord', footprint: 'bank' },
  bloembak: { build: 'stad_bloembak', footprint: 'bloembak' },
};
export const DRESSING_BUILDS = [...new Set(Object.values(PROP_OF).map((p) => p.build))];

// Een dressing (citystate.zichtbareDressing: { id, soort, prop | bevolking, plek, tekst }) -> { id, plek, build, footprint, def } of null.
export function dressingItem(d) {
  if (!d || !d.plek || !PLEKKEN[d.plek]) return null;
  const key = d.prop || d.bevolking;
  const p = PROP_OF[key];
  if (!p) return null;
  const tekst = String(d.tekst || '').slice(0, 40);
  const def = { name: tekst || PLEKKEN[d.plek].naam, sub: d.soort === 'poster' ? '' : PLEKKEN[d.plek].naam };
  return { id: d.id, plek: d.plek, build: p.build, footprint: p.footprint, def };
}

// Het middelpunt van een plek in wereldmeters; een winkelplek pakt de dichtstbijzijnde winkel van die soort (binnen 1,5 km).
export function plekCenter(plek, shops = []) {
  const P = PLEKKEN[plek];
  if (!P) return null;
  const [x, y] = wgsToWorld(P.at[0], P.at[1]);
  if (P.shop && Array.isArray(shops)) {
    let best = null, bd = 1500;
    for (const s of shops) {
      if (!s || s.type !== P.shop || !Number.isFinite(s.x)) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) return { x: best.x, y: best.y };
  }
  return { x, y };
}

// De plekken die geprobeerd worden: het middelpunt en dan twee ringen (8 en 16 m). Twee dressings op dezelfde plek schuiven een
// eigen hoek op (n: het hoeveelste item op die plek), zodat ze niet op elkaar staan.
export function tries(c, n = 0) {
  const out = [[c.x, c.y]];
  for (const r of [8, 16, 26]) for (let k = 0; k < 8; k++) {
    const a = (k / 8 + n * 0.19) * Math.PI * 2;
    out.push([c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]);
  }
  return out;
}

export const SHOW_M = 160;  // binnen zoveel meter wordt een dressing gebouwd
export const DROP_M = 220;  // en voorbij zoveel weer weggehaald
