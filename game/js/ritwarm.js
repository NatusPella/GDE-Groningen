// De rit naar het verhaaldoel voorverwarmen (#1052, #1046, kwaliteitsronde 0.70 S9b). De eerste rit na de opening (de flat in
// Paddepoel naar de Vismarkt) haperde honderden keren terwijl de stad op snelheid binnenkwam; latere ritten in dezelfde run niet. Zodra
// de gids van het verhaal (story.js world.storyGuide) naar een nieuw doel wijst dat verder dan RIT_MIN_M weg is, vraagt dit de tegels
// langs de lijn naar dat doel vooraf aan (tileworld.js warmRoute: dichtbij eerst, door het gewone framebudget) en bouwt het de gebouwen
// op de eerste stukken van de weg alvast voor (scene3d.js prewarmStreamAt: meshes, shaders en texturen), terwijl de speler nog naar zijn
// auto loopt. Eén keer per doel; een nieuw doel vervangt het vorige (warmRoute heeft één route tegelijk).
// Samen spelen: lokaal. Elke speler warmt zijn eigen spel voor zijn eigen gids; er gaat niets over het netwerk.
// Puur op de planning na (createRitWarm krijgt de twee haken), zodat scripts/ritwarm_test.mjs elke regel zonder browser keurt.
import { devWarn } from './devwarn.js';

export const RIT_MIN_M = 250;       // dichterbij is lopen: niets te warmen
export const RIT_STEP_M = 200;      // de afstand tussen twee punten van de lijn (warmRoute dunt zelf verder uit)
export const RIT_MAX_M = 6000;      // verder weg (een reis met de trein of de bus) warmt de eigen rit van dat vervoer (reisrit3d.js)
export const RIT_PREWARM_AT = [120, 320, 520]; // m langs de lijn: hier worden de gebouwen voorgebouwd
export const RIT_PREWARM_R = 110;   // m rond elk van die punten (de straal van een cutscene-prewarm)
export const RIT_PREWARM_S = 30;    // s: zo lang blijven die voorgebouwde gebouwen bewaard
export const RIT_CHECK_S = 1;       // s tussen twee keer kijken naar de gids

// Het doel van de gids als sleutel: de stap en de plek op 50 m nauwkeurig (een gids die een paar meter verschuift is hetzelfde doel)
export function guideKey(g) {
  if (!g || !Number.isFinite(g.x) || !Number.isFinite(g.y)) return null;
  return (g.step || '') + ':' + Math.round(g.x / 50) + ',' + Math.round(g.y / 50);
}

// De rechte lijn van (x0, y0) naar (x1, y1) in punten om de step meter, begin en eind erbij
export function routeLine(x0, y0, x1, y1, step = RIT_STEP_M) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(len / step));
  const out = [];
  for (let i = 0; i <= n; i++) out.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
  return out;
}

// Wat er voor dit doel te warmen is, of null: { key, points, prewarm: [[x, y], ...] }; points null = niets te doen (te dichtbij of te ver)
export function ritWarmPlan(guide, player, lastKey) {
  const key = guideKey(guide);
  if (!key || key === lastKey || !player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return null;
  const d = Math.hypot(guide.x - player.x, guide.y - player.y);
  if (!(d >= RIT_MIN_M) || d > RIT_MAX_M) return { key, points: null, prewarm: [] };
  const ux = (guide.x - player.x) / d, uy = (guide.y - player.y) / d;
  const prewarm = RIT_PREWARM_AT.filter((s) => s < d).map((s) => [player.x + ux * s, player.y + uy * s]);
  return { key, points: routeLine(player.x, player.y, guide.x, guide.y), prewarm };
}

// hooks: warmRoute(points) en prewarmAt(x, y, secs, radius); beide best effort
export function createRitWarm({ warmRoute, prewarmAt }) {
  let lastKey = null, wait = 0;
  const done = [];
  return {
    tick(dt, guide, player) {
      if ((wait -= dt) > 0) return null;
      wait = RIT_CHECK_S;
      const plan = ritWarmPlan(guide, player, lastKey);
      if (!plan) return null;
      lastKey = plan.key; // ook een doel dat te dichtbij of te ver is: niet elke seconde opnieuw
      if (!plan.points) return null;
      try { if (warmRoute) warmRoute(plan.points); } catch (e) { /* vooruitladen is een hulpmiddel */ devWarn('ritwarm', e); }
      for (const [x, y] of plan.prewarm) { try { if (prewarmAt) prewarmAt(x, y, RIT_PREWARM_S, RIT_PREWARM_R); } catch (e) { /* idem */ devWarn('ritwarm', e); } }
      done.push(plan.key);
      return plan;
    },
    warmed: () => done.slice(),
  };
}
