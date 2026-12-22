import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { worldPlaceList, builtUp } from './worldplaces.js';
import { tileOriginX, tileOriginY, TILE_M } from './gdt.js';
import { perfOff } from './devflags.js';
import { getSettings } from './settings.js';
import { planHorizon, planHorizonTrees, mergeHorizonPlans, HORIZON_NEAR_M, HORIZON_FAR_M, HORIZON_FADE_NEAR_M, HORIZON_FADE_FAR_M } from './horizonplan.js';

// Impostors voor verre bebouwing (#1320): één InstancedBufferGeometry met de blokken van horizonplan.js, tussen 2 en 10 km, in ÉÉN
// tekenaanroep. De blokken staan op hun echte plek maar worden naar een schil vlak voor het verre vlak geschaald (de hoek blijft gelijk):
// zo hoeft het verre vlak van de camera niet mee te groeien (dat zou de dieptenauwkeurigheid en de Z-fighting van #917 verergeren),
// en omdat de laag vóór de rest getekend wordt zonder diepte (renderOrder na de lucht) dekt alles wat echt dichterbij staat hem af.
// De selectie op afstand en de overgangen (dither) gebeuren in de shader: geen werk per beeld buiten vier uniforms.
// Samen spelen: lokaal per speler (rendering, geen netwerkeffect); de plaatsen zijn dezelfde provinciegegevens voor iedereen.
const VERT = `
uniform vec3 uCam; uniform float uR;
attribute vec3 aPos; attribute vec3 aScale; attribute vec3 aCol;
varying vec3 vCol; varying float vD; varying float vShade;
void main() {
  vec3 rel = aPos - uCam;
  float D = max(length(rel.xz), 1.0);
  vD = D; vCol = aCol; vShade = 0.72 + 0.28 * normal.y + 0.1 * normal.x;
  if (D < ${(HORIZON_NEAR_M - HORIZON_FADE_NEAR_M).toFixed(1)} || D > ${HORIZON_FAR_M.toFixed(1)}) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = uR / D;
  vec3 p = uCam + (rel + position * aScale) * k;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAG = `
uniform vec3 uFog; uniform float uLight;
varying vec3 vCol; varying float vD; varying float vShade;
float hzBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float hzBayer4(vec2 a) { return hzBayer2(0.5 * a) * 0.25 + hzBayer2(a); }
void main() {
  float vis = clamp((vD - ${(HORIZON_NEAR_M - HORIZON_FADE_NEAR_M / 2).toFixed(1)}) / ${HORIZON_FADE_NEAR_M.toFixed(1)}, 0.0, 1.0) * clamp((${HORIZON_FAR_M.toFixed(1)} - vD) / ${HORIZON_FADE_FAR_M.toFixed(1)}, 0.0, 1.0);
  if (hzBayer4(gl_FragCoord.xy) >= vis) discard;
  float t = clamp((vD - ${HORIZON_NEAR_M.toFixed(1)}) / ${(HORIZON_FAR_M - HORIZON_NEAR_M).toFixed(1)}, 0.0, 1.0);
  float haze = 0.45 + 0.4 * t;
  gl_FragColor = vec4(mix(vCol * vShade * uLight, uFog, haze), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let mesh = null, uniforms = null, built = 0;
const _fogLuma = new THREE.Color();
const DAY_LUMA = 0.8;

// De tegelindex (tiles.index.tiles, main.js na het laden): per kilometertegel het aantal bomen, voor de verre bossen. Zonder index geen bos.
let treeTiles = null;
export function setHorizonTiles(tiles) { treeTiles = tiles && typeof tiles === 'object' ? tiles : null; if (mesh) { mesh.geometry.dispose(); mesh.material.dispose(); if (mesh.parent) mesh.parent.remove(mesh); mesh = null; } }
function treeCells() {
  const out = [];
  if (!treeTiles || perfOff('horizontrees')) return out;
  for (const k of Object.keys(treeTiles)) {
    const t = treeTiles[k], trees = t && t.n ? t.n.trees : 0;
    if (trees > 0 && Number.isFinite(t.i) && Number.isFinite(t.j)) out.push({ x: tileOriginX(t.i) + TILE_M / 2, y: tileOriginY(t.j) + TILE_M / 2, trees });
  }
  return out;
}

function build() {
  const list = worldPlaceList().map((p) => ({ ...p, r: p.r || builtUp(p).r }));
  const plan = mergeHorizonPlans(planHorizon(list), planHorizonTrees(treeCells(), TILE_M));
  if (!plan.n) return null;
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); // de voet op de grond
  const g = new THREE.InstancedBufferGeometry();
  g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(plan.pos, 3));
  g.setAttribute('aScale', new THREE.InstancedBufferAttribute(plan.scale, 3));
  g.setAttribute('aCol', new THREE.InstancedBufferAttribute(plan.col, 3));
  g.instanceCount = plan.n;
  uniforms = { uCam: { value: new THREE.Vector3() }, uR: { value: 1000 }, uFog: { value: new THREE.Color() }, uLight: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, fog: false, toneMapped: true });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false; o.renderOrder = -8; o.name = 'horizon-impostors'; o.matrixAutoUpdate = false;
  built = plan.n;
  return o;
}

// Elk beeld: zet de camera, de nevel en het licht. Bouwt de laag bij de eerste keer dat er plaatsen zijn.
export function updateHorizon(scene, cam, on) {
  if (!on || getSettings().verreSkyline !== true) { if (mesh) mesh.visible = false; return; }
  if (!mesh) {
    mesh = build();
    if (!mesh) return;
    scene.add(mesh);
  }
  mesh.visible = true;
  uniforms.uCam.value.setFromMatrixPosition(cam.matrixWorld);
  uniforms.uR.value = cam.far * 0.9;
  if (scene.fog) {
    uniforms.uFog.value.copy(scene.fog.color);
    _fogLuma.copy(scene.fog.color);
    uniforms.uLight.value = Math.min(1, Math.max(0.15, (0.2126 * _fogLuma.r + 0.7152 * _fogLuma.g + 0.0722 * _fogLuma.b) / DAY_LUMA));
  }
}
export const horizonInstances = () => built;
