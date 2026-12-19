// Samen spelen (#1710): de klok als groepen verschillende dingen willen. Puur (importeert alleen storygroups.js en samenstem-regels via parameters).
//
// Besluit (vastgelegd, docs/COOP-GAST.md "Parallelle verhalen en de klok"):
//  1. Er is één wereldklok (dag, uur, weer, verkeer): die is van niemand en loopt voor iedereen gelijk. Hij springt alleen als alle spelers dat willen.
//  2. Een tijdsprong (slapen, onderduiken, reizen) is een gezamenlijke stem van ALLE verbonden spelers, ook die van andere groepen, want de sprong raakt
//     hun wereld. Spelers die op dat moment in een scene zitten (hun groep heeft een scene) kunnen niet antwoorden en tellen niet mee
//     (zoals isAfwezig in coopgroep.js); wie wegvalt telt ook niet mee. Is er na aftrek niemand om te vragen, dan beslist de vrager zelf.
//  3. Een missie met een eigen klok (M11, M13: 23:30) zet de wereldklok NIET als er spelers buiten de groep zijn. De groep krijgt een eigen WEERGAVE-
//     klok (een verschuiving ten opzichte van de wereldklok) voor HUD en missietekst; de zon en het verkeer blijven die van de wereld.
//     Zitten alle verbonden spelers in de groep, dan mag de missie de wereldklok zetten, zoals altijd (geen verandering voor enkelspelers).
//  4. Een filmpje dat de lokale tijd bevriest (cutscene) bevriest alleen de weergave van de eigen groepsleden; de wereld loopt voor de anderen door.
import { groupOf, groups } from './storygroups.js';

export const JUMP_KINDS = ['slapen', 'onderduiken', 'reizen'];
const wrap24 = (h) => ((h % 24) + 24) % 24;

// Wie moet antwoorden op een tijdsprong van `asker`? Geeft { voters, decides, route }:
//   route 'direct' = er is niemand anders om te vragen, de vrager beslist zelf; 'vote' = een stem met `voters`.
export function jumpVoters(reg, asker, connected) {
  const c = [...new Set((Array.isArray(connected) ? connected : []).filter(Number.isInteger))];
  const others = c.filter((s) => s !== asker);
  const voters = others.filter((s) => { const g = groupOf(reg, s); return !(g && g.scene); });
  const absent = others.filter((s) => !voters.includes(s));
  return { voters, absent, route: voters.length ? 'vote' : 'direct' };
}
// Mag een missie van deze groep de wereldklok zetten? Alleen als niemand anders er last van heeft.
export function missionMaySetWorldClock(reg, gid, connected) {
  const g = reg && reg.groups[gid];
  if (!g) return false;
  const c = Array.isArray(connected) ? connected : [];
  return c.every((s) => g.members.includes(s));
}
// Een missie met een eigen klok begint: zet de wereldklok of (met andere spelers erbij) de weergaveklok van de groep.
// Geeft { world: bool, offset }: world = de wereldklok moet op `hour`; anders is er een offset voor de weergave.
export function startMissionClock(reg, gid, hour, worldHour, connected) {
  const g = reg && reg.groups[gid];
  if (!g || !Number.isFinite(hour)) return { world: false, offset: 0 };
  if (missionMaySetWorldClock(reg, gid, connected)) { g.clock = null; reg.rev++; return { world: true, offset: 0 }; }
  const raw = wrap24(hour - worldHour);
  const offset = raw > 12 ? raw - 24 : raw; // kortste weg, tussen -12 en 12 uur
  g.clock = { offset }; reg.rev++;
  return { world: false, offset };
}
export function endMissionClock(reg, gid) { const g = reg && reg.groups[gid]; if (!g || !g.clock) return false; g.clock = null; reg.rev++; return true; }
// Het uur dat deze speler ziet in zijn HUD: de wereldklok, plus de verschuiving van zijn groep. Een groep zonder eigen klok ziet de wereld.
export function displayHour(reg, slot, worldHour) {
  const g = groupOf(reg, slot);
  return g && g.clock ? wrap24(worldHour + g.clock.offset) : wrap24(worldHour);
}
// Bevriest de weergave van deze speler (een filmpje van zijn groep)? De wereld loopt door als er anderen buiten de groep zijn.
export function displayFrozen(reg, slot) { const g = groupOf(reg, slot); return !!(g && g.scene && g.scene.kind === 'cutscene'); }
// Mag een scene van deze groep de wereldtijd stilzetten? Alleen als iedereen erin zit (anders is het alleen de eigen weergave).
export function sceneMayFreezeWorld(reg, gid, connected) { return missionMaySetWorldClock(reg, gid, connected); }
// Alle groepen met een eigen klok (voor het overzicht): { id, offset }.
export const groupClocks = (reg) => groups(reg).filter((g) => g.clock).map((g) => ({ id: g.id, offset: g.clock.offset }));
