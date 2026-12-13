// The THREE side of the wind in the trees (treewind.js): patches a tree material so its vertices sway in world space.
// applyTreeWind(mat, 'crown' | 'trunk') chains onto an existing onBeforeCompile (edge fade, LOD fade, interior cut) and
// extends the program key. One shared uniform for every tree material; stepTreeWind() writes it once per frame.
// The shadow pass keeps the still tree (default depth material): a shadow that is at most a hand's width off, and no
// extra shadow redraws on a calm street (scene3d.js skips the shadow pass when nothing moves).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { TREE_WIND, treeWindAmp, windDir } from './treewind.js';
import { perfOff } from './devflags.js';

// xy = wind direction (world x, z), z = sway at the crown (m), w = time (s)
export const TREE_WIND_UNIFORM = { value: new THREE.Vector4(0.8, 0.6, 0, 0) };
const KEY = '|treewind:';

const glsl = (kind) => `#include <project_vertex>
{
  #ifdef USE_INSTANCING
    vec3 twO = ( modelMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ) ).xyz;
    float twS = length( instanceMatrix[ 1 ].xyz );
  #else
    vec3 twO = modelMatrix[ 3 ].xyz;
    float twS = length( modelMatrix[ 1 ].xyz );
  #endif
  float twGust = 0.55 + 0.45 * sin( dot( twO.xz, uTreeWind.xy ) * ${TREE_WIND.gustWave.toFixed(3)} - uTreeWind.w * ${TREE_WIND.gustSpeed.toFixed(3)} );
  float twPh = twO.x * 0.37 + twO.z * 0.53;
  float twSway = sin( uTreeWind.w * 1.7 + twPh ) * 0.6 + sin( uTreeWind.w * 2.9 + twPh * 1.7 ) * 0.4;
  vec2 twD = ( uTreeWind.xy * twGust * ( 0.7 + 0.3 * twSway ) + vec2( - uTreeWind.y, uTreeWind.x ) * twSway * 0.3 ) * uTreeWind.z;
  ${kind === 'trunk'
    ? 'vec3 twOff = vec3( twD.x, 0.0, twD.y ) * ( position.y * position.y );'
    : `vec3 twOff = vec3( twD.x, 0.0, twD.y );
  twOff += normalize( position ) * ( sin( uTreeWind.w * 3.3 + dot( position, vec3( 7.0, 5.0, 3.0 ) ) + twPh ) * ${TREE_WIND.leaf.toFixed(3)} * uTreeWind.z * twS );`}
  mvPosition.xyz += ( viewMatrix * vec4( twOff, 0.0 ) ).xyz;
  gl_Position = projectionMatrix * mvPosition;
}`;

export function applyTreeWind(mat, kind = 'crown') {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    if (prev) prev.call(mat, shader, r);
    if (perfOff('boomwind')) return; // the still tree, for the paired measurement (the key below differs, so both programs can exist)
    shader.uniforms.uTreeWind = TREE_WIND_UNIFORM;
    shader.vertexShader = 'uniform vec4 uTreeWind;\n' + shader.vertexShader.replace('#include <project_vertex>', glsl(kind));
  };
  const base = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = () => (base ? base() : '') + KEY + kind + (perfOff('boomwind') ? ':uit' : '');
  mat.needsUpdate = true;
  return mat;
}

const _dir = [0, 0];
// once per frame; ?perfoff=boomwind stops the trees (the paired measurement)
export function stepTreeWind(world) {
  const t = world.time || 0;
  windDir(t, _dir);
  TREE_WIND_UNIFORM.value.set(_dir[0], _dir[1], treeWindAmp(world.weather, perfOff('boomwind')), t);
}
