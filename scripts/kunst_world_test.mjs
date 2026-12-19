// De kunstwerken (v077-x-kunst): de plaatsing op de echte kaart. Laadt de tegels rond elk beeld en keurt wat kunstplan.js kiest: elk beeld krijgt een plek op
// maaiveld, buiten gebouwen en water, hooguit enkele meters van het echte punt, met de voorkant naar de weg; de plantijd is klein en de uitkomst deterministisch.
//   GAME_WORLD=<pad naar game/world> node scripts/kunst_world_test.mjs [--info]   (zonder wereld met de provincie: SKIP)
import fs from 'node:fs';
import './node3d.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP kunst_world_test: geen game/world met de provincie'); process.exit(0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { KUNSTWERKEN: K } = await import('../game/js/kunst/artworks.js');
const P = await import('../game/js/kunst/kunstplan.js');
const { isInWater } = await import('../game/js/util.js');
const { isInsideBuilding } = await import('../game/js/pedgeom.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const keys = new Set();
for (const r of K) for (const [dx, dy] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) {
  const [i, j] = G.tileIndexOf(r.x + dx, r.y + dy); const k = G.tileKey(i, j); if (T.index.tiles[k]) keys.add(k);
}
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const info = process.argv.includes('--info');
const tijd = (f) => { const t = performance.now(); const r = f(); return [r, performance.now() - t]; };

let zonderGrond = 0, onvrij = 0, verschoven = 0, maxVersch = 0, totaalMs = 0;
const plaatsen = [];
for (const r of K) {
  const [p, ms] = tijd(() => P.plaatsBeeld(map, r));
  totaalMs += ms;
  if (!p) { zonderGrond++; continue; }
  plaatsen.push([r, p]);
  ok(Number.isFinite(p.g) && p.g > -4 && p.g < 30, `${r.id} ${r.naam}: maaiveld ${p.g}`);
  ok(Math.hypot(p.x - r.x, p.y - r.y) <= 7, `${r.id}: hooguit 7 m van het echte punt`, String(Math.hypot(p.x - r.x, p.y - r.y)));
  if (p.verschoven > 0) { verschoven++; maxVersch = Math.max(maxVersch, p.verschoven); }
  if (r.soort !== 'muur' && (isInsideBuilding(map, p.x, p.y) || isInWater(map, p.x, p.y))) onvrij++;
  ok(Number.isFinite(p.hoek), `${r.id}: draairichting`);
  ok(JSON.stringify(P.plaatsBeeld(map, r)) === JSON.stringify(p), `${r.id}: deterministisch`);
}
if (info) console.log(`${plaatsen.length}/${K.length} geplaatst, zonder grond ${zonderGrond}, verschoven ${verschoven} (max ${maxVersch.toFixed(1)} m), in gebouw of water ${onvrij}, ${Math.round(totaalMs)} ms`);
ok(plaatsen.length >= K.length * 0.95, 'minstens 95% van de beelden heeft een plek op de kaart', `${plaatsen.length}/${K.length}`);
ok(onvrij <= K.length * 0.08, 'hooguit 8% staat in een gebouw of in water (de bron kan een paar meter afwijken)', String(onvrij));
ok(totaalMs / K.length < 15, 'plantijd per beeld onder 15 ms', (totaalMs / K.length).toFixed(1));
const hoeken = plaatsen.filter(([r, p]) => { try { return map.roadsNear(p.x, p.y, 40).length > 0; } catch (e) { return false; } });
ok(hoeken.length > 20, 'veel beelden hebben een weg of pad in de buurt om naar te kijken', String(hoeken.length));

// De laag in een scene: zones bouwen stap voor stap, het niveau volgt de afstand, het zicht is 250 m, perfoff=kunst zet alles uit, het census klopt met het budget.
const THREE = await import('three');
const KD = await import('../game/js/kunst/kunstdata.js');
const K3 = await import('../game/js/kunst/kunst3d.js');
const scene = new THREE.Scene();
K3.initKunst(scene);
const kern = K.find((r) => /centrum/.test(r.naam)) || K[0];
const wereld = { map, clock: 0, player: { x: kern.x + 12, y: kern.y + 6, hp: 100 }, paused: false };
const focus = { x: wereld.player.x, y: wereld.player.y };
for (let i = 0; i < 40; i++) { K3.updateKunst(0.02, wereld, focus); await new Promise((r) => setTimeout(r, 5)); } // het laden van de gegevens (dynamische imports)
for (let i = 0; i < 600; i++) K3.updateKunst(0.02, wereld, focus);
const cs = K3.kunstCensus();
if (info) console.log('census', JSON.stringify(cs));
ok(cs.beelden === 100, 'de gegevens zijn geladen (100 beelden)', String(cs.beelden));
ok(Object.keys(cs.zones).length >= 1, 'er is een zone gebouwd bij de speler', JSON.stringify(cs.zones));
for (const [id, z] of Object.entries(cs.zones)) {
  ok(z.meshes <= KD.KUNST_BUDGET.drawCallsPerZone, `zone ${id}: hooguit ${KD.KUNST_BUDGET.drawCallsPerZone} draw calls`, String(z.meshes));
  ok(z.driehoekenLod0 <= KD.KUNST_BUDGET.driehoekenPerScherm, `zone ${id}: LOD0 binnen het schermbudget`, String(z.driehoekenLod0));
}
const pins = K3.kunstKaartPins();
ok(pins.length >= 1 && pins.some((q) => q.id === kern.id), 'de speler stond bij een beeld: het staat als kaartpictogram op de kaart', String(pins.length));
ok(pins.length <= 6, 'ver niet alles ontdekt: alleen wat de speler zag staat op de kaart (fog of war)', String(pins.length));
ok(cs.wachtrij === 0, 'alle bouwstappen zijn klaar', String(cs.wachtrij));
const zichtbaar = () => { let t = 0; scene.traverse((o) => { if (o.isMesh && o.userData && o.userData.onderdeel === 'kunst' && o.visible && o.parent && o.parent.visible) t++; }); return t; };
ok(zichtbaar() >= 1, 'bij de speler is een niveau zichtbaar', String(zichtbaar()));
for (const g of scene.children[0].children) if (g.children && g.children.length) ok(g.children.filter((m) => m.userData.lod !== undefined && m.visible).length <= 1, 'hooguit één niveau tegelijk zichtbaar in een zone');
// ver weg: onzichtbaar
const verweg = { x: focus.x + 3000, y: focus.y + 3000 };
wereld.player = { x: verweg.x, y: verweg.y, hp: 100 };
for (let i = 0; i < 60; i++) K3.updateKunst(0.02, wereld, verweg);
ok(zichtbaar() === 0, 'ver weg is er niets zichtbaar', String(zichtbaar()));
ok(K3.kiesLod(10, false) === 0 && K3.kiesLod(100, false) === 1 && K3.kiesLod(200, false) === 2 && K3.kiesLod(50, true) === 1 && K3.kiesLod(100, true) === 2, 'het niveau volgt de afstand (70 en 160 m; klein 40 en 90 m)');
// perfoff=kunst
globalThis.window = globalThis.window || globalThis; window.__perfOffDyn = new Set(['kunst']);
wereld.player = { x: focus.x, y: focus.y, hp: 100 };
for (let i = 0; i < 5; i++) K3.updateKunst(0.02, wereld, focus);
ok(scene.children[0].visible === false, '?perfoff=kunst zet de laag uit');
window.__perfOffDyn = new Set();

console.log(`${n - bad}/${n} ok${bad ? ` (${bad} FOUT)` : ''}`);
process.exit(bad ? 1 : 0);
