// Stadsdressing op de echte wereld (#1371, G44): elke verandering van citystate.js met een prop of een bevolking krijgt op de
// echte tegels een plek zoals citydressing3d.js hem zoekt (kerbSpot, anders vrij op het plein): droog, niet in een gebouw, binnen
// 45 m van het middelpunt van de plek, en twee dressings op één plek staan niet op elkaar.
//   GAME_WORLD=<pad naar game/world> node scripts/citydressing_wereld_test.mjs   (zonder wereld met de provincie: SKIP)
import fs from 'node:fs';
import './node3d.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP citydressing_wereld_test: geen game/world met de provincie'); process.exit(0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { isInWater, pointInPolygon } = await import('../game/js/util.js');
const { kerbSpot } = await import('../game/js/stadsplan.js');
const { openGround } = await import('../game/js/ommelandplace.js');
const { waterGap, roadKind } = await import('../game/js/tileplace.js');
const { dressingItem, plekCenter, tries, PLEKKEN } = await import('../game/js/citydressing.js');
const { VERANDERINGEN } = await import('../game/js/citystate.js');
const { openFacing } = await import('../game/js/citydressing3d.js').catch(() => ({}));

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });

const items = VERANDERINGEN.filter((v) => v.dressing && (v.dressing.prop || v.dressing.bevolking)).map((v) => dressingItem({ id: v.id, ...v.dressing, soort: v.soort }));
const centers = items.map((it) => ({ it, c: plekCenter(it.plek, []) }));   // zonder winkellijst: het middelpunt van de plek zelf (de winkelplek zoekt in het spel de winkel)

const keys = new Set();
for (const { c } of centers) for (let dx = -200; dx <= 200; dx += 100) for (let dy = -200; dy <= 200; dy += 100) {
  const [i, j] = G.tileIndexOf(c.x + dx, c.y + dy);
  const k = G.tileKey(i, j);
  if (T.index.tiles[k]) keys.add(k);
}
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const inBuilding = (x, y) => map.buildingsNear(x, y, 0.4).some((b) => {
  const [minx, miny, maxx, maxy] = b.bounds;
  return x >= minx && x <= maxx && y >= miny && y <= maxy && pointInPolygon(x, y, b.pts);
});

ok(items.length >= 12, `er zijn minstens twaalf dressings met een prop of een bevolking (${items.length})`);
ok(Object.keys(PLEKKEN).length >= 8, 'de plekken zijn bekend');
const placed = [];
const perPlek = new Map();
for (const { it, c } of centers) {
  const k = perPlek.get(it.plek) || 0;
  perPlek.set(it.plek, k + 1);
  ok(map.buildingsNear(c.x, c.y, 120).length > 0 || it.plek === 'flatplein', `${it.id}: de tegels bij ${it.plek} zijn geladen`);
  let spot = null, how = '';
  const taken = placed.filter((p) => p !== null);
  for (const [x, y] of tries(c, k)) {
    let q = null;
    try { q = kerbSpot(map, x, y, { kind: it.footprint }, { roadKind, openGround, waterGap }); } catch (e) { q = null; }
    if (!q || Math.hypot(q.x - c.x, q.y - c.y) > 45) continue;
    if (taken.some((t) => Math.hypot(t.x - q.x, t.y - q.y) < 6)) continue;
    spot = q; how = 'straatrand'; break;
  }
  if (!spot) {
    for (const [x, y] of tries(c, k)) {
      if (!openGround(map, x, y, { r: 1.6, road: 2 })) continue;
      if (taken.some((t) => Math.hypot(t.x - x, t.y - y) < 6)) continue;
      spot = { x, y, a: 0 }; how = 'plein'; break;
    }
  }
  placed.push(spot);
  ok(!!spot, `${it.id} (${it.plek}): er is een plek op de echte tegels`);
  if (spot) {
    ok(!isInWater(map, spot.x, spot.y), `${it.id}: niet in het water (${how})`);
    ok(!inBuilding(spot.x, spot.y), `${it.id}: niet in een gebouw (${how})`);
    ok(Math.hypot(spot.x - c.x, spot.y - c.y) <= 46, `${it.id}: dicht bij de plek zelf`);
  }
}
const real = placed.filter(Boolean);
for (let i = 0; i < real.length; i++) for (let j = i + 1; j < real.length; j++) ok(Math.hypot(real[i].x - real[j].x, real[i].y - real[j].y) >= 5.9, 'twee dressings staan niet op elkaar');
console.log(`citydressing_wereld_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
