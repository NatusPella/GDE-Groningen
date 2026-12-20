// Een kleine, pure lezer voor OpenStreetMap-PBF (geen pakketten, geen netwerk): leest blok voor blok en geeft per object
// de tags, voor knopen ook de plek. Genoeg voor selecties over een provincie-extract (scripts/world/top5000_selectie.mjs);
// geometrie van wegen en relaties levert hij niet (die staat al in de OSM-tegels van de wereldbouw).
// Formaat: https://wiki.openstreetmap.org/wiki/PBF_Format (fileformat.proto, osmformat.proto).
import fs from 'node:fs';
import zlib from 'node:zlib';

// --- protobuf: varint, zigzag, velden ------------------------------------------------------------------------------------
// varints tot 2^53 (OSM-ids en coördinaten passen erin); geen bitoperaties boven 32 bits
function readVarint(buf, st) {
  let res = 0, mul = 1, b;
  do { b = buf[st.p++]; res += (b & 0x7f) * mul; mul *= 128; } while (b & 0x80);
  return res;
}
const zig = (n) => (n % 2 === 0 ? n / 2 : -(n + 1) / 2);
// loopt de velden van een bericht af: cb(veldnummer, draadtype, waarde of [begin, eind] voor lengte-velden)
function fields(buf, start, end, cb) {
  const st = { p: start };
  while (st.p < end) {
    const key = readVarint(buf, st), f = Math.floor(key / 8), wt = key & 7;
    if (wt === 0) cb(f, 0, readVarint(buf, st));
    else if (wt === 2) { const len = readVarint(buf, st); cb(f, 2, st.p, st.p + len); st.p += len; }
    else if (wt === 1) st.p += 8;
    else if (wt === 5) st.p += 4;
    else throw new Error('osmpbf: onbekend draadtype ' + wt);
  }
}
function packed(buf, a, b, signed) {
  const out = [], st = { p: a };
  while (st.p < b) { const v = readVarint(buf, st); out.push(signed ? zig(v) : v); }
  return out;
}
const utf8 = new TextDecoder();

// --- blokken ----------------------------------------------------------------------------------------------------------------
function* blobs(file) {
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(4);
  let pos = 0;
  try {
    for (;;) {
      if (fs.readSync(fd, head, 0, 4, pos) < 4) return;
      const hl = head.readUInt32BE(0); pos += 4;
      const hb = Buffer.alloc(hl); fs.readSync(fd, hb, 0, hl, pos); pos += hl;
      let type = '', size = 0;
      fields(hb, 0, hl, (f, wt, a, b) => { if (f === 1) type = utf8.decode(hb.subarray(a, b)); else if (f === 3) size = a; });
      const bb = Buffer.alloc(size); fs.readSync(fd, bb, 0, size, pos); pos += size;
      let raw = null, zdata = null;
      fields(bb, 0, size, (f, wt, a, b) => { if (f === 1) raw = bb.subarray(a, b); else if (f === 3) zdata = bb.subarray(a, b); });
      if (type !== 'OSMData') continue;
      yield raw || zlib.inflateSync(zdata);
    }
  } finally { fs.closeSync(fd); }
}

// Loopt alle objecten af. onNode(id, lat, lon, tags), onWay(id, tags), onRelation(id, tags): tags is een gewoon object.
// want(type) kan een soort overslaan ('node', 'way', 'relation'); een knoop zonder tags komt nooit langs.
export function readPbf(file, { onNode = null, onWay = null, onRelation = null } = {}) {
  for (const buf of blobs(file)) {
    const strings = [];
    const groups = [];
    let gran = 100, latOff = 0, lonOff = 0;
    fields(buf, 0, buf.length, (f, wt, a, b) => {
      if (f === 1) fields(buf, a, b, (g, w2, s, e) => { if (g === 1) strings.push(utf8.decode(buf.subarray(s, e))); });
      else if (f === 2) groups.push([a, b]);
      else if (f === 17) gran = a;
      else if (f === 19) latOff = zig(a);
      else if (f === 20) lonOff = zig(a);
    });
    const tagsOf = (keys, vals) => { const t = {}; for (let i = 0; i < keys.length; i++) t[strings[keys[i]]] = strings[vals[i]]; return t; };
    for (const [ga, gb] of groups) {
      fields(buf, ga, gb, (f, wt, a, b) => {
        if (f === 2 && onNode) { // DenseNodes
          let ids = [], lats = [], lons = [], kv = [];
          fields(buf, a, b, (g, w2, s, e) => {
            if (g === 1) ids = packed(buf, s, e, true);
            else if (g === 8) lats = packed(buf, s, e, true);
            else if (g === 9) lons = packed(buf, s, e, true);
            else if (g === 10) kv = packed(buf, s, e, false);
          });
          let id = 0, lat = 0, lon = 0, k = 0;
          for (let i = 0; i < ids.length; i++) {
            id += ids[i]; lat += lats[i]; lon += lons[i];
            if (k >= kv.length || kv[k] === 0) { k++; continue; }
            const t = {};
            while (k < kv.length && kv[k] !== 0) { t[strings[kv[k]]] = strings[kv[k + 1]]; k += 2; }
            k++;
            onNode(id, (latOff + gran * lat) * 1e-9, (lonOff + gran * lon) * 1e-9, t);
          }
        } else if (f === 1 && onNode) { // losse Node
          let id = 0, lat = 0, lon = 0, keys = [], vals = [];
          fields(buf, a, b, (g, w2, s, e) => {
            if (g === 1) id = zig(s); else if (g === 8) lat = zig(s); else if (g === 9) lon = zig(s);
            else if (g === 2) keys = packed(buf, s, e, false); else if (g === 3) vals = packed(buf, s, e, false);
          });
          if (keys.length) onNode(id, (latOff + gran * lat) * 1e-9, (lonOff + gran * lon) * 1e-9, tagsOf(keys, vals));
        } else if ((f === 3 && onWay) || (f === 4 && onRelation)) {
          let id = 0, keys = [], vals = [];
          fields(buf, a, b, (g, w2, s, e) => {
            if (g === 1) id = s; else if (g === 2) keys = packed(buf, s, e, false); else if (g === 3) vals = packed(buf, s, e, false);
          });
          if (keys.length) (f === 3 ? onWay : onRelation)(id, tagsOf(keys, vals));
        }
      });
    }
  }
}
