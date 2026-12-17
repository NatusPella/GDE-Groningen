// Horizon-impostors (#1320): planning, afstandsregels, instantiecijfers op de echte plaatsen en de bedrading.
//   node scripts/horizon_test.mjs   (GAME_WORLD=<map met index-provincie.json> voor de echte plaatsen)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planHorizon, boxCount, horizonVisibility, horizonHaze, HORIZON_NEAR_M, HORIZON_FAR_M, HORIZON_MAX_BOXES, planHorizonTrees, mergeHorizonPlans, treeBoxCount, HORIZON_TREE_MIN, HORIZON_TREE_MAX_PER_TILE, HORIZON_TREE_MAX_BOXES } from '../game/js/horizonplan.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const places = [{ kind: 'city', x: 0, y: 0, pop: 200000, r: 3200 }, { kind: 'town', x: 9000, y: 100, pop: 8000 }, { kind: 'village', x: -5000, y: 4000 }, { kind: 'hamlet', x: 2000, y: -9000 }, { kind: 'state', x: 1, y: 1 }, { kind: 'town', x: NaN, y: 0 }, null];
const a = planHorizon(places), b = planHorizon(places);
ok(a.n > 0 && a.pos.length === a.n * 3 && a.scale.length === a.n * 3 && a.col.length === a.n * 3, 'buffers kloppen');
ok(Buffer.compare(Buffer.from(a.pos.buffer), Buffer.from(b.pos.buffer)) === 0, 'deterministisch');
ok(planHorizon([]).n === 0 && planHorizon(null).n === 0, 'geen plaatsen: niets');
ok(boxCount('city', 3200) === HORIZON_MAX_BOXES - 15 && boxCount('hamlet', 150) >= 3, 'blokken per plaats, begrensd');
let mx = 0; for (let i = 0; i < a.n; i++) { mx = Math.max(mx, a.scale[i * 3 + 1]); ok(a.scale[i * 3] > 0 && a.scale[i * 3 + 1] > 0 && a.pos[i * 3 + 1] === 0, 'blok op de grond'); }
ok(mx <= 40, 'geen reuzen (hoogste blok ' + mx + ' m)');
// afstandsregels
ok(horizonVisibility(HORIZON_NEAR_M - 200) === 0 && horizonVisibility(HORIZON_NEAR_M + 200) === 1, 'binnen 1,9 km uit, vanaf 2,1 km volledig');
ok(horizonVisibility(HORIZON_NEAR_M) > 0 && horizonVisibility(HORIZON_NEAR_M) < 1, 'op de grens een overgang');
ok(horizonVisibility(HORIZON_FAR_M + 1) === 0 && horizonVisibility(HORIZON_FAR_M - 800) === 1, 'aan de buitenkant dooft het uit');
ok(horizonVisibility(HORIZON_NEAR_M + 50) - horizonVisibility(HORIZON_NEAR_M - 50) <= 0.5, 'overgang breed genoeg (geen sprong binnen 100 m)');
let prev = 0; for (let d = 1800; d < 2300; d += 5) { const v = horizonVisibility(d); ok(v >= prev, 'monotoon'); prev = v; }
ok(horizonHaze(HORIZON_NEAR_M) < horizonHaze(HORIZON_FAR_M) && horizonHaze(HORIZON_FAR_M) <= 0.9, 'verder is mistiger');
// bos aan de horizon (bomen per tegel)
const cells = [{ x: 5500, y: 500, trees: 4000 }, { x: 6500, y: 500, trees: HORIZON_TREE_MIN }, { x: 7500, y: 500, trees: HORIZON_TREE_MIN - 1 }, { x: 8500, y: 500, trees: 300 }, { x: NaN, y: 0, trees: 999 }, { x: 9500, y: 500, trees: NaN }, null];
const tp = planHorizonTrees(cells, 1000), tq = planHorizonTrees(cells, 1000);
ok(tp.n === treeBoxCount(4000) + treeBoxCount(HORIZON_TREE_MIN) + treeBoxCount(300), 'alleen tegels met genoeg bomen krijgen kroonblokken, rommel valt af');
ok(treeBoxCount(1e9) === HORIZON_TREE_MAX_PER_TILE && treeBoxCount(0) === 0 && treeBoxCount(-5) === 0, 'blokken per tegel begrensd');
ok(Buffer.compare(Buffer.from(tp.pos.buffer), Buffer.from(tq.pos.buffer)) === 0, 'bos deterministisch');
for (let i = 0; i < tp.n; i++) {
  ok(tp.pos[i * 3 + 1] === 0 && tp.scale[i * 3 + 1] >= 9 && tp.scale[i * 3 + 1] <= 17, 'kroonblok op de grond, boomhoogte');
  ok(tp.scale[i * 3] > 0 && tp.scale[i * 3 + 2] > 0 && tp.scale[i * 3] < 1000, 'kroonblok past in een tegel');
  ok(tp.col[i * 3 + 1] > tp.col[i * 3] && tp.col[i * 3 + 1] > tp.col[i * 3 + 2], 'kroon is groen');
}
ok(planHorizonTrees(null).n === 0 && planHorizonTrees([]).n === 0, 'geen tegels: geen bos');
ok(planHorizonTrees(Array.from({ length: 5000 }, (_, i) => ({ x: i * 1000, y: 0, trees: 5000 }))).n === HORIZON_TREE_MAX_BOXES, 'totaal begrensd');
const mg = mergeHorizonPlans(a, tp);
ok(mg.n === a.n + tp.n && mg.pos.length === mg.n * 3 && mg.col[a.n * 3] === tp.col[0] && mg.pos[0] === a.pos[0], 'bebouwing en bos in een lading');
// een blokje blijft binnen zijn tegel (midden 5500, 500, tegel 1000 breed)
for (let i = 0; i < treeBoxCount(4000); i++) ok(Math.abs(tp.pos[i * 3] - 5500) <= 500 && Math.abs(tp.pos[i * 3 + 2] - 500) <= 500, 'blok binnen de tegel');
// echte plaatsen
const wd = process.env.GAME_WORLD || fileURLToPath(new URL('../game/world', import.meta.url));
const f = path.join(wd, 'index-provincie.json');
if (fs.existsSync(f)) {
  const { builtUp } = await import('../game/js/worldplaces.js');
  const real = JSON.parse(fs.readFileSync(f, 'utf8')).global.places.filter((p) => ['city', 'town', 'village', 'hamlet', 'industrial'].includes(p.kind)).map((p) => ({ ...p, r: builtUp(p).r }));
  const r = planHorizon(real);
  ok(r.n > 500 && r.n < 12000, `echte provincie: ${r.n} blokken uit ${real.length} plaatsen (een tekenaanroep, ${r.n * 12} driehoeken)`);
  const idx = JSON.parse(fs.readFileSync(f, 'utf8')).tiles, { tileOriginX: ox, tileOriginY: oy } = await import('../game/js/gdt.js');
  const rc = Object.values(idx).filter((t) => t.n && t.n.trees > 0).map((t) => ({ x: ox(t.i) + 500, y: oy(t.j) + 500, trees: t.n.trees }));
  const rt = planHorizonTrees(rc, 1000);
  ok(rt.n > 500 && rt.n <= HORIZON_TREE_MAX_BOXES, `echte provincie: ${rt.n} kroonblokken uit ${rc.length} tegels met bomen`);
  console.log(`  echte bossen: ${rt.n} kroonblokken, ${rt.n * 12} driehoeken extra`);
  console.log(`  echte provincie: ${real.length} plaatsen, ${r.n} blokken, ${r.n * 12} driehoeken, ${((r.pos.byteLength + r.scale.byteLength + r.col.byteLength) / 1024).toFixed(0)} KB`);
} else console.log('  (geen index-provincie.json: echte plaatsen overgeslagen)');
// bedrading
const sc = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
ok(/updateHorizon\(scene, cam, viewDist >= 350 && !perfOff\('horizon'\)\)/.test(sc), 'spellus roept de horizon aan vanaf normaal');
ok(sc.split('\n').length < 4500, 'scene3d.js onder de regelgrens');
const hz = fs.readFileSync(new URL('../game/js/horizon3d.js', import.meta.url), 'utf8');
ok(/depthTest: false, depthWrite: false/.test(hz) && /renderOrder = -8/.test(hz) && /uR\.value = cam\.far \* 0\.9/.test(hz), 'zonder diepte, na de lucht, binnen het verre vlak');
ok(/instanceCount = plan\.n/.test(hz), 'één tekenaanroep voor alle blokken');
ok(/mergeHorizonPlans\(planHorizon\(list\), planHorizonTrees\(treeCells\(\), TILE_M\)\)/.test(hz) && /perfOff\('horizontrees'\)/.test(hz), 'bos in dezelfde lading, uit te zetten met ?perfoff=horizontrees');
const mn = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/setHorizonTiles\(tiles \? tiles\.index\.tiles : null\)/.test(mn), 'main geeft de tegelindex aan de horizon');
console.log(`horizon_test:${n} ok`);
