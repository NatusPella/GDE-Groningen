// De dither-overgang tussen een detailgebouw en zijn kopie in de verre laag (23-11, centraal LOD-systeem). Puur: de regel in JS (voor
// scripts/buildingfade_test.mjs) en dezelfde regel als GLSL-stukken (voor farlod.js en scene3d.js), uit één bron.
//
// Beide lagen rekenen met HETZELFDE middelpunt per gebouw (het midden van b.bounds: in de verre laag het attribuut lodCenter, in de
// detailmeshes het attribuut lodC) en dezelfde uniforms (uLodPlayer, uLodDetailR, uLodBand van farlod.js). In de band van uLodBand meter
// binnen de detailring loopt t van 0 naar 1: het detailgebouw houdt de pixels met bayer < 1 - t, de verre kopie die met bayer >= 1 - t.
// Elke pixel komt dus van precies één laag: geen gat en geen dubbel. Hysterese zit in de ring zelf (lodstable.js createRingSmoother).
// Een gebouw in de ring zonder eigen mesh (uLodKeep) houdt zijn volle verre kopie (t = 1); een detailmesh buiten de ring (t = 1) tekent
// niets meer, zodat er nooit twee volle lagen over elkaar staan.

export const BUILDING_FADE_BAND = 12; // m

// Temporele stabiliteit (24-11, beeldregressie 'stad'): de band staat alleen open terwijl het middelpunt beweegt (vanaf BAND_MOVE_SPEED m/s).
// Stilstaand krimpt hij in BAND_SETTLE_S naar 0 (de harde wissel op de ring): een gebouw in de band dooft dan in de tijd uit naar zijn
// detail, in plaats van blijvend half detail en half verre kopie te zijn. Bij beweging groeit hij net zo snel terug.
export const BAND_MOVE_SPEED = 1.5;
export const BAND_SETTLE_S = 0.8;
export function fadeBandStep(cur, want, speed, dt) {
  const target = want > 0 && speed >= BAND_MOVE_SPEED ? want : 0;
  const step = (BUILDING_FADE_BAND / BAND_SETTLE_S) * Math.max(0, Math.min(0.25, dt || 0));
  const c = Number.isFinite(cur) ? Math.min(cur, Math.max(want, 0)) : 0;
  return c < target ? Math.min(target, c + step) : Math.max(target, c - step);
}

// t (0: alleen detail, 1: alleen de verre kopie) voor een gebouw op `dist` m van de speler, ring R, band B.
export function buildingFadeT(dist, R, B = BUILDING_FADE_BAND) {
  if (!(B > 0)) return dist > R ? 1 : 0;
  return Math.min(1, Math.max(0, (dist - (R - B)) / B));
}
// Bayer 4x4 zoals in de shaders (edgefade3d.js, lod3d.js): 16 drempels, elk in het MIDDEN van zijn zestiende (1/32 tot 31/32). 24-11
// (beeldregressie 'stad'): met drempels 0 tot 15/16 viel de pixel met drempel 0 weg zodra een varying die overal 1,0 is door de
// interpolatie 0,9999999 werd: één gat per 4x4 pixels in elk ver gebouw (witte spikkels). Met de halve stap marge kan dat niet meer.
const BAYER_HALF_STEP = 1 / 32;
export function bayer4(x, y) {
  const b2 = (ax, ay) => { ax = Math.floor(ax); ay = Math.floor(ay); const v = ax * 0.5 + ay * ay * 0.75; return v - Math.floor(v); };
  return b2(0.5 * x, 0.5 * y) * 0.25 + b2(x, y) + BAYER_HALF_STEP;
}
// het detailgebouw (alleen als het er is: de CPU zet het in de scène tot de ring); zonder band tekent het vol
export const detailShows = (bayer, t, B = BUILDING_FADE_BAND) => !(B > 0 && t > 0 && bayer >= 1 - t);
// de verre kopie: binnen de ring zonder keep alleen in de band (daarbinnen ingeklapt), met het aanvullende patroon
export function farShows(bayer, dist, R, B = BUILDING_FADE_BAND, keep = false) {
  if (dist > R || keep) return true;
  if (!(B > 0) || dist <= R - B) return false;
  const t = buildingFadeT(dist, R, B);
  return !(t < 1 && bayer < 1 - t);
}

// --- GLSL ---------------------------------------------------------------------------------------------------------------------------
export const GLSL_BAYER = `float bfBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bfBayer4(vec2 a) { return bfBayer2(0.5 * a) * 0.25 + bfBayer2(a) + 0.03125; }`;
// detailmesh: vertex (na project_vertex) en fragment (begin van main)
export const GLSL_DETAIL_HEAD_VERT = `attribute vec2 lodC;
uniform vec2 uLodPlayer;
uniform float uLodDetailR;
uniform float uLodBand;
varying float vBldFade;`;
export const GLSL_DETAIL_VERT = `vBldFade = 0.0;
if (uLodBand > 0.0 && (lodC.x != 0.0 || lodC.y != 0.0)) vBldFade = clamp((distance(lodC, uLodPlayer) - (uLodDetailR - uLodBand)) / uLodBand, 0.0, 1.0);`;
export const GLSL_DETAIL_HEAD_FRAG = `varying float vBldFade;
${GLSL_BAYER}`;
export const GLSL_DETAIL_FRAG = `if (vBldFade > 0.0 && bfBayer4(gl_FragCoord.xy) >= 1.0 - vBldFade) discard;`;
// verre laag: vFarFade 1 = volle kopie; het inklappen binnen de band staat in farlod.js. uLodBand <= 0: geen overgang (geen verre laag,
// Laag en Hoog-kort, of ?perfoff=gebouwfade): de oude harde wissel op de ring
export const GLSL_FAR_FRAG = `if (vFarFade < 1.0 && bfBayer4(gl_FragCoord.xy) < 1.0 - vFarFade) discard;
if (vFarOut > 0.0 && bfBayer4(gl_FragCoord.xy) >= 1.0 - vFarOut) discard;`;

// --- de niveaus van de verre laag (19-12, docs/LOD-GEBOUWEN.md) ------------------------------------------------------------------------
// Elk hoekpunt van de verre laag draagt lodLvl = (eerste, laatste) niveau waarin het tekent (1 N1, 2 N2, 3 N3; (0, 0) zonder niveaus: het
// oude gedrag). De wissels: R (de detailring, de logica hierboven) voor N0->N1, e1 voor N1->N2, e2 voor N2->N3, elk met een band die rond
// de wissel ligt (het midden is de wissel). Op dezelfde afstand (hetzelfde middelpunt lodCenter) geven de twee niveaus aanvullende
// patronen: het nabije houdt bayer < 1 - t, het verre bayer >= 1 - t. Zonder band (stilstaand, of ?perfoff=gebouwfade) de harde wissel.
export function farLevelT(dist, edge, band) {
  if (!(band > 0)) return dist >= edge ? 1 : 0;
  return Math.min(1, Math.max(0, (dist - (edge - band / 2)) / band));
}
// toont deze pixel van een hoekpunt met venster [first, last] op afstand dist? edges = [R, e1, e2], bands = [B, b1, b2] (B: de ringband)
export function farLevelShows(bayer, dist, first, last, edges, bands, keep = false) {
  if (first <= 1) { if (!farShows(bayer, dist, edges[0], bands[0], keep)) return false; } else {
    const t = farLevelT(dist, edges[first - 1], bands[first - 1]);
    if (t <= 0 || bayer < 1 - t) return false;
  }
  if (last >= 1 && last <= 2) {
    const t = farLevelT(dist, edges[last], bands[last]);
    if (t >= 1 || bayer >= 1 - t) return false;
  }
  return true;
}
export const GLSL_FAR_LEVEL_HEAD = `attribute vec2 lodLvl;
uniform vec2 uBldLvl;
uniform vec2 uBldLvlBand;
varying float vFarOut;`;
// na de ringlogica van farlod.js (lodDist en vFarFade staan dan al)
export const GLSL_FAR_LEVEL_VERT = `vFarOut = 0.0;
if (lodLvl.y > 0.5) {
  if (lodLvl.x > 1.5) {
    float le = lodLvl.x < 2.5 ? uBldLvl.x : uBldLvl.y, lb = lodLvl.x < 2.5 ? uBldLvlBand.x : uBldLvlBand.y;
    float lt = lb > 0.0 ? clamp((lodDist - (le - 0.5 * lb)) / lb, 0.0, 1.0) : step(le, lodDist);
    if (lt <= 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); else vFarFade = lt;
  }
  if (lodLvl.y < 2.5) {
    float le = lodLvl.y < 1.5 ? uBldLvl.x : uBldLvl.y, lb = lodLvl.y < 1.5 ? uBldLvlBand.x : uBldLvlBand.y;
    float lt = lb > 0.0 ? clamp((lodDist - (le - 0.5 * lb)) / lb, 0.0, 1.0) : step(le, lodDist);
    if (lt >= 1.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); else vFarOut = lt;
  }
}`;
