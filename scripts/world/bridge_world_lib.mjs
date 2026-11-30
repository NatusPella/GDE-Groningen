// Reads the road rows with their baked z profile (HEIGHTS section) straight from the tile packs of a built world,
// for the bridge audits (bridge_grade_audit.mjs, bridge_fixes_test.mjs). No game, no THREE: only gdt.js and zlib.
//   const { roads } = await loadBridgeRoads(worldDir, { all: true })        every tile
//   const { roads } = await loadBridgeRoads(worldDir, { around: [x, y], radius })   the tiles round a point
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export async function loadBridgeRoads(world, { all = false, around = null, radius = 300, onlyBridges = false } = {}) {
  const G = await import('../../game/js/gdt.js');
  const index = JSON.parse(fs.readFileSync(path.join(world, 'index.json'), 'utf8'));
  let keys;
  if (all) keys = Object.keys(index.tiles);
  else {
    const set = new Set();
    for (let dx = -radius; dx <= radius; dx += 100) for (let dy = -radius; dy <= radius; dy += 100) {
      const [i, j] = G.tileIndexOf(around[0] + dx, around[1] + dy);
      if (index.tiles[G.tileKey(i, j)]) set.add(G.tileKey(i, j));
    }
    keys = [...set];
  }
  const fds = new Map();
  const seen = new Map();
  for (const k of keys) {
    const t = index.tiles[k];
    const f = index.packs[t.pack].file;
    if (!fds.has(f)) fds.set(f, fs.openSync(path.join(world, f), 'r'));
    const buf = Buffer.alloc(t.len);
    fs.readSync(fds.get(f), buf, 0, t.len, t.off);
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
    const sec = (ty) => (blob.sections.find((s) => s.type === ty) || { rows: [] }).rows;
    const heights = new Map();
    for (const h of sec(G.SECTION.HEIGHTS)) heights.set(h.gid, h);
    for (const r of sec(G.SECTION.ROADS)) {
      if (!r.pts || r.pts.length < 2 || r.gid === undefined) continue;
      if (onlyBridges && !r.bridge) continue;
      const h = heights.get(r.gid);
      const prev = seen.get(r.gid);
      if (prev) { if (!prev.z && h && h.z) { prev.z = h.z; prev.st = h.st; prev.ly = h.ly; prev.pnet = h.pnet; } continue; }
      seen.set(r.gid, { ...r, z: h ? h.z : undefined, st: h ? h.st : undefined, ly: h ? h.ly : undefined, pnet: h ? h.pnet : undefined });
    }
  }
  for (const fd of fds.values()) fs.closeSync(fd);
  return { roads: [...seen.values()], index, G };
}
