// Sloten (29-11): water op polderpeil, een oever die het water niet bedekt, geen strik in het slootlint.
//   node scripts/ditch_shore_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const WL = await import('../game/js/waterlevels.js');
const Q = await import('../game/js/quaywalls.js');
const { WATER_Y } = await import('../game/js/util.js');
let ok = 0;
const test = (naam, fn) => { fn(); ok++; console.log(`ok  ${naam}`); };

// een slootlint zoals derive_tiles.mjs ribbon het maakt: [L0..Ln-1, Rn-1..R0, L0]
function ribbon(C, hw) {
  const L = [], R = [];
  for (let i = 0; i < C.length; i++) {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    L.push([C[i][0] + nx * hw, C[i][1] + ny * hw]); R.push([C[i][0] - nx * hw, C[i][1] - ny * hw]);
  }
  const ring = [...L, ...R.reverse()];
  return [...ring, ring[0]];
}
const bounds = (P) => P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
const mkPoly = (pts, extra = {}) => ({ pts, bounds: bounds(pts), kind: 'sloot', lv: -0.8, dp: 0.6, nav: 1, bank: 'oever', name: null, ...extra });
const mkMap = (list) => ({ waterNear: () => list, roadGrid: { query: () => [] }, roadsNear: () => [], buildingsNear: () => [], greenNear: () => [], inGreen: () => false });

function heights(parts, x, z) {
  const hs = [];
  for (const p of parts) {
    if (p.kind !== 'stone') continue;
    const pos = p.geo.attributes.position, idx = p.geo.index;
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
      const A = [pos.getX(a), pos.getZ(a)], B = [pos.getX(b), pos.getZ(b)], C = [pos.getX(c), pos.getZ(c)];
      const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
      if (Math.abs(d) < 1e-9) continue;
      const l1 = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (z - C[1])) / d, l2 = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (z - C[1])) / d, l3 = 1 - l1 - l2;
      if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) hs.push(l1 * pos.getY(a) + l2 * pos.getY(b) + l3 * pos.getY(c));
    }
  }
  return hs;
}

test('een sloot ligt op het polderpeil, 25 cm onder de oever', () => {
  const poly = mkPoly(ribbon([[0, 0], [20, 0], [40, 0]], 1.2));
  const lift = WL.surfaceLift(poly, mkMap([poly]));
  assert.ok(Math.abs(WATER_Y + lift - WL.DITCH_PEIL) < 1e-9, `water op ${WATER_Y + lift}`);
  assert.ok(WL.DITCH_PEIL <= -0.05 && WL.DITCH_PEIL >= -0.3, 'tussen 5 en 30 cm onder de oever');
});

test('een sloot zonder kaart is niet opgetild en wordt niet onthouden; een kanaal en een meer blijven zoals ze waren', () => {
  const poly = mkPoly(ribbon([[0, 0], [20, 0], [40, 0]], 1.2));
  assert.equal(WL.surfaceLift(poly), 0);
  assert.equal(poly._lift, undefined);
  assert.equal(WL.surfaceLift({ kind: 'kanaal', lv: -2.3, pts: [] }), 0);
  assert.equal(WL.surfaceLift({ kind: 'meer', lv: -1, name: 'Zuidlaardermeer', pts: [] }), 0);
  assert.ok(WL.surfaceLift({ kind: 'meer', lv: -1, name: 'Lauwersmeer', pts: [] }) > 1);
});

test('een sloot die in een kanaal ligt blijft op het peil van het kanaal', () => {
  const ditch = mkPoly(ribbon([[0, 0], [20, 0], [40, 0]], 1.2));
  const canal = mkPoly([[-10, -20], [60, -20], [60, 20], [-10, 20], [-10, -20]], { kind: 'kanaal', lv: -2.3, dp: 4.5, nav: 4 });
  assert.equal(WL.surfaceLift(ditch, mkMap([ditch, canal])), 0);
  const aside = mkPoly(ribbon([[0, 100], [20, 100], [40, 100]], 1.2));
  assert.ok(WL.surfaceLift(aside, mkMap([aside, canal])) > 1.5);
});

for (const [naam, C] of [['rechte sloot', [[0, 0], [20, 0], [40, 0]]], ['sloot met bocht', [[0, 0], [20, 0], [30, 10], [30, 30]]], ['smalle greppel', [[0, 0], [30, 0]]]]) {
  test(`oever van een ${naam}: het water is te zien en de twee oevers kruisen niet`, () => {
    const hw = naam === 'smalle greppel' ? 0.8 : 1.2;
    const poly = mkPoly(ribbon(C, hw));
    const map = mkMap([poly]);
    const wy = WATER_Y + WL.surfaceLift(poly, map);
    const { parts } = Q.shoreParts(poly, map, wy, false);
    // langs de as, op elke 2 m, buiten de uiteinden
    let n = 0;
    let len = 0;
    for (let i = 0; i + 1 < C.length; i++) len += Math.hypot(C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1]);
    let acc = 0;
    for (let i = 0; i + 1 < C.length; i++) {
      const sl = Math.hypot(C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1]);
      for (let s = Math.max(3, Math.ceil(acc / 2) * 2 - acc); s < sl && acc + s < len - 3; s += 2) {
        // niet vlak bij een bocht: daar sluiten de oevers op elkaar aan
        const x = C[i][0] + ((C[i + 1][0] - C[i][0]) * s) / sl, z = C[i][1] + ((C[i + 1][1] - C[i][1]) * s) / sl;
        const hs = heights(parts, x, z);
        const top = hs.length ? Math.max(...hs) : -Infinity;
        assert.ok(top <= wy + 0.02, `${naam}: oever ${top.toFixed(2)} boven het water ${wy.toFixed(2)} bij ${x.toFixed(0)},${z.toFixed(0)}`);
        if (hs.length > 1) assert.ok(Math.max(...hs) - Math.min(...hs) < 0.3, `${naam}: twee lagen oever op ${x.toFixed(0)},${z.toFixed(0)}`);
        n++;
      }
      acc += sl;
    }
    assert.ok(n >= 3, 'genoeg monsters');
    // de oever zelf gaat niet onder het water door tot ver onder de bodem, en ligt buiten de sloot op maaiveld
    for (const p of parts) if (p.kind === 'stone') { const pos = p.geo.attributes.position; let lo = Infinity, hi = -Infinity; for (let i = 0; i < pos.count; i++) { lo = Math.min(lo, pos.getY(i)); hi = Math.max(hi, pos.getY(i)); } assert.ok(lo >= wy - 0.4, `bodem ${lo}`); assert.ok(hi <= 0.1, `rand ${hi}`); }
  });
}

test('geen zitplekken en geen rietkragen midden in een sloot', () => {
  const poly = mkPoly(ribbon([[0, 0], [20, 0], [40, 0]], 1.2));
  const map = mkMap([poly]);
  const { seats } = Q.shoreParts(poly, map, WATER_Y + WL.surfaceLift(poly, map), false);
  assert.equal(seats.length, 0);
});

test('strik in een slootlint: de lus gaat eruit en de ring is heel', () => {
  // een scherpe bocht (haakse knik met een lint breder dan de straal van de binnenkant)
  const C = [[0, 0], [10, 0], [10.4, 0.2], [10.2, 6]];
  const P = ribbon(C, 1.2);
  assert.ok(WL.ringSelfIntersects(P), 'het testlint heeft een strik');
  const fixed = WL.repairRibbonRing(P);
  assert.ok(!WL.ringSelfIntersects(fixed), 'na herstel geen strik');
  const ar = (Q) => { let t = 0; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) t += Q[j][0] * Q[i][1] - Q[i][0] * Q[j][1]; return Math.abs(t / 2); };
  assert.ok(ar(fixed) > 0.7 * ar(P), 'er gaat bijna geen water verloren');
  // een heel lint blijft ongemoeid (zelfde object)
  const heel = ribbon([[0, 0], [20, 0], [40, 5]], 1.2);
  assert.equal(WL.repairRibbonRing(heel), heel);
});

console.log(`\n${ok} tests geslaagd`);
