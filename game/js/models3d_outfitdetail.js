import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, markShared } from './pixelart3d.js';
import { ACCESSORY_MATERIAL } from './models3d_clothing.js';
import { buildQuads, entriesOfLook, surfaceOf, DETAIL_BUDGET } from './outfitdetail.js';

// Kleding met meer detail (#1151), de three-kant: de pure lijst uit outfitdetail.js (look.detail) wordt omgezet in hoogstens vier meshes per figuur
// (borst, hoofd, twee armen) met vertexkleuren en het ene gedeelde kledingmateriaal. Per combinatie van stukken, lichaamsvorm en niveau één gedeelde
// geometrie, gecachet; een figuur zonder detail krijgt niets. Niveau 0 is de menigte (alleen de grote blokken), niveau 1 dichtbij.
const cache = new Map();
const CACHE_MAX = 120;

function geometryOf(quads) {
  if (!quads.length) return null;
  const B = new GeoBuilder(1);
  for (const q of quads) B.quadOut(q.q[0], q.q[1], q.q[2], q.q[3], q.out, q.c);
  return markShared(B.build());
}

// person: de groep van buildPersonMesh; detail: look.detail ([[sleutel, kleur]]); L: de look (lichaamsvorm voor het oppervlak van de romp); level 0 of 1.
// Geeft de meshes terug (ook in person.userData.outfitMeshes).
export function attachOutfitDetail(person, detail, L, level = 1) {
  if (!person || !detail || !detail.length) return [];
  const entries = entriesOfLook(detail);
  if (!entries.length) return [];
  const ud = person.userData;
  const key = `${JSON.stringify(detail)}|${L.build}|${L.female ? 1 : 0}|${L.age === 'old' ? 1 : 0}|${level}`;
  let e = cache.get(key);
  if (!e) {
    const g = buildQuads(entries, surfaceOf(L), level);
    const tris = (g.chest.length + g.head.length + g.arm.length * 2) * 2;
    if (tris > DETAIL_BUDGET.trisNear) { g.chest.length = Math.min(g.chest.length, DETAIL_BUDGET.trisNear / 2); } // een noodrem; de test houdt de echte outfits er ver onder
    e = { chest: geometryOf(g.chest), head: geometryOf(g.head), arm: geometryOf(g.arm) };
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(key, e);
  }
  const made = [];
  const add = (parent, geometry, kind) => {
    if (!parent || !geometry) return;
    const m = new THREE.Mesh(geometry, ACCESSORY_MATERIAL);
    m.frustumCulled = false; // klein en aan een bot: de boundingbox van de ouder is al ruim
    m.userData.clothing = true;
    m.userData.kind = kind;
    parent.add(m);
    made.push(m);
  };
  add(ud.chest, e.chest, 'outfit-borst');
  add(ud.head, e.head, 'outfit-hoofd');
  if (level >= 1) { add(ud.elbowL, e.arm, 'outfit-arm'); add(ud.elbowR, e.arm, 'outfit-arm'); }
  ud.outfitMeshes = made;
  return made;
}
export const outfitDetailCacheSize = () => cache.size;
