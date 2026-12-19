// Leest de `geometry` van een Mapillary-detectie: een base64-gecodeerde vector tile (protobuf, MVT) met polygonen. Geen afhankelijkheden.
//   decodeDetectionGeometry(base64) -> [{ rings: [[[x, y], ...], ...] }]  met x, y genormaliseerd naar 0..1 (extent 4096 gedeeld)
// Tegelcoordinaten: y wijst naar beneden, zoals in de afbeelding. Een feature kan meer ringen hebben (gaten); wie vult gebruikt even-odd.
function reader(buf) {
  let p = 0;
  const varint = () => { let r = 0, s = 0, b; do { b = buf[p++]; r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80 && p < buf.length + 1); return r; };
  return { get pos() { return p; }, set pos(v) { p = v; }, varint, eof: () => p >= buf.length, bytes: (n) => { const b = buf.subarray(p, p + n); p += n; return b; } };
}
const zig = (n) => (n >>> 1) ^ -(n & 1);

function decodeGeometry(cmds, extent) {
  const rings = [];
  let x = 0, y = 0, ring = null;
  for (let i = 0; i < cmds.length;) {
    const c = cmds[i++], id = c & 7, count = c >>> 3;
    if (id === 1 || id === 2) {
      for (let k = 0; k < count; k++) {
        x += zig(cmds[i++]); y += zig(cmds[i++]);
        if (id === 1) { if (ring && ring.length > 2) rings.push(ring); ring = []; }
        if (ring) ring.push([x / extent, y / extent]);
      }
    } else if (id === 7) { if (ring && ring.length > 2) rings.push(ring); ring = null; }
  }
  if (ring && ring.length > 2) rings.push(ring);
  return rings;
}
function readFeature(buf, extent) {
  const r = reader(buf);
  let type = 0, cmds = [];
  while (!r.eof()) {
    const tag = r.varint(), f = tag >>> 3, w = tag & 7;
    if (w === 0) { const v = r.varint(); if (f === 3) type = v; }
    else if (w === 2) { const n = r.varint(), b = r.bytes(n); if (f === 4) { const rr = reader(b); while (!rr.eof()) cmds.push(rr.varint()); } }
    else if (w === 1) r.pos += 8; else if (w === 5) r.pos += 4;
  }
  return type === 3 ? { rings: decodeGeometry(cmds, extent) } : null;
}
export function decodeTile(buf) {
  const out = [], r = reader(buf);
  while (!r.eof()) {
    const tag = r.varint(), f = tag >>> 3, w = tag & 7;
    if (w === 2) {
      const n = r.varint(), b = r.bytes(n);
      if (f === 3) {
        const lr = reader(b), feats = []; let extent = 4096;
        while (!lr.eof()) {
          const t2 = lr.varint(), f2 = t2 >>> 3, w2 = t2 & 7;
          if (w2 === 2) { const n2 = lr.varint(), b2 = lr.bytes(n2); if (f2 === 2) feats.push(b2); }
          else if (w2 === 0) { const v = lr.varint(); if (f2 === 5) extent = v; }
          else if (w2 === 1) lr.pos += 8; else if (w2 === 5) lr.pos += 4;
        }
        for (const fb of feats) { const ft = readFeature(fb, extent); if (ft && ft.rings.length) out.push(ft); }
      }
    } else if (w === 0) r.varint(); else if (w === 1) r.pos += 8; else if (w === 5) r.pos += 4;
  }
  return out;
}
export const decodeDetectionGeometry = (b64) => decodeTile(Buffer.from(b64, 'base64'));

// --- alleen voor de tests: een minimale encoder (een laag, een polygoonfeature) ---
export function encodePolygonTile(rings, extent = 4096) {
  const vi = (n) => { const o = []; while (n > 127) { o.push((n & 127) | 128); n = Math.floor(n / 128); } o.push(n); return o; };
  const cmds = []; let cx = 0, cy = 0;
  for (const ring of rings) {
    const pts = ring.map(([x, y]) => [Math.round(x * extent), Math.round(y * extent)]);
    const zz = (d) => (d << 1) ^ (d >> 31);
    cmds.push((1 << 3) | 1, zz(pts[0][0] - cx), zz(pts[0][1] - cy)); cx = pts[0][0]; cy = pts[0][1];
    cmds.push(((pts.length - 1) << 3) | 2);
    for (let i = 1; i < pts.length; i++) { cmds.push(zz(pts[i][0] - cx), zz(pts[i][1] - cy)); cx = pts[i][0]; cy = pts[i][1]; }
    cmds.push((1 << 3) | 7);
  }
  const geom = cmds.flatMap(vi);
  const feat = [0x18, 3, 0x22, ...vi(geom.length), ...geom];
  const layer = [0x0a, 3, 0x6d, 0x70, 0x79, 0x12, ...vi(feat.length), ...feat, 0x28, ...vi(extent)];
  return Buffer.from([0x1a, ...vi(layer.length), ...layer]);
}
