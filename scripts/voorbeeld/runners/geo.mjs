// Zet een three.js-groep (uit de echte bouwers van het spel) om in één compact, zelfstandig geometriestuk voor de viewer:
// hoekpunten in millimeters-zonder-eenheid (Int16, schaal `s` meter per stap), indices (Uint16 of Uint32), kleur per hoekpunt (sRGB, Uint8).
// Alles wat niet te zien is (niet zichtbaar, LOD-kinderen) valt weg, zoals in de galerijen van de branches. Geen import van three nodig.

const b64 = (typedArray) => Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength).toString('base64');
const toSrgb = (c) => { const v = Math.max(0, Math.min(1, c)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };

export function serialiseer(root, { maxStap = 0.005 } = {}) {
  root.updateMatrixWorld(true);
  const pos = [], kleur = [], idx = [];
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh || o.visible === false || !o.geometry) return;
    for (let p = o; p; p = p.parent) if (p.visible === false || /^lod/i.test(p.name || '')) return;
    const g = o.geometry, P = g.attributes.position, C = g.attributes.color;
    if (!P) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (mat && (mat.visible === false || mat.opacity === 0)) return;
    const basis = mat && mat.color ? mat.color : { r: 0.5, g: 0.5, b: 0.5 };
    const m = o.matrixWorld.elements;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      const r = C ? C.getX(i) : 1, gg = C ? C.getY(i) : 1, b = C ? C.getZ(i) : 1;
      kleur.push(toSrgb(r * basis.r), toSrgb(gg * basis.g), toSrgb(b * basis.b));
    }
    const I = g.index, cnt = I ? I.count : P.count;
    for (let t = 0; t < cnt; t++) idx.push(n + (I ? I.getX(t) : t));
    n += P.count;
  });
  if (!n) return null;
  let max = 0, min = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { max = Math.max(max, Math.abs(pos[i])); min[i % 3] = Math.min(min[i % 3], pos[i]); mx[i % 3] = Math.max(mx[i % 3], pos[i]); }
  const s = Math.max(maxStap, max / 32000);
  const P16 = new Int16Array(pos.length);
  for (let i = 0; i < pos.length; i++) P16[i] = Math.round(pos[i] / s);
  const I = n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
  return { s: +s.toPrecision(6), n, tris: idx.length / 3, wide: n > 65535 ? 1 : 0, p: b64(P16), c: b64(Uint8Array.from(kleur)), i: b64(I), bbox: [mx[0] - min[0], mx[1] - min[1], mx[2] - min[2]].map((v) => +v.toFixed(3)), min: min.map((v) => +v.toFixed(3)) };
}

// Zelfde formaat uit een lijst losse driehoeken: groups [{ p: Float32Array of number[] (9 per driehoek), c: kleur per driehoek of per hoekpunt }]
export function uitDriehoeken(driehoeken, { stap = 0.02 } = {}) {
  const pos = [], kleur = [];
  for (const d of driehoeken) { for (const v of d.p) pos.push(v); kleur.push(...d.rgb); }
  const n = pos.length / 3;
  const min = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { min[i % 3] = Math.min(min[i % 3], pos[i]); mx[i % 3] = Math.max(mx[i % 3], pos[i]); }
  const s = Math.max(stap, Math.max(...mx.map((v, k) => Math.max(Math.abs(v), Math.abs(min[k])))) / 32000);
  const P16 = new Int16Array(pos.length);
  for (let i = 0; i < pos.length; i++) P16[i] = Math.round(pos[i] / s);
  // kleur per driehoek (t = 1): de viewer vult de hoekpunten zelf
  return { s: +s.toPrecision(6), n, tris: n / 3, t: 1, p: b64(P16), c: b64(Uint8Array.from(kleur)), bbox: [mx[0] - min[0], mx[1] - min[1], mx[2] - min[2]].map((v) => +v.toFixed(3)), min: min.map((v) => +v.toFixed(3)) };
}
export const srgbUitLineair = toSrgb;

// Een BufferGeometry (of meer, met een verschuiving) als wortel voor serialiseer(): voor generatoren die losse geometrie teruggeven.
export function geometrieWortel(...delen) {
  const m = ([tx = 0, ty = 0, tz = 0] = []) => ({ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, ty, tz, 1] });
  const meshes = delen.map(([geometry, at]) => ({ isMesh: true, visible: true, name: '', parent: null, geometry, material: { color: { r: 1, g: 1, b: 1 } }, matrixWorld: m(at) }));
  return { updateMatrixWorld() {}, traverse(fn) { meshes.forEach(fn); } };
}
