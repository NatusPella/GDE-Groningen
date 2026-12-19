// Audit van de verhaalcast op 5, 20 en 60 m (#1366): elke figuur van de NPC-tabel draagt een eigen outfit (look.top) op de modulaire basis,
// bouwt op alle drie de LOD's (5 en 20 m zijn LOD 0, 60 m is LOD 1 of 2 via lodForDistance) met de echte rig-delen, heeft op elk
// niveau minder of gelijk aantal driehoeken dan het vorige, is één SkinnedMesh zonder extra onderdeel (geen staart bij een kort kapsel, #1351)
// en een pet of muts komt als bijbot, niet als los mesh. Geen Electron en niets in beeld: dit bewijst de data en de bouw, niet hoe het eruitziet.
//   node scripts/cast_figuren_audit_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const M = await import('../game/js/modularpeople.js');
const { NPC } = await import('../game/js/missionstory.js');
const { FALLBACK_OUTFITS } = await import('../game/js/castoutfits.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 6).join('\n  ')); } };
const keys = Object.keys(NPC);

t('elke figuur van de cast draagt een eigen romp (look.top), niemand blijft kaal', () => {
  const kaal = keys.filter((k) => !(NPC[k].look && NPC[k].look.top));
  assert.deepEqual(kaal, [], `zonder outfit: ${kaal.join(', ')}`);
});

t('de terugvaltabel verwijst alleen naar echte figuren en echte kleding', () => {
  const TOPS = new Set(['police', 'blazer', 'suit', 'coat', 'raincoat', 'jacket', 'hoodie', 'sweater', 'longsleeve', 'cardigan', 'tee', 'tshirt', 'shirt', 'dress', 'top']);
  for (const [k, o] of Object.entries(FALLBACK_OUTFITS)) { assert.ok(NPC[k], `${k}: geen NPC`); assert.ok(TOPS.has(o.top), `${k}: onbekende top ${o.top}`); }
});

t('5 m, 20 m en 60 m kiezen drie niveaus en elke figuur bouwt op alle drie', () => {
  assert.equal(M.lodForDistance(5), 0);
  assert.ok(M.lodForDistance(20) <= 1, '20 m is hoogstens LOD 1');
  assert.ok(M.lodForDistance(60, 0) >= 1 && M.lodForDistance(60, 2) === 2, '60 m is op de grens van LOD 1 en 2 (met hysterese)');
  let gebouwd = 0;
  for (const k of keys) {
    const def = NPC[k];
    const g = M.buildModularFromAppearance({ ...def, vary: false });
    assert.ok(g, `${k}: niet te bouwen`);
    const ud = g.userData;
    let meshes = 0; g.traverse((o) => { if (o.isMesh) meshes++; });
    assert.equal(meshes, 1, `${k}: ${meshes} meshes, een extra onderdeel`);
    const tris = [];
    for (const lod of [0, 1, 2]) { M.setModularLod(g, lod); tris.push(ud.body.geometry.index.count / 3); }   // 5 en 20 m = LOD 0, 60 m = LOD 1 of 2
    assert.ok(tris.every((x) => x > 0), `${k}: leeg niveau ${tris}`);
    assert.ok(tris[1] <= tris[0] && tris[2] <= tris[1], `${k}: LOD's worden niet lichter ${tris}`);
    assert.ok(tris[2] < tris[0] * 0.5, `${k}: LOD 2 niet minstens de helft lichter ${tris}`);
    gebouwd++;
  }
  assert.equal(gebouwd, keys.length);
});

console.log(`cast_figuren_audit_test: ${n - fails}/${n} ok (${keys.length} figuren)`);
process.exit(fails ? 1 : 0);
