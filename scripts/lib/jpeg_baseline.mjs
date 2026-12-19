// A small baseline JPEG decoder (sequential DCT, Huffman, 8 bit, 1 or 3 components, any sampling factors, restart markers).
// Only for the world build: the open aerial photo (PDOK Luchtfoto) comes as baseline JPEG and the repo has no image library.
// Not used by the game. Progressive and arithmetic-coded JPEGs are refused with a clear error.
// decodeJpeg(bytes) -> { width, height, rgb: Uint8Array(width * height * 3) }

const ZIGZAG = new Int32Array([
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21,
  28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61,
  54, 47, 55, 62, 63,
]);

// canonical Huffman table: per code length the first and last code and where its symbols start
function buildHuffman(counts, symbols) {
  const maxcode = new Int32Array(18).fill(-1), valptr = new Int32Array(17), mincode = new Int32Array(17);
  let code = 0, k = 0;
  for (let l = 1; l <= 16; l++) {
    valptr[l] = k; mincode[l] = code;
    code += counts[l - 1]; k += counts[l - 1];
    maxcode[l] = counts[l - 1] ? code - 1 : -1;
    code <<= 1;
  }
  return { maxcode, valptr, mincode, symbols };
}

// cosines for the separable float IDCT (row x, frequency u)
const COS = new Float32Array(64);
for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) COS[x * 8 + u] = ((u === 0 ? Math.SQRT1_2 : 1) * Math.cos(((2 * x + 1) * u * Math.PI) / 16)) / 2;

const TMP = new Float32Array(64);
function idct(inp, out) {
  for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) {
    let s = 0;
    for (let v = 0; v < 8; v++) s += COS[y * 8 + v] * inp[v * 8 + u];
    TMP[y * 8 + u] = s;
  }
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    let s = 0;
    for (let u = 0; u < 8; u++) s += COS[x * 8 + u] * TMP[y * 8 + u];
    const v = Math.round(s + 128);
    out[y * 8 + x] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
}

export function decodeJpeg(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('jpeg: geen JPEG (SOI ontbreekt)');
  const qt = [], dcT = [], acT = [];
  let frame = null, restart = 0, p = 2;
  const u16 = (o) => (b[o] << 8) | b[o + 1];
  while (p < b.length) {
    if (b[p] !== 0xff) { p++; continue; }
    const m = b[p + 1];
    if (m === 0xff) { p++; continue; }
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { p += 2; continue; }
    if (m === 0xd9) break;
    const L = u16(p + 2), s = p + 4, e = p + 2 + L;
    if (m === 0xdb) {
      for (let o = s; o < e;) {
        const pq = b[o] >> 4, id = b[o] & 15; o++;
        const t = new Int32Array(64);
        for (let k = 0; k < 64; k++) t[ZIGZAG[k]] = pq ? u16(o + 2 * k) : b[o + k];
        o += pq ? 128 : 64; qt[id] = t;
      }
    } else if (m === 0xc4) {
      for (let o = s; o < e;) {
        const cls = b[o] >> 4, id = b[o] & 15; o++;
        const counts = b.subarray(o, o + 16); o += 16;
        let n = 0; for (const c of counts) n += c;
        (cls ? acT : dcT)[id] = buildHuffman(counts, b.slice(o, o + n)); o += n;
      }
    } else if (m === 0xc0 || m === 0xc1) {
      if (b[s] !== 8) throw new Error('jpeg: alleen 8 bit');
      const height = u16(s + 1), width = u16(s + 3), nc = b[s + 5];
      const comps = [];
      for (let k = 0; k < nc; k++) { const o = s + 6 + 3 * k; comps.push({ id: b[o], h: b[o + 1] >> 4, v: b[o + 1] & 15, tq: b[o + 2] }); }
      frame = { width, height, comps };
    } else if (m === 0xc2 || m === 0xc3 || (m >= 0xc5 && m <= 0xcf && m !== 0xc8 && m !== 0xcc)) {
      throw new Error('jpeg: alleen baseline (sequentieel, Huffman)');
    } else if (m === 0xdd) {
      restart = u16(s);
    } else if (m === 0xda) {
      if (!frame) throw new Error('jpeg: scan zonder frame');
      const ns = b[s], sc = [];
      for (let k = 0; k < ns; k++) {
        const id = b[s + 1 + 2 * k], t = b[s + 2 + 2 * k];
        const c = frame.comps.find((q) => q.id === id);
        c.dc = dcT[t >> 4]; c.ac = acT[t & 15]; sc.push(c);
      }
      p = decodeScan(b, e, frame, sc, qt, restart);
      continue;
    }
    p = e;
  }
  if (!frame || !frame.comps.every((c) => c.out)) throw new Error('jpeg: geen beeld');
  return toRgb(frame);
}

function decodeScan(b, start, frame, sc, qt, restart) {
  const hmax = Math.max(...frame.comps.map((c) => c.h)), vmax = Math.max(...frame.comps.map((c) => c.v));
  const mcuX = Math.ceil(frame.width / (8 * hmax)), mcuY = Math.ceil(frame.height / (8 * vmax));
  for (const c of sc) {
    c.bw = mcuX * c.h; c.bh = mcuY * c.v; // blocks per row / column, padded to whole MCUs
    c.out = new Uint8Array(c.bw * 8 * c.bh * 8);
    c.pred = 0;
  }
  let p = start, bits = 0, nbits = 0;
  const bit = () => {
    if (nbits === 0) {
      let v = b[p++];
      if (v === 0xff) { if (b[p] === 0) p++; else v = 0; } // a marker in the data: pad with zeros
      bits = v; nbits = 8;
    }
    nbits--;
    return (bits >> nbits) & 1;
  };
  const receive = (n) => { let v = 0; for (let k = 0; k < n; k++) v = (v << 1) | bit(); return v; };
  const extend = (v, n) => (n === 0 ? 0 : v < 1 << (n - 1) ? v - (1 << n) + 1 : v);
  const decode = (t) => {
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      code = (code << 1) | bit();
      if (t.maxcode[l] >= 0 && code <= t.maxcode[l] && code >= t.mincode[l]) return t.symbols[t.valptr[l] + code - t.mincode[l]];
    }
    throw new Error('jpeg: ongeldige Huffman-code');
  };
  const coef = new Float32Array(64), pix = new Uint8Array(64);
  const block = (c, bx, by) => {
    coef.fill(0);
    const q = qt[c.tq];
    const t = decode(c.dc);
    c.pred += extend(receive(t), t);
    coef[0] = c.pred * q[0];
    for (let k = 1; k < 64;) {
      const rs = decode(c.ac), r = rs >> 4, s = rs & 15;
      if (s === 0) { if (r === 15) { k += 16; continue; } break; }
      k += r;
      if (k > 63) break;
      coef[ZIGZAG[k]] = extend(receive(s), s) * q[ZIGZAG[k]];
      k++;
    }
    idct(coef, pix);
    const W = c.bw * 8;
    for (let y = 0; y < 8; y++) c.out.set(pix.subarray(y * 8, y * 8 + 8), (by * 8 + y) * W + bx * 8);
  };
  const single = sc.length === 1;
  const bpr = single ? Math.ceil(Math.ceil((frame.width * sc[0].h) / hmax) / 8) : 0;
  const units = single ? bpr * Math.ceil(Math.ceil((frame.height * sc[0].v) / vmax) / 8) : mcuX * mcuY;
  for (let m = 0; m < units; m++) {
    if (restart && m > 0 && m % restart === 0) {
      nbits = 0; // byte-align, skip the RSTn marker, reset the DC predictors
      while (p < b.length - 1 && !(b[p] === 0xff && b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7)) p++;
      p += 2;
      for (const c of sc) c.pred = 0;
    }
    if (single) block(sc[0], m % bpr, Math.floor(m / bpr));
    else {
      const mx = m % mcuX, my = Math.floor(m / mcuX);
      for (const c of sc) for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) block(c, mx * c.h + h, my * c.v + v);
    }
  }
  while (p < b.length - 1 && !(b[p] === 0xff && b[p + 1] !== 0 && !(b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7))) p++;
  return p;
}

function toRgb(frame) {
  const { width: W, height: H, comps } = frame;
  const hmax = Math.max(...comps.map((c) => c.h)), vmax = Math.max(...comps.map((c) => c.v));
  const rgb = new Uint8Array(W * H * 3);
  const at = (c, x, y) => c.out[Math.floor((y * c.v) / vmax) * c.bw * 8 + Math.floor((x * c.h) / hmax)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 3;
    if (comps.length === 1) { rgb[o] = rgb[o + 1] = rgb[o + 2] = at(comps[0], x, y); continue; }
    const Y = at(comps[0], x, y), cb = at(comps[1], x, y) - 128, cr = at(comps[2], x, y) - 128;
    const r = Y + 1.402 * cr, g = Y - 0.344136 * cb - 0.714136 * cr, bl = Y + 1.772 * cb;
    rgb[o] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    rgb[o + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    rgb[o + 2] = bl < 0 ? 0 : bl > 255 ? 255 : Math.round(bl);
  }
  return { width: W, height: H, rgb };
}
