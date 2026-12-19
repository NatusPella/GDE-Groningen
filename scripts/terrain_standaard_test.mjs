// Eén reliëf voor alle spelers (#269, docs/TERREIN-STANDAARD.md):
//   node scripts/terrain_standaard_test.mjs
// - geen schakelaar: geen vlag ?terrain, geen perfoff-naam, geen instelling Terreinreliëf (een oude waarde valt weg bij het laden);
// - tileworld.js worldHasRelief: het reliëf is data van de wereld (META reliefMask), een oudere wereld of een bouw zonder AHN is vlak;
// - het masker (scripts/world/reliefmask.mjs): vlak onder en rond een kunstwerk en langs het water, vol reliëf ervan weg, deterministisch;
// - een tegelwereld met het standaardreliëf: aan, de wegen houden hun vlakke profiel, de grond volgt het reliëf, geen NaN;
//   zonder AHN-data (geen RASTER-sectie) blijft alles vlak;
// - saves: een save heeft geen hoogtes.
import './node3d.mjs';
import fs from 'node:fs';

const DF = await import('../game/js/devflags.js');
const TW = await import('../game/js/tileworld.js');
const T = await import('../game/js/terrainraster.js');
const G = await import('../game/js/gdt.js');
const RM = await import('./world/reliefmask.mjs');
const S = await import('../game/js/settings.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const q = (s) => new URLSearchParams(s);

// ------------------------------------------------------------------ no switch
ok(!('terrain' in DF.FLAGS) && DF.terrainFlag === undefined && DF.terrainChoice === undefined, 'there is no ?terrain flag: one way of terrain for every player');
ok(!(DF.FLAG_DOCS && 'terrain' in DF.FLAG_DOCS), 'and no ?terrain in the list of flags');
ok(!('terrainRelief' in S.getSettings()), 'there is no setting Terreinreliëf');
{
  const src = fs.readFileSync(new URL('../game/js/settings.js', import.meta.url), 'utf8');
  ok(/for \(const k of Object\.keys\(DEFAULTS\)\)/.test(src), 'an old stored terrainRelief is ignored when the settings load (only known keys are read) and so left out when they are saved');
  const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
  ok(!/terrainRelief|Terreinreliëf/.test(pm), 'the settings menu has no relief row');
}
ok(TW.worldHasRelief({ reliefMask: 1 }) === true && TW.worldHasRelief({}) === false && TW.worldHasRelief(null) === false, 'the relief is a property of the world data');

// ------------------------------------------------------------------ the mask
// a raster of 40 x 40 cells of 10 m with 3 m of relief everywhere, a bridge along y = 300 and a pond in the corner
const cell = 10, w = 40, h = 40;
const raster = () => T.encodeTerrainRaster({ x0: 0, y0: 0, cell, w, h, values: new Array(w * h).fill(3) });
const bridge = { pts: [[0, 300], [150, 300]], z: [0.5, 0.5], bridge: true, width: 8 };
const street = { pts: [[0, 30], [200, 30]], z: [0, 0], width: 6 };
const pond = { pts: [[350, 350], [400, 350], [400, 400], [350, 400], [350, 350]] };
const segs = RM.maskSegments({ roads: [bridge, street], water: [pond] });
ok(segs.length === 1 + 1 + 1 + 4 && segs.filter((q) => q.keep).length === 1, 'a bridge, the water and its edges are pieces; a street without a profile keeps the relief under it', segs.length);
const st = {};
const masked = RM.maskReliefRasters(new Map([['k', raster()]]), segs, st);
const F = new T.TerrainField();
F.add('k', masked.get('k'));
ok(F.at(100, 300) === 0 && F.at(100, 312) === 0, 'flat on and next to the bridge', `${F.at(100, 300)} ${F.at(100, 312)}`);
ok(Math.abs(F.at(55, 25) - 3) < 1e-6, 'the full relief away from it (the street without a profile follows the relief)', F.at(55, 25));
const mid = F.at(100, 300 - 4 - 12 - 24);
ok(mid > 0.3 && mid < 2.7, 'a soft slope in between', mid);
{
  // the slope away from a structure is at most GRADE (5 %): a road along the edge of the mask gets no ramp to jump from
  let worst = 0;
  for (let y = 300; y >= 150; y -= 2) worst = Math.max(worst, Math.abs(F.at(100, y - 2) - F.at(100, y)) / 2);
  ok(worst <= RM.MASK.GRADE + 0.005 && Math.abs(F.at(100, 150) - 3) < 1e-6, 'the relief rises from a structure at most 5 % and is back in full further on', `${worst.toFixed(3)} ${F.at(100, 150)}`);
}
ok(F.at(375, 375) === 0 && F.at(345, 375) < 3, 'the water lies at its level and the bank rises from it', `${F.at(375, 375)} ${F.at(345, 375)}`);
ok(Math.abs(F.at(320, 375) - 3) < 1e-6, 'the relief is back a few cells from the water', F.at(320, 375));
{
  // a dyke road beside the water keeps its relief (it does not dip to the water); the bank beside it does
  const dyke = { pts: [[100, 0], [100, 200]], z: [0, 0], width: 6 };
  const canal = { pts: [[106, 0], [140, 0], [140, 200], [106, 200], [106, 0]] };
  const mk2 = RM.maskReliefRasters(new Map([['k', raster()]]), RM.maskSegments({ roads: [dyke], water: [canal] }));
  const F3 = new T.TerrainField();
  F3.add('k', mk2.get('k'));
  ok(Math.abs(F3.at(100, 105) - 3) < 1e-6 && F3.at(125, 105) === 0, 'a road on a dyke beside a canal keeps the relief under it, the canal lies at its level', `${F3.at(100, 105)} ${F3.at(125, 105)}`);
}
ok(st.cells === w * h && st.lowered > 0, 'the mask counts its cells', JSON.stringify(st));
const again = RM.maskReliefRasters(new Map([['k', raster()]]), RM.maskSegments({ roads: [bridge, street], water: [pond] }));
{
  const flatSegs = RM.maskSegments({ perrons: [{ p: [[20, 60, 3, 1], [80, 60, 3, 1]] }], levelCrossings: [{ x: 150, y: 60 }] });
  const fl = RM.maskReliefRasters(new Map([['k', raster()]]), flatSegs);
  const F2 = new T.TerrainField();
  F2.add('k', fl.get('k'));
  ok(F2.at(50, 62) === 0 && F2.at(150, 60) === 0 && Math.abs(F2.at(50, 160) - 3) < 1e-6, 'a perron and a level crossing lie flat, the relief is back away from them', `${F2.at(50, 62)} ${F2.at(150, 60)} ${F2.at(50, 160)}`);
}
ok(Buffer.from(again.get('k').data).equals(Buffer.from(masked.get('k').data)), 'deterministic: the same tiles give the same relief (every player sees the same)');
let finite = true;
for (let x = -5; x <= 405; x += 7) for (let y = -5; y <= 405; y += 7) if (!Number.isFinite(F.at(x, y))) finite = false;
ok(finite, 'no NaN in the masked field');

// ------------------------------------------------------------------ a tile world with the standard relief
{
  const road = (gid, y, extra = {}) => ({ gid, pts: [[10, y], [60, y], [110, y]], cat: 'normal', type: 'residential', width: 6, lanes: 2, ...extra });
  const rows = () => [road(0, 30), road(1, 300, { bridge: true })];
  const heights = [{ gid: 1, z: [0, 2, 0], st: [1, 1], ly: [1, 1], pnet: 0, zt: [0, -1, 0], stt: [1, 1] }]; // (zt: a row of an older build)
  const mk = (meta, withRaster) => {
    const sections = [{ type: G.SECTION.ROADS, rows: rows() }, { type: G.SECTION.HEIGHTS, rows: structuredClone(heights) }];
    if (withRaster) sections.push({ type: G.SECTION.RASTER, raster: masked.get('k') });
    const global = { sections: [{ type: G.SECTION.META, json: { counts: { roads: 2 }, meta: { bounds: [-50, -50, 450, 450] }, ...meta } }] };
    return TW.TileWorld.fromTiles(global, [{ i: 0, j: 0, sections }]);
  };
  const std = mk({ reliefMask: 1 }, true);
  ok(std.terrainOn === true && std.reliefMask === true, 'a world with the relief reads it');
  ok(JSON.stringify(std.roads[1].z) === '[0,2,0]', 'its bridge keeps the flat profile (an old zt is ignored)', JSON.stringify(std.roads[1].z));
  const g = std.groundHeightAt(60, 30, 0);
  ok(Math.abs(g - std.terrainAt(60, 30)) < 0.05 && g > 2, 'the street without a profile lies on the relief', g);
  const b = std.groundHeightAt(60, 300, 2.5);
  ok(Math.abs(b - 2) < 0.3, 'the bridge stands at its flat height (the relief under it is 0)', b);
  const t75 = std.terrainAt(60, 255), g75 = std.groundHeightAt(60, 255, 0);
  ok(t75 > 0.3 && Math.abs(g75 - t75) < 0.05, 'asked at 0 beside a structure, the ground is the relief (a prop stands on it, not in it)', `${g75} vs ${t75}`);
  const old = mk({}, true);
  ok(old.terrainOn === false && old.groundHeightAt(60, 30, 0) === 0, 'an older world (raw rasters, no reliefMask) is flat');
  const noAhn = mk({}, false);
  ok(noAhn.terrainOn === false && noAhn.groundHeightAt(60, 30, 0) === 0 && noAhn.terrain.size === 0, 'a world built without AHN data is flat, without an error');
  let nan = false;
  for (let x = 0; x <= 400; x += 9) for (let y = 0; y <= 400; y += 9) { const z = std.groundHeightAt(x, y, 1); if (!Number.isFinite(z)) nan = true; }
  ok(!nan, 'no NaN in the height query of the standard world');
}

// ------------------------------------------------------------------ the track on the relief
{
  const RW = await import('../game/js/railway.js');
  const flatZ = RW.railZ(10, 10);
  RW.setRailGround((x) => x / 10);
  ok(Math.abs(RW.railZ(30, 10) - (flatZ + 3)) < 1e-9 && RW.railGroundAt(30, 10) === 3 && RW.railGroundOn(), 'the track (and the trains on it) lie on the ground: its profile over the relief');
  RW.setRailGround(null);
  ok(RW.railZ(30, 10) === flatZ && !RW.railGroundOn(), 'and flat without it');
}

// ------------------------------------------------------------------ tile edges: seams and missing rasters
{
  const RL = await import('./world/relief.mjs');
  // two 1 km tiles side by side, a dyke crest on the left tile's last column (5 m) and 1 m on the right tile's first
  const mk = (x0, edge, v) => T.encodeTerrainRaster({ x0, y0: 0, cell: 100, w: 10, h: 10, values: Array.from({ length: 100 }, (_, k) => (k % 10 === edge ? v : 1)) });
  const st = RL.stitchReliefSeams(new Map([['0_0', mk(0, 9, 5)], ['1_0', mk(1000, 0, 1)]]));
  const F4 = new T.TerrainField();
  for (const [k, r] of st) F4.add(k, r);
  ok(Math.abs(F4.at(999, 500) - F4.at(1001, 500)) < 1e-6 && Math.abs(F4.at(1001, 500) - 5) < 1e-6, 'two rasters meet at the same height on their edge (no cliff on the tile edge)', `${F4.at(999, 500)} ${F4.at(1001, 500)}`);
  // a raster whose eastern neighbour has no data: the relief fades to 0 towards that edge
  const one = new Map([['5_5', T.encodeTerrainRaster({ x0: 0, y0: 0, cell: 10, w: 100, h: 100, values: new Array(10000).fill(3) })]]);
  const faded = RM.maskReliefRasters(one, [], null, new Set(['5_5', '4_5', '5_4', '5_6', '4_4', '4_6']));
  const F5 = new T.TerrainField();
  F5.add('5_5', faded.get('5_5'));
  ok(Math.abs(F5.at(500, 500) - 3) < 1e-6 && F5.at(999, 500) < 0.05 && F5.at(970, 500) > 0 && F5.at(970, 500) < 3, 'towards a tile without a raster the relief fades to 0 (the height beyond it)', `${F5.at(999, 500)} ${F5.at(970, 500)}`);
  // a canal 8 m wide right on the tile edge (x 996..1004): no cell centre of either tile lies in it, the edge cells test the edge itself,
  // so both sides are water there and the two tiles meet at the same height
  const flat3 = (x0) => T.encodeTerrainRaster({ x0, y0: 0, cell: 25, w: 40, h: 40, values: new Array(1600).fill(3) });
  const canal = { pts: [[996, -50], [1004, -50], [1004, 1050], [996, 1050], [996, -50]] };
  const two = RM.maskReliefRasters(new Map([['0_0', flat3(0)], ['1_0', flat3(1000)]]), RM.maskSegments({ water: [canal] }));
  const L = T.decodeTerrainRaster(two.get('0_0')), Rr = T.decodeTerrainRaster(two.get('1_0'));
  ok(L.z[20 * 40 + 39] === 0 && Rr.z[20 * 40] === 0 && L.z[20 * 40 + 38] > 0, 'a canal on the tile edge is water in the edge cells of both tiles (no step on the edge)', `${L.z[20 * 40 + 39]} ${Rr.z[20 * 40]} ${L.z[20 * 40 + 38]}`);
}

// ------------------------------------------------------------------ Samen spelen: the host's heights over the relief here
{
  const { remoteVehicleZ: rz } = await import('../game/js/terrainlift.js');
  ok(rz(0, 2.5, 2.5, true) === 2.5 && rz(undefined, 0, 2.5, false) === 0, 'no height in the snapshot: the ground here');
  ok(rz(2.5, 2.5, 2.5, true) === 2.5, 'both on the relief: the host\'s height');
  ok(rz(0.2, 2.5, 2.5, true) === 2.7, 'the host flat, this player on the relief: lifted by the relief');
  ok(rz(2.5, 0, 2.5, false) === 0, 'the host on the relief, this player flat: back on the street');
  ok(rz(8.5, 2.5, 2.5, true) === 8.5 && rz(8.5, 0, 2.5, false) === 8.5, 'a heli high up keeps its height');
  ok(rz(1.2, 0, 0, false) === 1.2 && rz(1.2, 0, 0, true) === 1.2, 'where the relief is flat (a deck, a ramp) nothing changes');
}

// ------------------------------------------------------------------ Samen spelen: one relief because one world
{
  const PR = await import('../game/js/net/protocol.js');
  const idx = (rasterHash) => ({ global: { hash: 'g1' }, tiles: { '234_584': { hash: 'aa' }, '235_584': { hash: rasterHash } } });
  const withRelief = TW.worldTilesId(idx('bb')), without = TW.worldTilesId(idx('cc'));
  ok(withRelief !== without && withRelief === TW.worldTilesId(idx('bb')), 'the world id changes with the tiles (a tile with the relief has another hash than one without)', `${withRelief} ${without}`);
  const info = (tiles) => ({ game: 'gde', proto: PR.PROTO, version: '1', tiles, story: 'nieuw' });
  ok(PR.checkHandshake(info(withRelief), info(without)).reason === 'tegels', 'a host with the relief refuses a guest with an older world build without it (and the other way round)');
  ok(PR.checkHandshake(info(withRelief), info(withRelief)).ok, 'the same world build joins');
  ok(PR.checkHandshake(info('-'), info(without)).ok && PR.checkHandshake(info(withRelief), info('-')).ok, 'a world that is not loaded yet (the waiting room) leaves it to the version');
  PR.setWorldTiles(withRelief);
  const CN = fs.readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8');
  ok(PR.worldTiles() === withRelief && /tiles === '-' \? worldTiles\(\) : tiles/.test(CN), 'the handshake sends the loaded world id');
  PR.setWorldTiles(null);
}

// ------------------------------------------------------------------ saves
{
  const save = fs.readFileSync(new URL('../game/js/savegame.js', import.meta.url), 'utf8');
  ok(/p\.z = map\.terrainOn \? map\.terrainAt\(sx, sy\) : 0/.test(save), 'a loaded save puts the player on the ground under the spot (a save holds no heights)');
}

console.log(`${n - fails}/${n} terrain standard checks passed`);
process.exit(fails ? 1 : 0);
