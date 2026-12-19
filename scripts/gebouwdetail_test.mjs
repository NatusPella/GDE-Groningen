// Het gebouwdetailpakket (game/js/gebouwdetail.js): data per tijdperk x type, de uitvoer op een straat van 40 panden, en de begrenzingen:
// extra driehoeken per pand en per straat (cap per kwaliteitsstand, scenebudget 150.000), bouwtijd per pand, de LOD-afstand,
// de schakelaar ?perfoff=gebouwdetail, determinisme (zelfde pand, zelfde pakket) en eindige geometrie.
//   node scripts/gebouwdetail_test.mjs [--list]
import './node3d.mjs';

const G = await import('../game/js/gebouwdetail.js');
const M = await import('../game/js/models3d_buildings.js');
const THREE = await import('three');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 1. het pakket is data: elk tijdperk en type geeft onderdelen die bestaan
for (const [arch, table] of Object.entries(G.PACKAGES)) {
  for (const [era, list] of Object.entries(table)) for (const [part, p, tier] of list) {
    ok(G.PART_NAMES.includes(part), `pakket ${arch}/${era}: onbekend onderdeel ${part}`);
    ok(p > 0 && p <= 1 && (tier === 1 || tier === 2), `pakket ${arch}/${era}/${part}: kans of tier`);
  }
}
ok(G.packageFor('industrial', 1).length === 0 && G.packageFor('church', 1).length === 0, 'industrie en kerk krijgen geen pakket (eigen modellen)');
const a = G.choosePartsFor({ archetype: 'house', era: 1, seed: 7, tier: 2 }), b = G.choosePartsFor({ archetype: 'house', era: 1, seed: 7, tier: 2 });
ok(JSON.stringify(a) === JSON.stringify(b), 'dezelfde plek geeft hetzelfde pakket (Samen spelen)');
ok(G.choosePartsFor({ archetype: 'house', era: 1, seed: 7, tier: 1 }).every((p) => !['erker', 'luiken', 'potten', 'windveer'].includes(p)), 'tier 1 laat de zware onderdelen weg');
ok(G.choosePartsFor({ archetype: 'house', era: 4, hist: true, seed: 3, tier: 2 }).includes('goot'), 'monumentgebied krijgt het historische pakket');

// 2. een straat van 40 panden: twee rijen van 20 rijtjeshuizen, per tijdperk een stuk
function straat(offset = 0) {
  const out = [];
  for (let i = 0; i < 40; i++) {
    const x = (i % 20) * 6 + offset, y = Math.floor(i / 20) * 30 + offset;
    const pts = [[x, y], [x + 6, y], [x + 6, y + 9], [x, y + 9]];
    const year = [1880, 1925, 1955, 1978, 2005][Math.floor(i / 8)];
    out.push({ id: `s${offset}-${i}`, type: i % 10 === 9 ? 'apartments' : 'house', pts, h: i % 10 === 9 ? 3 : 2, hm: i % 10 === 9 ? 11 : 8, year, bounds: [x, y, x + 6, y + 9], sd: [x + 3, y + 4.5] });
  }
  return out;
}
const res = {};
for (const level of ['hoog', 'middel', 'laag']) {
  G.setGebouwdetailLevel(level);
  const L = G.gebouwdetailLevel();
  const ts = straat(level === 'hoog' ? 3000 : level === 'middel' ? 4000 : 5000);
  const census = {};
  let tris = 0, maxTris = 0, maxMs = 0, withExtra = 0, nan = 0;
  const t0 = performance.now();
  for (const b of ts) {
    const t = performance.now();
    const grp = M.buildBuildingMesh(b);
    maxMs = Math.max(maxMs, performance.now() - t);
    const ex = b._geo3dParts && b._geo3dParts.extra;
    const lod = grp && grp.userData.gebouwdetail;
    if (ex) {
      withExtra++;
      for (const p of b._geo3dParts.extraParts) census[p] = (census[p] || 0) + 1;
      const t3 = ex.attributes.position.count / 3;
      tris += t3; maxTris = Math.max(maxTris, t3);
      const pos = ex.attributes.position.array;
      for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) { nan++; break; }
      ok(!!lod && lod.isLOD && lod.levels.length === 2 && lod.levels[1].distance === L.dist, `${b.id}: THREE.LOD met afstand ${L.dist}`);
      ok(t3 <= L.cap, `${b.id}: ${t3} driehoeken boven de cap ${L.cap}`);
    } else ok(!lod, `${b.id}: LOD zonder geometrie`);
  }
  res[level] = { tris, maxTris, withExtra, maxMs: +maxMs.toFixed(1), totalMs: +(performance.now() - t0).toFixed(0), perPand: withExtra ? Math.round(tris / withExtra) : 0, census };
  ok(nan === 0, `${level}: niet-eindige posities`);
  ok(tris <= G.SCENE_TRI_BUDGET, `${level}: ${tris} extra driehoeken voor 40 panden boven het scenebudget`);
  if (level === 'laag') ok(withExtra === 0 && tris === 0, 'laag: geen extra geometrie');
  else ok(withExtra >= 30, `${level}: ${withExtra} van 40 panden kregen detail`);
}
ok(res.hoog.tris > res.middel.tris, 'hoog heeft meer detail dan middel', JSON.stringify(res));
ok(res.hoog.maxMs <= 40, `bouwtijd per pand ${res.hoog.maxMs} ms (budget ${G.BUILD_MS_BUDGET} ms voor het pakket, ruim 40 ms met de hele gevel in node)`);
// 3. de schakelaar
G.setGebouwdetailLevel('hoog');
globalThis.window = globalThis.window || globalThis;
globalThis.window.__perfOffDyn = new Set(['gebouwdetail']);
ok(!G.gebouwdetailOn(), '?perfoff=gebouwdetail zet het pakket uit');
const off = straat(6000)[0]; M.buildBuildingMesh(off);
ok(!off._geo3dParts.extra, 'uitgeschakeld: geen extra geometrie');
globalThis.window.__perfOffDyn = new Set();
ok(G.gebouwdetailOn(), 'weer aan zonder de schakelaar');
// 4. determinisme op geometrie
const s1 = straat(7500), s2 = straat(7500);
for (let i = 0; i < 6; i++) { M.buildBuildingMesh(s1[i]); M.buildBuildingMesh(s2[i]); ok((s1[i]._geo3dParts.extraTris || 0) === (s2[i]._geo3dParts.extraTris || 0), `pand ${i}: zelfde driehoeken bij twee bouwbeurten`); }
console.log('extra driehoeken per straat van 40 panden:', JSON.stringify(res));
console.log(`gebouwdetail_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
