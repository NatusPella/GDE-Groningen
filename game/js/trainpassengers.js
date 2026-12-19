// Echte reizigers in de trein (29-11): de zittende en staande mensen van treininterieur.js zijn de modulaire Quaternius-mensen
// (modularpeople.js, met kleding per zaad), als gebakken pose op LOD-niveau 1 (ca. 1500 driehoeken) en samengevoegd tot
// een geometrie per wagen: een draw call per wagen, zoals de blokfiguren eerder. Een kleine pool varianten (man en vrouw, vier
// looks, zit- en staanhouding) wordt een keer gebakken en gedeeld; wie zit en wie staat volgt het zaadje van treinlayout.js
// passengers() (dat een plafond per wagen kent, dus een begrensd driehoeksbudget). Zijn de rigs nog niet geladen, dan geeft
// bakedPassengerGeometry null en tekent treininterieur.js de oude blokken als terugval.
//
// Samen spelen: alleen beeld, het zaadje is dat van de trein (coopPaxSeed), dus host en gast zien dezelfde mensen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { bakeModularPose, modularReady } from './modularpeople.js';

export const PAX_LOOKS = 4;                       // looks per rig
export const PAX_BAKE_LOD = 1;                    // LOD 1 (12 m en dichterbij): de ver-LOD 2 is sinds de kledingvolumes te grof voor 1 tot 8 m in een wagen
export const SIT_CLIP = 'UAL_Sitting_Idle_Loop', STAND_CLIP = 'Idle';
export const SEAT_OFFSET_X = -0.04;               // m: het bekken van de zittende ten opzichte van de stoelpositie
const cache = new Map();

// Een variant (gebakken pose): key = 'zit' of 'sta', rig 0 man / 1 vrouw, look 0..PAX_LOOKS-1.
export function paxVariant(kind, female, look) {
  const key = `${kind}|${female ? 1 : 0}|${look}`;
  if (cache.has(key)) return cache.get(key);
  const seed = 31000 + look * 197 + (female ? 41 : 0);
  const g = bakeModularPose(seed, { female: !!female }, kind === 'zit' ? SIT_CLIP : STAND_CLIP, kind === 'zit' ? 0.3 : 0.2 + look * 0.1, PAX_BAKE_LOD);
  cache.set(key, g);
  return g;
}
export const paxTriangles = (kind) => { const g = paxVariant(kind, false, 0); return g ? g.index.count / 3 : 0; };

// Een reiziger: { x, z, c, s, a? } uit passengers(); de variant volgt c (kleur) en s (huid) van het zaadje, zodat dezelfde plek met
// hetzelfde zaadje altijd dezelfde mens is.
export const variantOf = (p) => ({ female: (p.c & 1) === 1, look: (p.s + (p.c >> 1)) % PAX_LOOKS });

function append(parts, g, x, y, z, rotY) {
  const pos = g.attributes.position, col = g.attributes.color, idx = g.index;
  const c = Math.cos(rotY), s = Math.sin(rotY), base = parts.n;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    parts.pos.push(x + px * c + pz * s, y + py, z - px * s + pz * c);
    parts.col.push(col.getX(i), col.getY(i), col.getZ(i));
  }
  for (let i = 0; i < idx.count; i++) parts.idx.push(base + idx.getX(i));
  parts.n += pos.count;
}

// De reizigers van een wagen (pax = uitkomst van passengers(), f = vloerhoogte) als een geometrie, of null als de rigs
// niet geladen zijn (dan de blokken) of niemand erin zit. rotY: 0 = kijkt langs +x, de zitrichting van alle stoelen.
export function bakedPassengerGeometry(pax, f) {
  if (!modularReady()) return null;
  if (!pax.seated.length && !pax.standing.length) return null;
  const parts = { pos: [], col: [], idx: [], n: 0 };
  for (const p of pax.seated) {
    const v = variantOf(p), g = paxVariant('zit', v.female, v.look);
    if (g) append(parts, g, p.x + SEAT_OFFSET_X, f, p.z, 0);
  }
  for (const p of pax.standing) {
    const v = variantOf(p), g = paxVariant('sta', v.female, v.look);
    // staande reizigers kijken alle kanten op: de hoek komt van het zaadje
    if (g) append(parts, g, p.x, f, p.z, p.a);
  }
  if (!parts.n) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(parts.pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(parts.col, 3));
  out.setIndex(parts.n > 65535 ? new THREE.Uint32BufferAttribute(parts.idx, 1) : new THREE.Uint16BufferAttribute(parts.idx, 1));
  out.computeBoundingSphere();
  return out;
}

export function resetPassengerCache() { for (const g of cache.values()) if (g) g.dispose(); cache.clear(); }
