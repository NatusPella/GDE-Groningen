// A decoded tile that came from the decoder worker as a structured clone, made compact again (#1534).
// V8's deserialiser builds every array as a generic (tagged) array: each non-integer number in a point [x, y] becomes its own
// heap object, so a point costs about 56 bytes instead of 40, and every occurrence of a repeated string is a new copy. The tile
// data is by far the largest part of the JS heap (hundreds of MB), so the arrays are rebuilt here as number arrays and short
// strings are shared. Same values, same shape, in place. Pure: no DOM, no three.js (scripts/tilepack_test.mjs).

const STRING_MAX = 32;      // longer strings are names and JSON, rarely repeated
const STRINGS_MAX = 20000;  // the table stops growing here
const strings = new Map();

function packString(s) {
  if (s.length > STRING_MAX) return s;
  const t = strings.get(s);
  if (t !== undefined) return t;
  if (strings.size < STRINGS_MAX) strings.set(s, s);
  return s;
}

const num = (v) => typeof v === 'number';

// the compact form of one value; objects and lists of non-numbers are changed in place
export function packValue(v) {
  if (typeof v === 'string') return packString(v);
  if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v)) return v;
  if (Array.isArray(v)) {
    const n = v.length;
    if (n === 2 && num(v[0]) && num(v[1])) return [v[0], v[1]]; // a point
    let i = 0;
    while (i < n && num(v[i])) i++;
    if (i === n) return n ? v.map(same) : v;
    for (i = 0; i < n; i++) v[i] = packValue(v[i]);
    return v;
  }
  for (const k in v) {
    const a = v[k];
    if (typeof a === 'object' || typeof a === 'string') v[k] = packValue(a);
  }
  return v;
}
const same = (x) => x;

export const repackTile = packValue;
