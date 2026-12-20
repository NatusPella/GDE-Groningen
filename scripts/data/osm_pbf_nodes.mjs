// Minimale lezer voor OSM-pbf (alleen-lezen, geen afhankelijkheid): geeft de knopen met een van de gevraagde tags, in wereldmeters.
//   node scripts/data/osm_pbf_nodes.mjs <bestand.osm.pbf> <tag1,tag2> <uit.json> [lat0,lon0,lat1,lon1]
// Voor scripts/data/hero_stad2_sites.mjs: de ingangen (entrance=*) van gebouwen. Leest de blokken (zlib), de DenseNodes en gewone knopen.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { wgsToWorld } from '../../game/js/rdnew.js';

function reader(buf) {
  let p = 0;
  const varint = () => { let r = 0n, s = 0n; for (;;) { const b = buf[p++]; r |= BigInt(b & 127) << s; if (b < 128) break; s += 7n; } return r; };
  const num = () => Number(varint());
  return {
    get pos() { return p; }, set pos(v) { p = v; }, eof: () => p >= buf.length,
    varint, num, snum: () => { const v = varint(); return Number(BigInt.asIntN(64, v)); },
    zig: () => { const v = varint(); return Number((v >> 1n) ^ -(v & 1n)); },
    bytes: () => { const n = num(); const s = buf.subarray(p, p + n); p += n; return s; },
    skip: (wt) => { if (wt === 0) varint(); else if (wt === 1) p += 8; else if (wt === 2) { const n = num(); p += n; } else if (wt === 5) p += 4; },
  };
}
const packed = (b, fn) => { const r = reader(b); const o = []; while (!r.eof()) o.push(fn(r)); return o; };

export function* blobs(buf) {
  let p = 0;
  while (p < buf.length) {
    const hl = buf.readUInt32BE(p); p += 4;
    const h = reader(buf.subarray(p, p + hl)); p += hl;
    let type = '', size = 0;
    while (!h.eof()) { const k = h.num(), f = k >> 3, wt = k & 7; if (f === 1) type = h.bytes().toString(); else if (f === 3) size = h.num(); else h.skip(wt); }
    const body = buf.subarray(p, p + size); p += size;
    const b = reader(body); let raw = null, z = null;
    while (!b.eof()) { const k = b.num(), f = k >> 3, wt = k & 7; if (f === 1) raw = b.bytes(); else if (f === 3) z = b.bytes(); else b.skip(wt); }
    yield { type, data: raw || zlib.inflateSync(z) };
  }
}

export function nodesOfBlock(data, want, box) {
  const r = reader(data); const st = []; let gran = 100, latOff = 0, lonOff = 0; const groups = [];
  while (!r.eof()) {
    const k = r.num(), f = k >> 3, wt = k & 7;
    if (f === 1) { const s = reader(r.bytes()); while (!s.eof()) { const kk = s.num(); if ((kk >> 3) === 1) st.push(s.bytes().toString('utf8')); else s.skip(kk & 7); } }
    else if (f === 2) groups.push(r.bytes());
    else if (f === 17) gran = r.num(); else if (f === 19) latOff = r.snum(); else if (f === 20) lonOff = r.snum();
    else r.skip(wt);
  }
  const out = [];
  const keep = (lat, lon, tags) => { if (box && (lat < box[0] || lat > box[2] || lon < box[1] || lon > box[3])) return; const t = {}; let any = false; for (const [a, b] of tags) { t[a] = b; if (want.has(a)) any = true; } if (any) { const [x, y] = wgsToWorld(lat, lon); out.push({ x: +x.toFixed(2), y: +y.toFixed(2), tags: t }); } };
  for (const g of groups) {
    const gr = reader(g);
    while (!gr.eof()) {
      const k = gr.num(), f = k >> 3, wt = k & 7;
      if (f === 2) { // DenseNodes
        const d = reader(gr.bytes()); let lats = [], lons = [], kv = [];
        while (!d.eof()) { const kk = d.num(), ff = kk >> 3; if (ff === 8) lats = packed(d.bytes(), (q) => q.zig()); else if (ff === 9) lons = packed(d.bytes(), (q) => q.zig()); else if (ff === 10) kv = packed(d.bytes(), (q) => q.num()); else d.skip(kk & 7); }
        let la = 0, lo = 0, j = 0;
        for (let i = 0; i < lats.length; i++) {
          la += lats[i]; lo += lons[i];
          const tags = [];
          while (j < kv.length && kv[j] !== 0) { tags.push([st[kv[j]], st[kv[j + 1]]]); j += 2; }
          j++;
          if (tags.length) keep((latOff + gran * la) * 1e-9, (lonOff + gran * lo) * 1e-9, tags);
        }
      } else gr.skip(wt);
    }
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('osm_pbf_nodes.mjs')) {
  const [, , file, tags, outFile, bb] = process.argv;
  const want = new Set(tags.split(','));
  const box = bb ? bb.split(',').map(Number) : null;
  const all = [];
  for (const b of blobs(fs.readFileSync(file))) if (b.type === 'OSMData') all.push(...nodesOfBlock(b.data, want, box));
  fs.writeFileSync(outFile, JSON.stringify(all));
  console.log(all.length, 'knopen met', tags);
}
