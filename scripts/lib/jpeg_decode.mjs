// Kleine JPEG-lezer zonder afhankelijkheden (#1504: de luchtfoto van PDOK komt alleen als JPEG). Alleen baseline (SOF0/SOF1),
// Huffman, 8 bit, grijs of YCbCr met elke bemonstering, met herstartmarkers. Progressief (SOF2) wordt niet gelezen.
//   decodeJpeg(buf) -> { w, h, data (RGBA, w*h*4) }
const ZZ = new Int32Array([0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63]);

function buildHuffman(counts, symbols) {
  // lookup: code length -> { code: symbol } via maxcode/valptr (JPEG annex C)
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

// IDCT (float, separabel) van een blok van 64 coefficienten in natuurlijke volgorde -> 64 pixels (0..255)
const COS = new Float32Array(64);
for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) COS[x * 8 + u] = (u === 0 ? Math.SQRT1_2 : 1) * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
const tmp = new Float32Array(64);
function idct(inp, out) {
  for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) {
    let s = 0;
    for (let v = 0; v < 8; v++) s += COS[y * 8 + v] * inp[v * 8 + u];
    tmp[y * 8 + u] = s;
  }
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    let s = 0;
    for (let u = 0; u < 8; u++) s += COS[x * 8 + u] * tmp[y * 8 + u];
    const v = Math.round(s / 4 + 128);
    out[y * 8 + x] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
}

export function decodeJpeg(buf) {
  const d = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (d[0] !== 0xff || d[1] !== 0xd8) throw new Error('geen JPEG');
  const qt = [], hts = { 0: [], 1: [] };
  let frame = null, restart = 0, p = 2;
  const u16 = (i) => (d[i] << 8) | d[i + 1];
  while (p < d.length) {
    if (d[p] !== 0xff) { p++; continue; }
    const m = d[p + 1];
    p += 2;
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01 || m === 0xff) continue;
    if (m === 0xd9) break;
    const len = u16(p), seg = p + 2, end = p + len;
    if (m === 0xdb) {
      for (let q = seg; q < end;) {
        const pq = d[q] >> 4, tq = d[q] & 15; q++;
        const t = new Int32Array(64);
        for (let i = 0; i < 64; i++) { t[ZZ[i]] = pq ? u16(q + 2 * i) : d[q + i]; }
        q += pq ? 128 : 64;
        qt[tq] = t;
      }
    } else if (m === 0xc4) {
      for (let q = seg; q < end;) {
        const tc = d[q] >> 4, th = d[q] & 15; q++;
        const counts = d.subarray(q, q + 16); q += 16;
        let n = 0; for (const c of counts) n += c;
        hts[tc][th] = buildHuffman(counts, d.subarray(q, q + n)); q += n;
      }
    } else if (m === 0xc0 || m === 0xc1) {
      const h = u16(seg + 1), w = u16(seg + 3), nc = d[seg + 5];
      const comps = [];
      for (let i = 0; i < nc; i++) { const o = seg + 6 + i * 3; comps.push({ id: d[o], h: d[o + 1] >> 4, v: d[o + 1] & 15, tq: d[o + 2] }); }
      frame = { w, h, comps };
    } else if (m === 0xc2 || m === 0xc3 || (m >= 0xc5 && m <= 0xcf && m !== 0xc8 && m !== 0xcc)) {
      throw new Error('alleen baseline-JPEG');
    } else if (m === 0xdd) {
      restart = u16(seg);
    } else if (m === 0xda) {
      const ns = d[seg], sc = [];
      for (let i = 0; i < ns; i++) { const id = d[seg + 1 + i * 2], t = d[seg + 2 + i * 2]; const c = frame.comps.find((x) => x.id === id); c.dc = hts[0][t >> 4]; c.ac = hts[1][t & 15]; sc.push(c); }
      p = decodeScan(d, end, frame, sc, qt, restart);
      continue;
    }
    p = end;
  }
  if (!frame) throw new Error('geen beeld');
  return toRgba(frame);
}

function decodeScan(d, start, frame, comps, qt, restart) {
  const hmax = Math.max(...frame.comps.map((c) => c.h)), vmax = Math.max(...frame.comps.map((c) => c.v));
  const mcuW = Math.ceil(frame.w / (8 * hmax)), mcuH = Math.ceil(frame.h / (8 * vmax));
  for (const c of frame.comps) {
    c.bw = mcuW * c.h; c.bh = mcuH * c.v;
    if (!c.px) c.px = new Uint8Array(c.bw * 8 * c.bh * 8);
    c.pred = 0;
  }
  let p = start, bit = 0, cur = 0;
  const readBit = () => {
    if (bit === 0) {
      cur = d[p++];
      if (cur === 0xff) { const nx = d[p]; if (nx === 0) p++; else if (nx >= 0xd0 && nx <= 0xd7) { /* marker: ignore here */ } }
      bit = 8;
    }
    bit--;
    return (cur >> bit) & 1;
  };
  const receive = (n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | readBit(); return v; };
  const extend = (v, n) => (n && v < 1 << (n - 1) ? v - (1 << n) + 1 : v);
  const decodeH = (t) => {
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      code = (code << 1) | readBit();
      if (t.maxcode[l] >= 0 && code <= t.maxcode[l] && code >= t.mincode[l]) return t.symbols[t.valptr[l] + code - t.mincode[l]];
    }
    return 0;
  };
  const blk = new Float32Array(64), out = new Uint8Array(64);
  const decodeBlock = (c, bx, by) => {
    blk.fill(0);
    const q = qt[c.tq];
    const s = decodeH(c.dc);
    c.pred += s ? extend(receive(s), s) : 0;
    blk[0] = c.pred * q[0];
    for (let k = 1; k < 64;) {
      const rs = decodeH(c.ac), r = rs >> 4, sz = rs & 15;
      if (!sz) { if (r === 15) { k += 16; continue; } break; }
      k += r;
      if (k > 63) break;
      blk[ZZ[k]] = extend(receive(sz), sz) * q[ZZ[k]];
      k++;
    }
    idct(blk, out);
    const W = c.bw * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) c.px[(by * 8 + y) * W + bx * 8 + x] = out[y * 8 + x];
  };
  const single = comps.length === 1;
  const total = single ? Math.ceil(Math.ceil((frame.w * comps[0].h) / hmax) / 8) * Math.ceil(Math.ceil((frame.h * comps[0].v) / vmax) / 8) : mcuW * mcuH;
  const perRow = single ? Math.ceil(Math.ceil((frame.w * comps[0].h) / hmax) / 8) : mcuW;
  for (let n = 0; n < total; n++) {
    if (restart && n && n % restart === 0) {
      // naar de volgende RSTn-marker
      bit = 0;
      while (p < d.length && !(d[p] === 0xff && d[p + 1] >= 0xd0 && d[p + 1] <= 0xd7)) p++;
      p += 2;
      for (const c of comps) c.pred = 0;
    }
    const mx = n % perRow, my = (n / perRow) | 0;
    if (single) decodeBlock(comps[0], mx, my);
    else for (const c of comps) for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) decodeBlock(c, mx * c.h + h, my * c.v + v);
  }
  // naar de volgende marker (EOI of een volgende scan)
  while (p < d.length && !(d[p] === 0xff && d[p + 1] !== 0 && !(d[p + 1] >= 0xd0 && d[p + 1] <= 0xd7))) p++;
  return p;
}

function toRgba(frame) {
  const { w, h, comps } = frame;
  const hmax = Math.max(...comps.map((c) => c.h)), vmax = Math.max(...comps.map((c) => c.v));
  const data = new Uint8ClampedArray(w * h * 4);
  const sample = (c, x, y) => c.px[((y * c.v) / vmax | 0) * c.bw * 8 + ((x * c.h) / hmax | 0)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (comps.length === 1) { const v = sample(comps[0], x, y); data[o] = data[o + 1] = data[o + 2] = v; }
    else {
      const Y = sample(comps[0], x, y), cb = sample(comps[1], x, y) - 128, cr = sample(comps[2], x, y) - 128;
      data[o] = Y + 1.402 * cr; data[o + 1] = Y - 0.344136 * cb - 0.714136 * cr; data[o + 2] = Y + 1.772 * cb;
    }
    data[o + 3] = 255;
  }
  return { w, h, data };
}
