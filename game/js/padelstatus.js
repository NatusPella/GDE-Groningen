// De HUD-stand van padel (#985): puur, geen DOM en geen THREE (scripts/padelhud_test.mjs). Maakt uit de stand van het potje het model voor de gedeelde strook
// (simhud.js): de stappen (serveren, rally, punt), een meter voor de tijd om te serveren, de cijfers (games, punten, rally) en één zin "wat nu".
// De puntentelling staat in padelrules.js en het bord bovenin; dit bestand leest alleen.
import { SET_GAMES } from './padelrules.js';
import { SIMICOON as I } from './simicoon.js';

// Icoonpaden voor de chips (24x24, lijn): bal met veer (serveren), twee bogen (rally), vinkje (punt), racket (uitleg).
const ICOON = {
  serve: 'padel',
  rally: 'rally',
  punt: 'punt',
  racket: 'padel',
  ring: 'doel',
};

export const STAPPEN = [
  { id: 'serve', label: 'Serveren', icoon: ICOON.serve },
  { id: 'rally', label: 'Rally', icoon: ICOON.rally },
  { id: 'punt', label: 'Punt', icoon: ICOON.punt },
];

export const UITLEG_ID = 'padel';
export const UITLEG = [
  { icoon: ICOON.rally, tekst: '{WASD}: loop naar de bal' },
  { icoon: ICOON.ring, tekst: 'Ring groen: de bal is binnen bereik' },
  { icoon: ICOON.racket, tekst: '{SPATIE}: sla de bal' },
  { icoon: ICOON.punt, tekst: `Eerst naar ${SET_GAMES} games wint` },
];

// Fase van het spel naar de stap: intro telt als serveren (je maakt je klaar).
export const stapVan = (fase) => (fase === 'rally' ? 'rally' : fase === 'point' || fase === 'outro' ? 'punt' : 'serve');
export const SERVE_TIJD = 6; // s: daarna slaat de maat of het spel de serve voor je (de eigen klok in padel.js)

// g: { fase, serveer (bool: jij serveert), phaseT (s), games: [jij, zij], punten: ['15','30'], rally, beste, winnaar (0|1|-1), flash, tijd (tekst), capped, gp, uitleg }
export function padelHudModel(g) {
  if (!g) return null;
  g = { ...g, games: g.games || [0, 0], punten: g.punten || ['0', '0'] };
  const idx = STAPPEN.findIndex((s) => s.id === stapVan(g.fase));
  const stappen = STAPPEN.map((s, i) => ({ label: s.label, icoon: s.icoon, stand: i < idx ? 'klaar' : i === idx ? 'nu' : 'straks' }));
  const wacht = g.fase === 'serve' && g.serveer ? Math.max(0, g.phaseT || 0) : null;
  const meter = wacht != null ? { pct: Math.min(100, (wacht / SERVE_TIJD) * 100), naam: 'Tijd om te serveren', label: `${Math.ceil(wacht)} s`, staat: wacht < 2 ? 'laag' : '' } : null;
  // één primaire waarde (de games), de rest secundair, elk met een pictogram
  const cijfers = [
    { label: 'Games', waarde: `${g.games[0]}-${g.games[1]}`, icoon: I.stand, primair: true },
    { label: 'Punt', waarde: `${g.punten[0]}-${g.punten[1]}`, icoon: I.punt },
    { label: 'Rally', waarde: String(g.rally || 0), icoon: I.rally },
  ];
  return {
    id: 'padel', titel: 'Padel', icoon: ICOON.racket, plek: g.capped ? 'Beslissend punt' : '', stappen, meter, cijfers, uitleg: g.uitleg && g.fase !== 'rally' ? UITLEG : [],
    nu: watNu(g), hulp: '{WASD} lopen · {SPATIE} slaat · {BACKSPACE} geeft op', slecht: g.fase === 'point' && g.winnaar === 1,
  };
}

export function watNu(g) {
  if (g.fase === 'intro') return 'Maak je klaar: het potje begint zo';
  if (g.fase === 'serve') return g.serveer ? 'Jij serveert: druk {SPATIE}' : 'Zij serveren: sta klaar';
  if ((g.fase === 'point' || g.fase === 'outro') && g.winnaar === -1) return 'Potje gestopt';
  if (g.fase === 'point' || g.fase === 'outro') return g.winnaar === 0 ? 'Punt voor jullie' : 'Punt voor hen';
  if (g.gp) return 'Gouden punt: beslist de game';
  return g.inBereik ? 'Nu {SPATIE}: de ring is groen' : 'Loop naar de bal tot de ring groen is';
}

// Wat opspringt: een punt van jullie, een lange rally of een game/set.
export function puntPop({ team, gameWon, over, rally, punten = ['0', '0'] }) {
  if (team !== 0) return null;
  if (over) return { tekst: 'Set voor jullie!', geluid: 'ui_loopbaan' };
  if (gameWon) return { tekst: 'Game voor jullie!', geluid: 'ui_loopbaan' };
  if ((rally || 0) >= 6) return { tekst: `Punt na ${rally} slagen`, geluid: 'ui_verzameld' };
  return { tekst: `Punt: ${punten[0]}-${punten[1]}`, geluid: 'ui_verzameld' };
}

// --- potjes in een verhaalstap en de cooldown van de baan (#1546) ---
// Een stap met herhalingen ("Speel 2 potjes", goal { type: 'padel', rounds }) telt de potjes vanaf zijn begin (basis.matches). Een baan heeft na een potje een
// cooldown (COOLDOWN_S in padel.js); die mag zo'n stap nooit blokkeren: wie een opdracht met meer potjes heeft, speelt potje 2 direct. Puur; padel.js en story.js gebruiken dit.
export const isPadelStap = (st) => !!st && (st.id === 's-padel' || !!(st.goal && st.goal.type === 'padel'));

// { n, van, klaar }: n potjes gespeeld sinds het begin van de stap, van nodig. Zonder basis (de stap is nog niet begonnen) is de stap nooit klaar.
export function padelStapVoortgang(st, basis, matches) {
  if (!isPadelStap(st)) return null;
  const van = Math.max(1, Math.floor((st.goal && st.goal.rounds) || 1));
  const b = basis && Number.isFinite(basis.matches) ? basis.matches : null;
  const n = b == null ? 0 : Math.max(0, matches - b);
  return { n: Math.min(n, van), van, klaar: b != null && n >= van };
}

// De resterende cooldown van een baan in seconden (0 = vrij). Een baan in de verhaalstap is altijd vrij: de cooldown loopt door, maar telt niet.
export function baanRest({ nextAt, nu, stapActief }) {
  if (stapActief) return 0;
  return Math.max(0, (nextAt || 0) - nu);
}

// De baan om naartoe te wijzen: de dichtstbijzijnde die nu bruikbaar is; zijn ze allemaal bezet, dan die met de kortste wachttijd (de speler ziet dan hoe lang).
export function kiesBaan(banen, van, { nu, stapActief }) {
  let best = null, bd = Infinity;
  for (const b of banen) {
    const rest = baanRest({ nextAt: b.nextAt, nu, stapActief });
    const d = Math.hypot(b.x - van.x, b.y - van.y);
    const score = rest > 0 ? 1e9 + rest * 1000 + d : d;
    if (score < bd) { bd = score; best = b; }
  }
  return best;
}
