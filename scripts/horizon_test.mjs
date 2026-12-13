// Horizon-impostors (#1320): planning, afstandsregels, instantiecijfers op de echte plaatsen en de bedrading.
//   node scripts/horizon_test.mjs   (GAME_WORLD=<map met index-provincie.json> voor de echte plaatsen)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planHorizon, boxCount, horizonVisibility, horizonHaze, HORIZON_NEAR_M, HORIZON_FAR_M, HORIZON_MAX_BOXES } from '../game/js/horizonplan.js';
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
// echte plaatsen
const wd = process.env.GAME_WORLD || fileURLToPath(new URL('../game/world', import.meta.url));
const f = path.join(wd, 'index-provincie.json');
if (fs.existsSync(f)) {
  const { builtUp } = await import('../game/js/worldplaces.js');
  const real = JSON.parse(fs.readFileSync(f, 'utf8')).global.places.filter((p) => ['city', 'town', 'village', 'hamlet', 'industrial'].includes(p.kind)).map((p) => ({ ...p, r: builtUp(p).r }));
  const r = planHorizon(real);
  ok(r.n > 500 && r.n < 12000, `echte provincie: ${r.n} blokken uit ${real.length} plaatsen (een tekenaanroep, ${r.n * 12} driehoeken)`);
  console.log(`  echte provincie: ${real.length} plaatsen, ${r.n} blokken, ${r.n * 12} driehoeken, ${((r.pos.byteLength + r.scale.byteLength + r.col.byteLength) / 1024).toFixed(0)} KB`);
} else console.log('  (geen index-provincie.json: echte plaatsen overgeslagen)');
// bedrading
const sc = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
ok(/updateHorizon\(scene, cam, viewDist >= 350 && !perfOff\('horizon'\)\)/.test(sc), 'spellus roept de horizon aan vanaf normaal');
ok(sc.split('\n').length < 4500, 'scene3d.js onder de regelgrens');
const hz = fs.readFileSync(new URL('../game/js/horizon3d.js', import.meta.url), 'utf8');
ok(/depthTest: false, depthWrite: false/.test(hz) && /renderOrder = -8/.test(hz) && /uR\.value = cam\.far \* 0\.9/.test(hz), 'zonder diepte, na de lucht, binnen het verre vlak');
ok(/instanceCount = plan\.n/.test(hz), 'één tekenaanroep voor alle blokken');
console.log(`horizon_test: ${n} ok`);
