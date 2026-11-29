import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Een liggend lichaam rust op het oppervlak. De ragdoll rekent met deeltjes (gewrichten met een straal), maar het lijf is dikker dan die
// stralen: hand, voet, kop, haar en kleding hangen eronder, en op een helling of over een stoeprand zakt een kant weg. Zodra het lichaam
// stilligt meten we het laagste hoekpunt van het echte, beklede model boven de ondergrond eronder en schuiven het zo dat het erop rust.
// Eén keer per lichaam (niet per frame): zo'n meting loopt over alle hoekpunten van het gebouwde model.

const CELL = 0.05;         // m: de ondergrond wordt per cel van 5 cm gevraagd (een lichaam beslaat enkele honderden cellen)
const REST_GAP = 0.005;    // m: zo ver boven de ondergrond blijft het laagste punt hangen
const MAX_UP = 0.45, MAX_DOWN = 0.12;
const _v = new THREE.Vector3();

// Kleinste afstand (m) van een zichtbaar hoekpunt van `root` tot de ondergrond, in wereldruimte. groundAt(x, z, y) = hoogte van de
// ondergrond bij dat punt voor iets op hoogte y (map.groundHeightAt). Null als er geen hoekpunten zijn.
export function lowestClearance(root, groundAt) {
  root.updateMatrixWorld(true);
  const cache = new Map();
  let lo = Infinity;
  root.traverse((o) => {
    if (!(o.isMesh || o.isSkinnedMesh) || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
    let up = o.parent, shown = true;
    while (up) { if (!up.visible) { shown = false; break; } up = up.parent; }
    if (!shown) return;
    const a = o.geometry.attributes.position, skinned = o.isSkinnedMesh && o.skeleton && o.applyBoneTransform;
    for (let i = 0; i < a.count; i++) {
      _v.fromBufferAttribute(a, i);
      if (skinned) o.applyBoneTransform(i, _v);
      _v.applyMatrix4(o.matrixWorld);
      if (!Number.isFinite(_v.y)) continue;
      const key = Math.round(_v.x / CELL) * 100003 + Math.round(_v.z / CELL);
      let g = cache.get(key);
      if (g === undefined || _v.y < g.y) { // het laagste hoekpunt van een cel bepaalt de hoogtevraag (een brug erboven telt dan niet mee)
        g = { y: _v.y, h: groundAt(_v.x, _v.z, _v.y) };
        cache.set(key, g);
      }
      const c = _v.y - g.h;
      if (c < lo) lo = c;
    }
  });
  return Number.isFinite(lo) ? lo : null;
}

// De verschuiving omhoog (m, negatief = omlaag) waarmee het model op de ondergrond rust, begrensd.
export function restLift(root, groundAt) {
  const c = lowestClearance(root, groundAt);
  if (c === null) return 0;
  return Math.max(-MAX_DOWN, Math.min(MAX_UP, REST_GAP - c));
}

// Voor een liggend lichaam zonder ragdoll (de val uit de animatie op een dode voetganger, de gast die een val van de host naspeelt):
// één keer meten zodra de pose ligt, daarna dezelfde verschuiving houden. map = de wereldkaart (of null: vlakke grond op hoogte 0).
// Aanroepen met het model al op zijn plek (zonder verschuiving); de verschuiving (m) komt terug en `ud.lieLift` onthoudt hem.
export function lieLift(mesh, map) {
  const ud = mesh.userData;
  if (ud.lieLift === undefined) {
    const gh = map && map.elev && map.elev.has && map.groundHeightAt ? (x, z, y) => map.groundHeightAt(x, z, y) : () => 0;
    ud.lieLift = restLift(mesh, gh);
  }
  return ud.lieLift;
}
