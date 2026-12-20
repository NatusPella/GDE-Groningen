// Erfgoed-hero's (afgeleid van landmarks_hero_render.mjs): een softwarematige voorbeeldweergave (z-buffer, vlakke belichting, hoekkleuren) naar PNG, voor beeldcontrole zonder spel of GPU.
//   node scripts/hero_erfgoed_render.mjs <entry-id> [niveau=0] [azimut=35] [hoogte=18] [uitvoer.png] [breedte=900]
// Het is geen vervanging van het echte beeld in Electron (geen textuur, geen schaduw, geen mist); het laat de vorm en de verhoudingen zien.
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const I = await import('../game/js/landmarks/heroerfgoed_index.js');
const L = await import('./lib/herotest_lib.mjs');

const [, , id, lodArg = '0', azArg = '35', elArg = '18', outArg, wArg = '900'] = process.argv;
if (!id) { console.log('gebruik: node scripts/hero_erfgoed_render.mjs <entry-id> [niveau] [azimut] [hoogte] [uit.png] [breedte]'); process.exit(1); }
const fp = I.ERFGOED_FOOTPRINTS.find((f) => f.entry === id);
const entry = I.ERFGOED_ENTRIES.find((e) => e.id === id);
if (!fp || !entry) { console.log('onbekend model', id); process.exit(1); }
const m = L.buildModel(entry, fp, Number(lodArg));
const W = Number(wArg), H = Math.round(W * 0.7);
const az = (Number(azArg) * Math.PI) / 180, el = (Number(elArg) * Math.PI) / 180;
const b = m.bbox;
const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
const R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2;
// orthografische camera die om het midden draait
const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
const proj = (x, y, z) => {
  const X = x - cx, Y = y - cy, Z = z - cz;
  const rx = X * ca + Z * sa, rz = -X * sa + Z * ca;      // om y
  const ry = Y * ce - rz * se, rz2 = Y * se + rz * ce;     // kantel
  return [rx, ry, rz2];
};
const scale = (Math.min(W, H) * 0.46) / R;
const zbuf = new Float32Array(W * H).fill(-Infinity);
const img = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) { const t = i / W / H; img[i * 3] = Math.round(150 + 60 * (1 - t)); img[i * 3 + 1] = Math.round(190 + 40 * (1 - t)); img[i * 3 + 2] = 235; }
const light = [0.5, 0.8, 0.35]; const ll = Math.hypot(...light); light[0] /= ll; light[1] /= ll; light[2] /= ll;
const toS = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
// de grond
for (let y = Math.floor(H * 0.0); y < H; y++) for (let x = 0; x < W; x++) { /* lucht */ }
for (const g of m.B.groups) {
  for (let i = 0, t = 0; i < g.p.length; i += 9, t++) {
    const P = [0, 1, 2].map((k) => proj(g.p[i + k * 3], g.p[i + k * 3 + 1], g.p[i + k * 3 + 2]));
    const U = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], V = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
    const N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const nl = Math.hypot(...N) || 1;
    // wereldnormaal voor de belichting
    const wu = [0, 1, 2].map((k) => g.p[i + 3 + k] - g.p[i + k]), wv = [0, 1, 2].map((k) => g.p[i + 6 + k] - g.p[i + k]);
    let wn = [wu[1] * wv[2] - wu[2] * wv[1], wu[2] * wv[0] - wu[0] * wv[2], wu[0] * wv[1] - wu[1] * wv[0]];
    const wl = Math.hypot(...wn) || 1; wn = wn.map((v) => v / wl);
    const lam = Math.max(0, wn[0] * light[0] + wn[1] * light[1] + wn[2] * light[2]);
    const sh = 0.45 + 0.75 * lam;
    const c = [g.c[i], g.c[i + 1], g.c[i + 2]].map((v) => Math.min(1, v * sh));
    const rgb = [toS(c[0]), toS(c[1]), toS(c[2])];
    const S = P.map((p) => [W / 2 + p[0] * scale, H * 0.52 - p[1] * scale, p[2]]);
    const minx = Math.max(0, Math.floor(Math.min(S[0][0], S[1][0], S[2][0]))), maxx = Math.min(W - 1, Math.ceil(Math.max(S[0][0], S[1][0], S[2][0])));
    const miny = Math.max(0, Math.floor(Math.min(S[0][1], S[1][1], S[2][1]))), maxy = Math.min(H - 1, Math.ceil(Math.max(S[0][1], S[1][1], S[2][1])));
    const d = (S[1][1] - S[2][1]) * (S[0][0] - S[2][0]) + (S[2][0] - S[1][0]) * (S[0][1] - S[2][1]);
    if (Math.abs(d) < 1e-9) continue;
    void nl;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const l1 = ((S[1][1] - S[2][1]) * (x + 0.5 - S[2][0]) + (S[2][0] - S[1][0]) * (y + 0.5 - S[2][1])) / d;
      const l2 = ((S[2][1] - S[0][1]) * (x + 0.5 - S[2][0]) + (S[0][0] - S[2][0]) * (y + 0.5 - S[2][1])) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -0.001 || l2 < -0.001 || l3 < -0.001) continue;
      const z = l1 * S[0][2] + l2 * S[1][2] + l3 * S[2][2];
      const k = y * W + x;
      if (z > zbuf[k]) { zbuf[k] = z; img[k * 3] = rgb[0]; img[k * 3 + 1] = rgb[1]; img[k * 3 + 2] = rgb[2]; }
    }
  }
}
// PNG
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (buf) => { let c = -1; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
const out = outArg || `${process.env.TEMP || '.'}/hero_${id}_L${lodArg}_${azArg}.png`;
fs.writeFileSync(out, png);
console.log(out, m.tris, 'driehoeken');
