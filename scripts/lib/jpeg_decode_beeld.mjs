// Let op: naast scripts/lib/jpeg_decode.mjs (de PDOK-luchtfoto, #1504); deze heeft een andere API (maxWidth, rgb) voor de beeldvergelijking.
// Kleine JPEG-decoder (baseline en progressief, 8 bit, YCbCr of grijs) zonder afhankelijkheden: alleen voor de ontwikkeltools
// (scripts/world/gebouw_beeldvergelijk.mjs), die straatbeelden van Mapillary op lage resolutie vergelijkt. Geen kleurprofielen, geen CMYK.
//   decodeJpeg(buffer, { maxWidth }) -> { width, height, rgb: Uint8Array(w*h*3) }   (maxWidth schaalt met een gemiddelde naar beneden)
const ZZ = new Uint8Array([0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63]);

function buildHuff(counts, symbols) {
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

export function decodeJpeg(buf, { maxWidth = 0 } = {}) {
  let pos = 0;
  const u16 = () => { const v = (buf[pos] << 8) | buf[pos + 1]; pos += 2; return v; };
  const qt = [], hdc = [], hac = [];
  let frame = null, restart = 0, progressive = false;
  if (u16() !== 0xffd8) throw new Error('geen JPEG');
  for (;;) {
    while (pos < buf.length && buf[pos] !== 0xff) pos++;
    while (buf[pos] === 0xff) pos++;
    const m = buf[pos++];
    if (m === 0xd9 || pos >= buf.length) break;
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) continue;
    const len = u16(), end = pos + len - 2;
    if (m === 0xdb) {
      while (pos < end) { const pq = buf[pos] >> 4, tq = buf[pos] & 15; pos++; const t = new Int32Array(64); for (let i = 0; i < 64; i++) { t[ZZ[i]] = pq ? u16() : buf[pos++]; } qt[tq] = t; }
    } else if (m === 0xc4) {
      while (pos < end) {
        const tc = buf[pos] >> 4, th = buf[pos] & 15; pos++;
        const counts = buf.subarray(pos, pos + 16); pos += 16;
        let n = 0; for (let i = 0; i < 16; i++) n += counts[i];
        const h = buildHuff(counts, buf.subarray(pos, pos + n)); pos += n;
        (tc ? hac : hdc)[th] = h;
      }
    } else if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      progressive = m === 0xc2;
      const prec = buf[pos++]; if (prec !== 8) throw new Error('alleen 8 bit');
      const height = u16(), width = u16(), nc = buf[pos++];
      const comps = [];
      for (let i = 0; i < nc; i++) { comps.push({ id: buf[pos], h: buf[pos + 1] >> 4, v: buf[pos + 1] & 15, tq: buf[pos + 2] }); pos += 3; }
      const hmax = Math.max(...comps.map((c) => c.h)), vmax = Math.max(...comps.map((c) => c.v));
      const mcusX = Math.ceil(width / (8 * hmax)), mcusY = Math.ceil(height / (8 * vmax));
      for (const c of comps) {
        c.bw = Math.ceil((Math.ceil(width * c.h / hmax)) / 8); c.bh = Math.ceil((Math.ceil(height * c.v / vmax)) / 8);
        c.bwP = mcusX * c.h; c.bhP = mcusY * c.v;
        c.coef = new Int16Array(c.bwP * c.bhP * 64); c.pred = 0;
      }
      frame = { width, height, comps, hmax, vmax, mcusX, mcusY };
      pos = end;
    } else if (m === 0xc3 || (m >= 0xc5 && m <= 0xcf && m !== 0xc8 && m !== 0xcc)) {
      throw new Error('niet-ondersteunde JPEG-vorm');
    } else if (m === 0xdd) {
      restart = u16(); pos = end;
    } else if (m === 0xda) {
      const ns = buf[pos++];
      const sc = [];
      for (let i = 0; i < ns; i++) { const c = frame.comps.find((x) => x.id === buf[pos]); c.td = buf[pos + 1] >> 4; c.ta = buf[pos + 1] & 15; sc.push(c); pos += 2; }
      const ss = buf[pos++], se = buf[pos++], ah = buf[pos] >> 4, al = buf[pos] & 15; pos++;
      pos = decodeScan(buf, pos, frame, sc, ss, se, ah, al, restart, progressive, hdc, hac);
    } else pos = end;
  }
  if (!frame) throw new Error('geen beeld');
  return output(frame, qt, maxWidth);
}

function decodeScan(buf, pos, frame, sc, ss, se, ah, al, restart, progressive, hdc, hac) {
  let bitBuf = 0, bitCnt = 0, eobrun = 0, hitMarker = false;
  const readBit = () => {
    if (bitCnt === 0) {
      if (hitMarker || pos >= buf.length) { bitBuf = 0; bitCnt = 8; }
      else {
        let b = buf[pos++];
        if (b === 0xff) { const n = buf[pos]; if (n === 0) pos++; else { hitMarker = true; pos--; b = 0; } }
        bitBuf = b; bitCnt = 8;
      }
    }
    bitCnt--; return (bitBuf >> bitCnt) & 1;
  };
  const receive = (n) => { let v = 0; while (n-- > 0) v = (v << 1) | readBit(); return v; };
  const extend = (v, n) => (n && v < (1 << (n - 1)) ? v - (1 << n) + 1 : v);
  const huff = (h) => {
    let code = 0;
    for (let l = 1; l <= 16; l++) {
      code = (code << 1) | readBit();
      if (h.maxcode[l] >= 0 && code <= h.maxcode[l] && code >= h.mincode[l]) return h.symbols[h.valptr[l] + code - h.mincode[l]];
    }
    return 0;
  };
  const decodeBlock = (c, off) => {
    const coef = c.coef;
    if (!progressive) {
      const t = huff(hdc[c.td]);
      c.pred += extend(receive(t), t); coef[off] = c.pred;
      for (let k = 1; k < 64;) {
        const rs = huff(hac[c.ta]), s = rs & 15, r = rs >> 4;
        if (!s) { if (r < 15) break; k += 16; continue; }
        k += r; if (k > 63) break;
        coef[off + ZZ[k]] = extend(receive(s), s); k++;
      }
    } else if (ss === 0) {
      if (ah === 0) { const t = huff(hdc[c.td]); c.pred += extend(receive(t), t); coef[off] = c.pred * (1 << al); }
      else if (readBit()) coef[off] |= 1 << al;
    } else if (ah === 0) {
      if (eobrun > 0) { eobrun--; return; }
      for (let k = ss; k <= se;) {
        const rs = huff(hac[c.ta]), s = rs & 15, r = rs >> 4;
        if (!s) { if (r < 15) { eobrun = receive(r) + (1 << r) - 1; break; } k += 16; continue; }
        k += r; if (k > 63) break;
        coef[off + ZZ[k]] = extend(receive(s), s) * (1 << al); k++;
      }
    } else {
      const p1 = 1 << al, m1 = -1 << al;
      let k = ss;
      if (eobrun === 0) {
        for (; k <= se; k++) {
          const rs = huff(hac[c.ta]); let s = rs & 15, r = rs >> 4;
          if (s) s = readBit() ? p1 : m1;
          else if (r !== 15) { eobrun = 1 << r; if (r) eobrun += receive(r); break; }
          do {
            const z = off + ZZ[k];
            if (coef[z] !== 0) { if (readBit() && (coef[z] & p1) === 0) coef[z] += coef[z] >= 0 ? p1 : m1; }
            else if (--r < 0) break;
            k++;
          } while (k <= se);
          if (s && k <= se) coef[off + ZZ[k]] = s;
        }
      }
      if (eobrun > 0) {
        for (; k <= se; k++) { const z = off + ZZ[k]; if (coef[z] !== 0 && readBit() && (coef[z] & p1) === 0) coef[z] += coef[z] >= 0 ? p1 : m1; }
        eobrun--;
      }
    }
  };
  const resetAll = () => { bitCnt = 0; eobrun = 0; for (const c of sc) c.pred = 0; };
  for (const c of sc) c.pred = 0;
  let total, count = 0;
  const single = sc.length === 1;
  total = single ? sc[0].bw * sc[0].bh : frame.mcusX * frame.mcusY;
  const handleRestart = () => {
    // naar de volgende RSTn-marker
    bitCnt = 0; hitMarker = false;
    while (pos < buf.length - 1 && !(buf[pos] === 0xff && buf[pos + 1] >= 0xd0 && buf[pos + 1] <= 0xd7)) { if (buf[pos] === 0xff && buf[pos + 1] !== 0 && buf[pos + 1] !== 0xff) break; pos++; }
    if (buf[pos] === 0xff && buf[pos + 1] >= 0xd0 && buf[pos + 1] <= 0xd7) pos += 2;
    resetAll();
  };
  for (let n = 0; n < total; n++) {
    if (restart && n > 0 && n % restart === 0) handleRestart();
    if (single) {
      const c = sc[0], bx = n % c.bw, by = (n / c.bw) | 0;
      decodeBlock(c, (by * c.bwP + bx) * 64);
    } else {
      const mx = n % frame.mcusX, my = (n / frame.mcusX) | 0;
      for (const c of sc) for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) decodeBlock(c, ((my * c.v + v) * c.bwP + mx * c.h + h) * 64);
    }
    if (hitMarker && !restart) { count++; if (count > 8) break; }
  }
  // naar het volgende marker
  bitCnt = 0;
  while (pos < buf.length - 1 && !(buf[pos] === 0xff && buf[pos + 1] !== 0 && !(buf[pos + 1] >= 0xd0 && buf[pos + 1] <= 0xd7) && buf[pos + 1] !== 0xff)) pos++;
  return pos;
}

const COS = (() => { const t = new Float64Array(64); for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) t[x * 8 + u] = (u === 0 ? Math.SQRT1_2 : 1) * Math.cos(((2 * x + 1) * u * Math.PI) / 16) / 2; return t; })();

function idctPlane(c, q) {
  const W = c.bwP * 8, H = c.bhP * 8, out = new Uint8ClampedArray(W * H);
  const tmp = new Float64Array(64), blk = new Float64Array(64);
  for (let by = 0; by < c.bhP; by++) for (let bx = 0; bx < c.bwP; bx++) {
    const off = (by * c.bwP + bx) * 64;
    for (let i = 0; i < 64; i++) blk[i] = c.coef[off + i] * q[i];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let u = 0; u < 8; u++) s += COS[x * 8 + u] * blk[y * 8 + u]; tmp[y * 8 + x] = s; }
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { let s = 0; for (let v = 0; v < 8; v++) s += COS[y * 8 + v] * tmp[v * 8 + x]; out[(by * 8 + y) * W + bx * 8 + x] = s + 128; }
  }
  return { data: out, W };
}

function output(frame, qt, maxWidth) {
  const { width, height, comps, hmax, vmax } = frame;
  const planes = comps.map((c) => ({ ...idctPlane(c, qt[c.tq]), c }));
  const step = maxWidth && width > maxWidth ? Math.floor(width / maxWidth) : 1;
  const ow = Math.floor(width / step), oh = Math.floor(height / step);
  const rgb = new Uint8Array(ow * oh * 3);
  const px = (p, x, y) => p.data[((y * p.c.v / vmax) | 0) * p.W + ((x * p.c.h / hmax) | 0)];
  for (let oy = 0; oy < oh; oy++) for (let ox = 0; ox < ow; ox++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) {
      const x = ox * step + dx, y = oy * step + dy;
      if (planes.length === 1) { const Y = px(planes[0], x, y); r += Y; g += Y; b += Y; }
      else { const Y = px(planes[0], x, y), cb = px(planes[1], x, y) - 128, cr = px(planes[2], x, y) - 128; r += Y + 1.402 * cr; g += Y - 0.344136 * cb - 0.714136 * cr; b += Y + 1.772 * cb; }
    }
    const n = step * step, o = (oy * ow + ox) * 3;
    rgb[o] = Math.max(0, Math.min(255, r / n)); rgb[o + 1] = Math.max(0, Math.min(255, g / n)); rgb[o + 2] = Math.max(0, Math.min(255, b / n));
  }
  return { width: ow, height: oh, rgb };
}

// PNG-schrijver voor de scratchmap (alleen voor het zelf bekijken; niet in git)
import zlib from 'node:zlib';
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
export function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
