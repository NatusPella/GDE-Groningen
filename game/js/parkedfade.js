// Zachte intrede van geparkeerde auto's (#1423). Een gebakken blok (parked3d.js) heeft geen LOD-wissel en geen per-auto zichtbaarheid;
// daarom krijgt elk hoekpunt het tijdstip waarop zijn auto verscheen (attribuut aBorn) en dithert het materiaal de auto in over
// PARKED_FADE_S seconden (zelfde Bayer-4x4 als lod3d.js). Puur en zonder three.js, zodat parkedfade_test het zonder browser keurt.
// Samen spelen: lokaal per speler (rendering); elke speler ziet de auto's van zijn eigen kijkpunt verschijnen.
export const PARKED_FADE_S = 0.9;       // zo lang duurt het inzetten van een auto
export const PARKED_FADE_MIN_M = 50;    // dichterbij verschijnt een auto niet (parkedcars.js NO_POP_R = 60): daar dooft niets in
export const PARKED_FADE_WARM_S = 6;    // de eerste seconden na de eerste synchronisatie (laadscherm, eerste vulling) komt alles direct
export const PARKED_ALWAYS = -1e6;      // geboortetijd van wat er al stond: volledig zichtbaar

// De geboortetijd (s) van een auto die nu voor het eerst wordt gebakken: nu (laat inzetten) of PARKED_ALWAYS (meteen).
export function bornTime(dist, nowS, sinceS) {
  if (!Number.isFinite(dist) || dist < PARKED_FADE_MIN_M) return PARKED_ALWAYS;
  if (!(nowS - sinceS >= PARKED_FADE_WARM_S)) return PARKED_ALWAYS;
  return nowS;
}
// Hoever de auto is ingezet: 0 (weg) tot 1 (volledig).
export function fadeProgress(nowS, born) {
  if (!(born > PARKED_ALWAYS / 2)) return 1;
  return Math.min(1, Math.max(0, (nowS - born) / PARKED_FADE_S));
}

// GLSL: aBorn (hoekpunt) naar de fragmentshader, en de dither op de voortgang.
export const FADE_VERT_DECL = 'attribute float aBorn;\nvarying float vBorn;\n';
export const FADE_VERT_MAIN = 'vBorn = aBorn;\n';
export const FADE_FRAG_DECL = `uniform float uParkedNow;
varying float vBorn;
float pfBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float pfBayer4(vec2 a) { return pfBayer2(0.5 * a) * 0.25 + pfBayer2(a); }
`;
export const FADE_FRAG_MAIN = `{ float pfP = clamp((uParkedNow - vBorn) / ${PARKED_FADE_S.toFixed(2)}, 0.0, 1.0); if (pfP < 1.0 && pfBayer4(gl_FragCoord.xy) >= pfP) discard; }
`;

// Patcht een materiaal (een kopie voor de geparkeerde laag) met de dither; uniform = { value: seconden }.
export function patchParkedFade(mat, uniform) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    if (prev) prev.call(mat, shader, r);
    shader.uniforms.uParkedNow = uniform;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + FADE_VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FADE_VERT_MAIN);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + FADE_FRAG_DECL).replace('void main() {', 'void main() {\n' + FADE_FRAG_MAIN);
  };
  const base = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = () => (base ? base() : '') + '|parkedfade';
  mat.needsUpdate = true;
  return mat;
}
