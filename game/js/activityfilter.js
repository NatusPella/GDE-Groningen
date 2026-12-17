import { frameBudget } from './framebudget.js';
// #654: alle 26 activiteiten draaiden elke frame tick/prompt/secondary, ook op
// kilometers afstand, terwijl dat werk niets kan opleveren. Deze pure filter
// houdt alleen wat actief is of een spot binnen ACTIVITY_NEAR_M van de
// hoofdspeler heeft; de rest wordt overgeslagen.
export const ACTIVITY_NEAR_M = 400;
const NEAR_TTL_MS = 400, NEAR_MOVE_M = 20;
const nearCache = new WeakMap();

export const activityFilterStats = { examined: 0, kept: 0 };

export function activityRelevant(a, player, nearM = ACTIVITY_NEAR_M) {
  try { if (a.active && a.active()) return true; } catch (e) { return false; }
  // een activiteit die loopt zonder de speler over te nemen (de wandeling gaat tot 1,2 km van zijn startpaal)
  try { if (a.bezig && a.bezig()) return true; } catch (e) { return true; }
  if (!player) return true; // geen speler bekend: niets overslaan
  // F2 (#1460): in het lopende spel (framebudget levend) is de afstandstoets per activiteit hoogstens elke 400 ms of 20 m verder nodig; ze wordt
  // meerdere keren per frame gevraagd (tik, prompt, tweede actie) en loopt telkens alle spots langs. Zonder levend meetpunt (tests) altijd opnieuw.
  const live = frameBudget.active();
  let c = null, t = 0;
  if (live) {
    t = performance.now();
    c = nearCache.get(a);
    if (c && c.nearM === nearM && t - c.t < NEAR_TTL_MS && Math.abs(c.x - player.x) < NEAR_MOVE_M && Math.abs(c.y - player.y) < NEAR_MOVE_M) return c.near;
  }
  try {
    const spots = a.spots ? a.spots() : null;
    let near = false;
    if (spots && spots.length) for (const s of spots) if (Math.hypot(s.x - player.x, s.y - player.y) <= nearM) { near = true; break; }
    if (live) nearCache.set(a, { t, x: player.x, y: player.y, nearM, near });
    return near;
  } catch (e) {
    return true; // onbekende activiteit: liever meedoen dan stilvallen
  }
}

export function relevantActivities(list, player, nearM = ACTIVITY_NEAR_M) {
  const out = [];
  for (const a of list) {
    activityFilterStats.examined++;
    if (activityRelevant(a, player, nearM)) { out.push(a); activityFilterStats.kept++; }
  }
  return out;
}
