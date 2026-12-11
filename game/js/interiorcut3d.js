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

// Zet de actieve volumes (de dichtstbijzijnde bij `near` eerst). Geeft het aantal volumes in gebruik.
export function setInteriorCutVolumes(volumes, near = null) {
  const n = packVolumes(volumes, _A, _B, near, _S);
  for (let i = 0; i < n; i++) { CUT_UNIFORMS.uIntA.value[i].set(..._A[i]); CUT_UNIFORMS.uIntB.value[i].set(..._B[i]); CUT_UNIFORMS.uIntS.value[i] = _S[i]; }
  CUT_UNIFORMS.uIntN.value = n;
  return n;
}

// { street: true }: een straatlaag (wegdek, stoep, markering; F3p), alleen weg in een kamer met een eigen vloer (interiorcutshader.js).
export function applyInteriorCut(mat, { street = false } = {}) {
  if (!mat || (mat.userData && mat.userData.interiorCut)) return mat;
  // F4l (#1460): A/B-meting van wat de snede kost; ?perfoff=binnensnede laat hem overal weg, ?perfoff=straatsnede alleen op de straat- en grondlagen (F3p/F3s)
  if (perfOff('binnensnede') || (street && perfOff('straatsnede'))) return mat;
  mat.userData = mat.userData || {};
  mat.userData.interiorCut = true;
  if (street) mat.userData.interiorCutStreet = true;
  const prev = mat.onBeforeCompile;
  const ownKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
  const prevSrc = prev ? prev.toString() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(mat, shader, renderer);
    if (!patchInteriorShader(shader, { street })) return;
    Object.assign(shader.uniforms, CUT_UNIFORMS);
  };
  mat.customProgramCacheKey = () => (street ? 'intcut-straat|' : 'intcut|') + (ownKey ? ownKey.call(mat) : prevSrc);
  mat.needsUpdate = true;
  return mat;
}
