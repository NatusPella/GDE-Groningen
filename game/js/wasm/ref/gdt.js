// JS-terugval en referentie van de tegelkernen (wasm/src/gdt.rs, ADR 0076): XXH32 (die van gdt.js) en de varint-stromen.
// Een stroom die ophoudt geeft -1 (de Rust-kant doet hetzelfde); anders het aantal gelezen bytes.
export { xxh32 } from '../../gdt.js';

function uvAt(src, p) {
  let v = 0, m = 1, c;
  do {
    if (p.i >= src.length) return null;
    c = src[p.i++];
    v += (c & 127) * m; m *= 128;
  } while (c & 128);
  return v;
}
const zig = (u) => (u % 2 ? -(u + 1) / 2 : u / 2);

export function uvDecode(src, count, out) {
  const p = { i: 0 };
  for (let i = 0; i < count; i++) { const v = uvAt(src, p); if (v === null) return -1; out[i] = v; }
  return p.i;
}
export function svDecodeDiv(src, count, div, out) {
  const p = { i: 0 };
  for (let i = 0; i < count; i++) { const u = uvAt(src, p); if (u === null) return -1; out[i] = zig(u) / div; }
  return p.i;
}
export function svCumsumDiv(src, count, start, div, out) {
  const p = { i: 0 };
  let prev = start;
  for (let i = 0; i < count; i++) { const u = uvAt(src, p); if (u === null) return -1; prev += zig(u); out[i] = prev / div; }
  return p.i;
}
