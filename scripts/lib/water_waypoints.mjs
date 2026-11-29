// Every fixed water waypoint of the game (boat missions, side jobs, harbour runs, races), as rows for the audit
// scripts/water_waypoints_audit.mjs. Each row: { src, name, x, y, radius, kind, from, dock, minClear, role }
//   from: the previous waypoint of the same leg (or the start berth); the audit plans the route from it over the vaarnet
//   kind: boat kind for the net (edgeOpen); dock: the target is a quay (a little water clearance is enough)
// Sources are read from the game modules themselves (no copies), so a moved waypoint is audited at once.
import { wgsToWorld } from '../../game/js/rdnew.js';

export async function collectWaterWaypoints(W) {
  const rows = [];
  const add = (r) => rows.push({ radius: 30, kind: 'sloep', dock: false, minClear: 2, ...r });
  const { map } = W;
  const M = await import('../../game/js/missions.js');
  const world = { map, onRespawn: [], addMessage() {}, player: { x: 0, y: 0 }, vehicles: [], pedestrians: [] };
  M.initMissions(world);
  const defs = M.getMissionDefs();

  // --- story missions with a boat stage
  for (const d of defs) {
    const stages = d.stages || [];
    if (!stages.some((s) => s.mode === 'boat' || s.kind === 'boatchase')) continue;
    const boatSpot = d.boatStart || d.boatAt || null;
    const kind = d.boatModel || (boatSpot && boatSpot.kind) || (d.id === 'museumkraak' ? 'rubberboot' : 'sloep');
    let prev = boatSpot ? [boatSpot.x, boatSpot.y] : null;
    if (!prev && d.id === 'museumkraak') { const hb = await import('../../game/js/heist.js'); await W.laadRond(-27, 855, 500); const m = hb.heistBoatMooring(map); if (m) { prev = [m.x, m.y]; add({ src: 'missie museumkraak', name: 'vluchtboot-ligplaats', x: m.x, y: m.y, radius: 5, kind: 'rubberboot', role: 'start', minClear: 1 }); } }
    if (boatSpot) add({ src: `missie ${d.id}`, name: 'boot-start', x: boatSpot.x, y: boatSpot.y, radius: 5, kind, role: 'start', minClear: 2 });
    for (const [k, st] of stages.entries()) {
      if (st.kind === 'boatchase' && Array.isArray(st.path)) {
        st.path.forEach((p, i) => {
          add({ src: `missie ${d.id}`, name: `${d.id} skutsjepad ${i}`, x: p[0], y: p[1], radius: 40, kind: 'binnenvaart', role: 'pad', from: i ? st.path[i - 1] : prev, minClear: 6 });
        });
        const last = st.path[st.path.length - 1];
        prev = last;
        continue;
      }
      if (st.mode !== 'boat' || !st.target) continue;
      if (st.target.storyBoat || st.target.route || st.target.rental || st.target.shore) continue;
      const p = M.resolveMissionTarget(world, st.target, d.start);
      if (!p) { add({ src: `missie ${d.id}`, name: `stage ${k} ${st.label}`, x: NaN, y: NaN, role: 'doel' }); continue; }
      add({ src: `missie ${d.id}`, name: `stage ${k} ${st.label}`, x: p.x, y: p.y, radius: st.dock || st.radius || 30, kind, role: 'doel', from: prev, dock: !!st.dock, stop: st.stop, minClear: st.dock ? 0.5 : 2 });
      prev = [p.x, p.y];
    }
  }

  // --- the Diepenring route (rondvaart mission and the tour): the route's own waypoints
  const R = await import('../../game/js/rondvaartchase.js');
  await W.laadRond(751, 380, 500);
  R.prepareDiepenringRoute(map);
  const wps = R.rondvaartWaypoints();
  let pr = null;
  for (const [i, w] of wps.entries()) {
    add({ src: 'rondvaart (Diepenring)', name: `route ${i}${w.via ? ' via' : ''}`, x: w.x, y: w.y, radius: 30, kind: 'rondvaart', role: w.via ? 'via' : 'doel', from: pr, minClear: 3, bridge: !!w.bridge });
    pr = [w.x, w.y];
  }

  // --- side jobs: the quay and buoy points
  const Z = await import('../../game/js/zeeschipvaart.js');
  for (const h of Z.HAVENS) {
    add({ src: `bijbaan ${h.id}`, name: `kade ${h.haven}`, x: h.kade.x, y: h.kade.y, radius: Z.VAART.aanlegR, kind: 'binnenvaart', role: 'doel', dock: true, minClear: 0.3 });
    add({ src: `bijbaan ${h.id}`, name: `boei ${h.haven}`, x: h.boei.x, y: h.boei.y, radius: Z.VAART.boeiR, kind: 'binnenvaart', role: 'doel', from: [h.kade.x, h.kade.y], minClear: 5 });
  }
  const BV = await import('../../game/js/binnenvaartrules.js');
  for (const k of BV.KADES) {
    add({ src: 'bijbaan binnenvaart', name: `kade ${k.id}`, x: k.water.x, y: k.water.y, radius: BV.OVERTOCHT.aanlegR, kind: 'binnenvaart', role: 'doel', from: k.id === 'rustpunt' ? null : [BV.KADES[1].water.x, BV.KADES[1].water.y], dock: true, minClear: 0.3 });
  }
  const RV = await import('../../game/js/sidejob_rondvaart.js');
  const L = RV.LINE;
  const piers = [[0, 'Steiger Groninger Museum'], [34, 'Steiger Oosterhaven'], [55, 'Steiger Poelestraat'], [L.length - 1, 'Steiger Noorderhaven']];
  for (const [i, nm] of piers) add({ src: 'bijbaan rondvaart/veerdienst', name: nm, x: L[i][0], y: L[i][1], radius: 30, kind: 'rondvaart', role: 'doel', from: i ? null : null, dock: true, minClear: 0.3 });
  for (let i = 0; i < L.length; i += 6) add({ src: 'bijbaan rondvaart (vaarlijn)', name: `lijn ${i}`, x: L[i][0], y: L[i][1], radius: 20, kind: 'rondvaart', role: 'via', minClear: 2 });

  // --- races
  const RP = await import('../../game/js/regattaplas.js');
  RP.plasBaan().forEach((t, i) => add({ src: 'regatta Hoornse Plas', name: `ton ${i + 1}`, x: t.x, y: t.y, radius: 20, kind: 'dinghy', role: 'doel', minClear: 20 }));
  // --- story arrival goals at a quay, harbour or jetty (type 'reis'): the party lands on a dry spot beside the water
  const { STEPS } = await import('../../game/js/storyarc_nieuw.js');
  for (const st of STEPS) {
    const g = st.goal;
    if (!g || g.type !== 'reis' || !Array.isArray(g.at)) continue;
    const [x, y] = wgsToWorld(g.at[0], g.at[1]);
    rows.push({ src: `verhaal ${st.id}`, name: g.to, x, y, radius: g.r || 300, role: 'oever', waterNaam: /steiger|haven|kade|sluis|veer|pont|dijk|water/i.test(g.to || ''), kind: 'sloep', dock: false, minClear: 0 });
  }
  return rows;
}
