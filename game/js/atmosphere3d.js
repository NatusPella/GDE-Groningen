// The THREE side of the atmosphere (atmosphere.js, 13-12): the height haze and the in-scatter towards the sun live in the fog chunks,
// so every material that has fog gets them without a pass, a depth texture or a hook per material.
// - installAtmosphere() rewrites the four fog chunks and hangs ONE shared Float32Array as the uniform gdeAtmo on every built-in
//   shader (ShaderLib) and on UniformsLib.fog. UniformsUtils.clone copies a typed array by reference, so every material reads
//   the same twelve numbers and updateAtmosphere() only writes those: no traversal, no allocation per frame.
// - A ShaderMaterial that includes the fog chunks but has no gdeAtmo uniform reads zeros: density 0 is the stock linear fog.
//   Give it ATMO_UNIFORM (water3d.js) to join in.
// - Materials that replace '#include <fog_fragment>' with their own fog (the skyline cap, far props, landmarks) keep their own
//   tuned fog: they live beyond the detail ring, where the linear fog has taken over anyway.
// Must be imported before the first program compiles (scene3d.js imports it at the top level).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { ATMO_SLOTS, atmosphereParams, packAtmosphere } from './atmosphere.js';
import { CLOUD_SHADOW, cloudShadowParams } from './cloudshadow.js';
import { perfOff } from './devflags.js';
import { TREE_WIND_UNIFORM } from './treewind3d.js'; // only for effectStand()

export const ATMO_ARRAY = new Float32Array(ATMO_SLOTS);
export const ATMO_UNIFORM = { value: ATMO_ARRAY };

export const FOG_PARS_VERTEX = `#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vGdeFogView;
#endif`;

export const FOG_VERTEX = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vGdeFogView = mvPosition.xyz;
#endif`;

export const FOG_PARS_FRAGMENT = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vGdeFogView;
	uniform vec4 gdeAtmo[ 3 ];
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`;

// atmosphere.js hazeFactor is the reference of this block (scripts/atmosphere_test.mjs keeps the two texts in step).
export const FOG_FRAGMENT = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	vec3 gdeFogColor = fogColor;
	if ( gdeAtmo[ 0 ].w > 0.0 && ! isOrthographic ) {
		float gdeDist = length( vGdeFogView );
		// viewMatrix[ 1 ].xyz is the world's up axis in view space: the dot is how much higher the fragment is than the camera
		float gdeT = clamp( gdeAtmo[ 2 ].x * dot( viewMatrix[ 1 ].xyz, vGdeFogView ), - 9.0, 30.0 );
		float gdeSlope = abs( gdeT ) < 1e-3 ? 1.0 - 0.5 * gdeT : ( 1.0 - exp( - gdeT ) ) / gdeT;
		float gdeDepth = gdeAtmo[ 0 ].w * exp( - gdeAtmo[ 2 ].x * max( cameraPosition.y - gdeAtmo[ 2 ].y, 0.0 ) ) * gdeDist * gdeSlope;
		float gdeHaze = ( 1.0 - exp( - gdeDepth ) ) * gdeAtmo[ 2 ].z;
		if ( gdeAtmo[ 1 ].w > 0.0 ) {
			float gdeSun = max( dot( vGdeFogView, ( viewMatrix * vec4( gdeAtmo[ 0 ].xyz, 0.0 ) ).xyz ) / max( gdeDist, 1e-4 ), 0.0 );
			gdeSun *= gdeSun;
			gdeSun *= gdeSun * gdeSun;
			gdeFogColor = mix( fogColor, gdeAtmo[ 1 ].xyz, gdeSun * gdeAtmo[ 1 ].w * ( 1.0 - fogFactor ) );
		}
		fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - gdeHaze );
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, gdeFogColor, fogFactor );
#endif`;

// Cloud shadows (cloudshadow.js): gdeCloud[0] = offset x, offset z (in repeats), 1 / repeat (per m), strength; gdeCloud[1] = threshold,
// edge width, spare, spare. The function is declared with the lights, the sun's light is dimmed where three collects the direct light.
export const CLOUD_ARRAY = new Float32Array(8);
export const CLOUD_UNIFORM = { value: CLOUD_ARRAY };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
export const CLOUD_PARS = `
uniform vec4 gdeCloud[ 2 ];
float gdeCloudHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float gdeCloudNoise( vec2 q, float n ) {
	vec2 g = q * n;
	vec2 i = floor( g );
	vec2 f = g - i;
	f = f * f * ( 3.0 - 2.0 * f );
	float a = gdeCloudHash( mod( i, n ) );
	float b = gdeCloudHash( mod( i + vec2( 1.0, 0.0 ), n ) );
	float c = gdeCloudHash( mod( i + vec2( 0.0, 1.0 ), n ) );
	float d = gdeCloudHash( mod( i + vec2( 1.0, 1.0 ), n ) );
	return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
}
// viewPos: the fragment in view space; 1 in the open, 1 - strength under a cloud
float gdeCloudShade( vec3 viewPos ) {
	if ( gdeCloud[ 0 ].w <= 0.0 ) return 1.0;
	vec3 w = cameraPosition + ( vec4( viewPos, 0.0 ) * viewMatrix ).xyz;
	vec2 q = w.xz * gdeCloud[ 0 ].z + gdeCloud[ 0 ].xy;
	float n = gdeCloudNoise( q, ${f1(CLOUD_SHADOW.cells[0])} ) * ${f2(CLOUD_SHADOW.weights[0])} + gdeCloudNoise( q + vec2( 0.37, 0.11 ), ${f1(CLOUD_SHADOW.cells[1])} ) * ${f2(CLOUD_SHADOW.weights[1])};
	return 1.0 - gdeCloud[ 0 ].w * smoothstep( gdeCloud[ 1 ].x, gdeCloud[ 1 ].x + gdeCloud[ 1 ].y, n );
}
`;
const DIR_LIGHT_INFO = 'getDirectionalLightInfo( directionalLight, directLight );';
const GEOMETRY_POSITION = 'vec3 geometryPosition = - vViewPosition;';

let installed = false;
export function installAtmosphere(three = THREE) {
  if (installed) return;
  installed = true;
  const c = three.ShaderChunk;
  c.fog_pars_vertex = FOG_PARS_VERTEX;
  c.fog_vertex = FOG_VERTEX;
  c.fog_pars_fragment = FOG_PARS_FRAGMENT;
  c.fog_fragment = FOG_FRAGMENT;
  // the light chunks: only if three still has the two lines this hangs on (a newer three: no cloud shadows, never a broken shader)
  if (c.lights_fragment_begin.includes(DIR_LIGHT_INFO) && c.lights_fragment_begin.includes(GEOMETRY_POSITION)) {
    c.lights_pars_begin += CLOUD_PARS;
    c.lights_fragment_begin = c.lights_fragment_begin
      .replace(GEOMETRY_POSITION, GEOMETRY_POSITION + '\nfloat gdeCloudK = gdeCloudShade( geometryPosition );')
      .replace(DIR_LIGHT_INFO, DIR_LIGHT_INFO + '\n\t\tdirectLight.color *= gdeCloudK;');
    three.UniformsLib.lights.gdeCloud = CLOUD_UNIFORM;
    for (const lib of Object.values(three.ShaderLib)) if (lib.uniforms && lib.uniforms.ambientLightColor) lib.uniforms.gdeCloud = CLOUD_UNIFORM;
  }
  three.UniformsLib.fog.gdeAtmo = ATMO_UNIFORM;
  for (const lib of Object.values(three.ShaderLib)) if (lib.uniforms && lib.uniforms.fogColor) lib.uniforms.gdeAtmo = ATMO_UNIFORM;
}
installAtmosphere();

const _ctx = { elevation: 30, night: 0, mist: 0, overcast: 0, storm: 0, heat: 0, level: 'middel', off: false };
const _p = {};
const _col = new THREE.Color();

// L = computeLighting's result (after the grade and a cutscene's mood), weather = world.weather (or null), level = postfx.level.
// ?perfoff=atmo switches the haze off (the stock linear fog, for the paired measurement).
export function updateAtmosphere(L, weather, level) {
  _ctx.elevation = L.elevation;
  _ctx.night = L.night;
  _ctx.mist = weather ? weather.mist || 0 : 0;
  _ctx.overcast = weather ? weather.overcast || 0 : 0;
  _ctx.storm = weather ? weather.intensity || 0 : 0;
  _ctx.heat = weather && weather.summer ? weather.summer.heat || 0 : 0;
  _ctx.level = level;
  _ctx.off = perfOff('atmo');
  const p = atmosphereParams(_ctx, _p);
  // the light the haze scatters towards the eye: the sun's own colour, pulled to the glow of the horizon when the sun is low
  _col.copy(L.sun).lerp(L.glow, 0.35 * p.lowSun);
  packAtmosphere(ATMO_ARRAY, p, L.sunDir, _col);
  live.density = ATMO_ARRAY[3];
  if (!bound) return p;
  ATMO_ARRAY[3] = 0;
  return p;
}

// The haze and the cloud shadows belong to the world: another scene of the same three (the tuning showroom, a portrait, the
// environment bake) must not get them. bindAtmosphere(scene) switches both on while that scene renders and off after it.
const live = { density: 0, cloud: 0 };
let bound = false;
export function bindAtmosphere(scene) {
  bound = true;
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function (...a) { ATMO_ARRAY[3] = live.density; CLOUD_ARRAY[3] = live.cloud; before.apply(this, a); };
  scene.onAfterRender = function (...a) { ATMO_ARRAY[3] = 0; CLOUD_ARRAY[3] = 0; after.apply(this, a); };
}

const _cc = { cover: 0, driftX: 0, driftY: 0, alpha: 1, daylight: 1, mist: 0, sunX: 0, sunY: 1, sunZ: 0, level: 'middel', off: false };
const _cp = {};
// sky = the sky uniforms (uCloudA: wind offset and cover, uCloudAlpha); ?perfoff=wolkschaduw switches the shadows off
export function updateCloudShadow(L, weather, sky, level) {
  const A = sky && sky.uCloudA ? sky.uCloudA.value : null;
  _cc.cover = A ? A.z : 0;
  _cc.driftX = A ? A.x : 0;
  _cc.driftY = A ? A.y : 0;
  _cc.alpha = sky && sky.uCloudAlpha ? sky.uCloudAlpha.value : 0;
  _cc.daylight = L.daylight * (1 - L.night);
  _cc.mist = weather ? weather.mist || 0 : 0;
  _cc.sunX = L.sunDir.x; _cc.sunY = L.sunDir.y; _cc.sunZ = L.sunDir.z;
  _cc.level = level;
  _cc.off = !A || perfOff('wolkschaduw');
  const p = cloudShadowParams(_cc, _cp);
  CLOUD_ARRAY[0] = p.offX % 1; CLOUD_ARRAY[1] = p.offZ % 1; CLOUD_ARRAY[2] = p.invPeriod;
  CLOUD_ARRAY[4] = p.threshold; CLOUD_ARRAY[5] = CLOUD_SHADOW.soft;
  live.cloud = p.strength;
  CLOUD_ARRAY[3] = bound ? 0 : p.strength;
  return p;
}

// Measurement counters (PERF_DIAG, #1460/#1298 finding "dampkring, wolkenschaduw en boomwind niet gemeten"): which of the three effects is
// really on right now, so a paired run (?perfoff=atmo|wolkschaduw|boomwind) can show that "met" and "zonder" differ in what the shader gets.
// aan = the effect reaches the shader (switch not set and strength above zero); the numbers are what the uniforms hold.
export function effectStand() {
  const wind = TREE_WIND_UNIFORM.value.z;
  return {
    atmo: { aan: !_ctx.off && live.density > 0, dichtheid: live.density },
    wolkschaduw: { aan: !_cc.off && live.cloud > 0, sterkte: live.cloud },
    boomwind: { aan: !perfOff('boomwind') && wind > 0, amplitude: wind },
  };
}
if (typeof window !== 'undefined') window.__gdeEffecten = effectStand; // read by scripts/perf (frame counters per variant)
