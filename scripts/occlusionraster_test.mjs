// Occlusie zonder GPU-readback (game/js/occlusionraster.js, #1460, docs/RENDER-STREAMING.md laag 2).
// Bewijst: (1) niets wat een straal vanuit het oog echt raakt, heet verborgen (brute-force over zichtlijnen naar punten op de doos,
// tegen de ECHTE, niet-geërodeerde gebouwblokken), ook nadat het oog tot de erosiemarge is verschoven en in elke kijkrichting
// binnen het occlusiebeeld; (2) een rij gebouwen verbergt wat erachter staat (winst); (3) een oog in een gebouw tekent dat
// gebouw niet als occluder; (4) de ingeschreven rechthoek ligt in de voetafdruk, ook bij een L-vorm.
import assert from 'node:assert/strict';
import * as O from '../game/js/occlusionraster.js';

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

// segment from p to q against an oriented box (the real occluder: half extents plus the erosion back on)
function segHitsBox(p, q, o, erode) {
  const hx = o.hx + erode, hz = o.hz + erode, y0 = o.y0, y1 = o.y1 + erode; // the foot stands on the ground
  const tr = (x, z) => { const dx = x - o.cx, dz = z - o.cz; return [dx * o.ux + dz * o.uz, -dx * o.uz + dz * o.ux]; };
  const a = tr(p[0], p[2]), b = tr(q[0], q[2]);
  const A = [a[0], p[1], a[1]], B = [b[0], q[1], b[1]], lo = [-hx, y0, -hz], hi = [hx, y1, hz];
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 3; k++) {
    const d = B[k] - A[k];
    if (Math.abs(d) < 1e-12) { if (A[k] < lo[k] || A[k] > hi[k]) return false; continue; }
    let ta = (lo[k] - A[k]) / d, tb = (hi[k] - A[k]) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return t1 > 1e-6 && t0 < 1 - 1e-6;
}
// is any sample point of the box (surface grid) seen from eye, past the real occluders?
function bruteVisible(eye, box, occs, erode) {
  const [x0, y0, z0, x1, y1, z1] = box, N = 5;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let f = 0; f < 6; f++) {
    const u = i / N, v = j / N;
    const p = f < 2 ? [f ? x1 : x0, y0 + (y1 - y0) * u, z0 + (z1 - z0) * v] : f < 4 ? [x0 + (x1 - x0) * u, f === 3 ? y1 : y0, z0 + (z1 - z0) * v] : [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, f === 5 ? z1 : z0];
    if (p[1] < 0 && eye[1] >= 0) continue; // under the ground: the ground hides it
    if (!occs.some((o) => segHitsBox(eye, p, o, erode))) return true;
  }
  return false;
}

// 1. random street scenes: no false hides, from the build eye and from a moved eye, in several view directions
{
  let tests = 0, hidden = 0, bad = 0;
  for (let scene = 0; scene < 40; scene++) {
    const erode = 1;
    const occs = [];
    for (let k = 0; k < 14; k++) {
      const ang = rnd() * Math.PI, ux = Math.cos(ang), uz = Math.sin(ang);
      const o = { cx: (rnd() - 0.5) * 120, cz: 15 + rnd() * 90, ux, uz, hx: 3 + rnd() * 12, hz: 3 + rnd() * 8, y0: 0, y1: 6 + rnd() * 14 };
      o.area = o.hx * o.hz * 4;
      if (Math.abs(o.cx) < o.hx + 4 && o.cz < o.hz + 6) continue;
      occs.push(o);
    }
    const eye = [(rnd() - 0.5) * 6, 1.7 + rnd() * 2, 0];
    const yaw = (rnd() - 0.5) * 0.6;
    const buf = O.makeOcclusionBuffer(128, 64);
    O.setOcclusionView(buf, eye, [Math.sin(yaw), -0.05, Math.cos(yaw)], 75 * O.OCC_FOV_PAD, 2, 0.5, 1000);
    O.clearOcclusion(buf, erode);
    O.buildOcclusion(buf, O.rankOccluders(occs, eye[0], eye[2], 64));
    for (let t = 0; t < 60; t++) {
      const cx = (rnd() - 0.5) * 200, cz = 10 + rnd() * 180, s = 0.5 + rnd() * 3, hgt = 0.5 + rnd() * 5;
      const box = [cx - s, 0, cz - s, cx + s, hgt, cz + s];
      // the eye moves inside the erosion margin after the build
      const m = [eye[0] + (rnd() - 0.5) * 1.1, eye[1] + (rnd() - 0.5) * 1.1, eye[2] + (rnd() - 0.5) * 1.1];
      const d = Math.hypot(m[0] - eye[0], m[1] - eye[1], m[2] - eye[2]);
      const useEye = d <= erode ? m : eye;
      tests++;
      if (O.boxOccluded(buf, ...box)) {
        hidden++;
        if (bruteVisible(useEye, box, occs, erode)) bad++;
      }
    }
  }
  assert.equal(bad, 0, `geen doos mag verborgen heten terwijl een zichtlijn hem raakt (${bad} van ${hidden})`);
  assert.ok(hidden > tests * 0.15, `de occlusie moet ook iets verbergen (${hidden} van ${tests})`);
  console.log(`  willekeurige straten: ${hidden} van ${tests} dozen verborgen, 0 ten onrechte`);
}

// 2. a wall of houses hides a street behind it
{
  const buf = O.makeOcclusionBuffer();
  const eye = [0, 1.7, 0];
  O.setOcclusionView(buf, eye, [0, 0, 1], 70 * O.OCC_FOV_PAD, 16 / 9);
  O.clearOcclusion(buf, 1);
  const occs = [];
  for (let i = -8; i <= 8; i++) occs.push({ cx: i * 16, cz: 25, ux: 1, uz: 0, hx: 6, hz: 2, y0: 0, y1: 10, area: 48 });
  O.buildOcclusion(buf, O.rankOccluders(occs, 0, 0, 64));
  // a car straight behind a house is hidden; one in the gap between two houses and one in front of the row are not
  assert.ok(O.boxOccluded(buf, -1, 0, 50, 1, 1.5, 54), 'auto achter een huis verborgen');
  assert.ok(!O.boxOccluded(buf, -1, 0, 10, 1, 1.5, 14), 'auto voor de rij zichtbaar');
  assert.ok(!O.boxOccluded(buf, 15.2, 0, 51.5, 15.8, 1.5, 52.5), 'auto in de opening tussen twee huizen zichtbaar');
  // a tall tower behind the row sticks out above it
  assert.ok(!O.boxOccluded(buf, -3, 0, 80, 3, 40, 86), 'een toren erachter steekt erboven uit');
  // a box crossing the near plane or leaving the buffer is visible
  assert.ok(!O.boxOccluded(buf, -1, 0, -1, 1, 2, 1), 'doos om het oog: zichtbaar');
  assert.ok(!O.boxOccluded(buf, 400, 0, 50, 402, 2, 52), 'buiten het occlusiebeeld: zichtbaar');
  assert.ok(O.occlusionValidFrom(buf, [0.5, 1.7, 0.5]) && !O.occlusionValidFrom(buf, [2, 1.7, 0]), 'geldig binnen de erosiemarge, niet erbuiten');
  console.log(`  huizenrij: ${buf.stats.occluders} occluders, ${buf.stats.pixels} pixels`);
}

// 3. the eye inside a building: that building is no occluder
{
  const buf = O.makeOcclusionBuffer(64, 32);
  O.setOcclusionView(buf, [0, 1.7, 0], [0, 0, 1], 90, 2);
  O.clearOcclusion(buf, 1);
  assert.equal(O.rasterOccluder(buf, { cx: 0, cz: 0, ux: 1, uz: 0, hx: 8, hz: 8, y0: 1, y1: 9, area: 256 }), false, 'oog in het gebouw: geen occluder');
  buf.built = true;
  assert.ok(!O.boxOccluded(buf, -1, 0, 30, 1, 2, 32), 'en dus niets verborgen');
}

// 4. the inscribed rectangle lies inside the footprint (also an L), and a passage disqualifies the building
{
  const L = [[0, 0], [30, 0], [30, 10], [10, 10], [10, 30], [0, 30], [0, 0]];
  const r = O.inscribedRect(L);
  assert.ok(r, 'L-vorm heeft een rechthoek');
  const rc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [r.cx + s * r.hx * r.ux - t * r.hy * r.uy, r.cy + s * r.hx * r.uy + t * r.hy * r.ux]);
  assert.ok(O.rectInsidePoly(rc, L.slice(0, -1)), 'rechthoek in de L');
  const b = { pts: [[0, 0], [20, 0], [20, 12], [0, 12]], h: 3 };
  const o = O.occluderFromBuilding(b, 1, 0);
  assert.ok(o && o.hx <= 9 && o.hz <= 5 && o.y1 <= 3 * 3.1 * 0.95, 'gewoon pand wordt een geërodeerde occluder');
  assert.equal(O.occluderFromBuilding({ ...b, landmark: true }), null, 'landmark: geen occluder');
  assert.equal(O.occluderFromBuilding({ ...b, rooms: [] }), null, 'pand met kamers: geen occluder');
  const pass = O.occluderFromBuilding(b, 1, 0, (oc) => O.segmentHitsOccluder(oc, 10, -5, 10, 20));
  assert.equal(pass, null, 'een pad door het pand (doorgang): geen occluder');
  assert.ok(O.occluderFromBuilding(b, 1, 0, (oc) => O.segmentHitsOccluder(oc, -5, -5, 30, -5)), 'een straat ernaast hindert niet');
}

// 5. speed and altitude switch it off
assert.ok(O.occlusionWanted(10, 2) && !O.occlusionWanted(60, 2) && !O.occlusionWanted(10, 120), 'snel of hoog: uit');
assert.ok(O.erodeFor(0) === 1 && O.erodeFor(30) === 2 && O.erodeFor(100) === 3, 'erosie volgt de snelheid');
console.log('occlusionraster_test: OK');
