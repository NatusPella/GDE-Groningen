// Portaalculling voor interieurs (game/js/portalcull.js, #1460, docs/RENDER-STREAMING.md laag 2).
// Een kamer met één raam: een doos buiten is alleen zichtbaar als een zichtlijn door het raam gaat. Bewijst dat geen enkele doos
// die door het raam te zien is, wordt weggelaten (brute force over punten op de doos), en dat het meeste buiten wegvalt.
import assert from 'node:assert/strict';
import * as P from '../game/js/portalcull.js';
import * as O from '../game/js/occlusionraster.js';

let seed = 5;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const WIN = { x0: -1, x1: 1, y0: 1, y1: 2, z: 5 };
const portal = [[WIN.x0, WIN.y0, WIN.z], [WIN.x1, WIN.y0, WIN.z], [WIN.x1, WIN.y1, WIN.z], [WIN.x0, WIN.y1, WIN.z]];
// seen in the picture: through the window AND inside the camera's view
function seenThroughWindow(eye, p, m) {
  if (p[2] <= WIN.z) return false;
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (!(w > 0.1)) return false;
  const nx = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, ny = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w;
  if (Math.abs(nx) > 1 || Math.abs(ny) > 1) return false;
  const t = (WIN.z - eye[2]) / (p[2] - eye[2]);
  const x = eye[0] + (p[0] - eye[0]) * t, y = eye[1] + (p[1] - eye[1]) * t;
  return x >= WIN.x0 && x <= WIN.x1 && y >= WIN.y0 && y <= WIN.y1;
}
let kept = 0, culled = 0, bad = 0;
for (let c = 0; c < 30; c++) {
  const eye = [(rnd() - 0.5) * 6, 1.2 + rnd() * 1.2, (rnd() - 0.5) * 6];
  const buf = O.makeOcclusionBuffer(4, 4);
  O.setOcclusionView(buf, eye, [(rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.3, 1], 75, 16 / 9, 0.1, 1000);
  const rects = P.portalRects(buf.vp, [portal], 0.1);
  for (let k = 0; k < 120; k++) {
    const cx = (rnd() - 0.5) * 80, cz = 6 + rnd() * 80, s = 0.3 + rnd() * 3, h = rnd() * 8;
    const box = [cx - s, 0, cz - s, cx + s, h + 0.5, cz + s];
    const vis = P.boxThroughPortals(buf.vp, rects, ...box, 0.1);
    if (vis) { kept++; continue; }
    culled++;
    const N = 6;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let l = 0; l <= N; l++) {
      const p = [box[0] + (box[3] - box[0]) * i / N, box[1] + (box[4] - box[1]) * j / N, box[2] + (box[5] - box[2]) * l / N];
      if (seenThroughWindow(eye, p, buf.vp)) { bad++; i = j = l = N + 1; }
    }
  }
}
assert.equal(bad, 0, `geen doos die door het raam te zien is, mag wegvallen (${bad})`);
assert.ok(culled > kept, `het meeste buiten valt weg (${culled} weg, ${kept} blijft)`);
// a portal through the near plane opens the whole screen; nested cells narrow it
{
  const buf = O.makeOcclusionBuffer(4, 4);
  O.setOcclusionView(buf, [0, 1.5, 4.95], [0, 0, 1], 75, 16 / 9, 0.1, 1000);
  const r = P.portalRects(buf.vp, [[[-1, 1, 4.9], [1, 1, 4.9], [1, 2, 5.5], [-1, 2, 5.5]]], 0.1);
  assert.deepEqual(r, [[-1, -1, 1, 1]], 'portaal door het nabije vlak: heel het beeld');
  assert.equal(P.intersectRect([-1, -1, 0, 0], [0.5, 0.5, 1, 1]), null);
}
console.log(`portalcull_test: OK (${culled} weg, ${kept} blijft, 0 ten onrechte)`);
