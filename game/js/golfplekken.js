// Golf, nieuwe plekken (#1673, #1666): de driving ranges (dichtst bij de vlag) en de midgetgolfbanen, als data en pure regels zonder DOM en zonder THREE
// (scripts/golfplekken_test.mjs). De punten van een range komen uit golfslag.js (dichtbijRonde), de plekken van een range uit de bestaande golfbanen
// (golfVenues), zodat elke range naast een echte baan ligt. De midgetgolfbanen zijn verzonnen banen op drie echte plekken (park, meer, sportpark).
// Samen spelen: elke speler speelt zijn eigen ronde lokaal (per speler, #429: record en medaille in de eigen opslag); een gast doet mee aan een
// wedstrijd via de bestaande golfbeurt (beurt om beurt), de host regelt alleen het net. Een speler die wegvalt laat zijn kaart staan; een late gast begint bij baan 1.
import { dichtbijRonde, dichtbijMedaille, DICHTBIJ } from './golfslag.js';

const kl = (x, a, b) => Math.max(a, Math.min(b, x));

// --- driving range ----------------------------------------------------------------------------------------------------------------
export const RANGE_AANTAL = 4;
export const RANGE_VLAGGEN = Object.freeze([45, 70, 95, 120]);   // m: de vlaggen van de range, de ronde loopt ze langs
// De vier ranges: naast de vier grootste banen (meeste holes, dan op naam, zodat de keuze stabiel is). Een range ligt 60 m naast de afslag van de eerste hole.
export function rangesVoorVenues(venues, aantal = RANGE_AANTAL) {
  const lijst = (venues || []).filter((v) => v && Number.isFinite(v.x) && Number.isFinite(v.y))
    .slice().sort((a, b) => ((b.holes ? b.holes.length : 0) - (a.holes ? a.holes.length : 0)) || String(a.name).localeCompare(String(b.name)));
  return lijst.slice(0, aantal).map((v) => ({ id: 'range-' + v.id, naam: 'Oefenrange bij ' + v.name, x: v.x + 60, y: v.y + 60, venueId: v.id }));
}
// De vlag van bal nummer i in de ronde: de ronde loopt de vlaggen langs, in de volgorde die de plek bepaalt (dezelfde range geeft dezelfde ronde).
export function vlagVoorBal(range, i) {
  const s = String(range && range.id || '');
  let h = 0; for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) >>> 0;
  return RANGE_VLAGGEN[(h + (i | 0)) % RANGE_VLAGGEN.length];
}
// Een ronde: per bal de afstand tot de vlag. De uitslag is de ronde van golfslag.js met medaille en een tekst.
export function rangeUitslag(dists) {
  const r = dichtbijRonde(dists);
  const medaille = dichtbijMedaille(r.punten);
  const tekst = Number.isFinite(r.beste) ? `${r.punten} punten, beste bal ${r.beste.toFixed(1).replace('.', ',')} m van de vlag` : `${r.punten} punten, alles in het water`;
  return { punten: r.punten, beste: r.beste, medaille, tekst, ballen: DICHTBIJ.ballen };
}
export const rangeRecordSleutel = (range) => 'golf-' + (range && range.id || 'range');

// --- midgetgolf -------------------------------------------------------------------------------------------------------------------
// Elke baan is een smalle strook: x dwars (0 = het midden), y in de lengte. De bal start op (0, 0), de kop (het gat) ligt op (kopX, lengte).
// Hindernissen: blok (stilstaande rechthoek) en molen (een rechthoek die heen en weer schuift langs de baan, vaste periode: geen kans).
const baan = (naam, breedte, lengte, par, kopX, hindernissen = []) => Object.freeze({ naam, breedte, lengte, par, kopX, hindernissen: Object.freeze(hindernissen) });
const blok = (x, y, b, d) => ({ soort: 'blok', x, y, b, d });
const molen = (y, b, periode, bereik) => ({ soort: 'molen', y, b, d: 0.5, periode, bereik });
export const MIDGET_PLEKKEN = Object.freeze([
  { id: 'midget-plantsoen', naam: 'Midgetgolf in het Noorderplantsoen', lat: 53.2247, lon: 6.5575, banen: Object.freeze([
    baan('De rechte', 1.4, 9, 2, 0), baan('De hoek', 1.6, 11, 3, 0.5, [blok(-0.3, 5, 1.0, 0.5)]),
    baan('Het eiland', 2.0, 12, 3, 0, [blok(0, 6, 0.8, 0.8)]), baan('De molen', 1.6, 12, 3, 0, [molen(7, 0.9, 3.2, 0.55)]),
    baan('De zigzag', 2.0, 13, 4, -0.4, [blok(-0.5, 4, 1.0, 0.4), blok(0.5, 8, 1.0, 0.4)]), baan('De finale', 2.0, 14, 4, 0.3, [molen(6, 0.9, 2.6, 0.7), blok(0, 10, 0.6, 0.6)]),
  ]) },
  { id: 'midget-meer', naam: 'Midgetgolf aan het Paterswoldsemeer', lat: 53.1745, lon: 6.5560, banen: Object.freeze([
    baan('Het pad', 1.4, 10, 2, 0), baan('De steiger', 1.2, 12, 3, 0, [blok(0.4, 6, 0.6, 0.5)]), baan('De dubbele', 2.0, 12, 3, 0.4, [blok(-0.5, 5, 0.9, 0.4), blok(0.5, 8, 0.9, 0.4)]),
    baan('De molen', 1.6, 12, 3, 0, [molen(6, 0.9, 3.6, 0.5)]), baan('De lange', 1.6, 15, 4, 0, [blok(0, 7, 0.7, 0.5)]), baan('De slot', 2.0, 14, 4, -0.3, [molen(8, 0.9, 2.4, 0.7)]),
  ]) },
  { id: 'midget-sportpark', naam: 'Midgetgolf bij het sportpark', lat: 53.2330, lon: 6.6010, banen: Object.freeze([
    baan('De opwarmer', 1.6, 8, 2, 0), baan('Het hek', 1.6, 11, 3, 0, [blok(0, 5, 1.0, 0.4)]), baan('De zwaai', 2.0, 12, 3, 0, [molen(6, 1.0, 3.0, 0.6)]),
    baan('De smalle', 1.0, 12, 3, 0.2, [blok(-0.2, 7, 0.4, 0.5)]), baan('De trap', 2.0, 13, 4, 0.5, [blok(-0.4, 4, 1.0, 0.4), blok(0.4, 7, 1.0, 0.4), blok(-0.4, 10, 1.0, 0.4)]), baan('De kroon', 2.0, 14, 4, 0, [molen(5, 0.9, 2.2, 0.7), molen(10, 0.9, 3.0, 0.7)]),
  ]) },
]);
export const MIDGET_MAX_SLAGEN = 6;     // na zes slagen is de baan uit (zes telt)
export const MIDGET_KOP_R = 0.11;       // m: de bal valt in de kop als hij binnen deze straal zacht genoeg komt
export const MIDGET_VALSNEL = 1.6;      // m/s: sneller dan dit rolt de bal over de kop
export const MIDGET_MAX_SNELHEID = 7;   // m/s bij volle kracht
const WRIJVING = 1.1;                   // m/s² vertraging
const DT = 1 / 120;

export const molenY = (h, t) => (h.bereik ? Math.sin((2 * Math.PI * t) / h.periode) * h.bereik : 0);   // de dwarse stand van de molenrechthoek op tijd t
const inRechthoek = (px, py, cx, cy, b, d, straal) => Math.abs(px - cx) <= b / 2 + straal && Math.abs(py - cy) <= d / 2 + straal;

// Eén slag op een baan: richting in radialen (0 = recht vooruit, positief naar rechts) en kracht 0..1. Een vaste tijdstap, dus altijd dezelfde uitkomst.
// Geeft de eindstand, of de bal in de kop viel, en hoe lang het duurde. De rand van de baan en de blokken kaatsen terug (70% behouden).
export function midgetSlag(b, start, richting, kracht, t0 = 0) {
  const R = 0.07;
  let x = start.x, y = Math.max(start.y, R);
  const v0 = kl(Number(kracht) || 0, 0, 1) * MIDGET_MAX_SNELHEID;
  let vx = Math.sin(richting) * v0, vy = Math.cos(richting) * v0;
  let t = 0;
  while (t < 20) {
    const v = Math.hypot(vx, vy);
    if (v < 0.05) break;
    const nv = Math.max(0, v - WRIJVING * DT);
    vx *= nv / v; vy *= nv / v;
    let nx = x + vx * DT, ny = y + vy * DT;
    const halve = b.breedte / 2 - R;
    if (nx > halve) { nx = halve; vx = -vx * 0.7; } else if (nx < -halve) { nx = -halve; vx = -vx * 0.7; }
    if (ny < R) { ny = R; vy = -vy * 0.7; } else if (ny > b.lengte + 0.6) { ny = b.lengte + 0.6; vy = -vy * 0.7; }
    for (const h of b.hindernissen) {
      const cx = h.soort === 'molen' ? molenY(h, t0 + t) : h.x;
      if (inRechthoek(nx, ny, cx, h.y, h.b, h.d, R)) {
        // terugkaatsen langs de as waar de bal het minst in zit
        const ox = (h.b / 2 + R) - Math.abs(nx - cx), oy = (h.d / 2 + R) - Math.abs(ny - h.y);
        if (ox < oy) { vx = -vx * 0.7; nx = x; } else { vy = -vy * 0.7; ny = y; }
      }
    }
    x = nx; y = ny; t += DT;
    if (Math.hypot(x - b.kopX, y - b.lengte) <= MIDGET_KOP_R && Math.hypot(vx, vy) <= MIDGET_VALSNEL) return { x: b.kopX, y: b.lengte, binnen: true, duur: t };
  }
  return { x, y, binnen: false, duur: t };
}
// Het streepje van de baan: van de bal naar de kop, zodat een speler weet waarheen (richting 0 = recht vooruit); dit is de hint voor de aanwijzer.
export const richtingNaarKop = (b, pos) => Math.atan2(b.kopX - pos.x, b.lengte - pos.y);

// De scorekaart van een plek: slagen per baan (1 tot MIDGET_MAX_SLAGEN), het totaal en het verschil met par.
export function midgetKaart(plek, slagen) {
  const s = (slagen || []).map((n) => kl(Math.round(Number(n) || MIDGET_MAX_SLAGEN), 1, MIDGET_MAX_SLAGEN));
  const par = plek.banen.reduce((a, b) => a + b.par, 0);
  const totaal = s.reduce((a, n) => a + n, 0);
  return { slagen: s, par, totaal, verschil: totaal - par, klaar: s.length >= plek.banen.length };
}
// Medaille op het verschil met par: goud op of onder par min 2, zilver op par, brons tot par + 4.
export const midgetMedaille = (verschil) => (verschil <= -2 ? 3 : verschil <= 0 ? 2 : verschil <= 4 ? 1 : 0);
export const midgetRecordSleutel = (plek) => 'golf-' + plek.id;
