// De snede van de binnenruimte-isolatie, puur (geen THREE): welke vertex- en fragmentcode een wereldmateriaal erbij krijgt om alles binnen
// een binnenvolume weg te laten (interiorvolume.js), en hoe die volumes naar de uniforms gaan. Zelfde techniek als portalcut3d.js (de gevel
// wordt bij de deur opengesneden), nu andersom: wat de wereld BINNEN een hal neerzet wordt niet getekend. Alleen de lagen die er zelf
// voor kiezen (interiorcut3d.js applyInteriorCut: meubilair, bomen, stadsprops, lantaarns) krijgen hem; de spelers, de mensen en de
// effecten niet, die staan wel in de hal. scripts/interior_isolation_test.mjs keurt dit zonder spel.
export const MAX_VOLUMES = 6;

// F3p (0.70): een kamer met een eigen vloer (een binnenset van een missiestap, de set van een cutscene, Beppe's kamer) staat los op de
// straat. De straatlagen (wegdek, stoep met stoeprand, markering: roadsurface.js) liggen 2 tot 16 cm boven het maaiveld en trekken zich met
// hun polygonOffset nog verder naar voren: in de kroeg en de garage in de Herestraat lag de bestrating over het voorste deel van de vloer
// (F3m). Een volume met `floor` (de vloerhoogte van zo'n kamer) snijdt die lagen weg vanaf STREET_BELOW onder de vloer tot het plafond;
// een hal in een echt pand (interiors.js, geen floor) laat de straat staan. De vloer zelf blijft op het maaiveld (daar staat de speler).
// De gewone lagen snijden in zo'n kamer vanaf dezelfde hoogte: wat plat op de straat ligt (peuken, putdeksels, onder CUT_FLOOR) lag
// anders ook op de vloer van de kamer.
export const STREET_BELOW = 0.5;
// en zoveel (m) voorbij de wanden: een stoeprand of het routelint vlak buiten de muur trok zich met zijn polygonOffset door de naad
// tussen vloer en wand (een streep langs de plint in de kroeg). Van binnen is daar alleen muur; van buiten is de schil toch open.
export const STREET_WALL_MARGIN = 0.4;
export const NO_STREET_CUT = 1e9;
export const streetCutFrom = (vol) => (vol && Number.isFinite(vol.floor) ? vol.floor - STREET_BELOW : NO_STREET_CUT);

// De uniformrijen voor `volumes` (interiorvolume.js): A = (midden x, midden z, as x, as z), B = (halve breedte, halve diepte, onder, boven),
// in scènecoördinaten (wereld-x, wereld-y als scène-z). Geeft het aantal gebruikte volumes terug (hoogstens MAX_VOLUMES, de dichtstbijzijnde eerst
// als `near` is gegeven). S (optioneel): per volume de onderkant van de straatsnede (streetCutFrom).
export function packVolumes(volumes, A, B, near = null, S = null) {
  let list = (volumes || []).filter((z) => z && z.rect);
  if (near) list = list.slice().sort((p, q) => Math.hypot(p.rect.cx - near.x, p.rect.cy - near.y) - Math.hypot(q.rect.cx - near.x, q.rect.cy - near.y));
  const n = Math.min(MAX_VOLUMES, list.length);
  for (let i = 0; i < n; i++) {
    const { cx, cy, ux, uy, hu, hv } = list[i].rect;
    const l = Math.hypot(ux, uy) || 1;
    A[i] = [cx, cy, ux / l, uy / l];
    const s = streetCutFrom(list[i]), own = s < NO_STREET_CUT, m = own ? STREET_WALL_MARGIN : 0;
    B[i] = [hu + m, hv + m, own ? Math.min(list[i].z0, s) : list[i].z0, list[i].z1];
    if (S) S[i] = s;
  }
  return n;
}

// Welk deel van de shader past er? Alleen de standaardmaterialen van three (ze hebben beide haakjes); een eigen shader zonder die
// regels blijft ongemoeid. Geeft true als hij is aangepast. street: een straatlaag (F3p), gesneden vanaf uIntS in plaats van de onderkant
// van het volume (en alleen in een volume met een eigen vloer).
export function patchInteriorShader(shader, { street = false } = {}) {
  const v = shader.vertexShader, f = shader.fragmentShader;
  if (!v || !f || v.indexOf('#include <begin_vertex>') < 0 || f.indexOf('#include <clipping_planes_fragment>') < 0 || v.indexOf('#include <common>') < 0 || f.indexOf('#include <common>') < 0) return false;
  shader.vertexShader = v
    .replace('#include <common>', '#include <common>\nvarying vec3 vIntW;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vIntW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
vIntW = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
  shader.fragmentShader = f
    .replace('#include <common>', `#include <common>
varying vec3 vIntW;
uniform vec4 uIntA[${MAX_VOLUMES}];
uniform vec4 uIntB[${MAX_VOLUMES}];
uniform int uIntN;${street ? `
uniform float uIntS[${MAX_VOLUMES}];` : ''}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  for (int i = 0; i < ${MAX_VOLUMES}; i++) {
    if (i >= uIntN) break;
    vec4 ia = uIntA[i];
    vec4 ib = uIntB[i];
    vec2 id = vIntW.xz - ia.xy;
    if (abs(dot(id, ia.zw)) < ib.x && abs(dot(id, vec2(-ia.w, ia.z))) < ib.y && vIntW.y > ${street ? 'uIntS[i]' : 'ib.z'} && vIntW.y < ib.w) discard;
  }`);
  return true;
}

// Dezelfde vraag als de shader, in JS (de test houdt ze gelijk): valt een scènepunt (x, hoogte y, z) in een van de volumes?
// Met S (packVolumes): de vraag voor een straatlaag.
export function insideVolumes(n, A, B, x, y, z, S = null) {
  for (let i = 0; i < n; i++) {
    const a = A[i], b = B[i], dx = x - a[0], dz = z - a[1];
    if (Math.abs(dx * a[2] + dz * a[3]) < b[0] && Math.abs(dx * -a[3] + dz * a[2]) < b[1] && y > (S ? S[i] : b[2]) && y < b[3]) return true;
  }
  return false;
}
