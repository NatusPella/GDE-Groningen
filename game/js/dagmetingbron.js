// #1683: de bronnen van de dagmeting bij het bed (dagstaatbed.js): afgeronde verhaalstappen, behaalde prestaties en gereden kilometers.
// Alleen lezen uit tellers die al bestaan. Samen spelen: elke speler leest zijn eigen save en zijn eigen levenslange tellers, dus de kaart is per speler.
import { dagMetingHook } from './dagstaatbed.js';
import { getStorySave } from './storyquery.js';
import { ACHIEVEMENTS, isUnlocked, getStat } from './achievements.js';

export function dagMetingExtra() {
  const s = getStorySave();
  const stappen = s && Array.isArray(s.done) ? s.done.length : null;
  let prestaties = 0;
  for (const a of ACHIEVEMENTS) if (isUnlocked(a.id)) prestaties++;
  return { missies: stappen, prestaties, km: getStat('driven') / 1000 };
}
dagMetingHook.extra = dagMetingExtra;
