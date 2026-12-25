// Gebouwen in vier LOD-niveaus (19-12, docs/LOD-GEBOUWEN.md): N0 detail tot de detailring, N1 massa met dakvorm, N2 blok, N3 HLOD per
// blok, in de verre laag (farlod.js, workers/farmesh.js) met dither op het gebouwmiddelpunt (buildingfade.js). Toetst:
//   1. het register: 4 niveaus, grenzen oplopend bij elke stand, de ondergrenzen van ADR 0079 (detail >= 140 m) ook op Laag;
//   2. de overgang: voor elke afstand en elke pixel van het Bayer-patroon tekent precies één niveau (geen gat, geen dubbel), met en
//      zonder band, en de GLSL volgt dezelfde regel;
//   3. op de echte tegels (GAME_WORLD of de gebouwde wereld): elk gebouw heeft elk niveau precies één keer, het silhouet blijft (de
//      voetafdruk binnen elk niveau, de hoogte binnen de nok), geen kleursprong (N3 schuift hoogstens N3_TINT naar het blokgemiddelde),
//      driehoeken per niveau binnen het budget (N1 2n + 6, N3 <= N2), N0 echt gebouwd met buildBuildingMesh en geaudit in het register,
//      deterministisch, geen NaN;
//   4. HLOD: in een rij van gelijke huizen verdwijnen de gedeelde muren, een doos alleen binnen n3Err;
//   5. ?perfoff=gebouwlod: de oude laag (één gebouwcel zonder lodLvl).
//   node scripts/gebouwlod_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { worldDir } from './lib/worldlocator.mjs';

const R = await import('../game/js/lodregistry.js');
const BF = await import('../game/js/buildingfade.js');
const FM = await import('../game/js/workers/farmesh.js');
const LIB = await import('./lib/gebouwlod_lib.mjs');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// --- 1. register --------------------------------------------------------------------------------------------------------------
const K = R.LOD_KINDS.building;
ok(K.lod.grenzen.length === 3, 'gebouwen: vier niveaus (drie grenzen)');
ok(R.lodSpecError('building') === null, `de opgave klopt (${R.lodSpecError('building')})`);
for (const preset of ['laag', 'middel', 'vlot', 'hoog']) {
  const g = R.lodDistances('building', R.lodScaleFor(preset));
  ok(g[0] < g[1] && g[1] < g[2], `${preset}: grenzen oplopend (${g.join('/')})`);
  ok(g[0] >= 140, `${preset}: N0 houdt de detailondergrens van ADR 0079 (${g[0]} >= 140 m)`);
  for (const R0 of [100, 140, 160, 170]) {
    const [e1, e2] = R.buildingFarEdges(R.lodScaleFor(preset), R0);
    ok(e1 >= R0 + R.BUILDING_N1_MIN && e2 > e1 + K.lod.band, `${preset}, ring ${R0}: wissels ${e1}/${e2} na de ring en een band uit elkaar`);
  }
}
for (const k of ['landmark', 'hero', 'kit', 'building5000']) ok(R.LOD_KINDS[k] && R.lodSpecError(k) === null, `soort ${k} staat in het register`);
ok(R.LOD_KINDS.hero.lod.grenzen.length === 3 && R.LOD_KINDS.kit.lod.grenzen.length === 2 && R.LOD_KINDS.building5000.lod.grenzen.length === 2, 'hero 4, kit 3, TOP 5000 3 niveaus');
ok(R.auditLodModel({ kind: 'building5000', name: 'x', tris: [3000, 500, 80], cull: false }).length === 0, 'TOP 5000 binnen het budget is in orde');
ok(R.auditLodModel({ kind: 'building5000', name: 'x', tris: [3000, 1200, 80], cull: false }).length === 1, 'TOP 5000 met N1 boven 800 faalt');
ok(R.auditLodModel({ kind: 'building', name: 'x', tris: [2000, 40, 30], cull: false }).some((s) => s.includes('niveaus')), 'een gebouw met 3 niveaus faalt');

// --- 2. overgang zonder gat en zonder dubbel ---------------------------------------------------------------------------------------
const bayers = [];
for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) bayers.push(BF.bayer4(x, y));
// de vensters van een gebouw: met of zonder N1, met of zonder N3 (zoals farmesh.js buildingLevels ze kiest)
const configs = [[false, false], [true, false], [false, true], [true, true]].map(([n1, n3]) => {
  const w = [];
  if (n1) w.push([1, 1]);
  w.push([n1 ? 2 : 1, n3 ? 2 : 3]);
  if (n3) w.push([3, 3]);
  return { n1, n3, w };
});
let checked = 0;
for (const [R0, B] of [[170, BF.BUILDING_FADE_BAND], [140, BF.BUILDING_FADE_BAND], [170, 0]]) {
  const [e1, e2] = R.buildingFarEdges(1, R0);
  for (const band of [K.lod.band, 0]) {
    const edges = [R0, e1, e2], bands = [B, band, band];
    for (const c of configs) {
      for (let d = 0; d < 1000; d += 0.25) {
        for (const bay of bayers) {
          let count = d <= R0 && BF.detailShows(bay, BF.buildingFadeT(d, R0, B), B) ? 1 : 0; // N0: het detailgebouw staat tot de ring
          for (const [f, l] of c.w) if (BF.farLevelShows(bay, d, f, l, edges, bands)) count++;
          if (count !== 1) assert.fail(`ring ${R0}, band ${band}, N1 ${c.n1}, N3 ${c.n3}: op ${d} m bayer ${bay.toFixed(3)} tekenen ${count} niveaus`);
          checked++;
        }
      }
    }
  }
}
ok(checked > 1e6, `elke pixel van precies één niveau (${checked} gevallen)`);
// verder weg nooit een nabijer niveau: het niveau dat de meeste pixels heeft, loopt op met de afstand
ok(BF.GLSL_FAR_LEVEL_VERT.includes('uBldLvl') && BF.GLSL_FAR_FRAG.includes('>= 1.0 - vFarOut') && BF.GLSL_FAR_FRAG.includes('< 1.0 - vFarFade'), 'GLSL: dezelfde aanvullende drempels als farLevelShows');
ok(BF.GLSL_FAR_LEVEL_VERT.includes('step(le, lodDist)'), 'GLSL: zonder band de harde wissel op de grens (zoals farLevelT)');

// --- 4. HLOD synthetisch: een rij van drie gelijke huizen, een lager huis, een L-vorm ----------------------------------------------
{
  const rows = [
    { pts: [[0, 0], [6, 0], [6, 10], [0, 10]], h: 3 }, { pts: [[6, 0], [12, 0], [12, 10], [6, 10]], h: 3 }, { pts: [[12, 0], [18, 0], [18, 10], [12, 10]], h: 3 },
    { pts: [[18, 0], [24, 0], [24, 10], [18, 10]], h: 1 },
    { pts: [[40, 0], [50, 0], [50, 9], [49, 9], [49, 10], [40, 10]], h: 2 }, // een hoek van 1 m mist
  ];
  const { input, list } = LIB.packBuildings(rows);
  ok(list.length === 5, 'vijf gebouwen ingepakt');
  const { info } = LIB.buildTile(input, { n3Err: 0.64 });
  ok(info[0].hidden === 1 && info[1].hidden === 2 && info[2].hidden === 1, `de rij verliest zijn gedeelde muren (${info.slice(0, 3).map((i) => i.hidden)})`);
  ok(info[2].hidden === 1 && info[3].hidden === 1, 'het lagere huis verliest alleen de muur tegen de hogere buur, de hogere houdt de zijne');
  ok(!info[4].boxed, 'een uitsparing van 1 m wordt op 0,64 m toegestane fout geen doos');
  const big = LIB.buildTile(input, { n3Err: 7 }).info;
  ok(big[4].boxed, 'met een grote toegestane fout wel');
}

// --- 5. ?perfoff=gebouwlod: de oude laag -----------------------------------------------------------------------------------------
{
  const { input } = LIB.packBuildings([{ pts: [[0, 0], [6, 0], [6, 10], [0, 10]], h: 3 }]);
  const old = FM.farTile({ ...input, levels: 0 }).result;
  ok(old.building && !old.building.attrs.lodLvl && !('building2' in old), 'zonder niveaus één gebouwcel zonder lodLvl (de terugval op 2 niveaus)');
  globalThis.location = { search: '?perfoff=gebouwlod' };
  const DF = await import('../game/js/devflags.js?gebouwlod');
  ok(DF.perfOff('gebouwlod'), '?perfoff=gebouwlod wordt gelezen');
  delete globalThis.location;
  const src = (await import('node:fs')).readFileSync(new URL('../game/js/farlod.js', import.meta.url), 'utf8');
  ok(src.includes("buildingLevelsOn = () => !perfOff('gebouwlod')") && src.includes('const levels = buildingLevelsOn() && J.b.length ? 1 : 0'), 'farlod.js bouwt de niveaus alleen zonder ?perfoff=gebouwlod');
}

// --- 3. de echte tegels ----------------------------------------------------------------------------------------------------------
const dir = worldDir();
if (!dir) { console.log(`gebouwlod_test: ${n} controles groen (SKIP echte tegels: geen gebouwde wereld)`); process.exit(0); }
const L = await import('./perf/renderstream_lib.mjs');
const W = L.openWorld(dir);
if (!W) { console.log(`gebouwlod_test: ${n} controles groen (SKIP echte tegels: geen wereld met de provincie)`); process.exit(0); }
const paths = L.cameraPaths(W, 12);
const MB = await import('../game/js/models3d_buildings.js');
const LM = await import('../game/js/landmarks3d.js');
const spots = [['stad', paths.stad[0]], ['stad2', paths.stad[Math.floor(paths.stad.length / 2)]], ['a7', paths.a7 && paths.a7[2]], ['ring', paths.ring[3]]].filter((s) => s[1]);
let total = 0, n1s = 0, n3s = 0, boxes = 0, sum = { n2: 0, n3: 0, n3full: 0 }, colMax = 0;
const registered = [];
for (const [name, p] of spots) {
  const g = L.gather(W, p.x, p.y, 200);
  const { input, list } = LIB.packBuildings(g.buildings);
  const a = LIB.buildTile(input), b = LIB.buildTile(input);
  for (const k of ['building1', 'building2', 'building3']) {
    const x = a.res[k], y = b.res[k];
    ok(!!x === !!y && (!x || (Buffer.compare(Buffer.from(x.attrs.position.array.buffer), Buffer.from(y.attrs.position.array.buffer)) === 0 && Buffer.compare(Buffer.from(x.index.buffer), Buffer.from(y.index.buffer)) === 0)), `${name}: ${k} deterministisch`);
  }
  const { map, nan } = LIB.perBuilding(a.res);
  ok(nan === 0, `${name}: geen NaN`);
  ok(list.length > 50, `${name}: genoeg gebouwen (${list.length})`);
  let missing = 0, overlap = 0, silBad = 0, heightBad = 0, budget = 0;
  list.forEach((it, i) => {
    const e = map.get(it.cx.toFixed(3) + ',' + it.cy.toFixed(3));
    if (!e) { missing++; return; }
    // elk niveau 1..3 precies één keer gedekt door de vensters van dit gebouw
    // (de verborgen muren van N3 zijn quads van het blok die bij N2 ophouden: een deelvenster met dezelfde start telt niet apart)
    const cover = [0, 0, 0, 0];
    const wins = [...e.wins].map((w) => w.split('-').map(Number));
    for (const [f, l] of wins) {
      if (wins.some(([f2, l2]) => f2 === f && l2 > l)) continue;
      for (let q = f; q <= l; q++) cover[q]++;
    }
    if (cover[1] !== 1 || cover[2] !== 1 || cover[3] !== 1) overlap++;
    const inf = a.info[i];
    total++; if (inf.n1) n1s++; if (inf.n3) n3s++; if (inf.boxed) boxes++;
    // silhouet: de voetafdruk (N2) ligt binnen N1 en N3, en die zijn hoogstens zo groot als de kleinste doos (+ overstek 0)
    const b2 = e.box[2];
    for (const q of [1, 3]) {
      const bq = e.box[q];
      if (bq[0] > b2[0] + 1e-3 || bq[1] < b2[1] - 1e-3 || bq[2] > b2[2] + 1e-3 || bq[3] < b2[3] - 1e-3) silBad++;
      const area2 = (b2[1] - b2[0]) * (b2[3] - b2[2]), areaQ = (bq[1] - bq[0]) * (bq[3] - bq[2]);
      if (areaQ > area2 * 2.2 + 4) silBad++;
    }
    if (inf.n1 && !(e.box[1][4] >= e.box[2][4] - 1e-3 && e.box[1][4] <= e.box[2][4] + it.style.ridge * 0.4 + 1e-3)) heightBad++;
    if (Math.abs(e.box[3][4] - e.box[2][4]) > 1e-3) heightBad++;
    // budgetten: N1 hoogstens 2n + 6, N3 hoogstens N2
    if ((inf.n1 && e.tris[1] > FM.levelTris.n1Roof(it.n)) || e.tris[3] > e.tris[2]) budget++;
    // kleur: N3 schuift hoogstens N3_TINT van de weg naar het blokgemiddelde (in 8-bit, per kanaal over het gebouw gemiddeld)
    if (inf.n3) {
      const c2 = e.col[2], c3 = e.col[3];
      for (let ch = 0; ch < 3; ch++) colMax = Math.max(colMax, Math.abs(c2[ch] / c2[3] - c3[ch] / c3[3]));
    }
    sum.n2 += e.tris[2]; sum.n3 += e.tris[3];
    // een hero-pand (ADR 0077) is van dichtbij een eigen model met eigen vier niveaus: de driehoeken van de groep zijn dan alleen de
    // doorgangen, niet N0 (dat stond als 'LOD1 scheelt -138%'); die niveaus keurt de hero-kant zelf
    if (registered.length < 120 && i % 3 === 0 && !LM.isHeroBuilding(it.b) && !LM.isHeroCovered(it.b)) {
      const mesh = MB.buildBuildingMesh(it.b);
      let t0 = 0;
      mesh.traverse((o) => { if (o.isMesh) t0 += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      if (t0 > 0) registered.push({ kind: 'building', name: `${name}#${i}`, tris: [t0, e.tris[1], e.tris[2], e.tris[3]], cull: false, silhouette: false });
    }
  });
  ok(missing === 0, `${name}: elk gebouw staat in de verre laag (${missing} ontbreken)`);
  ok(overlap === 0, `${name}: elk gebouw heeft N1, N2 en N3 elk precies één keer (${overlap} fout)`);
  ok(silBad === 0, `${name}: silhouet: de voetafdruk binnen elk niveau, geen niveau ruim groter (${silBad} fout)`);
  ok(heightBad === 0, `${name}: hoogte: N1 tussen het blok en de nok, N3 even hoog als N2 (${heightBad} fout)`);
  ok(budget === 0, `${name}: driehoeken per niveau binnen het budget (${budget} fout)`);
}
ok(colMax <= 255 * FM.N3_TINT + 1, `geen kleursprong buiten N3_TINT naar het blokgemiddelde (grootste ${colMax.toFixed(1)} van 255)`);
ok(n1s > total * 0.05, `een deel van de gebouwen heeft een dakvorm in N1 (${n1s} van ${total})`);
ok(sum.n3 < sum.n2 * 0.97, `N3 is lichter dan N2 (${sum.n2} -> ${sum.n3} driehoeken)`);
const issues = R.auditLod(registered);
ok(registered.length >= 60 && issues.length === 0, `N0 echt gebouwd en geaudit: ${registered.length} gebouwen, ${issues.length} fouten${issues.length ? ': ' + issues.slice(0, 3).join('; ') : ''}`);
const avg = (L0) => Math.round(registered.reduce((s, m) => s + m.tris[L0], 0) / registered.length);
console.log(`gebouwlod_test: ${n} controles groen; ${total} gebouwen, ${n1s} met dakvorm (N1), ${n3s} met HLOD (N3), waarvan ${boxes} als doos; gemiddeld N0 ${avg(0)} / N1 ${avg(1)} / N2 ${avg(2)} / N3 ${avg(3)} driehoeken`);
