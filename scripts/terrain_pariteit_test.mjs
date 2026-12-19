// Eén manier van terrein (#269, docs/TERREIN-STANDAARD.md): het reliëf is data van de wereld, geen modus.
//   node scripts/terrain_pariteit_test.mjs
// - een wereld zonder het reliëf van de wereldbouw (oudere tegels, ook met ruwe rasters, of een bouw zonder AHN) is vlak: de profielen
//   (z, st, ly, pnet) en de hoogtevragen (groundHeightAt, surfaceAt) zijn gelijk aan die van dezelfde wereld zonder rasters;
// - oude HEIGHTS-rijen met een tweede profiel (zt, stt, zf, van vóór 19-12) worden genegeerd: de wegen houden hun vlakke profiel;
// - een wereld met het reliëf (META reliefMask) leest het altijd, met dezelfde vlakke profielen.
import './node3d.mjs';

const G = await import('../game/js/gdt.js');
const T = await import('../game/js/terrainraster.js');
const { TileWorld } = await import('../game/js/tileworld.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const road = (gid, y, extra = {}) => ({ gid, pts: [[10, y], [30, y], [60, y]], cat: 'normal', type: 'residential', width: 6, lanes: 2, ...extra });
const rows = () => [road(0, 10), road(1, 20, { bridge: true }), road(2, 30), road(3, 40)];
const ras = (relief) => ({ type: G.SECTION.RASTER, raster: T.encodeTerrainRaster({ x0: 0, y0: 0, cell: 10, w: 10, h: 6, values: Array.from({ length: 60 }, (_, k) => (relief ? 5 * Math.sin(k) ** 2 : 0)) }) });
const flatRows = [{ gid: 1, z: [0, 3, 0], st: [1, 1], ly: [1, 1], pnet: 0 }, { gid: 3, z: [0, -2, 0], st: [3, 3], ly: [0, 0], pnet: 1 }];
// rows of an older build with the second profile next to the flat one
const oldRows = [
  { gid: 1, z: [0, 3, 0], st: [1, 1], ly: [1, 1], pnet: 0, zt: [0, 0.6, 0], stt: [0, 0] },
  { gid: 2, zt: [-1, -3, -1], stt: [3, 3], ly: [0, 0], pnet: -1 },
  { gid: 3, z: [0, -2, 0], st: [3, 3], ly: [0, 0], pnet: 1, zf: 1 },
];
const mkWorld = (heights, raster, meta = {}) => {
  const tiles = [{ i: 0, j: 0, sections: [{ type: G.SECTION.ROADS, rows: rows() }, { type: G.SECTION.HEIGHTS, rows: structuredClone(heights) }, ...(raster ? [raster] : [])] }];
  const global = { sections: [{ type: G.SECTION.META, json: { counts: { roads: 4 }, meta: { bounds: [-50, -50, 100, 100] }, ...meta } }] };
  return TileWorld.fromTiles(global, tiles);
};

const base = mkWorld(flatRows, null);
const old = mkWorld(oldRows, ras(true));
ok(old.terrain && old.terrain.size === 1 && old.terrainOn !== true, 'an older world with raw rasters (no reliefMask) is flat');
for (const gid of [1, 3]) {
  const a = base.roads[gid], b = old.roads[gid];
  ok(JSON.stringify([a.z, a.st, a.ly, a.pnet]) === JSON.stringify([b.z, b.st, b.ly, b.pnet]), `road ${gid}: the flat profile, the old second profile ignored`);
}
ok(old.roads[2].z === undefined, 'a road with only an old second profile stays flat');
let same = 0, total = 0;
for (let x = 5; x < 70; x += 5) for (let y = 5; y < 50; y += 5) {
  for (const z of [0, 3, -2]) { total++; if (old.groundHeightAt(x, y, z) === base.groundHeightAt(x, y, z)) same++; }
  total++;
  const sa = { z: 0, ribbon: null, kind: 'ground' }, sb = { z: 0, ribbon: null, kind: 'ground' };
  if (old.surfaceAt(x, y, sa).z === base.surfaceAt(x, y, sb).z) same++;
}
ok(same === total, 'groundHeightAt and surfaceAt of an older world equal those of the world without rasters', `${same}/${total}`);
// a world with the relief of the build: always read, with the same flat profiles
const withRelief = mkWorld(oldRows, ras(true), { reliefMask: 1 });
ok(withRelief.terrainOn === true, 'a world marked with the relief reads it, without a switch');
ok(JSON.stringify(withRelief.roads[1].z) === JSON.stringify(flatRows[0].z) && withRelief.roads[2].z === undefined, 'and keeps the flat profiles');
{ const t = withRelief.terrainAt(35, 25), g = withRelief.groundHeightAt(35, 25, t); ok(t > 1 && Math.abs(g - t) < 1e-6, 'and the ground follows the relief', `relief ${t}, ground ${g}`); }
// a build without AHN: no raster, flat, no error
const noAhn = mkWorld(flatRows, null, {});
ok(noAhn.terrainOn !== true && noAhn.groundHeightAt(35, 30, 0) === 0, 'a build without AHN data is flat');

console.log(`${n - fails}/${n} terrain parity checks passed`);
process.exit(fails ? 1 : 0);
