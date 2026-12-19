// Shared helpers for the side-story arcs per area (#1381, #1382; sidearc_coast.js and sidearc_plains.js, collected in sidearcs.js).
// A side story has the shape of missionsdata_zij2.js: walk to a real place, one active step (a choice or a timing) and a finish
// (a timing or a hold). It never fails: a choice is never wrong and the last timing round always lands; a weak timing only colours
// the result card. Places are real (latitude, longitude) and snap to the nearest walkable ground outside buildings (missiontarget.js
// roadSpot, snap 'walk'). People and companies are invented; always summer; satire without harm, also to animals.
// Pure: no DOM, no world. Tests: scripts/sidearcs_test.mjs.
import { wgsToWorld } from './rdnew.js';

// a place of the arc as a mission target; d shifts it a little (degrees) for a second point at the same place
export const spotAt = (spots, key, d = [0, 0]) => ({ ll: [spots[key][0] + d[0], spots[key][1] + d[1]], snap: 'walk' });

// the world point of a target, snapped by walk(x, y) (missions.js passes its own walkable-ground finder)
export function originOf(spec, walk) {
  const [x, y] = wgsToWorld(spec.ll[0], spec.ll[1]);
  return walk(x, y);
}

// three timing rounds of rising difficulty; the last round always lands (no failAt)
export const timingRounds = (t) => t.map(([text, ok, bad], i) => ({ text, speed: 0.7 + i * 0.1, zone: [0.36 + i * 0.02, 0.64 - i * 0.02], ok, bad }));

// a choice with three answers, none of them wrong (the reply is the joke)
export const choiceStage = (who, text, options) => ({ kind: 'choice', rounds: [{ who, text, options: options.map(([label, reply]) => ({ label, reply })) }] });

// one side story: the mission def (without its start; sidearcs.js adds the start and the arc gate)
export function sideMission({ mid, label, spot, intro, outro, timeUp, costRow, tagRows = {}, reward, say, stages, nasleep }) {
  return { type: 'stages', mid, side: true, label, spot, intro, outro, timeLimit: 300, timeUp, costRow, tagRows, reward, onFoot: true, say, stages, ...(nasleep ? { nasleep } : {}) };
}
