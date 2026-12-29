// Reference output of the JavaScript world builder, for the harness of Gde.WorldBuilder (see docs/GODOT-WERELDBOUW-CSHARP.md).
//   node reference.mjs math <out.txt>
//   node reference.mjs terrain <out.txt> <pack.json.gz>      (GDE_DATA_ROOT: the repository with data/world/ahn)
//   node reference.mjs features <out.jsonl> <province.json.gz> <pack.json.gz> [--plain | --real]   (--real: the loaders: data/world of this repository, the BRP of GDE_DATA_ROOT)
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { loadProvinceBag, bagMatcher, monumentMatcher, dakkleurMatcher } from '../../../../scripts/world/bag3d.mjs';
import { readBrp, decodeBrp, brpIndex, cropOfParcel } from '../../../../scripts/world/brp_gewas.mjs';
import * as WB from '../../../../game/js/worldbuilder.js';
import { refineByNeighbours } from '../../../../game/js/buildingtype.js';
import { wgsToWorld, worldToWgs } from '../../../../game/js/rdnew.js';

import * as G from '../../../../game/js/gdt.js';
import { loadTerrainRasters } from '../../../../scripts/world/terrain.mjs';
import { reliefRasters } from '../../../../scripts/world/relief.mjs';
import { maskReliefRasters, maskSegments } from '../../../../scripts/world/reliefmask.mjs';

const ROOT_DATA = process.env.GDE_DATA_ROOT;
const [mode, out, ...rest] = process.argv.slice(2);

// xorshift, so both sides could make the same inputs; here only the reference needs them
let s = 0x2545f491;
const rnd = () => {
  s ^= s << 13;
  s >>>= 0;
  s ^= s >>> 17;
  s ^= s << 5;
  s >>>= 0;
  return s / 4294967296;
};
const hex = (v) => {
  const b = Buffer.alloc(8);
  b.writeDoubleBE(v);
  return b.toString('hex');
};

if (mode === 'math') {
  const lines = [];
  for (let n = 0; n < 200000; n++) {
    const scale = [1, 10, 1000, 1e5, 2e7][n % 5];
    const a = (rnd() - 0.5) * scale,
      b = (rnd() - 0.5) * scale;
    const lat = 52.5 + rnd(),
      lon = 6 + rnd() * 1.5;
    const [x, y] = wgsToWorld(lat, lon),
      [la, lo] = worldToWgs(x, y);
    lines.push(
      [a, b, Math.sin(a), Math.cos(a), Math.atan2(a, b), Math.hypot(a, b), lat, lon, x, y, la, lo].map(hex).join(' ') +
        ' ' +
        JSON.stringify([a, b * 1e-9, a * 1e18, b / 3]),
    );
  }
  fs.writeFileSync(out, lines.join('\n') + '\n');
} else if (mode === 'features') {
  const [provinceFile, packFile] = rest;
  const plain = rest.includes('--plain');
  const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
  const urban = read(provinceFile).urban;
  const cell = (urban && urban.cell) || 120;
  const grid = new Map();
  for (const [i, j, c] of (urban && urban.cells) || []) grid.set(i * 100003 + j, c);
  const urbanAt = (x, y) => {
    let n = 0;
    const cx = Math.floor(x / cell),
      cy = Math.floor(y / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += grid.get((cx + i) * 100003 + cy + j) || 0;
    return Math.min(1, n / 45);
  };
  // made-up BAG records, monuments and roof colours from the footprint itself, to walk every branch of the rules
  const key = (P) => Math.floor(Math.abs(P[0][0] * 7 + P[0][1] * 13));
  const bag3d = (P) => {
    const k = key(P);
    if (k % 5 === 0) return undefined;
    const rec = {
      a: (k % 3000) + 5,
      year: 1800 + (k % 220),
      ug: [1, 1, 1, 3, 5, 1024, 8, 16, 2, 64, 0][k % 11],
      vo: k % 11,
      lv: k % 7,
      rd: (k % 360) / 57.3,
    };
    if (k % 7 !== 1) {
      rec.hg = 1;
      rec.hmax = 3 + (k % 300) / 10;
      rec.h50 = 2 + (k % 180) / 10;
      const roof = ['slanted', 'horizontal', 'multiple horizontal'][k % 4];
      if (roof) rec.roof = roof;
    }
    if (k % 13 === 0) {
      rec.rs = k % 5;
      rec.eave = (k % 100) / 10;
    }
    return rec;
  };
  const ctx = { urbanAt, village: (x, y) => urbanAt(x, y) >= 0.5, signs: true };
  if (rest.includes('--real')) {
    const brp = brpIndex(decodeBrp(readBrp(path.join(ROOT_DATA, 'data/cache/brp/brp_gewassen.json.gz'))));
    Object.assign(ctx, {
      bag3d: bagMatcher(loadProvinceBag()),
      monument: monumentMatcher(),
      dakkleur: dakkleurMatcher(),
      grassland: (P) => {
        const c = cropOfParcel(brp, P);
        return !!c && c.look === 'gras';
      },
    });
  } else if (!plain)
    Object.assign(ctx, {
      bag3d,
      monument: (P) => (key(P) % 97 === 0 ? key(P) : 0),
      dakkleur: (P) => key(P) % 5,
      grassland: (P) => key(P) % 2 === 0,
    });
  const feats = [];
  for (const el of read(packFile).elements) for (const f of WB.fromOsm(el, ctx)) feats.push([el.type, el.id, f]);
  const rows = (kind) => feats.filter((q) => q[2].kind === kind).map((q) => q[2].row);
  refineByNeighbours(rows('buildings'));
  const duals = WB.applyDuals(rows('roads'));
  const bitten = WB.clearJunctionWater(rows('roads'), rows('water'));
  const lines = [JSON.stringify(['stats', feats.length, duals, bitten])];
  for (const [type, id, f] of feats) {
    const row = f.kind === 'trees' ? [f.row[0], f.row[1], f.row.rowSeed ?? null, f.row.tags ?? null] : f.row;
    lines.push(JSON.stringify([type, id, f.kind, row]));
  }
  fs.writeFileSync(out, lines.join('\n') + '\n');
  console.log(`${feats.length} features, ${duals} dual carriageways, ${bitten} water rows bitten`);
} else if (mode === 'terrain') {
  // relief of the whole province and the mask of one pack over it: a hash per raster
  const [packFile] = rest;
  const hashOf = (R) => G.hash64(R.data);
  const nap = loadTerrainRasters(ROOT_DATA);
  const relief = reliefRasters(nap).rasters;
  const feats = [];
  for (const el of JSON.parse(zlib.gunzipSync(fs.readFileSync(packFile)).toString('utf8')).elements)
    feats.push(...WB.fromOsm(el, { signs: true }));
  const rows = (kind) => feats.filter((f) => f.kind === kind).map((f) => f.row);
  const roads = rows('roads'),
    rails = rows('rails'),
    water = rows('water');
  roads.forEach((r, n) => {
    if (n % 10 === 0) r.z = r.pts.map((p, i) => (i % 3 === 0 ? 0 : 1.5));
  });
  const perrons = rails.filter((r, n) => n % 50 === 0).map((r) => ({ p: r.pts.map(([x, y]) => [x + 6, y, 3]) }));
  const levelCrossings = roads.filter((r, n) => n % 40 === 0).map((r) => ({ x: r.pts[0][0], y: r.pts[0][1] }));
  const own = new Map();
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const k = G.tileKey(i, j);
      if (relief.has(k)) own.set(k, relief.get(k));
    }
  const masked = maskReliefRasters(
    own,
    maskSegments({ roads, rails, water, perrons, levelCrossings }),
    null,
    new Set(relief.keys()),
  );
  const lines = [];
  for (const [k, R] of nap) lines.push(`nap ${k} ${hashOf(R)}`);
  for (const [k, R] of relief) lines.push(`relief ${k} ${hashOf(R)}`);
  for (const [k, R] of masked) lines.push(`mask ${k} ${hashOf(R)}`);
  fs.writeFileSync(out, lines.join('\n') + '\n');
  console.log(`${nap.size} rasters, ${masked.size} masked`);
} else throw new Error('mode: math | features | terrain');
