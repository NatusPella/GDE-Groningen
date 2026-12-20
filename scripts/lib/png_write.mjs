// Minimale PNG-schrijver (RGB, 8 bit) en een contactblad: miniaturen met het berekende kleurvlak ernaast (controle met het oog).
import zlib from 'node:zlib';

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
export function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// cells: [{ img: {w, h, data RGBA} | null, colours: [[r,g,b], ...] (per beeld), final: [r,g,b] | null }]; 4 kolommen x 3 rijen
export function contactSheet(cells, { cols = 4, cw = 200, ch = 190 } = {}) {
  const rows = Math.ceil(cells.length / cols), W = cols * cw, H = rows * ch, out = new Uint8Array(W * H * 3).fill(40);
  const fill = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const o = (y * W + x) * 3; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; } };
  cells.forEach((c, i) => {
    const ox = (i % cols) * cw, oy = Math.floor(i / cols) * ch, tw = cw - 8, th = ch - 48;
    if (c.img) {
      const f = Math.max(c.img.w / tw, c.img.h / th);
      for (let y = 0; y < Math.min(th, Math.floor(c.img.h / f)); y++) for (let x = 0; x < Math.min(tw, Math.floor(c.img.w / f)); x++) {
        const s = ((Math.floor(y * f)) * c.img.w + Math.floor(x * f)) * 4, o = ((oy + 4 + y) * W + ox + 4 + x) * 3;
        out[o] = c.img.data[s]; out[o + 1] = c.img.data[s + 1]; out[o + 2] = c.img.data[s + 2];
      }
    }
    // de omtrek van het masker (rood) in de foto
    if (c.img && c.quad) {
      const f = Math.max(c.img.w / tw, c.img.h / th), q = c.quad[0];
      for (let i = 0; i < q.length; i++) {
        const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length];
        for (let t = 0; t <= 60; t++) {
          const x = Math.round(((x0 + (x1 - x0) * t / 60) * c.img.w) / f), y = Math.round(((y0 + (y1 - y0) * t / 60) * c.img.h) / f);
          if (x >= 0 && x < tw && y >= 0 && y < th) { const o = ((oy + 4 + y) * W + ox + 4 + x) * 3; out[o] = 255; out[o + 1] = 0; out[o + 2] = 0; }
        }
      }
    }
    // onder de foto: de kleur per beeld (kleine vlakken) en rechts het eindresultaat
    (c.colours || []).slice(0, 3).forEach((k, j) => fill(ox + 4 + j * 40, oy + th + 8, 36, 32, k));
    if (c.final) fill(ox + cw - 84, oy + th + 8, 76, 32, c.final);
  });
  return encodePng(W, H, out);
}

// cijfers op een contactblad (gevel_kleur.mjs, top 5000)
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
