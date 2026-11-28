// De scèneplekken van H1 tot H3 op de ECHTE spelkaart (GameMap uit loadStadData: OSM, BAG-gebouwen en mapextras), niet alleen de OSM-tegels:
//   node scripts/regie_plekken_wereld.mjs [id,id,...]
// Per plek: staat het anker in een gebouw, hoe ver is de dichtstbijzijnde gevel (in elke richting binnen 12 m, zodat een muur direct achter de
// scène opvalt), is het open grond (isOpenSpot), wat doet escapeBuilding, en de afstand tot de dichtstbijzijnde weg. Zware stap (laadt de stad).
import './node3d.mjs';
const { GameMap } = await import('../game/js/mapdata.js');
const { loadStadData } = await import('./lib/loadworld.mjs');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { sceneSpec } = await import('../game/js/cutscenes_akte1.js');
const { H1H3_SCENES } = await import('../game/js/cutscenes_h1h3.js');
const data = await loadStadData({ extras: true });
const map = new GameMap(data);
const only = (process.argv[2] || '').split(',').filter(Boolean);
const distToBuilding = (b, x, y) => {
  const pts = b.pts || b.poly || b.points || b.p;
  if (!pts) return NaN;
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const A = pts[i], B = pts[(i + 1) % pts.length];
    const ax = A[0] ?? A.x, ay = A[1] ?? A.y, bx = B[0] ?? B.x, by = B[1] ?? B.y;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return best;
};
for (const id of H1H3_SCENES.filter((s) => !only.length || only.includes(s))) {
  const pl = sceneSpec(id).place;
  const [x, y] = pl.at ? wgsToWorld(pl.at[0], pl.at[1]) : pl.xy;
  const bs = map.buildingsNear(x, y, 14);
  const d = bs.map((b) => distToBuilding(b, x, y)).filter(Number.isFinite).sort((a, b) => a - b);
  const esc = map.escapeBuilding(x, y);
  const road = map.nearestRoadPoint(x, y, 80, false);
  const inB = bs.some((b) => map.buildingsNear(x, y, 0.2).includes(b));
  console.log(`${id.padEnd(15)} xy ${x.toFixed(1)},${y.toFixed(1)}  open ${map.isOpenSpot(x, y)}  gevel(14 m): ${d.length ? d.slice(0, 3).map((v) => v.toFixed(1)).join('/') + ' m' : 'geen'}  escape ${Math.hypot(esc[0] - x, esc[1] - y).toFixed(1)} m  weg ${road ? Math.hypot(road.x - x, road.y - y).toFixed(1) + ' m' : '-'}  inGebouw ${inB}  bouwsel0 ${bs[0] ? Object.keys(bs[0]).join(',') : ''}`);
}
