// Golf met een hand erin (golf 4): wat een slag een kleine vaardigheid maakt, als pure regels (geen DOM, geen THREE;
// scripts/golfslag_test.mjs). pitchputt.js speelt ze af, puttinglogic.js pitch() neemt het resultaat als invoer.
//
//   1. Het raakmoment: kracht laden en loslaten zet de kracht vast, daarna loopt een streepje terug naar het raakpunt en klik
//      je nog een keer. Hoe dichter bij het raakpunt, hoe rechter en dichter bij de beloofde afstand. Dat vervangt het
//      toeval (de gauss van pitch()) als bron van spreiding. Het zand maakt het venster smaller.
//   2. Hoog of laag: W en S kiezen hoe de bal vliegt (hoog landt zacht en blijft liggen, laag rolt door).
//   3. Wind per baan, dezelfde voor elke speler en elke slag van die baan: een versnelling in de luchtfase.
//   4. De putlijn laat alleen het eerste stuk zien, alleen op Ontspannen de hele lijn.
//   5. Doordrukken: Spatie tijdens de balvlucht en de uitslag drukt het wachten weg.
//   6. Dichtst bij de vlag: drie ballen vanaf dezelfde plek, punten naar de afstand (discgolfext.js ctpPoints).
//
// Samen spelen: elke speler slaat zijn eigen ballen en klikt zijn eigen raakmoment. De afwijking komt uit zijn eigen invoer, dus
// er gaat geen toeval over het net en de slag blijft overal hetzelfde als de invoer hetzelfde is. De wind en het weer van de baan
// komen uit het baannummer (windVoorBaan), dus elke speler heeft dezelfde wind. Voortgang en beloning blijven per speler.
import { makeRng } from './minigamekit.js';
import { LOFT } from './golfphysics.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// --- 1. het raakmoment ----------------------------------------------------------------------------------------------
export const RAAK_DUUR = 0.9;     // s: zo lang loopt het streepje terug
export const RAAK_DOEL = 0.16;    // waar het raakpunt staat (0 = het einde van de balk, 1 = het begin)
export const RAAK_ZUIVER = 0.14;  // |afwijking| tot hier is een zuivere slag
const VENSTER = { gras: 0.16, zand: 0.08 };           // hoe ver (in balk) een slag nog 'helemaal mis' is
const NIVEAU_VENSTER = { ontspannen: 1.5, standaard: 1, uitdagend: 0.75 };
export const raakVenster = (bunker = false, niveau = 'standaard') => (bunker ? VENSTER.zand : VENSTER.gras) * (NIVEAU_VENSTER[niveau] || 1);

// Waar het streepje staat na t seconden: 1 bij het begin, 0 na RAAK_DUUR.
export const raakStand = (t) => clamp(1 - (Number.isFinite(t) ? t : 0) / RAAK_DUUR, 0, 1);

// De afwijking van een klik op tijd t: -1 (veel te vroeg) tot 1 (veel te laat), 0 is het raakpunt. Een klik die uitblijft telt als te laat.
export function raakAfwijking(t, venster = VENSTER.gras) {
  if (!Number.isFinite(t) || t >= RAAK_DUUR) return 1;
  return clamp((RAAK_DOEL - raakStand(t)) / venster, -1, 1);
}

// Wat de afwijking met de slag doet: een draai in de richting (te vroeg draait naar links, te laat naar rechts), een kortere slag
// en een naam. De getallen zijn klein genoeg dat een slechte slag nog op de baan blijft, groot genoeg dat je het ziet.
export const RAAK_YAW = 0.07;     // rad bij afwijking 1 (op 50 m bijna 3,5 m opzij)
export const RAAK_KORT = 0.12;    // een afwijking van 1 kost 12% van de afstand
export function slagVanRaak(afw) {
  const a = clamp(Number.isFinite(afw) ? afw : 1, -1, 1), m = Math.abs(a);
  const zuiver = m <= RAAK_ZUIVER;
  return {
    afw: a, yaw: a * RAAK_YAW, dist: (zuiver ? 1.015 : 1) - RAAK_KORT * m * m, zuiver, kwaliteit: 1 - m,
    tekst: zuiver ? 'Zuiver!' : m < 0.45 ? 'Goed geraakt' : a < 0 ? 'Te vroeg' : 'Te laat',
  };
}

// --- 2. hoog of laag --------------------------------------------------------------------------------------------------
// carry: hoeveel van de gevraagde afstand je haalt (een hoge bal klimt, dus korter); loft in radialen voor lanceer().
export const LOFTEN = Object.freeze({
  laag: { id: 'laag', naam: 'Laag', loft: 0.4, carry: 1.04 },
  normaal: { id: 'normaal', naam: 'Normaal', loft: LOFT, carry: 1 },
  hoog: { id: 'hoog', naam: 'Hoog', loft: 0.86, carry: 0.9 },
});
export const LOFT_VOLGORDE = ['laag', 'normaal', 'hoog'];
export const kiesLoft = (huidig, stap) => LOFT_VOLGORDE[clamp((LOFT_VOLGORDE.includes(huidig) ? LOFT_VOLGORDE.indexOf(huidig) : 1) + (stap > 0 ? 1 : stap < 0 ? -1 : 0), 0, LOFT_VOLGORDE.length - 1)];
export const loftVan = (id) => LOFTEN[id] || LOFTEN.normaal;

// --- 3. wind -------------------------------------------------------------------------------------------------------------
export const WIND_GAIN = 0.2;   // m/s² per m/s windsnelheid (alleen in de lucht)
export const WIND_MAX = 4.2;    // m/s (ongeveer windkracht 3)
export function windVoorBaan(baan, salt = 0) {
  const r = makeRng(7919 + baan * 131 + salt * 17);
  r(); r();
  return { speed: Math.round(r() * WIND_MAX * 10) / 10, dir: Math.round(r() * 2 * Math.PI * 100) / 100 };
}
// De versnelling die de motor (golfphysics.js simulate, optie wind) in de lucht toepast.
export const windVersnelling = (wind) => (wind && wind.speed > 0 ? { x: Math.cos(wind.dir) * wind.speed * WIND_GAIN, y: Math.sin(wind.dir) * wind.speed * WIND_GAIN } : { x: 0, y: 0 });
// De wind ten opzichte van waar je op mikt: mee (+), opzij (rechts +) en de naam voor de HUD. Het veld y van het spel loopt naar het zuiden,
// dus "rechts" is hier hetzelfde als bij slopeText in pitchputt.js (een positieve across valt naar rechts).
export function windOpAim(wind, yaw) {
  const w = windVersnelling(wind), along = w.x * Math.cos(yaw) + w.y * Math.sin(yaw), across = -w.x * Math.sin(yaw) + w.y * Math.cos(yaw);
  const s = wind ? wind.speed : 0;
  return { mee: along / WIND_GAIN, zij: across / WIND_GAIN, speed: s, tekst: s < 0.6 ? 'Windstil' : `Wind ${windKracht(s)} Bft ${Math.abs(across) > Math.abs(along) ? (across > 0 ? 'van links' : 'van rechts') : along > 0 ? 'in de rug' : 'tegen'}` };
}
const windKracht = (s) => Math.round(Math.sqrt(Math.max(0, s)) * 1.1);

// --- 4. de putlijn --------------------------------------------------------------------------------------------------------
export const PUTLIJN_M = 2.2;   // m: zo ver laat de lijn zien waar de bal heen gaat
// Hoeveel punten van een spoor (golfphysics trace: [x, y, hoogte, snelheid]) de lijn toont. Op Ontspannen alles; anders tot PUTLIJN_M boog.
export function putlijnPunten(spoor, niveau = 'standaard') {
  if (!spoor || !spoor.length) return 0;
  if (niveau === 'ontspannen') return spoor.length;
  let s = 0;
  for (let i = 1; i < spoor.length; i++) {
    s += Math.hypot(spoor[i][0] - spoor[i - 1][0], spoor[i][1] - spoor[i - 1][1]);
    if (s >= PUTLIJN_M) return i + 1;
  }
  return spoor.length;
}

// --- 5. doordrukken ----------------------------------------------------------------------------------------------------------
export const VLUG_FACTOR = 4;   // een bal die je doordrukt loopt zo veel keer sneller
// Mag Spatie het wachten wegdrukken? Alleen na je eigen slag (balvlucht, uitslag, einde van de baan), nooit tijdens richten of laden.
export const kanDoordrukken = (fase) => fase === 'ball' || fase === 'landed' || fase === 'holeDone';

// --- 6. dichtst bij de vlag ------------------------------------------------------------------------------------------------------
export const DICHTBIJ = { ballen: 3, afstand: 40, max: 100, val: 22, binnenBonus: 20, binnen: 5 };
// Punten voor één bal die `dist` meter van de vlag bleef liggen (null of NaN: in het water).
export function dichtbijPunten(dist) {
  if (dist == null || !Number.isFinite(dist)) return 0;
  const basis = Math.max(0, DICHTBIJ.max * (1 - dist / DICHTBIJ.val));
  return Math.round(basis + (dist <= DICHTBIJ.binnen ? DICHTBIJ.binnenBonus : 0));
}
// De ronde: de beste bal telt helemaal mee, de andere half.
export function dichtbijRonde(dists) {
  const pts = (dists || []).slice(0, DICHTBIJ.ballen).map(dichtbijPunten).sort((a, b) => b - a);
  const best = Math.min(...(dists || []).filter(Number.isFinite), Infinity);
  return { punten: pts.reduce((a, p, i) => a + (i === 0 ? p : Math.round(p / 2)), 0), beste: best };
}
export const DICHTBIJ_MEDAILLE = [60, 100, 140];   // punten voor brons, zilver, goud
export const dichtbijMedaille = (punten) => DICHTBIJ_MEDAILLE.filter((m) => punten >= m).length;
