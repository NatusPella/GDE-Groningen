// Tellers van de interieurs (docs/INTERIEUR-PERFORMANCE.md, eis 9): per levend interieur de knopen, meshes, draw calls, materialen,
// programmavarianten en de bouwtijd, en per soort de zwaarste bouw van deze sessie. Puur: geen THREE-import, alleen een boom die
// traverse() kent, zodat scripts/interior_perf_budget_test.mjs dezelfde telling in node gebruikt als __scene3d.interiors() in het spel.
// Samen spelen: lokaal per speler; er gaat niets over het net.

// The budget per interior (eis 3). The test holds every kind of the planner to it; the game only counts. Programs: every material of a room
// and its door is a shared one that compiles at load (buildInteriorWarmup, buildDoorCueWarmup), so entering compiles none; six variants
// (room, lamps, glass, door cue, light spill, sign) instead of the two of the first draft (docs/INTERIEUR-PERFORMANCE.md, afwijking).
export const INTERIOR_BUDGET = Object.freeze({ meshes: 40, nodes: 120, drawCalls: 25, materials: 6, programs: 6, lights: 2, frameUnitMs: 8 });

// the program variants three.js compiles: one per material type with or without vertex colours and transparency (an approximation that
// errs on the safe side: two materials of the same type and flags share a program)
const programKey = (m) => `${m.type}|${m.vertexColors ? 1 : 0}|${m.transparent ? 1 : 0}|${m.side}`;

// root: an interior group (interiors.js ls.group) without the people (they are counted by the actor budget, eis 5)
export function interiorCensusOf(root) {
  let nodes = 0, meshes = 0, drawCalls = 0, lights = 0, autoMatrix = 0;
  const mats = new Set(), programs = new Set(), geos = new Set();
  if (!root || typeof root.traverse !== 'function') return { nodes, meshes, drawCalls, materials: 0, programs: 0, lights, autoMatrix, geometries: 0 };
  const skip = new Set();
  root.traverse((o) => {
    if (skip.has(o.parent) || (o.userData && o.userData.person)) { skip.add(o); return; }
    nodes++;
    if (o.matrixAutoUpdate !== false) autoMatrix++;
    if (o.isLight) lights++;
    if (o.isMesh || o.isInstancedMesh) {
      meshes++;
      geos.add(o.geometry);
      const list = [].concat(o.material);
      const groups = o.geometry && o.geometry.groups && o.geometry.groups.length && Array.isArray(o.material) ? o.geometry.groups : null;
      if (groups) { const used = new Set(groups.map((g) => g.materialIndex)); drawCalls += used.size; for (const i of used) if (list[i]) { mats.add(list[i]); programs.add(programKey(list[i])); } }
      else { drawCalls += 1; for (const m of list) if (m) { mats.add(m); programs.add(programKey(m)); } }
    }
  });
  return { nodes, meshes, drawCalls, materials: mats.size, programs: programs.size, lights, autoMatrix, geometries: geos.size };
}

// the heaviest build per kind this session (ms in all, frames, the longest unit)
const byKind = new Map();
export function noteInteriorBuild(kind, sub, job) {
  if (!job) return;
  const k = sub ? `${kind}/${sub}` : String(kind);
  const r = byKind.get(k) || { builds: 0, maxMs: 0, maxUnitMs: 0, maxFrames: 0 };
  r.builds++; r.maxMs = Math.max(r.maxMs, job.ms || 0); r.maxUnitMs = Math.max(r.maxUnitMs, job.maxMs || 0); r.maxFrames = Math.max(r.maxFrames, job.units || 0);
  byKind.set(k, r);
}
export const interiorBuildStats = () => Object.fromEntries(byKind);

// interiors.js registers where the live rooms are; scene3d.js (__scene3d.interiors) asks here, so the scene does not import interiors.js
let source = () => [];
export function setInteriorCensusSource(fn) { if (typeof fn === 'function') source = fn; }
export function interiorCensus() { let live = []; try { live = source() || []; } catch (e) { live = []; } return { live, perKind: interiorBuildStats(), budget: INTERIOR_BUDGET }; }
