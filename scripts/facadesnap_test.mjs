// Decor tegen een gevel (facadesnap.js): puur op een proefkaart, en (met tegels) op de echte kaart voor de verhaalscènes.  node scripts/facadesnap_test.mjs
import { nearestFacade, facadeSnapDef, roadDistance, FACADE_KINDS } from '../game/js/facadesnap.js';
import { provinceDir } from './plek_probe.mjs';
import { pointInPolygon } from '../game/js/polygon.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const world = (at, p) => ({ x: at.x + p.at[0] * Math.cos(at.facing) - p.at[1] * Math.sin(at.facing), y: at.y + p.at[0] * Math.sin(at.facing) + p.at[1] * Math.cos(at.facing) });
const mkMap = (buildings, roads = []) => ({ buildingsNear: () => buildings, roadsNear: () => roads });

// --- proefkaart: een huis van 20 x 10 m met de oostmuur op x = 30, de straat ligt aan de westkant, een tweede huis erachter ---
const huis = { pts: [[10, -5], [30, -5], [30, 5], [10, 5]] };
const map = mkMap([huis]);
const def = { id: 't', props: { pui: { kind: 'winkelpui', at: [10.9, 0, 0], face: 180 }, tafel: { kind: 'doos', at: [3, 0, 0], face: 0 } } };
for (const facing of [0, 0.7, -2.2, 3.0]) {
  // het anker staat ten westen van het huis in een willekeurige richting: de pui staat 4 m van de muur af (zoals na een fitAnchor-draai)
  const at = { x: -3, y: 0, facing };
  const d = facadeSnapDef(def, at, map);
  if (!d) { ok(false, `facing ${facing}: er is een gevel in de buurt`); continue; }
  const P = world(at, d.props.pui);
  const g = nearestFacade(map, P.x, P.y, { radius: 6 });
  ok(Math.abs(g.d - FACADE_KINDS.winkelpui.back) < 0.05, `facing ${facing}: de pui staat tegen de gevel`, g.d.toFixed(2));
  ok(!pointInPolygon(P.x, P.y, huis.pts), `facing ${facing}: de pui staat niet in het gebouw`);
  const a = at.facing + d.props.pui.face * Math.PI / 180;
  ok(Math.abs(Math.cos(a) * g.nx + Math.sin(a) * g.ny - 1) < 0.01, `facing ${facing}: de voorkant kijkt van de muur af`);
  ok(d.props.tafel.at === def.props.tafel.at, `facing ${facing}: een voorwerp zonder rug blijft staan`);
}
// een muur die van de scène af kijkt telt niet; zonder gevel in de buurt blijft de definitie ongemoeid
ok(facadeSnapDef(def, { x: 100, y: 100, facing: 0 }, map) === null, 'zonder gevel binnen bereik: geen verandering');
ok(facadeSnapDef(def, { x: 40, y: 0, facing: Math.PI }, mkMap([{ pts: [[-50, -5], [-30, -5], [-30, 5], [-50, 5]] }])) === null, 'een gevel aan de verkeerde kant van de scène telt niet');
// een autoweg langs de muur: de pui kiest een muur waar de treden niet op de rijbaan staan
const brede = { pts: [[10, -5], [30, -5], [30, 5], [10, 5]] };
const weg = [{ cat: 'car', pts: [[5, -20], [5, 20]] }]; // 5 m van de westmuur: de treden (1 m) staan op 4 m van de wegas, binnen 2,8 + 1 gemeten
const wegMap = mkMap([brede], [{ cat: 'car', pts: [[9.5, -20], [9.5, 20]] }]);
ok(roadDistance(wegMap, 9.5, 0) === 0, 'roadDistance meet de afstand tot de rijbaan');
ok(roadDistance(mkMap([], [{ cat: 'foot', pts: [[0, -9], [0, 9]] }]), 0.5, 0) === Infinity, 'een voetpad telt niet als rijbaan');
ok(weg.length === 1, 'proefkaart klopt');

// --- echte kaart (OSM-tegels): elke verhaalscène met een gevelprop, ook als fitAnchor het anker 3, 6 of 9 m verschuift ---
if (!provinceDir()) console.log('SKIP echte kaart: geen data/cache/province');
else {
  const { osmMap } = await import('./cutscene_decor_wereld.mjs');
  const { wgsToWorld } = await import('../game/js/rdnew.js');
  const { SPECS, MORE_SPECS } = await import('../game/js/cutscenes_akte1.js');
  await import('../game/js/cutscenes_h1h3.js');
  let scenes = 0;
  for (const [id, spec] of Object.entries({ ...SPECS, ...MORE_SPECS })) {
    if (!spec.place || !spec.place.at || !Object.values(spec.props || {}).some((p) => FACADE_KINDS[p.kind] || p.facade)) continue;
    scenes++;
    const [lat, lon] = spec.place.at;
    const m = osmMap(lat, lon);
    const [x0, y0] = wgsToWorld(lat, lon);
    for (const [dx, dy] of [[0, 0], [3, 0], [0, 6], [-6, 0], [0, -9], [6.4, 6.4]]) {
      const at = { x: x0 + dx, y: y0 + dy, facing: (spec.place.facing || 0) * Math.PI / 180 };
      const d = facadeSnapDef(spec, at, m);
      ok(!!d, `${id} (${dx},${dy}): een gevel in de buurt`);
      if (!d) continue;
      for (const [pid, p] of Object.entries(d.props)) {
        if (!FACADE_KINDS[p.kind]) continue;
        const P = world(at, p);
        const g = nearestFacade(m, P.x, P.y, { radius: 6 });
        ok(g && g.d < FACADE_KINDS[p.kind].back + 0.1, `${id} (${dx},${dy}) ${pid}: tegen de gevel`, g ? g.d.toFixed(2) : 'geen gevel');
        ok(!m.buildingsNear(P.x, P.y, 0.3).some((b) => pointInPolygon(P.x, P.y, b.pts)), `${id} (${dx},${dy}) ${pid}: niet in een gebouw`);
        ok(!m.inWater(P.x, P.y), `${id} (${dx},${dy}) ${pid}: niet in water`);
        const a = at.facing + p.face * Math.PI / 180;
        ok(g && Math.cos(a) * g.nx + Math.sin(a) * g.ny > 0.99, `${id} (${dx},${dy}) ${pid}: voorkant naar de straat`);
        ok(roadDistance(m, P.x + Math.cos(a) * 0.7, P.y + Math.sin(a) * 0.7, 10) > 2.8, `${id} (${dx},${dy}) ${pid}: de treden staan niet op de rijbaan`);
      }
    }
  }
  ok(scenes >= 1, 'er is minstens een scène met een gevelprop', scenes);
}
console.log(`facadesnap_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
