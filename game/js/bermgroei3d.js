// De tekenlaag van het ruige gras langs de sloten (bermgroei.js): één instanced mesh, opnieuw gevuld als je een eind verder bent.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { applyInteriorCut } from './interiorcut3d.js';
import { getScene, warmProgramsOf } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { BERM_R, BERM_CAP, bermPunten, bermVrij } from './bermgroei.js';

const OPNIEUW_M = 18,
  OPNIEUW_S = 3;
const KLEUREN = [0x6f8a3a, 0x86954a, 0x5d7c34, 0x9a9455];

// Een pol: tien sprieten van ongelijke hoogte, een paar met een pluim.
export function polGeometry() {
  const pos = [],
    col = [],
    c = new THREE.Color();
  const tri = (a, b, d, hex) => {
    c.setHex(hex);
    for (const p of [a, b, d]) {
      pos.push(...p);
      col.push(c.r, c.g, c.b);
    }
  };
  for (let i = 0; i < 10; i++) {
    const a = i * 2.39996,
      rad = 0.06 + ((i * 7) % 10) * 0.03,
      h = 0.45 + ((i * 3) % 7) * 0.11;
    const x = Math.cos(a) * rad,
      z = Math.sin(a) * rad,
      tx = x + Math.cos(a) * h * 0.3,
      tz = z + Math.sin(a) * h * 0.3;
    const bx = -Math.sin(a) * 0.055,
      bz = Math.cos(a) * 0.055;
    tri([x - bx, 0, z - bz], [x + bx, 0, z + bz], [tx, h, tz], KLEUREN[i % KLEUREN.length]);
    if (i % 4 === 0)
      tri(
        [tx - bx * 0.7, h - 0.02, tz - bz * 0.7],
        [tx + bx * 0.7, h - 0.02, tz + bz * 0.7],
        [tx, h + 0.18, tz],
        0xb39a62,
      );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

let mesh = null,
  kaart = null,
  lx = Infinity,
  ly = Infinity,
  klok = 0,
  versie = -1;
const m4 = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  p = new THREE.Vector3(),
  s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export function updateBermgroei(world, dt) {
  const map = world && world.map,
    scene = getScene();
  if (!map || !map.waterGrid || !scene) return;
  const speler = hoofdspeler(world);
  if (!speler) return;
  if (!mesh || mesh.parent !== scene) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    applyInteriorCut(mat, { street: true });
    mesh = new THREE.InstancedMesh(polGeometry(), mat, BERM_CAP);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = 'bermgroei';
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.userData.shared = true;
    scene.add(mesh);
    warmProgramsOf(mesh);
    lx = Infinity;
  }
  klok += dt;
  const nu = map._waterVer || 0;
  const ver = Math.hypot(speler.x - lx, speler.y - ly) > OPNIEUW_M;
  // ook op een vaste tel: tegels die later binnenkomen brengen hun sloten mee
  if (!ver && map === kaart && nu === versie && klok < OPNIEUW_S) return;
  klok = 0;
  lx = speler.x;
  ly = speler.y;
  kaart = map;
  versie = nu;
  const rijen = map.waterGrid.query(lx - BERM_R, ly - BERM_R, lx + BERM_R, ly + BERM_R);
  const vak = [lx - BERM_R, ly - BERM_R, lx + BERM_R, ly + BERM_R];
  const vrij = bermVrij(map.roadGrid && map.roadGrid.query(...vak), map.buildingGrid && map.buildingGrid.query(...vak));
  const punten = bermPunten(rijen, lx, ly, { vrij });
  let n = 0;
  for (const [x, y, schaal, draai] of punten) {
    const h = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
    q.setFromAxisAngle(UP, draai);
    m4.compose(p.set(x, h, y), q, s.set(schaal, schaal, schaal));
    mesh.setMatrixAt(n++, m4);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
}
