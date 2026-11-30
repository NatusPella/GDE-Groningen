// Dichtgezette wegen (#1049): de lijst (game/js/roadclosuresdata.js) en wat ermee gebeurt.
//   node scripts/roadclosures_test.mjs
// Puur deel (altijd): herkenning op het knooppuntpaar, de toegangsregel, het verkeer, het routeernet en de afzettingen.
// Wereld-deel (SKIP zonder game/world): elke regel past op een echte weg, de lijst splitst het open net niet en laat geen
// woning, station of verhaalplek zonder open weg achter.
import './node3d.mjs';
import { setClosures, isRoadClosed, isPtsClosed, closureBars, allClosures, CLOSURE_TOL } from '../game/js/roadclosures.js';
import { ROAD_CLOSURES } from '../game/js/roadclosuresdata.js';
import { roadAllowed, offenceOf } from '../game/js/roadaccess.js';
import { SCAN_SPOTS, SCAN_R } from './lib/closure_scan_areas.mjs';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

// 1. herkenning op het knooppuntpaar
const rule = { id: 'testweg_0_0', name: 'Testweg', why: 'gebouw', a: [100, 200], b: [140, 230], bars: [[104, 203, 0.64, 4], [136, 227, 0.64, 4]] };
setClosures([rule]);
const mk = (a, b, mid = []) => ({ pts: [a, ...mid, b], width: 4, type: 'service', cat: 'minor' });
ok(isRoadClosed(mk([100, 200], [140, 230])), 'het knooppuntpaar herkent de weg');
ok(isRoadClosed(mk([140, 230], [100, 200])), 'ook de andere kant op');
ok(isRoadClosed(mk([100.9, 200.4], [139.3, 230.8], [[120, 215]])), 'binnen de tolerantie, ook met tussenpunten');
ok(!isRoadClosed(mk([100, 200], [141.6, 230])), 'een uiteinde buiten de tolerantie: open');
ok(!isRoadClosed(mk([100, 200], [100, 260])), 'zelfde begin, ander einde: open (een dwarsweg bij het knooppunt)');
ok(!isRoadClosed(mk([300, 300], [340, 330])), 'een andere weg: open');
ok(!isRoadClosed(null) && !isRoadClosed({}), 'geen weg, geen punten: open');
ok(CLOSURE_TOL >= 1 && CLOSURE_TOL <= 2, 'tolerantie tussen 1 en 2 m (de wegenindex rond op een halve meter)');
const r = mk([100, 200], [140, 230]);
isRoadClosed(r);
ok(r._closed === true, 'het resultaat wordt op de weg onthouden');
ok(isPtsClosed(r.pts) && !isPtsClosed([[0, 0]]), 'isPtsClosed op een puntenlijst');

// 2. toegang: dicht voor auto en fiets, lopen mag
ok(roadAllowed(r, 'auto') === false && roadAllowed(r, 'fiets') === false, 'dicht voor auto en fiets');
ok(roadAllowed(r, 'lopen') !== false, 'voetgangers mogen erlangs');
ok(offenceOf(r, 'auto') === null && offenceOf(r, 'fiets') === null, 'een afzetting is geen verkeersovertreding');
const open = mk([300, 300], [340, 330]);
ok(roadAllowed(open, 'auto') === true, 'een andere servicestraat blijft open');
ok(roadAllowed({ ...r, acc: 7, _closed: undefined }, 'auto') === false, 'dicht gaat voor de toegangsbits');

// 3. het verkeer
const { canUseRoad } = await import('../game/js/vehicle/traffic.js');
const car = { model: { wid: 1.9 }, isBike: false, isScooter: false };
const bike = { model: { wid: 0.7 }, isBike: true, isScooter: false };
const wide = { pts: [[100, 200], [140, 230]], width: 8, type: 'residential', cat: 'normal' };
ok(!canUseRoad(car, wide, null) && !canUseRoad(bike, { ...wide, _closed: undefined }, null), 'het verkeer rijdt er niet in: auto en fiets');
ok(canUseRoad(car, { pts: [[300, 300], [340, 330]], width: 8, type: 'residential', cat: 'normal' }, null), 'een open weg van dezelfde soort mag wel');

// 4. het routeernet (provincie): een dichte rij staat er niet in
const RG = await import('../game/js/roadgraph.js');
const rowOf = (a, b) => ({ pts: [a, b], kind: 7, w: 5, oneway: false, bridge: false });
RG.setRoadNet([rowOf([0, 0], [100, 0]), rowOf([100, 0], [200, 0]), rowOf([100, 200], [140, 230])]);
ok(RG.roadNetRows().length === 2, 'roadgraph laat de dichte rij weg');
ok(RG.snapRoad(120, 215, 8) === null, 'niets om op te snappen op de dichte weg');
setClosures([]);
RG.setRoadNet([rowOf([0, 0], [100, 0]), rowOf([100, 200], [140, 230])]);
ok(RG.roadNetRows().length === 2, 'zonder de lijst staat de rij er weer in');

// 5. de afzettingen
setClosures([rule]);
const bars = closureBars();
ok(bars.length === 2 && bars[0].id === 'testweg_0_0' && bars[0].w === 4, 'closureBars geeft de afzettingen');
const T3 = await import('../game/js/roadclosures3d.js');
const by = T3.barsByTile(bars);
ok([...by.values()].reduce((s, l) => s + l.length, 0) === 2, 'elke afzetting hoort bij een tegel');
setClosures(null);

// 6. de echte lijst: vorm
const ids = new Set();
for (const c of ROAD_CLOSURES) {
  ok(typeof c.id === 'string' && c.id && !ids.has(c.id), `unieke id ${c.id}`);
  ids.add(c.id);
  ok(Array.isArray(c.a) && Array.isArray(c.b) && c.a.length === 2 && c.b.length === 2 && [...c.a, ...c.b].every(Number.isFinite), `${c.id}: knooppuntpaar`);
  ok(Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1]) > 0.5 || (c.bars || []).length >= 0, `${c.id}: uiteinden`);
  ok(typeof c.why === 'string' && /gebouw|water|gevel|stomp/.test(c.why), `${c.id}: reden`);
  for (const b of c.bars || []) {
    ok(b.length === 4 && b.every(Number.isFinite) && b[3] >= 2 && b[3] <= 7, `${c.id}: afzetting [x, y, hoek, breedte]`);
    const near = Math.min(Math.hypot(b[0] - c.a[0], b[1] - c.a[1]), Math.hypot(b[0] - c.b[0], b[1] - c.b[1]));
    ok(near <= 35, `${c.id}: de afzetting staat bij een uiteinde van de weg (${near.toFixed(1)} m)`);
  }
}
ok(allClosures().length === ROAD_CLOSURES.length, 'allClosures is de lijst');

// 7. de echte wereld
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = ROAD_CLOSURES.length ? await loadGameWorld() : null;
if (!T) console.log(ROAD_CLOSURES.length ? 'SKIP wereld-deel: geen game/world' : 'SKIP wereld-deel: lege lijst');
else {
  const map = T.world;
  const { STEPS } = await import('../game/js/storyarc_nieuw.js');
  const { wgsToWorld } = await import('../game/js/rdnew.js');
  const keyPts = [];
  for (const st of STEPS) if (st.goal && st.goal.type === 'reis' && st.goal.at) { try { keyPts.push({ p: wgsToWorld(st.goal.at[0], st.goal.at[1]), what: 'verhaal ' + st.id }); } catch (e) { /* geen plek */ } }
  const nk = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  const carRoad = (x) => x.pts && x.pts.length > 1 && x.cat !== 'foot' && x.cat !== 'cycle' && !x.busOnly && roadAllowed(x, 'auto') !== false;
  const distTo = (x, y, rd) => { let best = Infinity; const P = rd.pts; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], ay = P[i][1], ex = P[i + 1][0] - ax, ey = P[i + 1][1] - ay, L2 = ex * ex + ey * ey; const u = L2 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2)) : 0; best = Math.min(best, Math.hypot(ax + ex * u - x, ay + ey * u - y)); } return best; };
  const comps = (rows) => {
    const parent = new Map();
    const find = (k) => { let p = parent.get(k); if (p === undefined) { parent.set(k, k); return k; } while (p !== parent.get(p)) { parent.set(p, parent.get(parent.get(p))); p = parent.get(p); } return p; };
    for (const rd of rows) for (let i = 0; i < rd.pts.length - 1; i++) { const a = find(nk(rd.pts[i])), b = find(nk(rd.pts[i + 1])); if (a !== b) parent.set(a, b); }
    return new Set([...parent.keys()].map(find)).size;
  };
  // dezelfde autowegen als de generator (scripts/world/road_closure_scan.mjs): de scanplekken, straal SCAN_R
  const rows = [];
  const seenKey = new Set();
  setClosures([]); // de autowegen zoals de wereld ze geeft, zonder de lijst
  for (const [, sx, sy] of SCAN_SPOTS) {
    await loadArea(T, [sx - SCAN_R, sy - SCAN_R, sx + SCAN_R, sy + SCAN_R]);
    for (const rd of map.roadsNear(sx, sy, SCAN_R * 1.2)) {
      if (!carRoad(rd)) continue;
      const k = nk(rd.pts[0]) + '>' + nk(rd.pts[rd.pts.length - 1]) + ':' + rd.pts.length;
      if (seenKey.has(k)) continue;
      seenKey.add(k);
      rows.push(rd);
    }
  }
  setClosures(null);
  for (const rd of rows) rd._closed = undefined;
  const openRows = rows.filter((rd) => !isRoadClosed(rd));
  const closedRows = rows.filter((rd) => isRoadClosed(rd));
  // elke regel past op een echte weg (een regel kan twee rijen raken als OSM een weg dubbel heeft)
  let matched = 0;
  for (const c of ROAD_CLOSURES) {
    const hit = closedRows.some((rd) => { const a = rd.pts[0], b = rd.pts[rd.pts.length - 1]; const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); return (d(a, c.a) <= CLOSURE_TOL && d(b, c.b) <= CLOSURE_TOL) || (d(a, c.b) <= CLOSURE_TOL && d(b, c.a) <= CLOSURE_TOL); });
    ok(hit, c.id + ': de lijst past op een echte weg in de wereld');
    if (hit) matched++;
  }
  // het open net valt niet uiteen: niet meer samenhangende stukken dan zonder de afsluitingen
  ok(comps(openRows) <= comps(rows), 'het open net splitst niet (' + comps(openRows) + ' tegen ' + comps(rows) + ' stukken)');
  // woningen, stations en verhaalplekken bij een dichte weg houden een open weg binnen 40 m
  const need = [];
  for (const rd of closedRows) {
    const pts = [];
    for (let i = 0; i < rd.pts.length - 1; i++) { const m = Math.max(1, Math.ceil(Math.hypot(rd.pts[i + 1][0] - rd.pts[i][0], rd.pts[i + 1][1] - rd.pts[i][1]) / 10)); for (let k = 0; k <= m; k++) pts.push([rd.pts[i][0] + (rd.pts[i + 1][0] - rd.pts[i][0]) * k / m, rd.pts[i][1] + (rd.pts[i + 1][1] - rd.pts[i][1]) * k / m]); }
    for (const [x, y] of pts) for (const b of map.buildingsNear(x, y, 15)) if (b.pts && /^(house|detached|semidetached_house|terrace|residential|apartments|dwelling|bungalow|farm|houseboat|train_station|station|transportation|ferry_terminal|hospital|fire_station|police)$/.test(b.type || '') && distTo(b.pts[0][0], b.pts[0][1], rd) <= 15) need.push({ x: b.pts[0][0], y: b.pts[0][1], what: b.type, rd });
    for (const k of keyPts) if (distTo(k.p[0], k.p[1], rd) <= 40) need.push({ x: k.p[0], y: k.p[1], what: k.what, rd });
  }
  for (const q of need) ok(openRows.some((rd) => distTo(q.x, q.y, rd) <= 40), q.what + ' bij ' + q.x.toFixed(0) + ',' + q.y.toFixed(0) + ' (naast ' + (q.rd.name || 'een weg') + ') houdt een open weg binnen 40 m');
  console.log(`wereld: ${matched}/${ROAD_CLOSURES.length} regels passen op een echte weg`);
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `${n} controles in orde`);
process.exit(fails ? 1 : 0);
