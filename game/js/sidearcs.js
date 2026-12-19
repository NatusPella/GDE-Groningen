// The side-story arcs per area (#1381 Waddenkust and Lauwersmeer, #1382 Hogeland and Veenkoloniën; #1357): each arc is a row of five to
// eight small side stories around one invented figure, played in order. This module collects them for missions.js (the defs, appended after
// missionsdata_zij2.js), zijdingen.js (the keepsakes), missionicons.js (the map icons) and flavour.js (what passers-by say afterwards).
// Another area adds its arc file to SIDE_ARCS, at the end. Only append, to an arc and to this list: the index of a side mission is in the save.
// Pure: no DOM, no world. Tests: scripts/sidearcs_test.mjs.
//
// Multiplayer (Samen spelen): the missions are of the world (whoever opened the game) and pay out per player through succeed(), like every side
// mission. The order of an arc is a mission requirement (missiongates.js): the next story opens once the keepsake of the previous one is in the
// story flags of the player whose game runs the mission. A guest who joined a story gets the keepsake in their own save; their own arc in their
// own game opens on their own flags. Nothing new goes over the network.
import { COAST_ARC } from './sidearc_coast.js';
import { PLAINS_ARC } from './sidearc_plains.js';
import { originOf } from './sidearckit.js';

export const SIDE_ARCS = Object.freeze([COAST_ARC, PLAINS_ARC]);

// every side mission of the arcs, in the order missions.js appends them
export const ARC_MIDS = Object.freeze(SIDE_ARCS.flatMap((a) => a.missions.map((m) => m.mid)));

const ARC_BY_MID = new Map();
for (const a of SIDE_ARCS) a.missions.forEach((m, i) => ARC_BY_MID.set(m.mid, { arc: a, index: i }));

// { arc, index } of a side mission of an arc, or null
export const arcOf = (mid) => ARC_BY_MID.get(mid) || null;
// the requirement key that keeps a story closed until the one before it is done
export const arcGateKey = (mid) => 'sidearc:' + mid;

// The mission defs: the start snapped by walk(x, y); from the second story of an arc on, a requirement on the one before.
export function buildArcDefs({ walk }) {
  return SIDE_ARCS.flatMap((a) => a.missions.map((m, i) => {
    const { spot, ...def } = m;
    return { ...def, arc: a.id, start: originOf(spot, walk), ...(i > 0 ? { requires: arcGateKey(m.mid) } : {}) };
  }));
}

// The requirements for missiongates.js (same shape as missionrequirements.js REQUIREMENTS): met when the keepsake of the previous story
// is in the flags. hasFlag(flag) reads the story flags of this game; flagOf(mid) is zijdingen.js zijdingVlag (passed in, no import cycle).
export function arcRequirements(hasFlag, flagOf) {
  const out = {};
  for (const a of SIDE_ARCS) {
    a.missions.forEach((m, i) => {
      if (i === 0) return;
      const prev = a.missions[i - 1];
      out[arcGateKey(m.mid)] = {
        met: () => !!hasFlag(flagOf(prev.mid)),
        text: () => `Dit is zijverhaal ${i + 1} van ${a.title} (${a.area}). Speel eerst "${prev.label}".`,
      };
    });
  }
  return out;
}

// the keepsakes of all arcs, keyed by mission id, in mission order (zijdingen.js adds them after its own)
export const ARC_ITEMS = Object.freeze(Object.assign({}, ...SIDE_ARCS.map((a) => a.items)));
// the map icons of all arcs, in mission order (missionicons.js adds them after its own)
export const ARC_ICONS = Object.freeze(Object.assign({}, ...SIDE_ARCS.map((a) => a.icons)));

// what passers-by say near the place of a finished story, or null
export const arcBarksFor = (mid) => {
  const hit = arcOf(mid);
  return (hit && hit.arc.barks && hit.arc.barks[mid]) || null;
};
