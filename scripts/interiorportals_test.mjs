// Portaalculling in interieurs (#1460, ADR 0081; game/js/interiorportals.js + portalcull.js, aangesloten in scene3d/cull3d.js):
// tegen de echte geometrie van de hal (interiorbuild3d.js). Vanuit willekeurige ogen in de hal van elke soort pand een zichtlijn naar
// willekeurige punten buiten de hal: raakt de lijn geen enkel vlak van het interieur (dus je ziet het punt), dan moet de portaaltoets
// het punt ook doorlaten. Nul ten onrechte; en het meeste buiten valt weg (de hal is dicht op de deur en de ramen na).
import './node3d.mjs';
import assert from 'node:assert/strict';

const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const B3 = await import('../game/js/interiorbuild3d.js');
const { building, subsFor } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');
const IP = await import('../game/js/interiorportals.js');
const PC = await import('../game/js/portalcull.js');

const rnd = mulberry32(1460);
const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const ray = new THREE.Raycaster();
const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 2000);
const vp = new THREE.Matrix4();
const box = new Float64Array(6);
let plans = 0, seen = 0, hidden = 0, wrong = 0, inHall = 0;
const bad = [];
for (const kind of ['woning', 'winkel', 'horeca', 'kantoor', 'kerk', 'station', 'bibliotheek', 'publiek', 'garage']) {
  for (const sub of subsFor(kind).slice(0, 3)) {
    for (const [w, d] of [[9, 11], [16, 14]]) {
      const { b, spot } = building(kind, sub, w, d, rnd);
      const plan = planInterior(b, { spot });
      if (!plan || !plan.ok) continue;
      plans++;
      const { geometry } = B3.buildInteriorGeometry(plan, 0, { x: 0, y: 0 });
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.updateMatrixWorld(true);
      const quads = IP.interiorPortals(plan, 0), hb = IP.hallBox(plan, 0), h = plan.hall;
      assert.ok(quads.length >= 1, `${kind}/${sub}: minstens de deur als portaal`);
      for (let e = 0; e < 6; e++) {
        // an eye in the hall, at a person's or a camera's height
        const u = h.u0 + 0.4 + rnd() * (h.u1 - h.u0 - 0.8), v = h.v0 + 0.4 + rnd() * (h.v1 - h.v0 - 0.8), y = 1.2 + rnd() * 1.2;
        const fx = plan.frame;
        const ex = fx.ox + fx.tx * u - fx.nx * v, ez = fx.oy + fx.ty * u - fx.ny * v;
        if (!IP.eyeInHall(plan, 0, ex, y, ez)) continue;
        inHall++;
        for (let k = 0; k < 60; k++) {
          // a point outside the hall box: on a shell 2 to 60 m round it, mostly at street level (that is where the world is)
          const a = rnd() * Math.PI * 2, r = 2 + rnd() * 58, ty = rnd() < 0.8 ? rnd() * 4 : rnd() * 30;
          const tx = ex + Math.cos(a) * (r + 6), tz = ez + Math.sin(a) * (r + 6);
          if (tx > hb[0] && tx < hb[3] && tz > hb[2] && tz < hb[5] && ty > hb[1] && ty < hb[4]) continue;
          const dir = new THREE.Vector3(tx - ex, ty - y, tz - ez), dist = dir.length();
          dir.normalize();
          ray.set(new THREE.Vector3(ex, y, ez), dir);
          ray.far = dist;
          const blocked = ray.intersectObject(mesh, false).length > 0;
          // the portal test with a camera at the eye looking at the point (any view direction: the rectangles follow the camera)
          cam.position.set(ex, y, ez); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
          vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
          const rects = PC.portalRects(vp.elements, quads, 0.05);
          box[0] = tx - 0.05; box[1] = ty - 0.05; box[2] = tz - 0.05; box[3] = tx + 0.05; box[4] = ty + 0.05; box[5] = tz + 0.05;
          const through = PC.boxThroughPortalsAt(vp.elements, rects, box, 0, 0.05);
          if (!through) hidden++;
          if (!blocked) { seen++; if (!through) { wrong++; if (bad.length < 5) bad.push([kind, sub, +u.toFixed(2), +v.toFixed(2), +y.toFixed(2), +tx.toFixed(1), +ty.toFixed(1), +tz.toFixed(1)]); } }
        }
      }
      geometry.dispose();
    }
  }
}
assert.ok(plans >= 20 && inHall >= 100, `genoeg interieurs (${plans}) en ogen (${inHall})`);
assert.ok(seen > 50, `er zijn punten door de deur en de ramen te zien (${seen})`);
assert.equal(wrong, 0, `niets dat door een opening te zien is, valt weg: ${JSON.stringify(bad)}`);
const total = inHall * 60;
assert.ok(hidden > total * 0.6, `het meeste buiten valt weg (${hidden} van ~${total})`);
console.log(`interiorportals_test: OK (${plans} interieurs, ${inHall} ogen, ${seen} punten te zien en doorgelaten, ${hidden} weg, 0 ten onrechte)`);
