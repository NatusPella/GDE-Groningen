// Het gebouwdetailpakket (game/js/buildingdetail.js): data per tijdperk x type, de uitvoer op een straat van 40 panden, en de begrenzingen:
// extra driehoeken per pand en per straat (cap per kwaliteitsstand, scenebudget 150.000), bouwtijd per pand, de LOD-afstand,
// de schakelaar ?perfoff=gebouwdetail, determinisme (zelfde pand, zelfde pakket) en eindige geometrie.
//   node scripts/buildingdetail_test.mjs [--list]
import './node3d.mjs';

const G = await import('../game/js/buildingdetail.js');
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
// opwarmen: de eerste bouw laadt de gedeelde tabellen (gebouwprofiel, gevelkleur); dat telt niet als bouwtijd per pand
M.buildBuildingMesh(straat(9000)[0]);
for (const level of ['hoog', 'middel', 'laag']) {
  G.setBuildingDetailLevel(level);
  const L = G.buildingDetailLevel();
  const ts = straat(level === 'hoog' ? 3000 : level === 'middel' ? 4000 : 5000);
  const census = {};
  let draws = 0, nodes = 0;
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
      draws += ex.groups.filter((q) => q.count > 0).length; nodes += 3; // de LOD, het mesh en de lege knoop
      ok(ex.groups.length <= 2, `${b.id}: ${ex.groups.length} materiaalgroepen`);
      ok(t3 <= L.cap, `${b.id}: ${t3} driehoeken boven de cap ${L.cap}`);
    } else ok(!lod, `${b.id}: LOD zonder geometrie`);
  }
  res[level] = { tris, maxTris, withExtra, maxMs: +maxMs.toFixed(1), totalMs: +(performance.now() - t0).toFixed(0), perPand: withExtra ? Math.round(tris / withExtra) : 0, draws, nodes, census };
  ok(nan === 0, `${level}: niet-eindige posities`);
  ok(tris <= G.SCENE_TRI_BUDGET, `${level}: ${tris} extra driehoeken voor 40 panden boven het scenebudget`);
  ok(draws <= withExtra * 2 && nodes <= withExtra * 3, `${level}: ${draws} draw calls en ${nodes} knopen voor ${withExtra} panden`);
  if (level === 'laag') ok(withExtra === 0 && tris === 0, 'laag: geen extra geometrie');
  else ok(withExtra >= 30, `${level}: ${withExtra} van 40 panden kregen detail`);
}
ok(res.hoog.tris > res.middel.tris, 'hoog heeft meer detail dan middel', JSON.stringify(res));
ok(res.hoog.maxMs <= 40, `bouwtijd per pand ${res.hoog.maxMs} ms (budget ${G.BUILD_MS_BUDGET} ms voor het pakket, ruim 40 ms met de hele gevel in node)`);
ok(res.hoog.totalMs / 40 <= 10, `gemiddeld ${(res.hoog.totalMs / 40).toFixed(1)} ms per pand met de hele gevel en het pakket (budget ${G.BUILD_MS_BUDGET} ms voor het pakket)`);
// 3. de schakelaar
G.setBuildingDetailLevel('hoog');
globalThis.window = globalThis.window || globalThis;
globalThis.window.__perfOffDyn = new Set(['gebouwdetail']);
ok(!G.buildingDetailOn(), '?perfoff=gebouwdetail zet het pakket uit');
const off = straat(6000)[0]; M.buildBuildingMesh(off);
ok(!off._geo3dParts.extra, 'uitgeschakeld: geen extra geometrie');
globalThis.window.__perfOffDyn = new Set();
ok(G.buildingDetailOn(), 'weer aan zonder de schakelaar');
// 4. determinisme op geometrie
const s1 = straat(7500), s2 = straat(7500);
for (let i = 0; i < 6; i++) { M.buildBuildingMesh(s1[i]); M.buildBuildingMesh(s2[i]); ok((s1[i]._geo3dParts.extraTris || 0) === (s2[i]._geo3dParts.extraTris || 0), `pand ${i}: zelfde driehoeken bij twee bouwbeurten`); }

// 5. geen z-fighting: driehoeken van het pakket die in hetzelfde vlak liggen als een driehoek van de gevel (of van het pakket zelf), met een andere
// kleur en een overlap, flikkeren. Vlakken op 1 cm, dubbelzijdig materiaal telt beide kanten.
function planes(geo, tag, out) {
  const pos = geo.attributes.position, col = geo.attributes.color;
  for (let i = 0; i < pos.count; i += 3) {
    const a = [pos.getX(i), pos.getY(i), pos.getZ(i)], b = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)], c = [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue; nx /= l; ny /= l; nz /= l;
    if (nx < -1e-6 || (Math.abs(nx) < 1e-6 && (ny < -1e-6 || (Math.abs(ny) < 1e-6 && nz < 0)))) { nx = -nx; ny = -ny; nz = -nz; }
    const key = `${Math.round(nx * 50)},${Math.round(ny * 50)},${Math.round(nz * 50)},${Math.round((nx * a[0] + ny * a[1] + nz * a[2]) / 0.01)}`;
    if (!out.has(key)) out.set(key, []);
    out.get(key).push({ tag, a, b, c, n: [nx, ny, nz], col: [col.getX(i), col.getY(i), col.getZ(i)] });
  }
}
function inside(p, t) {
  const ax = Math.abs(t.n[0]) > 0.5 ? [1, 2] : Math.abs(t.n[1]) > 0.5 ? [0, 2] : [0, 1];
  const s = (p1, p2, p3) => (p1[ax[0]] - p3[ax[0]]) * (p2[ax[1]] - p3[ax[1]]) - (p2[ax[0]] - p3[ax[0]]) * (p1[ax[1]] - p3[ax[1]]);
  const d1 = s(p, t.a, t.b), d2 = s(p, t.b, t.c), d3 = s(p, t.c, t.a);
  return !((d1 < -1e-6 || d2 < -1e-6 || d3 < -1e-6) && (d1 > 1e-6 || d2 > 1e-6 || d3 > 1e-6));
}
{
  G.setBuildingDetailLevel('hoog');
  let hits = 0, checked = 0;
  for (const b of straat(9000).slice(0, 30)) {
    M.buildBuildingMesh(b);
    const P0 = b._geo3dParts;
    if (!P0.extra) continue;
    const moved = P0.extraMoved; // het extra mesh staat rond het pandmiddelpunt: terug naar wereldmeters
    const ex = P0.extra.clone();
    if (moved) { const bb = b.bounds; ex.translate((bb[0] + bb[2]) / 2, 0, (bb[1] + bb[3]) / 2); }
    const m = new Map();
    planes(P0.detail, 'g', m); planes(ex, 'x', m);
    for (const list of m.values()) {
      if (list.length < 2 || list.length > 300) continue;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const A = list[i], Bq = list[j];
        if (A.tag === 'g' && Bq.tag === 'g') continue;
        if (Math.abs(A.col[0] - Bq.col[0]) < 3 && Math.abs(A.col[1] - Bq.col[1]) < 3 && Math.abs(A.col[2] - Bq.col[2]) < 3) continue;
        const ca = [(A.a[0] + A.b[0] + A.c[0]) / 3, (A.a[1] + A.b[1] + A.c[1]) / 3, (A.a[2] + A.b[2] + A.c[2]) / 3], cb = [(Bq.a[0] + Bq.b[0] + Bq.c[0]) / 3, (Bq.a[1] + Bq.b[1] + Bq.c[1]) / 3, (Bq.a[2] + Bq.b[2] + Bq.c[2]) / 3];
        checked++;
        if (inside(ca, Bq) || inside(cb, A)) hits++;
      }
    }
  }
  ok(hits <= 6, `z-fighting tussen pakket en gevel: ${hits} paren (van ${checked} vlakgelijke paren)`);
  console.log(`z-fighting pakket tegen gevel: ${hits} paren`);
}
console.log('extra driehoeken per straat van 40 panden:', JSON.stringify(res));
console.log(`buildingdetail_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
