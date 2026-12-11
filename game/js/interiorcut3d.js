// De snede van de binnenruimte-isolatie in three (de pure kern: interiorcutshader.js). applyInteriorCut(mat) laat een wereldmateriaal
// alles weglaten wat binnen een actief binnenvolume valt (interiorisolation.js houdt de volumes bij); zonder volumes kost het een
// vertakking per fragment. Zoals portalcut3d.js: een eigen onBeforeCompile van het materiaal blijft werken (we hangen eraan).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { MAX_VOLUMES, NO_STREET_CUT, packVolumes, patchInteriorShader } from './interiorcutshader.js';
import { perfOff } from './devflags.js';

export const CUT_UNIFORMS = {
  uIntA: { value: Array.from({ length: MAX_VOLUMES }, () => new THREE.Vector4()) },
  uIntB: { value: Array.from({ length: MAX_VOLUMES }, () => new THREE.Vector4()) },
  uIntN: { value: 0 },
  uIntS: { value: new Array(MAX_VOLUMES).fill(NO_STREET_CUT) }, // F3p: de onderkant van de straatsnede per volume
};
const _A = [], _B = [], _S = [];

// G20 (#1460): de straatsnede op de grote grondvlakken (farlod.js: het verre groen, de verre wegen en het verre water tot aan de horizon)
// kostte 5 tot 8 ms per beeld op het water, ook zonder één volume (F4l): de `discard` in de shader, niet de lus. Zo'n materiaal
// (applyInteriorCut met onDemand) heeft daarom twee programma's: zonder snede, en met snede zolang er een kamer met een eigen vloer open
// is (een binnenset, de set van een cutscene, Beppe's kamer). Beide worden bij het laden opgewarmd via een tweeling met de snede altijd
// aan (cutTwinOf, scene3d.js drawHub.onPool) en blijven vastgezet (scene3d.js pinShaderPrograms): de wissel linkt niets in beeld.
const ON_DEMAND = new Set();
let floorOpen = false; // staat er een kamer met een eigen vloer in de snede?
let forced = 0; // > 0: de tweeling compileert (cutTwinOf), de snede telt als aan
const onDemandLive = () => floorOpen || forced > 0;
function withCutOn(fn) { forced++; try { return fn(); } finally { forced--; } }
export const floorCutLive = () => floorOpen;

function setFloorOpen(on) {
  if (on === floorOpen) return;
  floorOpen = on;
  // een nieuwe materiaalversie: three kiest het andere (al gelinkte) programma; de kopieën in de pools volgen (multidraw3d.js syncMaterials)
  for (const m of ON_DEMAND) m.needsUpdate = true;
}

// Zet de actieve volumes (de dichtstbijzijnde bij `near` eerst). Geeft het aantal volumes in gebruik.
export function setInteriorCutVolumes(volumes, near = null) {
  const n = packVolumes(volumes, _A, _B, near, _S);
  let own = false;
  for (let i = 0; i < n; i++) {
    CUT_UNIFORMS.uIntA.value[i].set(..._A[i]); CUT_UNIFORMS.uIntB.value[i].set(..._B[i]); CUT_UNIFORMS.uIntS.value[i] = _S[i];
    if (_S[i] < NO_STREET_CUT) own = true;
  }
  CUT_UNIFORMS.uIntN.value = n;
  setFloorOpen(own);
  return n;
}

// { street: true }: een straatlaag (wegdek, stoep, markering; F3p), alleen weg in een kamer met een eigen vloer (interiorcutshader.js).
// { onDemand: true } (alleen met street, G20): de snede staat alleen in het programma zolang een kamer met een eigen vloer open is.
// ?perfoff=snedewissel: het oude gedrag (de snede altijd in het programma), voor de A/B-meting.
export function applyInteriorCut(mat, { street = false, onDemand = false } = {}) {
  if (!mat || (mat.userData && mat.userData.interiorCut)) return mat;
  // F4l (#1460): A/B-meting van wat de snede kost; ?perfoff=binnensnede laat hem overal weg, ?perfoff=straatsnede alleen op de straat- en grondlagen (F3p/F3s)
  if (perfOff('binnensnede') || (street && perfOff('straatsnede'))) return mat;
  const lazy = street && onDemand && !perfOff('snedewissel');
  mat.userData = mat.userData || {};
  mat.userData.interiorCut = true;
  if (street) mat.userData.interiorCutStreet = true;
  if (lazy) { mat.userData.interiorCutOnDemand = true; ON_DEMAND.add(mat); }
  const prev = mat.onBeforeCompile;
  const ownKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
  const prevSrc = prev ? prev.toString() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(mat, shader, renderer);
    if (lazy && !onDemandLive()) return;
    if (!patchInteriorShader(shader, { street })) return;
    Object.assign(shader.uniforms, CUT_UNIFORMS);
  };
  mat.customProgramCacheKey = () => (lazy && !onDemandLive() ? 'intcut-straat-uit|' : street ? 'intcut-straat|' : 'intcut|') + (ownKey ? ownKey.call(mat) : prevSrc);
  mat.needsUpdate = true;
  return mat;
}

// De tweeling van een onDemand-materiaal (of van zijn kopie in een pool, multidraw3d.js: die neemt userData mee): dezelfde instellingen,
// met de snede altijd aan. Zelfde programmasleutel als het materiaal met een open kamer, dus three deelt het programma: wat scene3d.js
// (drawHub.onPool, bij het ontstaan van de pool) voor de tweeling linkt, is het programma dat het echte materiaal bij de wissel pakt. null: geen onDemand.
const twins = new WeakMap();
export function cutTwinOf(m) {
  if (!m || !m.userData || !m.userData.interiorCutOnDemand || m.userData.interiorCutTwin) return null;
  let t = twins.get(m);
  if (!t) {
    t = m.clone();
    t.defines = { ...m.defines };
    t.onBeforeCompile = function (shader, renderer) { withCutOn(() => m.onBeforeCompile.call(this, shader, renderer)); };
    t.customProgramCacheKey = () => withCutOn(() => m.customProgramCacheKey());
    t.userData = { ...m.userData, shared: true, interiorCutTwin: true };
    twins.set(m, t);
  }
  return t;
}
