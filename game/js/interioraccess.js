// Wie mag er altijd in, wat de klok ook zegt (#1150, openingstijden van interioropening.js). Een dichte deur is sfeer, geen slot op het
// spel: geen missie, verhaalstap of bijbaan mag stranden voor een bordje 'Gesloten'. Een pand staat daarom altijd open als
//   - de speler 'Winkels altijd open' aanzette (Instellingen > Spel);
//   - het het doel van een missie, bijbaan of kaartpin is: de stager van het waypoint (interiors.js counterEntryNear) vond dit pand bij het
//     doelpunt; zolang het doel bestaat vraagt hij dat elke paar beelden opnieuw en blijft het pand open (GOAL_HOLD_S na de laatste vraag);
//   - een missiestap van de soort 'pand' (pandopdracht.js) nu een pand van deze soort eist: dan is elk zo'n pand open, ook om drie uur 's nachts;
//   - er een winkel van het spel achter de balie zit (shops.js): die verkoopt dag en nacht, dus de deur gaat dag en nacht open;
//   - het een vast pand van het verhaal is: een pand waar het verhaal een plek in zette (interiorkinds.js STORY_BUILDINGS) of het vaste pand
//     van een binnenset (realsets.js REAL_SETS ... fixed): Wiebelwerk, het Loket, de keuken van oma, Loppersum.
// Eigen panden en panden van een scène regelt interiors.js zelf (owned, pinned). Puur: geen three.js, geen opslag, geen wereld.
// Samen spelen: lokaal per speler. Elke speler heeft zijn eigen doelen en zijn eigen instelling; er gaat niets over het net.
// scripts/interioropening_missies_test.mjs.

import { STORY_BUILDINGS } from './interiorkinds.js';
import { REAL_SETS } from './realsets.js';

export const GOAL_HOLD_S = 6; // s: zo lang na de laatste vraag van de stager blijft een doelpand open
export const NEED_HOLD_S = 3; // s: zo lang na de laatste beurt van een pandstap blijft zijn eis staan

// de gid's van de vaste panden van het verhaal
export const STORY_GIDS = new Set([...Object.keys(STORY_BUILDINGS).map(Number), ...Object.values(REAL_SETS).flatMap((r) => (r.fixed || []).map((f) => f.gid))].filter((g) => Number.isFinite(g)));

const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
const S = { always: () => false, allDoors: () => false, shop: () => false, goals: new Map(), needs: new Map() };

// fn() -> true als de speler 'Winkels altijd open' aan heeft (interiors.js leest de instelling)
export function setAlwaysOpenSource(fn) { S.always = typeof fn === 'function' ? fn : () => false; }
// fn() -> true als de speler 'Alle deuren open' aan heeft (toegankelijkheid, 19-12: ook de woningen en appartementen van anderen)
export function setAllDoorsSource(fn) { S.allDoors = typeof fn === 'function' ? fn : () => false; }
// fn(b) -> true als er een winkel van het spel achter de balie van dit pand zit
export function setGameShopSource(fn) { S.shop = typeof fn === 'function' ? fn : () => false; }

// De stager vond dit pand bij een doelpunt.
export function markGoalBuilding(b, t = nowS()) {
  if (!b) return;
  S.goals.set(b, t);
  if (S.goals.size > 64) for (const [k, v] of S.goals) if (t - v > GOAL_HOLD_S) S.goals.delete(k);
}
// Een pandstap eist nu een pand van deze soort (sub optioneel). key: de stap (een missie heeft er hooguit één tegelijk).
export function needInteriorKind(key, kind, sub, t = nowS()) {
  if (!key) return;
  S.needs.set(key, { kind: kind || null, sub: sub || null, t });
}

// Waarom dit pand nu altijd open is, of null (dan gelden de openingstijden). plan: { kind, sub }.
export function alwaysOpenReason(b, plan, t = nowS()) {
  if (!plan || plan.kind === 'woning') return null; // een woning van een ander blijft dicht: inbraak of uitnodiging (interiorrules.js doorState)
  let on = false;
  try { on = !!S.always(); } catch (e) { on = false; }
  if (on) return 'instelling';
  if (b && STORY_GIDS.has(b.gid)) return 'verhaal';
  const g = b ? S.goals.get(b) : undefined;
  if (g !== undefined && t - g <= GOAL_HOLD_S) return 'doel';
  for (const n of S.needs.values()) {
    if (t - n.t > NEED_HOLD_S) continue;
    if ((!n.kind || n.kind === plan.kind) && (!n.sub || n.sub === plan.sub)) return 'opdracht';
  }
  let shop = false;
  try { shop = !!(b && S.shop(b)); } catch (e) { shop = false; }
  return shop ? 'winkel' : null;
}

// 19-12 (eigenaar: "kun je elk appartement in"): staat een woning van een ander toch open? 'instelling' (Alle deuren open), 'verhaal' (een
// vast pand van het verhaal), 'doel' (een opdracht of kaartpin stuurt je erheen) of 'opdracht' (een stap vraagt een woning), anders null.
export function homeAlwaysOpenReason(b, t = nowS()) {
  let on = false;
  try { on = !!S.allDoors(); } catch (e) { on = false; }
  if (on) return 'instelling';
  if (b && STORY_GIDS.has(b.gid)) return 'verhaal';
  const g = b ? S.goals.get(b) : undefined;
  if (g !== undefined && t - g <= GOAL_HOLD_S) return 'doel';
  for (const n of S.needs.values()) if (t - n.t <= NEED_HOLD_S && n.kind === 'woning') return 'opdracht';
  return null;
}
