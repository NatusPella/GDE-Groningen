// Fans met een groen-witte sjaal (wens eigenaar 29-11): op een wedstrijddag van de stadsclub draagt een groot deel van de voetgangers
// de stadssjaal, rond de Euroborg en bij de horeca nog meer, vlak voor en na de aftrap. Op gewone dagen is het een klein deel.
//
// Groen en wit zijn de stadskleuren van Groningen, algemene kleuren zonder embleem. De club heet in het spel De Noorderlichters
// (voetbalclubs.js, de verzonnen stadsclub in de Euroborg); de echte clubnaam, het echte logo en het echte clubwapen komen nergens voor.
//
// Pure functies, Node-safe, zonder wereld, klok of DOM. Alles is een functie van (zaad van de voetganger, speldag, uur, plek):
// geen Math.random en geen netwerk, dus host en gast rekenen hetzelfde uit (aandeel is monotoon: wie fan is bij 6% blijft fan bij 50%).
// Kosten: een hash per gebouwde voetganger; de sjaal is een kledingdeel van het gedeelde skelet (modularwear.js) en hoort bij de
// ene draw call van de mens. Samen spelen: puur beeld, per apparaat afgeleid uit de gewone klok en kalenderdag van de wereld.
import { weekdayOfGameDay } from './dailyrhythm.js';

export const CITY_COLORS = { green: 0x1f8a4c, white: 0xf2f2ee };   // de stadskleuren, in zomertinten
export const CLUB_NAME = 'De Noorderlichters';                      // de verzonnen stadsclub (voetbalclubs.js, id noorderlichters)
export const EUROBORG = { x: 1804.3, y: 1458.1 };                   // het middelpunt van het veld (voetbal.js CX, CY)
export const NEAR_EUROBORG_M = 450;                                  // zo ver rond het stadion zijn het meer fans
export const NEAR_HORECA_M = 45;

export const BASE_SHARE = 0.06;                                      // een gewone dag
const SATURDAY = 6;
export const KICKOFF = { home: 18, away: 16.5 };

// De wedstrijd van een speldag: 'home' (thuis in de Euroborg), 'away' (uit; de fans kijken in de kroeg) of null.
// Zaterdag: de ene week thuis, de volgende uit (dag 1 is vrijdag 14 augustus, dus de eerste zaterdag is dag 2).
export function matchOnDay(day) {
  const d = Math.floor(Number.isFinite(day) ? day : 1);
  if (weekdayOfGameDay(d) !== SATURDAY) return null;
  return Math.floor((d - 2) / 7) % 2 === 0 ? 'home' : 'away';
}
// Waar zit de wedstrijd in de tijd: 'voor' (vier uur ervoor), 'spel' (de aftrap tot 1u45 later), 'na' (tot vier uur erna) of null.
export function matchPhase(kind, hour) {
  if (!kind) return null;
  const ko = KICKOFF[kind], h = Number.isFinite(hour) ? hour : 12;
  if (h >= ko - 4 && h < ko) return 'voor';
  if (h >= ko && h < ko + 1.75) return 'spel';
  if (h >= ko + 1.75 && h < ko + 4.25) return 'na';
  return null;
}
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Het aandeel fans (0..1) op een plek en moment. ctx: { day, hour, x, y, horeca } (horeca: staat er een café of restaurant binnen NEAR_HORECA_M).
export function fanShare(ctx) {
  const c = ctx || {};
  const kind = matchOnDay(c.day), phase = matchPhase(kind, c.hour);
  if (!kind) return BASE_SHARE;
  const near = Number.isFinite(c.x) && Number.isFinite(c.y) && dist(c.x, c.y, EUROBORG.x, EUROBORG.y) < NEAR_EUROBORG_M;
  const pub = !!c.horeca;
  // de rest van de wedstrijddag: een beetje hoger dan gewoonlijk
  if (!phase) return near ? 0.12 : pub ? 0.14 : 0.1;
  if (kind === 'home') {
    if (phase === 'spel') return near ? 0.45 : pub ? 0.5 : 0.18;   // de mensen zitten binnen of in de kroeg, de rest van de stad is rustiger
    return near ? 0.55 : pub ? 0.55 : 0.35;                          // voor en na: stad 35%, rond de Euroborg en de horeca 55%
  }
  // uit: geen volle Euroborg, wel groen-witte kroegen
  if (phase === 'spel') return pub ? 0.55 : 0.2;
  return pub ? 0.5 : near ? 0.3 : 0.22;
}

const hashf = (seed, k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
// Is deze voorbijganger een fan op dit moment? Monotoon in het aandeel (hetzelfde zaad bepaalt altijd dezelfde u).
export const isFan = (seed, share) => hashf(Number.isFinite(seed) ? seed : 1, 311) < share;
// De sjaal van een fan: streepvolgorde, aantal strepen en lengte volgen uit het zaad. Past op look.scarf*, zie modularlooks.js.
export function fanScarf(seed) {
  const s = Number.isFinite(seed) ? seed : 1, flip = hashf(s, 312) < 0.5;
  return {
    scarf: true,
    scarfColor: flip ? CITY_COLORS.green : CITY_COLORS.white,
    scarfStripe: flip ? CITY_COLORS.white : CITY_COLORS.green,
    scarfStripes: 3 + Math.floor(hashf(s, 313) * 3),   // 3 tot 5 strepen
    scarfLong: hashf(s, 314) < 0.6,                    // een lange slip over de borst of een kort sjaaltje
  };
}
// Voor de aanroeper (pedestrians.js): de look van een fan op deze plek en dit moment, of null.
export function fanLookFor(seed, ctx) {
  return isFan(seed, fanShare(ctx)) ? fanScarf(seed) : null;
}
// Eén stadsreactie (citystate) op een thuiswedstrijddag, de enige tekst: geen echte clubnaam.
export const HOME_MATCH_LINE = 'Vandaag speelt de stadsclub thuis: groen-wit op straat.';
