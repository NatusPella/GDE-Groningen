// Thermiekbellen in beeld (#1635, #1693): boven elke bel van thermiek.js staat een cumuluswolkje, zoals zweefvliegers de thermiek vinden.
// De wolken staan op de top van de bel (BEL_HOOGTE) en zijn sterker op het heetst van de dag; 's nachts is er niets. Alleen weergave en lokaal per speler:
// de bellen zelf zijn een vaste functie van cel, speldag en uur, dus iedereen ziet de wolken op dezelfde plek. Niet in beeld bekeken.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { bellenNabij, thermiekSterkte, BEL_HOOGTE } from './thermiek.js';
import { today as kalenderDag } from './calendarday.js';

const ZIE_R = 3600, MAX_BELLEN = 6, BOLLEN = 4, N = MAX_BELLEN * BOLLEN;
let wolken = null;
const d = new THREE.Object3D();
const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function updateThermiek3D(world) {
  const scene = getScene();
  if (!scene || !world) return;
  const p = hoofdspeler(world);
  if (!p) return;
  const uur = (((world.clock ?? 12) % 24) + 24) % 24, sterkte = thermiekSterkte(uur);
  // alleen zichtbaar als de speler in de lucht is of dichtbij een veld: voor wie te voet is zijn ze verre decor, dus ook goedkoop
  if (sterkte < 0.2) { if (wolken) wolken.visible = false; return; }
  if (!wolken) {
    wolken = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: true }), N);
    wolken.frustumCulled = false; wolken.name = 'thermiekwolken'; scene.add(wolken);
  }
  const bellen = bellenNabij(p.x, p.y, ZIE_R, kalenderDag(world)).slice(0, MAX_BELLEN);
  const grond = world.map && world.map.groundHeightAt ? world.map.groundHeightAt(p.x, p.y, 0) : 0;
  let n = 0;
  bellen.forEach((b, i) => {
    for (let k = 0; k < BOLLEN; k++) {
      const a = hash(i * 7 + k, Math.round(b.x)) * Math.PI * 2, r = b.straal * 0.5 * hash(k, Math.round(b.y));
      const s = (b.straal * 0.55 + 20 * k % 3) * (0.5 + 0.5 * sterkte) * (0.6 + 0.4 * b.kracht);
      d.position.set(b.x + Math.cos(a) * r, grond + BEL_HOOGTE * 0.92 + k * 8, b.y + Math.sin(a) * r);
      d.rotation.set(0, 0, 0); d.scale.set(s, s * 0.45, s); d.updateMatrix(); wolken.setMatrixAt(n++, d.matrix);
    }
  });
  wolken.count = n; wolken.instanceMatrix.needsUpdate = true; wolken.visible = n > 0;
}
