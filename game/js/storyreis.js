import { hoofdspeler } from './players.js';
// The goal of a travel step of the new story (T1 train to Winsum, T2 bus to Zoutkamp, ...): be at the
// place the trip goes to, however you got there (the train from the ticket machine, the ride-along or
// skip of the travel beat (storytravel.js, which sets you down at the goal's place), or driving yourself).
// goal { type: 'reis', to: 'Winsum', at: [lat, lon], r: 300, scene: 'T1', from: 4 }
//   at     where the trip ends (WGS84); the guide of the step points there, so the travel beat offers the choice
//   r      how close counts as arrived (m)
//   scene  script.json scene whose lines are spoken on arrival (the ones of the trip itself are the montage's)
// Pure apart from the world and talk hooks story.js hands in.
import { wgsToWorld } from './rdnew.js';

// #1523: een stap met een scène begint die pas als je zichtbaar bij het doel bent. De straal `r` van het doel (150 tot 450 m) telt alleen voor
// 'aangekomen' zonder scène; met een scène geldt hooguit SCENE_TRIGGER_R (aan het water SCENE_TRIGGER_WATER_R) vanaf het doel (de markering), tenzij de stap zelf `sceneR` zegt.
// Een doel aan het water (steiger, haven, sluis, veer, oever): de boot meert niet op het punt zelf, dus iets ruimer (SCENE_TRIGGER_WATER_R).
export const SCENE_TRIGGER_R = 25;
export const SCENE_TRIGGER_WATER_R = 60;
const AAN_HET_WATER = /steiger|haven|sluis|veer|pont|oever|reddingspost|meer\b/i;
export const sceneTriggerR = (st) => {
  const g = (st && st.goal) || {};
  const r = g.r || 300;
  if (!g.scene) return r;
  return Math.min(r, g.sceneR > 0 ? g.sceneR : AAN_HET_WATER.test(g.to || '') ? SCENE_TRIGGER_WATER_R : SCENE_TRIGGER_R);
};

const placeOf = (st) => {
  const [x, y] = wgsToWorld(st.goal.at[0], st.goal.at[1]);
  return { x, y, name: st.goal.to };
};

// talking(): loopt er nog een gesprek (storytalk.js talkActive)? De regels van de aankomst wachten eerst 1,5 s; zonder deze vraag was de stap
// in hetzelfde beeld af en stond het volgende doel al in de balk terwijl het gesprek van deze stap nog moest beginnen (h1x-flat na de opening,
// kwaliteitsronde 0.70). stopTalk() leegt de rij, dus een afgebroken gesprek houdt de stap niet vast.
export function makeReisGoals({ getWorld, busy, playLines, talking = () => false }) {
  return {
    reis: {
      begin: (st, b) => { b.arrived = false; },
      met: (st, b) => {
        const w = getWorld();
        if (!w || !hoofdspeler(w)) return false;
        if (b.arrived) return !busy() && !talking();
        const p = hoofdspeler(w).inVehicle || hoofdspeler(w);
        const dest = placeOf(st);
        if (Math.hypot(p.x - dest.x, p.y - dest.y) > sceneTriggerR(st)) return false;
        b.arrived = true;
        if (st.goal.scene) playLines(st.goal.scene, st.goal.from || 0);
        return !busy() && !talking();
      },
      place: (st) => placeOf(st),
    },
  };
}

export { placeOf as reisPlace };

