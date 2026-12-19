// De platen van het Wad in beeld (#1460, wadplaten.js): per zeevlak een InstancedMesh van lage zandschijven. Ze liggen op een vaste
// hoogte (NAP-hoogte van de plaat in spelmeters); de zee zakt en stijgt erover (tidewater.js), dus bij laag water steekt de plaat
// boven het water uit en bij hoog water ligt hij eronder. Geen nieuwe shader, één draw call per zeevlak, hooguit 70 instanties.
// De platen worden cel voor cel opgebouwd binnen een klein budget per frame. ?perfoff=getij zet ze uit (tidewater.js).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { wadplatenIter, PLAAT_GEUL_MARGE } from './wadplaten.js';
import { getSeaClearance } from './waterindex.js';
import { zeeOpstuwing } from './getij.js';
import { BOEZEM_Y } from './waterlevels.js';
import { dsWereld } from './worldpalette.js';

const BUDGET_MS = 1.2;
const MAX_ROND = 3000; // alleen platen tot zover van de kust vragen we de afstand
let geo = null, mat = null;

function gedeeld() {
  if (!geo) {
    // schijf van 12 hoeken, midden op y = 0 en de rand 0,45 m lager: een lage bult die uit het water komt
    const seg = 12, pos = [0, 0, 0], idx = [];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(Math.cos(a), -0.45, Math.sin(a)); }
    for (let i = 0; i < seg; i++) idx.push(0, 1 + ((i + 1) % seg), 1 + i);
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mat = new THREE.MeshLambertMaterial({ color: dsWereld(0xc9b78a), flatShading: true });
  }
  return { geo, mat };
}

// Een plaat staat op de hoogte die de zee heeft bij NAP-hoogte h; de zee is bij een plaat die lager dan het laagste water ligt altijd erboven
const plaatY = (h) => BOEZEM_Y + zeeOpstuwing(h) - 0.05;

function bouw(lijst) {
  const { geo: g, mat: m } = gedeeld();
  const im = new THREE.InstancedMesh(g, m, lijst.length);
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), Pz = new THREE.Vector3();
  lijst.forEach((p, i) => {
    Pz.set(p.x, plaatY(p.h), p.y); S.set(p.r, 1, p.r * (0.7 + 0.5 * (Math.abs(Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1)));
    M.compose(Pz, Q, S);
    im.setMatrixAt(i, M);
  });
  im.instanceMatrix.needsUpdate = true;
  im.matrixAutoUpdate = false;
  im.frustumCulled = false;
  im.name = 'wadplaten';
  im.updateMatrix(); im.updateMatrixWorld(true);
  return im;
}

// Per frame: een paar cellen verder bij elk zeevlak dat nog niet af is
export function tickWadplaten(world, waterMeshes) {
  const sea = getSeaClearance();
  if (!sea) return;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  for (const [poly, group] of waterMeshes) {
    if (poly.kind !== 'zee' || poly.strip) continue;
    let st = group.userData.platen;
    if (!st) {
      const geul = (x, y) => { try { for (const w of world.map.waterNear(x, y, PLAAT_GEUL_MARGE)) if (w.strip) return true; } catch (e) { return false; } return false; };
      st = group.userData.platen = { it: wadplatenIter(poly, (x, y) => sea(x, y, MAX_ROND), geul), lijst: [], klaar: false };
    }
    if (st.klaar) continue;
    for (;;) {
      const r = st.it.next();
      if (r.done) { st.klaar = true; if (st.lijst.length) group.add(bouw(st.lijst)); break; }
      if (r.value) st.lijst.push(r.value);
      if (performance.now() - t0 > BUDGET_MS) return;
    }
  }
}
