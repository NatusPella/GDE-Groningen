// Kruisingen in het water (G5, #1460): een kruising van autowegen op maaiveld (drie of meer wegeinden op één punt, geen brug) waarvan het
// kruisingsvlak (een schijf met de halve breedte van de breedste weg) in een waterpolygoon ligt. Zo'n kruising tekent het spel met de rand in het
// water; een auto die de bocht afsnijdt komt boven het water (vehicle.js overOpenWater houdt hem alleen op de rijbaan droog).
// Over de hele provincie, met de waterstukken van vaarnet_fixes.json erbij zoals het spel ze legt (TileWorld.addWaterPatches + markDryRoad).
//   node scripts/world/kruising_water_audit.mjs [--at=x,y] [--max=N]    (game/world of GDE_PREBUILT_WORLD; zonder: SKIP)
//   --at=x,y   alleen de kruising binnen 15 m van dat punt (bv. Hoogkerk, Hoendiep/Kerkstraat/Zuiderweg: --at=-4300,454); exit 1 als die nat is
//   --max=N    exit 1 als er meer dan N natte kruisingen zijn (basislijn 10-12 op de gateproef-wereld: 26)
//   --strict   exit 1 bij elke natte kruising (= --max=0; de wereldfase van test_all en de releasegate). Sinds G10 (#1460) snijdt de tegelbouw
//              het water bij zo'n kruising terug (worldbuilder.js clearJunctionWater); een kruising op de oprit van een viaduct (een weg-
//              einde hoger dan 1,5 m of lager dan -1 m, worldbuilder.js atGroundEnd) ligt niet op maaiveld en telt niet mee. De kolom
//              tussen haakjes zegt waar het water vandaan komt: tegel (de tegelbouw) of vaarnet (game/vaarnet_fixes.json).
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const { loadGameWorld } = await import('../worldload.mjs');
const WL = await import('../../game/js/waterlevels.js');
const VN = await import('../../game/js/vaarnet.js');
const { markDryRoad } = await import('../../game/js/mapdata.js');
const { gridItems } = await import('../../game/js/spatialgrid.js');
const G = await import('../../game/js/gdt.js');
const { atGroundEnd } = await import('../../game/js/worldbuilder.js');

const T = await loadGameWorld();
if (!T) { console.log('SKIP kruising_water_audit: geen game/world met de provincie'); process.exit(0); }
const W = T.world;
const patches = VN.patchRows(JSON.parse(fs.readFileSync(path.join(ROOT, 'game/vaarnet_fixes.json'), 'utf8'))).filter((r) => !r.strip);
W.addWaterPatches(patches);
const patchSet = new Set(patches);
const at = arg('at') ? arg('at').split(',').map(Number) : null;
let keys = Object.keys(T.index.tiles);
if (at) { const [i, j] = G.tileIndexOf(at[0], at[1]); keys = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = G.tileKey(i + a, j + b); if (T.index.tiles[k]) keys.push(k); } }

const CAR = new Set(['major', 'normal', 'minor']);
const hits = new Map();
let kruisingen = 0;
const B = 200;
for (let s = 0; s < keys.length; s += B) {
  const part = keys.slice(s, s + B);
  part.forEach((k) => T.store.pin(k));
  await Promise.all(part.map((k) => T.store.request(k, { priority: -1 })));
  W.tileQueue.run(1e9);
  const ends = new Map();
  for (const r of gridItems(W.roadGrid)) {
    if (!CAR.has(r.cat) || r.tunnel) continue;
    markDryRoad(W, r);   // een waterstuk over een weg maakt hem een droog dek, zoals in het spel (de stukken liggen er al voor de tegel)
    for (const end of [0, r.pts.length - 1]) { const p = r.pts[end], k = Math.round(p[0]) + ',' + Math.round(p[1]); let e = ends.get(k); if (!e) ends.set(k, e = { x: p[0], y: p[1], roads: [], raised: false }); e.roads.push(r); if (!atGroundEnd(r, end)) e.raised = true; }
  }
  for (const [k, e] of ends) {
    if (e.roads.length < 3 || hits.has(k)) continue;
    if (at && Math.hypot(e.x - at[0], e.y - at[1]) > 15) continue;
    if (e.raised || e.roads.some((r) => r.bridge)) continue;   // een kruising op een brug, een droog dek of de oprit van een viaduct (hoger dan 1,5 m): daar ligt het dek
    kruisingen++;
    const hw = Math.max(...e.roads.map((r) => r.width || 6)) / 2;
    let nat = 0, tot = 0;
    const bron = new Set();
    for (let a = 0; a < 16; a++) for (const f of [0.5, 1]) {
      const x = e.x + Math.cos(a * Math.PI / 8) * hw * f, y = e.y + Math.sin(a * Math.PI / 8) * hw * f; tot++;
      const w = WL.waterPolyIn(W.waterNear(x, y, 0.5), x, y);
      if (w && !(W.isOnBridge && W.isOnBridge(x, y))) { nat++; bron.add(patchSet.has(w) ? 'vaarnet' : 'tegel'); }
    }
    if (nat) hits.set(k, { x: Math.round(e.x), y: Math.round(e.y), nat, tot, bron: [...bron].sort().join('+'), names: [...new Set(e.roads.map((r) => r.name || r.cat))].join('/') });
  }
}
const list = [...hits.values()].sort((a, b) => b.nat - a.nat);
console.log(`kruisingen op maaiveld: ${kruisingen}; met water in het kruisingsvlak: ${list.length}`);
for (const h of list.slice(0, 40)) console.log(`  (${h.x}, ${h.y}) ${h.nat}/${h.tot} monsters nat (${h.bron}): ${h.names}`);
if (at) { console.log(kruisingen ? (list.length ? 'NAT' : 'droog') : 'geen kruising op dat punt'); process.exit(kruisingen && !list.length ? 0 : 1); }
const max = process.argv.includes('--strict') ? '0' : arg('max');
process.exit(max != null && list.length > +max ? 1 : 0);
