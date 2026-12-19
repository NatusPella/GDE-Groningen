// Minimale PNG-schrijver (RGB, 8 bit) en een cijferlettertje, voor contactbladen in de ontwikkeling (zonder afhankelijkheden).
import zlib from 'zlib';

const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
// rgb: Uint8Array w*h*3
export function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
export function drawNumber(rgb, W, x, y, n, scale, col, bg) {
  const s = String(n);
  const bw = s.length * 4 * scale + scale, bh = 6 * scale;
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const o = ((y + j) * W + x + i) * 3; rgb[o] = bg[0]; rgb[o + 1] = bg[1]; rgb[o + 2] = bg[2]; }
  for (let k = 0; k < s.length; k++) {
    const pat = DIGITS[s[k]];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (pat[j * 3 + i] === '1')
      for (let a = 0; a < scale; a++) for (let b = 0; b < scale; b++) { const o = ((y + (scale >> 1) + j * scale + a) * W + x + (scale >> 1) + (k * 4 + i) * scale + b) * 3; rgb[o] = col[0]; rgb[o + 1] = col[1]; rgb[o + 2] = col[2]; }
  }
}
