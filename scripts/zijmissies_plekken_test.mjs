// De zijmissies op de echte tegels (F3g, kwaliteitsronde 0.70): staan de plekken van de gans op de picknick (Noorderplantsoen)
// en de trouwfoto (voor de Martinitoren) op droge, vrije, beloopbare grond, en ligt de vijverplek echt aan de kant van het water?
//   node scripts/zijmissies_plekken_test.mjs                     (zonder game/world met de provincie: SKIP)
//   GDE_PREBUILT_WORLD=<map met index-provincie.json> node scripts/zijmissies_plekken_test.mjs   (een gebouwde wereld van elders)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import './node3d.mjs';

const env = process.env.GDE_PREBUILT_WORLD;
const root = env ? pathToFileURL(env.replace(/[\\/]*$/, '/')) : new URL('../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP zijmissies_plekken_test: geen game/world met de provincie (of zet GDE_PREBUILT_WORLD)'); process.exit(0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { isInWater, pointInPolygon } = await import('../game/js/util.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { PLANTSOEN } = await import('../game/js/missionsdata_zij.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });

const toren = (map.meta && Array.isArray(map.meta.landmarks) ? map.meta.landmarks : []).find((l) => l.name === 'Martinitoren');
const pts = [
  { name: 'picknick (Noorderplantsoen)', xy: wgsToWorld(...PLANTSOEN.picknick), waterBinnen: 120 },
  { name: 'vijver (Noorderplantsoen)', xy: wgsToWorld(...PLANTSOEN.vijver), waterBinnen: 18 },
];
if (toren) pts.push({ name: 'het plein voor de Martinitoren (toren + 70 m)', xy: [toren.x, toren.y + 70] });

const keys = new Set();
for (const p of pts) for (let dx = -300; dx <= 300; dx += 100) for (let dy = -300; dy <= 300; dy += 100) {
  const [i, j] = G.tileIndexOf(p.xy[0] + dx, p.xy[1] + dy);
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
// de afstand tot het dichtste water (stappen van 1 m, acht richtingen): een ruwe maat, genoeg voor "aan de kant"
const waterAfstand = (x, y, max) => {
  for (let r = 1; r <= max; r += 1) for (let a = 0; a < 360; a += 15) if (isInWater(map, x + Math.cos(a * Math.PI / 180) * r, y + Math.sin(a * Math.PI / 180) * r)) return r;
  return Infinity;
};
ok(!!toren, 'de Martinitoren staat in de landmarks van de kaart');
ok(map.buildingsNear(...wgsToWorld(53.2194, 6.5665), 200).length > 20, 'de tegels van de binnenstad zijn geladen');
for (const p of pts) {
  const [x, y] = p.xy;
  ok(!isInWater(map, x, y), `${p.name}: niet in het water`, `${x.toFixed(0)},${y.toFixed(0)}`);
  ok(!inBuilding(x, y), `${p.name}: niet in een gebouw`, `${x.toFixed(0)},${y.toFixed(0)}`);
  ok(map.canWalkOut(x, y, 3), `${p.name}: te voet bereikbaar`, `${x.toFixed(0)},${y.toFixed(0)}`);
  if (p.waterBinnen) {
    const d = waterAfstand(x, y, p.waterBinnen);
    ok(d <= p.waterBinnen, `${p.name}: water binnen ${p.waterBinnen} m`, `dichtste water ${d} m`);
    console.log(`  ${p.name}: dichtste water ${d} m`);
  }
}
// de gans loopt van de picknick naar de vijver: dat is kort genoeg om te lopen, en de vijver ligt niet aan de overkant van een gracht
const [px, py] = wgsToWorld(...PLANTSOEN.picknick), [vx, vy] = wgsToWorld(...PLANTSOEN.vijver);
const afst = Math.hypot(vx - px, vy - py);
ok(afst > 20 && afst < 120, 'picknick en vijver liggen op loopafstand', `${afst.toFixed(0)} m`);
let natOnderweg = 0;
for (let u = 0.05; u < 0.95; u += 0.05) if (isInWater(map, px + (vx - px) * u, py + (vy - py) * u)) natOnderweg++;
ok(natOnderweg === 0, 'de rechte lijn van de picknick naar de vijver gaat niet door water', `${natOnderweg} natte punten`);
console.log(`zijmissies_plekken_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
