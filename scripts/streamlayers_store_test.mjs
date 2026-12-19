// streamlayers.js aangesloten op de TileStore (#1460, ADR 0081, docs/RENDER-STREAMING.md laag 4), op een gesimuleerde rit:
// een rechte rit van 30 km over een tegelraster (geen tegel twee keer geladen: hysterese), een harde geheugengrens die ook met een
// te grote wensenlijst (medespelers ver weg) houdt zonder de grond onder de speler te laten gaan, de tegel onder de speler als eerste
// na een sprong, en het opwarmplan van een sprong (eerst de tegel onder de aankomst, dan wat in beeld komt). Met layered: false
// (?perfoff=streamlagen) gaat de harde grens er wel overheen: dat is het verschil.
import assert from 'node:assert/strict';
import { TileStore } from '../game/js/tilestore.js';
import { tileKey, tileOriginX, tileOriginY, tileIndexX, tileIndexY, TILE_M } from '../game/js/gdt.js';

const MB = 1e6;
function makeIndex(ni, nj) {
  const tiles = {};
  for (let i = -4; i < ni; i++) for (let j = -6; j < nj; j++) tiles[tileKey(i, j)] = { i, j, pack: 'p', off: 0, len: 10, raw: MB };
  return { tiles, packs: { p: { file: 'p.bin' } } };
}
let clock = 0;
const loads = new Map(), order = [];
const source = { read: async () => new Uint8Array(10) };
const decode = async (bytes, meta, e) => { loads.set(e.key, (loads.get(e.key) || 0) + 1); order.push(e.key); return { key: e.key }; };
const settle = async () => { for (let k = 0; k < 40; k++) await new Promise((r) => setImmediate(r)); };
const mk = (opts) => new TileStore({ source, index: makeIndex(40, 6), decode, now: () => clock, concurrency: 4, budgetBytes: 30 * MB, holdMs: 3000, readMs: 0, decodeMs: 0, ...opts });
const under = (s, x, y) => s.ready(tileKey(tileIndexX(x), tileIndexY(y)));

// 1. a straight ride at 30 m/s: every tile loaded once, never over the hard cap, the tile under the player always in
{
  loads.clear();
  const s = mk({ hardBytes: 45 * MB });
  let maxBytes = 0, missingUnder = 0;
  for (let t = 0; t <= 1000; t += 0.5) {
    clock = t * 1000;
    const x = 500 + t * 30, y = 500;
    s.prefetch(x, y, { vx: 30, vy: 0, radius: 1500, ahead: 10 });
    await settle();
    maxBytes = Math.max(maxBytes, s.residentBytes);
    if (t > 2 && !under(s, x, y)) missingUnder++;
  }
  const twice = [...loads.values()].filter((n) => n > 1).length;
  assert.equal(twice, 0, `rechte rit: geen tegel twee keer geladen (${twice})`);
  assert.ok(maxBytes <= 45 * MB, `rechte rit: nooit boven de harde grens (${maxBytes / MB} MB)`);
  assert.equal(missingUnder, 0, 'de tegel onder de speler is er altijd');
  assert.equal(s.stats.hardEvictions, 0, 'een gewone rit raakt de harde grens niet');
  console.log(`  rit 30 km: ${loads.size} tegels, elk één keer, hoogstens ${maxBytes / MB} MB`);
}

// 2. too many wishes (three far foci) with a hard cap: the store keeps to it, the ground under the player stays
async function foci(layered) {
  loads.clear();
  const s = mk({ hardBytes: 40 * MB, layered });
  const F = [{ x: 15000, y: 500, radius: 2600 }, { x: 25000, y: 500, radius: 2600 }, { x: 34000, y: 500, radius: 2600 }];
  let maxBytes = 0, missingUnder = 0;
  for (let t = 0; t <= 60; t += 0.5) {
    clock = 1e6 + t * 1000;
    const x = 3000 + t * 20, y = 500;
    s.prefetch(x, y, { vx: 20, vy: 0, radius: 1500, ahead: 10, foci: F });
    await settle();
    maxBytes = Math.max(maxBytes, s.residentBytes);
    if (t > 3 && !under(s, x, y)) missingUnder++;
  }
  return { maxBytes, missingUnder, hard: s.stats.hardEvictions, trimmed: s.stats.trimmed || 0, loads: [...loads.values()].reduce((a, b) => a + b, 0) };
}
{
  const on = await foci(true), off = await foci(false);
  assert.ok(on.maxBytes <= 40 * MB + MB, `met lagen: de harde grens houdt (${on.maxBytes / MB} MB)`);
  assert.ok(on.trimmed > 0, 'met lagen: de wensenlijst is ingekort tot de harde grens');
  assert.ok(on.hard <= 5, `met lagen: geen laden-en-weggooien (${on.hard} keer weggehaald boven de grens)`);
  assert.ok(on.loads <= off.loads, `met lagen niet meer laadwerk (${on.loads} tegen ${off.loads})`);
  assert.equal(on.missingUnder, 0, 'met lagen: de grond onder de speler blijft');
  assert.ok(off.maxBytes > 40 * MB, `zonder lagen (?perfoff=streamlagen) gaat het er overheen (${off.maxBytes / MB} MB): de test meet iets`);
  console.log(`  te veel wensen: met lagen hoogstens ${on.maxBytes / MB} MB (${on.hard} weggehaald, ${on.loads} laadacties), zonder ${off.loads} laadacties, ${off.maxBytes / MB} MB`);
}

// 3. must-have first: after a jump at speed, the first load is the tile under the player (not the one the heading favours)
{
  order.length = 0; loads.clear();
  const s = mk({ concurrency: 1 });
  clock = 5e6;
  const x = 12010, y = 990; // on the edge of a tile, driving fast away from it
  s.prefetch(x, y, { vx: 60, vy: 0, radius: 1500, ahead: 10 });
  await settle();
  assert.equal(order[0], tileKey(tileIndexX(x), tileIndexY(y)), `eerst de tegel onder de speler (${order[0]})`);
  const s2 = mk({ concurrency: 1, layered: false });
  order.length = 0;
  s2.prefetch(x, y, { vx: 60, vy: 0, radius: 1500, ahead: 10 });
  await settle();
  console.log(`  na een sprong eerst ${order.length ? '' : '-'}de tegel onder de speler (zonder lagen: ${order[0] === tileKey(tileIndexX(x), tileIndexY(y)) ? 'ook' : 'niet'})`);
}

// 4. the warm-up plan of a jump: the arrival tile first, the tiles in view before the ones behind
{
  const s = mk({});
  const x = tileOriginX(20) + 500, y = tileOriginY(0) + 500; // the centre of a tile: the tiles left and right are equally far
  const keys = s.warmupKeys(x, y, 1000, 1, 0);
  assert.equal(keys[0], tileKey(tileIndexX(x), tileIndexY(y)), 'opwarmen: eerst de tegel onder de aankomst');
  assert.equal(new Set(keys).size, s.keysAround(x, y, 1000).length, 'opwarmen: geen tegel vergeten');
  const pos = (i) => keys.indexOf(tileKey(tileIndexX(x) + i, tileIndexY(y)));
  assert.ok(pos(1) < pos(-1), 'opwarmen: de tegel in beeld voor de tegel erachter');
  const off = mk({ layered: false }).warmupKeys(x, y, 1000, 1, 0);
  assert.deepEqual([...off].sort(), [...keys].sort(), 'zonder lagen dezelfde tegels');
  void TILE_M;
}
console.log('streamlayers_store_test: OK');
