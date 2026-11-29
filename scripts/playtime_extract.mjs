// Haalt per verhaalmissie de gegevens voor de speelduurtabel uit de echte missiedefinities en de kaart (stadsdata met OSM-lagen):
// de startplek, het type, de stappen (soort, wachttijd, scenes) en de afstanden tussen de doelen. Schrijft
// scripts/lib/playtime_missions.json (klein, met de hand te lezen); de speelduurtest en docs/SPEELDUUR-29-11.md rekenen daarmee zonder wereld.
//   node scripts/playtime_extract.mjs            (vraagt data/cache/province; zonder die: SKIP)
import fs from 'node:fs';
import './node3d.mjs';

const { GameMap } = await import('../game/js/mapdata.js');
const { loadStadData } = await import('./lib/loadworld.mjs');
const M = await import('../game/js/missions.js');
const { MISSION_IDS } = await import('../game/js/storyarc.js');

const data = await loadStadData({ extras: true });
const map = new GameMap(data);
const world = { map, onRespawn: [], addMessage() {}, player: { x: 0, y: 0 }, vehicles: [], pedestrians: [] };
M.initMissions(world);
const defs = M.getMissionDefs();

const out = {};
for (const [i, def] of defs.entries()) {
  if (def.retired) continue;
  const id = def.id || MISSION_IDS[i];
  const legs = [];
  let at = def.start || null;
  const car = def.vehicle === 'car' || def.type === 'deliver';
  const boat = def.type === 'boat';
  const base = boat ? 'boat' : def.ride === 'bike' ? 'bike' : def.onFoot ? 'foot' : car ? 'vehicle' : 'foot';
  const go = (p, mode) => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !at) { if (p && Number.isFinite(p.x)) at = p; return; }
    legs.push({ d: Math.round(Math.hypot(p.x - at.x, p.y - at.y)), mode });
    at = p;
  };
  const staged = (def.stages || []).some((s) => s.target);
  if (!staged) {
    for (const w of def.waypoints || []) go(w, base);
    if (def.dest) go(def.dest, base);
  }
  const stages = [];
  let unresolved = 0;
  for (const st of def.stages || []) {
    stages.push({ kind: st.kind, time: Number.isFinite(st.time) ? st.time : undefined, ids: st.script && st.script.ids ? [].concat(st.script.ids) : undefined });
    if (!st.target || st.kind === 'scene') continue;
    if (st.target.storyBoat || st.target.skutsje || st.target.rental || st.target.route || st.target.shore || st.target.heistSpot) { unresolved++; continue; }
    let p = null;
    try { p = M.resolveMissionTarget(world, st.target, at || def.start); } catch (e) { p = null; }
    if (!p) unresolved++;
    go(p, st.mode === 'vehicle' || st.kind === 'garage' ? 'vehicle' : base);
  }
  out[id] = {
    label: def.label, type: def.type || null, vehicle: def.vehicle && typeof def.vehicle === 'string' ? def.vehicle : null, ride: def.ride || null, onFoot: !!def.onFoot,
    start: def.start ? { x: Math.round(def.start.x), y: Math.round(def.start.y) } : null, timeLimit: def.timeLimit ?? null, medalTime: def.medalTime ?? null,
    end: at && Number.isFinite(at.x) ? { x: Math.round(at.x), y: Math.round(at.y) } : null, waypoints: (def.waypoints || []).length, stages, legs, unresolved,
  };
}
const file = new URL('./lib/playtime_missions.json', import.meta.url);
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(`playtime_extract: ${Object.keys(out).length} missies naar scripts/lib/playtime_missions.json`);
process.exit(0);
