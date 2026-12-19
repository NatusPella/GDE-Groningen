// De boete aan het raam (#1624, #1684: boeteTerPlekke in zichtkegel.js): een kleine overtreding (door rood, te hard) die een agent van dichtbij ziet, wordt geen
// afschrijving uit het niets maar een korte ontmoeting. Pure toestandsmachine zonder DOM, THREE of klok (scripts/raamboete_test.mjs); offences.js bedraadt hem.
//  - aanbod: alleen als boeteTerPlekke het toestaat (hooguit één ster, een agent binnen BOETE_AGENT_M, genoeg geld); anders blijft het de directe boete van altijd;
//  - betalen: stop (onder STOP_MS) terwijl de agent er nog bij staat, of stap uit: de agent schrijft de boete uit en het is klaar, geen ster;
//  - weigeren: rij door (vanaf WEIGER_MS) of laat de agent ver achter je (WEG_M): de gewone gevolgen, één ster (Weigeren van een boete), zonder getoond geweld;
//  - verlopen: na WACHT_S zonder keuze komt de boete per post: dezelfde boete, geen ster.
// Samen spelen: per speler (de boete is van de bestuurder, het geld ook, #429); de host houdt de toestand van wie het spel opende, een gast houdt de directe boete
// van coopVerkeersboete (offences.js guestOffences) tot er een gastversie is (open). Niets in de snapshot.
import { boeteTerPlekke } from './zichtkegel.js';

export const WACHT_S = 12;
export const STOP_MS = 1.2;
export const WEIGER_MS = 11;      // 40 km/u: wie zo wegrijdt, kiest voor weigeren
export const WEG_M = 45;
const MISDRIJF = { roodLicht: 'rood', teHard: 'snelheid' };

export function startRaamboete({ kind, sterren = 0, geld = 0, agentAfstand = Infinity, tijd = 0 } = {}) {
  const misdrijf = MISDRIJF[kind];
  if (!misdrijf) return null;
  const a = boeteTerPlekke({ misdrijf, sterren, geld, agentAfstand, zag: true });
  if (!a.aanbod) return null;
  return { kind, bedrag: a.bedrag, tot: tijd + WACHT_S, tekst: `De agent komt aan het raam: boete €${a.bedrag}. Stop en betaal, of rij door en krijg gedoe.` };
}

// Een beeld verder. i: { tijd, snelheid (m/s, 0 te voet), agentAfstand (m) }. Uitkomst: 'wacht' | 'betaald' | 'geweigerd' | 'verlopen'.
export function tikRaamboete(s, i) {
  if (!s) return 'wacht';
  const v = Math.abs(Number(i.snelheid) || 0), d = Number.isFinite(i.agentAfstand) ? i.agentAfstand : Infinity;
  if (v >= WEIGER_MS || d > WEG_M) return 'geweigerd';
  if (v <= STOP_MS) return 'betaald';
  if ((Number(i.tijd) || 0) >= s.tot) return 'verlopen';
  return 'wacht';
}

// De dichtstbijzijnde agent (te voet of in een politiewagen): afstand in m of Infinity.
export function agentAfstandVan(world, x, y) {
  let best = Infinity;
  for (const p of world.pedestrians || []) if (p.isCop && p.state !== 'dead') best = Math.min(best, Math.hypot(p.x - x, p.y - y));
  for (const v of world.vehicles || []) if (v.isPolice && !v.wrecked && v.driver !== 'player') best = Math.min(best, Math.hypot(v.x - x, v.y - y));
  return best;
}
