// Minimale GeoTIFF-lezer voor de AHN-tegels van scripts/world/fetch_ahn.py (een band, float32 of int16, geen of Deflate-compressie, strips of tegels).
// Alleen voor dev-scripts (landmarks_stad3_volumes.mjs): { width, height, data (Float32Array), nodata, scale, origin } met de georeferentie uit de tags.
import fs from 'node:fs';
import zlib from 'node:zlib';
export function readGeoTiff(file) {
  const b = fs.readFileSync(file), le = b.toString('ascii', 0, 2) === 'II';
  const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o)), f64 = (o) => (le ? b.readDoubleLE(o) : b.readDoubleBE(o));
  const ifd = u32(4), n = u16(ifd), tags = {};
  const SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8, 16: 8 };
  for (let i = 0; i < n; i++) {
    const o = ifd + 2 + i * 12, tag = u16(o), type = u16(o + 2), cnt = u32(o + 4), size = (SZ[type] || 1) * cnt, off = size <= 4 ? o + 8 : u32(o + 8);
    const vals = [];
    for (let k = 0; k < cnt; k++) vals.push(type === 3 ? u16(off + k * 2) : type === 4 ? u32(off + k * 4) : type === 12 ? f64(off + k * 8) : type === 2 ? b[off + k] : b[off + k]);
    tags[tag] = vals;
  }
  const W = tags[256][0], H = tags[257][0], bits = tags[258][0], comp = tags[259] ? tags[259][0] : 1, fmt = tags[339] ? tags[339][0] : 1, pred = tags[317] ? tags[317][0] : 1;
  const bytes = bits / 8, out = new Float32Array(W * H);
  const inflate = (buf) => (comp === 1 ? buf : comp === 8 || comp === 32946 ? zlib.inflateSync(buf) : (() => { throw new Error('compressie ' + comp); })());
  const put = (raw, x0, y0, w, h) => {
    if (pred === 3) { // drijvende-komma-predictor: per rij byte-verschillen, dan de bytevlakken (MSB eerst) terug naar floats
      const fixed = Buffer.alloc(raw.length);
      for (let y = 0; y < h; y++) {
        const row = Buffer.from(raw.subarray(y * w * bytes, (y + 1) * w * bytes));
        for (let i = 1; i < row.length; i++) row[i] = (row[i] + row[i - 1]) & 255;
        for (let x = 0; x < w; x++) for (let k = 0; k < bytes; k++) fixed[(y * w + x) * bytes + k] = row[k * w + x];
      }
      raw = fixed;
      for (let i = 0; i < w * h; i++) { const o = i * bytes; if (le) for (let k = 0; k < bytes / 2; k++) { const t = raw[o + k]; raw[o + k] = raw[o + bytes - 1 - k]; raw[o + bytes - 1 - k] = t; } }
    }
    const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x0 + x >= W || y0 + y >= H) continue;
      const p = (y * w + x) * bytes;
      out[(y0 + y) * W + x0 + x] = fmt === 3 ? (bits === 32 ? dv.getFloat32(p, le) : dv.getFloat64(p, le)) : bits === 16 ? (fmt === 2 ? dv.getInt16(p, le) : dv.getUint16(p, le)) : bits === 32 ? dv.getInt32(p, le) : b[p];
    }
  };
  if (tags[324]) { // tegels
    const tw = tags[322][0], th = tags[323][0], tx = Math.ceil(W / tw);
    tags[324].forEach((off, i) => put(inflate(b.subarray(off, off + tags[325][i])), (i % tx) * tw, Math.floor(i / tx) * th, tw, th));
  } else {
    const rps = tags[278] ? tags[278][0] : H;
    tags[273].forEach((off, i) => put(inflate(b.subarray(off, off + tags[279][i])), 0, i * rps, W, Math.min(rps, H - i * rps)));
  }
  const nodata = tags[42113] ? parseFloat(String.fromCharCode(...tags[42113].filter((c) => c))) : null;
  return { width: W, height: H, data: out, nodata, scale: tags[33550], tie: tags[33922] };
}
