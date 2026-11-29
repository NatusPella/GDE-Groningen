// De bal in 3D (29-11): een bal met het klassieke patroon van twaalf donkere vijfhoeken op wit (een gefacetteerde bol met kleur per vlak: 320 driehoeken, één draw call), die draait
// zoals hij rolt (footballball.js spinStep), en een spoor achter een harde bal (één mesh met een vaste ringbuffer, geen allocatie per frame). Gedeelde geometrie en materialen.
// Samen spelen: puur beeld, lokaal; volgt de balpositie die elke machine al heeft.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { makeTrail, trailPush, trailAt, quatIdentity, spinStep } from './footballball.js';

let geo = null, mat = null, trailMat = null;
const share = (o) => { o.userData = o.userData || {}; o.userData.shared = true; return o; };
// de twaalf hoekpunten van een icosaëder: het midden van elke "vijfhoek"
const PHI = (1 + Math.sqrt(5)) / 2;
export const PENTAGON_DIRS = (() => { const l = []; for (const a of [-1, 1]) for (const b of [-PHI, PHI]) { l.push([0, a, b], [a, b, 0], [b, 0, a]); } return l.map((v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }); })();
export const PENTAGON_ANGLE = 0.36;   // rad: een vijfhoek van een echte bal beslaat ruim 20 graden rond zijn middelpunt

// De kleur van een vlak: donker als het middelpunt binnen een vijfhoek valt (vlakken ernaast wit). Geeft true = donker.
export const isDarkFace = (cx, cy, cz) => {
  const n = Math.hypot(cx, cy, cz) || 1;
  for (const d of PENTAGON_DIRS) if ((cx * d[0] + cy * d[1] + cz * d[2]) / n > Math.cos(PENTAGON_ANGLE)) return true;
  return false;
};

export function ballGeometry() {
  if (geo) return geo;
  const g = new THREE.IcosahedronGeometry(1, 3).toNonIndexed();
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const dark = isDarkFace(cx, cy, cz), c = dark ? 0.07 : 0.96;
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c; col[(i + k) * 3 + 1] = c; col[(i + k) * 3 + 2] = dark ? 0.09 : 0.94; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  geo = share(g);
  return geo;
}
export const ballMaterial = () => mat || (mat = share(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.02 })));

// De baltjes: mesh (straal r) met een quaternion dat bij spin() bijgewerkt wordt, en een spoor-mesh (gedeelde geometrie per bal).
export function makeBall3d(r, { trailCap = 10 } = {}) {
  const mesh = new THREE.Mesh(ballGeometry(), ballMaterial());
  mesh.scale.setScalar(r); mesh.castShadow = true; mesh.visible = false; mesh.name = 'voetbal-bal';
  const q = quatIdentity(), tr = makeTrail(trailCap), last = { x: 0, z: 0, ok: false };
  // het spoor: een lint van dwarsstroken (twee vertices per punt), kleur wit met afnemende dekking
  let ribbon = null, rp = null, rc = null;
  if (tr.cap > 1) {
    const g = new THREE.BufferGeometry(); rp = new Float32Array(tr.cap * 2 * 3); rc = new Float32Array(tr.cap * 2 * 4);
    g.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(rc, 4).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < tr.cap - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.setDrawRange(0, 0);
    trailMat = trailMat || share(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    ribbon = new THREE.Mesh(g, trailMat); ribbon.frustumCulled = false; ribbon.visible = false; ribbon.name = 'voetbal-spoor';
  }
  const tmp = { x: 0, y: 0, z: 0, a: 0 };
  return {
    mesh, ribbon, trail: tr, quat: q,
    // pos: wereldpositie van het middelpunt van de bal; dt in seconden; cam: wereldpositie van de camera (het lint staat dwars op de kijkrichting; optioneel)
    spin(pos, dt) {
      if (last.ok && dt > 0 && dt < 0.2) spinStep(q, { x: (pos.x - last.x) / dt, z: (pos.z - last.z) / dt }, dt, r);
      last.x = pos.x; last.z = pos.z; last.ok = true;
      mesh.quaternion.set(q.x, q.y, q.z, q.w);
    },
    // het spoor bijwerken: speed in m/s
    trailTick(pos, speed, cam) {
      if (!ribbon) return 0;
      trailPush(tr, pos.x, pos.y, pos.z, speed);
      if (!tr.on || tr.n < 2) { ribbon.visible = false; return 0; }
      const n = tr.n;
      for (let i = 0; i < n; i++) {
        trailAt(tr, i, tmp);
        // de breedte van het lint neemt af naar achteren; dwars op de vliegrichting in het grondvlak
        const nx = i < n - 1 ? 1 : 0, p2 = trailAt(tr, Math.min(n - 1, i + 1), { x: 0, y: 0, z: 0, a: 0 });
        let dx = tmp.x - p2.x, dz = tmp.z - p2.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const w = r * (1.1 - i / n) * 0.9 * (nx || 1), ox = -dz * w, oz = dx * w;
        rp.set([tmp.x + ox, tmp.y, tmp.z + oz, tmp.x - ox, tmp.y, tmp.z - oz], i * 6);
        rc.set([1, 1, 1, tmp.a, 1, 1, 1, tmp.a], i * 8);
      }
      ribbon.geometry.attributes.position.needsUpdate = true; ribbon.geometry.attributes.color.needsUpdate = true;
      ribbon.geometry.setDrawRange(0, (n - 1) * 6); ribbon.visible = true;
      return n;
    },
    dispose() { if (ribbon) ribbon.geometry.dispose(); },
  };
}
