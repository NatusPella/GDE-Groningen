// Programma-sleutels zonder GPU (v077, #1460): welke shaderprogramma's zou three r160 voor deze boom maken? three bouwt de sleutel uit
// de soort materiaal, de customProgramCacheKey (of de tekst van onBeforeCompile), de defines en een rij vlaggen die van het materiaal en
// het object komen (maps, vertexkleuren, instancing, skinning, zijde, mist, alphaTest ...). Dezelfde sleutel = hetzelfde programma, hoeveel
// materialen er ook zijn; een nieuwe sleutel = een nieuw programma om te compileren en te linken (en een programmawissel per draw).
// programKey() bootst de onderdelen na die in dit spel echt verschillen; programCensus() telt per boom de sleutels, de materialen en de
// dubbele materialen (zelfde waarden, ander object: geen extra programma, wel een eigen uniformset en een materiaalwissel per draw).
//   import { programCensus, programKey } from './perf/programkeys.mjs';
import * as THREE from 'three';
import { materialSig } from './drawequal.mjs';

const MAPS = ['map', 'lightMap', 'aoMap', 'emissiveMap', 'bumpMap', 'normalMap', 'displacementMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'specularMap', 'envMap', 'gradientMap', 'matcap'];
function customKey(m) {
  try {
    const own = m.customProgramCacheKey;
    // de standaard van three: de tekst van onBeforeCompile
    return own === THREE.Material.prototype.customProgramCacheKey ? (m.onBeforeCompile ? m.onBeforeCompile.toString() : '') : String(own.call(m));
  } catch (e) { return 'fout:' + e.message; }
}
// De sleutel van het programma voor dit object met dit materiaal (opts.fog: de scène heeft mist; opts.shadows: schaduwkaarten aan).
export function programKey(o, m, opts = { fog: true }) {
  const g = o.geometry || {};
  const attrs = g.attributes || {};
  const parts = [m.type, customKey(m), m.defines ? JSON.stringify(m.defines) : ''];
  for (const k of MAPS) if (m[k]) parts.push(k + (m[k].colorSpace === THREE.SRGBColorSpace ? 's' : ''));
  parts.push(m.vertexColors && attrs.color ? 'vc' + attrs.color.itemSize : '');
  parts.push(o.isInstancedMesh ? 'inst' + (o.instanceColor ? 'c' : '') : '', o.isSkinnedMesh ? 'skin' : '', g.morphAttributes && Object.keys(g.morphAttributes).length ? 'morph' : '');
  parts.push(m.side === THREE.DoubleSide ? 'ds' : m.side === THREE.BackSide ? 'bs' : '', m.flatShading ? 'flat' : '', m.alphaTest > 0 ? 'at' : '', m.alphaHash ? 'ah' : '');
  parts.push(opts.fog && m.fog ? 'fog' : '', m.dithering ? 'dith' : '', m.toneMapped === false ? 'notm' : '', m.premultipliedAlpha ? 'pma' : '');
  parts.push(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial ? 'std' : '', o.isPoints && m.sizeAttenuation ? 'sa' : '', attrs.tangent ? 'tan' : '', m.wireframe ? 'wf' : '');
  if (m.isShaderMaterial || m.isRawShaderMaterial) parts.push(String((m.vertexShader || '').length) + ':' + String((m.fragmentShader || '').length));
  return parts.join('|');
}
// Telt de programma's van een boom (alleen zichtbare meshes, sprites, lijnen en punten). Geeft
// { keys: Map(sleutel -> aantal draws), materials, sigs, dupes } met dupes = materialen min unieke handtekeningen.
export function programCensus(root, opts) {
  const keys = new Map(), mats = new Set(), sigs = new Set();
  root.traverse((o) => {
    if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints)) return;
    for (const m of [].concat(o.material)) {
      if (!m) continue;
      const k = programKey(o, m, opts);
      keys.set(k, (keys.get(k) || 0) + 1);
      mats.add(m);
      sigs.add(materialSig(m) + '#' + k);
    }
  });
  return { keys, materials: mats.size, sigs: sigs.size, dupes: mats.size - sigs.size };
}
// Voegt de tellingen van meer bomen samen (de sleutels over alles, zoals in het spel: één programmacache voor de hele scène).
export function mergeCensus(list) {
  const keys = new Map();
  let materials = 0, sigs = 0, dupes = 0;
  for (const c of list) { for (const [k, v] of c.keys) keys.set(k, (keys.get(k) || 0) + v); materials += c.materials; sigs += c.sigs; dupes += c.dupes; }
  return { keys, materials, sigs, dupes };
}
