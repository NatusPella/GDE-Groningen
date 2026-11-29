// Vaste lijst met programmavarianten die de eerste minuut van een spel nodig heeft maar die de scan van prewarm3d.js niet vindt
// omdat er bij het laden nog geen object van dat soort in de scène staat (#1428). De meting (tester_bugs --check=shaders) gaf als
// synchrone links na het laadscherm vooral de schaduwdiepte-varianten: de schaduwpas tekent met één gedeeld MeshDepthMaterial,
// en elk soort object (gewoon, instancing, instancingColor, batching, skinning) en elke zijde (flipSided, dubbel) is een eigen programma.
// Eén lijst op één plek: prewarm3d.js zet deze proxies in dezelfde wachtrij als de gescande objecten (zelfde batches, zelfde lichtstanden,
// dezelfde sleutelbewaking), dus geen dubbele registratie. Een proxy tekent maar één onzichtbaar driehoekje in de 1x1-schaar.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

let geo = null, tex = null;
function sharedGeometry() {
  if (geo) return geo;
  geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0.001, 0, 0.001, 0, 0]), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
  geo.userData._pwKind = 'catalogus';
  return geo;
}

// De soorten object: [naam, bouwer]. De bouwers maken een eigen proxy met eigen buffers (prewarm3d.js ruimt skeleton en instances op).
const KINDS = [
  ['mesh', (g, m) => new THREE.Mesh(g, m)],
  ['instancing', (g, m) => new THREE.InstancedMesh(g, m, 1)],
  ['instancingColor', (g, m) => { const p = new THREE.InstancedMesh(g, m, 1); p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); return p; }],
  ['skinning', (g, m) => { const p = new THREE.SkinnedMesh(g, m); p.bind(new THREE.Skeleton([new THREE.Bone()])); return p; }],
  ['batching', (g, m) => {
    // een pool (multidraw3d.js) heeft het batching-define; hetzelfde stuur als makePrewarmProxy: één ontaard bereik
    const p = new THREE.Mesh(g, m);
    p.isBatchedMesh = true;
    p._matricesTexture = new THREE.DataTexture(new Float32Array(16 * 4), 4, 4, THREE.RGBAFormat, THREE.FloatType);
    p._multiDrawStarts = new Int32Array(1);
    p._multiDrawCounts = new Int32Array([3]);
    p._multiDrawCount = 1;
    return p;
  }],
];
// De zijden van de schaduwpas: three draait de zijde om (voorkant -> flipSided), dubbel blijft dubbel.
const SIDES = [THREE.BackSide, THREE.DoubleSide, THREE.FrontSide];
// met een kaart met alfatest (bladeren, hekken): mapUv; alleen voor gewone en instancing-objecten (de varianten die in de scène voorkomen)
const WITH_MAP = new Set(['mesh', 'instancing', 'instancingColor']);

const depthMats = new Map();
function depthMaterial(side, withMap) {
  const k = side + (withMap ? 'm' : '');
  let d = depthMats.get(k);
  if (!d) {
    if (withMap && !tex) { tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); tex.needsUpdate = true; }
    d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map: withMap ? tex : null, alphaTest: withMap ? 0.5 : 0 });
    d.userData.shared = true; // geen dispose-bewaking: de materialen leven even lang als de module
    depthMats.set(k, d);
  }
  return d;
}

// Alle proxies van de lijst: [{ proxy, key }]. prewarm3d.js zet ze in de wachtrij (per lichtstand) en bewaakt de sleutel.
export function catalogProxies() {
  const out = [];
  const g = sharedGeometry();
  for (const [name, build] of KINDS) {
    for (const side of SIDES) {
      for (const withMap of WITH_MAP.has(name) ? [false, true] : [false]) {
        const proxy = build(g, depthMaterial(side, withMap));
        proxy.castShadow = false;
        proxy.receiveShadow = false;
        proxy.frustumCulled = false;
        out.push({ proxy, key: `CAT|${name}|${side}|${withMap ? 'map' : 'plain'}` });
      }
    }
  }
  return out;
}
