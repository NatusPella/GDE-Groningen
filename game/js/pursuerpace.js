// Het tempo van de achtervolger van een missie (M10, M22: de limo; missions.js updatePursuer), puur voor de test.
// Een rubber-band: hij rijdt ongeveer jouw snelheid plus een marge (die vlak achter je wegvalt: dan hangt hij aan je bumper
// en duwt niet, zodat wie goed doorrijdt hem voor blijft), en wat harder als hij ver achter zit, met als bodem zijn
// eigen cruise (zo haalt hij je in als je stilstaat of langzaam rijdt) en als plafond een deel van JOUW topsnelheid (zo kom je
// met vol gas op een rechte weg weg). De stand schaalt de marge, het plafond en hoe lang hij volhoudt als je echt weg bent.
import { cleanDifficulty } from './difficulty.js';

export const PURSUER_PACE = {
  ontspannen: { margin: 1, floor: 0.85, topShare: 0.78, giveUp: 8 },
  standaard: { margin: 3, floor: 1, topShare: 0.88, giveUp: 12 },
  uitdagend: { margin: 5, floor: 1.1, topShare: 0.97, giveUp: 16 },
};
// verder dan dit deel van P.shake weg telt als "echt ontsnapt" (de tijd loopt dan, zie pursuerFarStep)
export const PURSUER_FAR_SHARE = 0.6;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// base: de cruise uit de missie (P.cruise), refSpeed: jouw snelheid, refTop: jouw topsnelheid (0: te voet), d: de afstand.
export function pursuerCruise({ base = 14, refSpeed = 0, refTop = 0, d = 0, mode } = {}) {
  const p = PURSUER_PACE[cleanDifficulty(mode)];
  const catchUp = clamp((d - 30) * 0.05, 0, 4);
  const margin = p.margin * clamp((d - 8) / 20, 0, 1);
  const want = Math.max(base * p.floor, Math.abs(refSpeed) + margin + catchUp);
  const cap = refTop > 0 ? Math.max(refTop * p.topShare, 8) : Infinity;
  return Math.min(want, cap);
}

// Echt ontsnapt: verder dan PURSUER_FAR_SHARE x P.shake, en dat langer dan giveUp tellen (dichterbij komen telt terug).
// Geeft de nieuwe teller; >= giveUp betekent opgeven.
export function pursuerFarStep(farT, d, shake, dt) {
  return d > shake * PURSUER_FAR_SHARE ? farT + dt : Math.max(0, farT - dt * 2);
}
export const pursuerGiveUpAfter = (mode) => PURSUER_PACE[cleanDifficulty(mode)].giveUp;

// F3v (#1460, besluit coördinator): het elastiek van een racer die een doel moet halen (M14: de trekker-limo naar de sluis). Zonder
// elastiek reed hij zijn hele cruise en moest je over de GPS gemiddeld 18 m/s halen. Nu: ligt hij voor (dichter bij de finish dan de
// voorste speler), of minder dan `back` m achter, dan rijdt hij `far` x zijn cruise; verder achter loopt dat op tot `behind` x zijn
// cruise op 2 x `back` m. Wie sneller rijdt dan zijn "voor"-tempo komt er dus langs en houdt een gat van minstens `back` m; wie
// langzamer rijdt, ziet hem uitlopen. Wie niets doet (`racing` onwaar: jouw snelheid gemiddeld onder RIVAL_RACING) krijgt geen
// elastiek: dan rijdt hij zijn volle cruise en is hij ruim voor de stilstand-stop (softlock) bij de finish. Het tempo werkt op
// aiOpts.cruise, dus in de verkeers-AI én op papier (offstagerun.js).
// Waarom `far` 0,55 op Normaal en niet de 0,75 uit het besluit: de verkeers-AI houdt zijn cruise op de dijk vrijwel vast (22 m/s;
// 0,75 gaf de limo 15,5 m/s gemiddeld over de GPS, een speler met 13,4 m/s verloor). 0,55 is ~12 m/s: wie stevig doorrijdt
// (12,5 tot 13 m/s gemiddeld) wint, wie rond 9 tot 11 m/s rijdt niet (scripts/aiopts_sim_test.mjs).
export const RIVAL_PACE = {
  ontspannen: { far: 0.48, behind: 1, back: 200 },
  standaard: { far: 0.55, behind: 1.05, back: 150 },
  uitdagend: { far: 0.65, behind: 1.12, back: 100 },
};
export const RIVAL_RACING = 3; // m/s: jouw gemiddelde snelheid (rivalRefStep) vanaf waar je meedoet

// lead: (jouw afstand tot de finish) - (zijn afstand tot de finish), in m: positief = hij ligt voor.
export function rivalShare({ lead = 0, racing = true, mode } = {}) {
  if (!racing) return 1;
  const p = RIVAL_PACE[cleanDifficulty(mode)];
  return p.far + (p.behind - p.far) * clamp((-lead - p.back) / p.back, 0, 1);
}

// jouw gemiddelde snelheid, traag bijgewerkt (een bocht of een stoplicht telt niet als stoppen): tijdconstante 4 s
export function rivalRefStep(ref, speed, dt) {
  return ref + (Math.abs(speed || 0) - ref) * Math.min(1, dt / 4);
}

// Eén tik van het elastiek voor de missie en de simulatie: werkt state.refV bij en geeft de cruise voor dit beeld.
export function rivalCruise(state, { base, speed = 0, lead = 0, dt = 0, mode } = {}) {
  state.refV = rivalRefStep(state.refV || 0, speed, dt);
  return base * rivalShare({ lead, racing: state.refV > RIVAL_RACING, mode });
}
