// Wandeling Winsum (G5, #1460): de stempelposten staan op de tegels, niet op een gok. Elke post droog, niet in een pand, op een pad of straat
// (binnen 6 m van een weg die je kunt lopen), en bij wat hij heet: het station bij het station van Winsum, de molen bij een molen, de brug bij een
// brug, de dijk en het bankje aan het water. De route is te lopen (geen post verder dan 1 km van de vorige, samen 2 tot 8 km zoals minigames3_test eist).
//   node scripts/wandelposten_test.mjs   (zonder game/world met de provincie: SKIP)
import './node3d.mjs';
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const WL = await import('../game/js/waterlevels.js');
const U = await import('../game/js/util.js');
const { routePoints, STAMP_R } = await import('../game/js/wandelrules.js');

let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log('FAIL', m, i); } };
const P = routePoints();
for (let i = 1; i < P.length; i++) ok(Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) < 1000, `${P[i].id}: hooguit 1 km van de vorige post`);

const T = await loadGameWorld();
if (!T) { console.log('SKIP wandelposten_test (tegels): geen game/world met de provincie'); }
else {
  const xs = P.map((p) => p.x), ys = P.map((p) => p.y);
  await loadArea(T, [Math.min(...xs) - 250, Math.min(...ys) - 250, Math.max(...xs) + 250, Math.max(...ys) + 250]);
  const W = T.world;
  const nat = (x, y) => !!WL.waterPolyIn(W.waterNear(x, y, 0.5), x, y);
  const waterBinnen = (x, y, r) => { for (let d = 1; d <= r; d += 1) for (let a = 0; a < 24; a++) if (nat(x + Math.cos(a * Math.PI / 12) * d, y + Math.sin(a * Math.PI / 12) * d)) return true; return false; };
  const station = (T.land && T.land.stations || []).filter((s) => s.name === 'Winsum')[0];
  for (const p of P) {
    ok(!WL.waterPolyAt(W, p.x, p.y, undefined, WL.BRIDGE_DRY), `${p.id}: droog (een brugdek telt als droog)`);
    ok(!W.buildingsNear(p.x, p.y, 2).some((b) => b.pts && U.pointInPolygon(p.x, p.y, b.pts)), `${p.id}: niet in een pand`);
    const rp = W.nearestRoadPoint(p.x, p.y, 40, false);
    ok(rp && Math.hypot(rp.x - p.x, rp.y - p.y) < 6, `${p.id}: op een pad of straat`, rp ? `${Math.hypot(rp.x - p.x, rp.y - p.y).toFixed(1)} m van ${rp.road.name || rp.road.cat}` : 'geen weg binnen 40 m');
  }
  const at = (id) => P.find((p) => p.id === id);
  ok(station && Math.hypot(station.x - at('station').x, station.y - at('station').y) < STAMP_R, 'station: bij het station van Winsum', station ? `${Math.hypot(station.x - at('station').x, station.y - at('station').y).toFixed(0)} m` : 'geen station Winsum');
  const molen = W.buildingsNear(at('molen').x, at('molen').y, 60).filter((b) => /windmill|mill/i.test(b.type || '') || /Vriendschap|molen/i.test(b.name || ''));
  ok(molen.length > 0, 'molen: binnen 60 m van een molen in de tegels');
  ok(W.roadsNear(at('terug').x, at('terug').y, STAMP_R).some((r) => r.bridge), 'terug bij de brug: een brug binnen de stempelstraal');
  ok(waterBinnen(at('dijk').x, at('dijk').y, 25), 'op de dijk: aan het water (binnen 25 m)');
  ok(waterBinnen(at('bankje').x, at('bankje').y, 15), 'bankje met uitzicht: aan het water (binnen 15 m)');
}
console.log(bad ? `${bad} van ${n} mislukt` : `wandelposten_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
