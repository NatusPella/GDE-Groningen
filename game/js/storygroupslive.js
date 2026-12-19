// Samen spelen (#1708, #1710): de verhaalgroepen (storygroups.js) voor de live game. Kleine, pure haken voor missions.js en de HUD; geen DOM en geen netwerk.
// Zonder sessie of zonder register (een enkelspeler, een oude host) doet alles hier niets en blijft het spel zoals het was.
import { groupOf, groups, groupIdOf } from './storygroups.js';
import { startMissionClock, displayHour } from './groupclock.js';
import { ownSlot } from './storygroupsnet.js';

// De plekken die nu in de sessie zitten (de host zelf is 0). Zonder sessie: null.
export function connectedSlots(world) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'host' || !n.hub || !n.hub.roster) return null;
  return [0, ...n.hub.roster.spelers.filter((p) => p.slot !== 0 && p.verbinding !== 'lost').map((p) => p.slot)];
}
// De story group die bij een keten van missions.js hoort: de keten van de host (sleutel 0) is die van de host zelf, een groepsketen ('groep:<id>') die van
// de groep met die opdracht (story.mission == opdracht-id, zie followMissionGroups). null = niets bekend (dan geen label).
export function groupForChain(world, chainKey, slot = null) {
  const reg = world && world.verhaalGroepen;
  if (!reg) return null;
  if (typeof chainKey === 'string' && chainKey.startsWith('groep:')) {
    const id = chainKey.slice('groep:'.length);
    return groups(reg).find((g) => g.story.mission === id) || (Number.isInteger(slot) ? groupOf(reg, slot) : null); // de starter van de groepsketen als de groep nog niet is bijgewerkt
  }
  return groupOf(reg, 0);
}
// Een NPC, voertuig of doel van een missie krijgt de groep en de run (groupscene.js visibility). Zonder register blijft het object zoals het was.
export function tagEntity(world, ent, chainKey, slot = null) {
  const g = groupForChain(world, chainKey, slot);
  if (!g || !ent) return ent;
  ent.storyGroup = g.id; ent.storyRun = g.story.run;
  return ent;
}
// Een missie met een eigen klok (M11, M13: 23:30): de wereldklok verspringt alleen als iedereen in de groep zit; anders krijgt de groep een weergaveklok.
// Geeft true als de wereldklok gezet mag worden (de aanroeper doet dat zelf, zoals voorheen).
export function missionHour(world, hour, chainKey, slot = null) {
  const reg = world && world.verhaalGroepen, c = connectedSlots(world);
  const g = groupForChain(world, chainKey, slot);
  if (!reg || !c || !g) return true;
  return startMissionClock(reg, g.id, hour, Number.isFinite(world.clock) ? world.clock : 12, c).world;
}
// Het uur dat deze speler in zijn HUD ziet (groepen met een eigen missieklok).
export function hudHour(world, hour) {
  const reg = world && world.verhaalGroepen, slot = ownSlot(world);
  return reg && slot != null ? displayHour(reg, slot, hour) : hour;
}
export const myGroupId = (world) => { const s = ownSlot(world); return world && world.verhaalGroepen && s != null ? groupIdOf(world.verhaalGroepen, s) : null; };
