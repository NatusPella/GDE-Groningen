// Het begin van een landroute loopt niet door een gevel (#1178, G24): clearLead (routing.js) liet de lijn beginnen op een punt van het
// eerste stuk dat de speler wel ziet, terwijl de rest van dat stuk (de rechte lijn naar de weg, 59 m op de Markt) alsnog door het pand ging.
// Pure test met een kaart van één pand; de echte stad (tegels) staat in route_markt_start_test en de G24-meting.
//   node scripts/route_clearlead_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const R = await import('../game/js/routing.js');
const pand = { bounds: [10, 10, 30, 30], pts: [[10, 10], [30, 10], [30, 30], [10, 30], [10, 10]] };
const map = { buildingsNear: () => [pand] };

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
const raakt = (pts) => { for (let i = 1; i < pts.length; i++) if (R.lineHitsBuilding(map, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])) return i; return 0; };

t('een vrije route blijft zoals hij was', () => {
  const pts = [[0, 0], [0, 40], [40, 40]];
  assert.equal(R.clearLead(map, pts, { x: 0, y: 0 }), pts);
});

t('de rechte lijn door het pand heen krijgt geen beginpunt halverwege (de Markt): geen route met een zichtpunt, dus null', () => {
  const pts = [[20, 0], [20, 60], [60, 60]];
  assert.equal(R.clearLead(map, pts, { x: 20, y: 0 }), null);
});

t('zonder de speler als eerste punt: ook null, het rechte eerste stuk gaat door het pand', () => {
  assert.equal(R.clearLead(map, [[20, 60], [60, 60]], { x: 20, y: 0 }), null);
});

t('een punt verderop op de route dat de speler ziet, wordt het begin; geen stuk raakt een gevel', () => {
  const pts = [[35, 0], [20, 60], [40, 60]];
  assert.ok(raakt(pts), 'de oorspronkelijke lijn raakt het pand');
  const cl = R.clearLead(map, pts, { x: 35, y: 0 });
  assert.ok(cl, 'er is een begin');
  assert.equal(raakt(cl), 0, `stuk ${raakt(cl)} raakt een gevel: ${JSON.stringify(cl)}`);
  assert.deepEqual(cl[0], [35, 0]);
});

console.log(`route_clearlead_test: ${n - fails}/${n} ok`);
