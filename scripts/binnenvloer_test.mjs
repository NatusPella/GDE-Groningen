// F3p (kwaliteitsronde 0.70, #1460): geen straat of stoep door de vloer van een binnenset. Een kamer met een eigen vloer (een binnenset
// van een missiestap, de set van een cutscene, Beppe's kamer) staat los op de straat, met de vloer op het maaiveld (daar staat de speler).
// De straatlagen van roadsurface.js liggen 2 tot 16 cm hoger (wegdek, stoep met stoeprand, markering) en winnen met hun polygonOffset ook
// van een vloer die een paar cm omhoog gaat: in de kroeg en de garage in de Herestraat lag de bestrating over de vloer (F3m, beelden 6 en 8).
// De oplossing: het volume van zo'n kamer heeft een `floor`, en de straatlagen snijden zich daar weg (interiorcutshader.js streetCutFrom).
// Deze test bewaakt de vloerhoogte tegen het getekende oppervlak, voor elke binnenset (dezelfde lijst als binnenwanden_test):
//   1. elk getekend straatpunt boven de vloer (wegdek, stoep, stoeprand, markering, ook op een helling onder de kamer) valt in de snede;
//   2. buiten de kamer, en in een hal van een echt pand (geen eigen vloer), blijft de straat staan; de gewone lagen snijden zoals altijd;
//   3. de straatlagen dragen de straatsnede (roadsurface.js makeMaterial) en elke kamer met een eigen vloer meldt die vloer aan.
//   node scripts/binnenvloer_test.mjs
import './node3d.mjs';
import { readFileSync } from 'node:fs';

const THREE = await import('three');
const SS = await import('../game/js/stagesets.js');
const B = await import('../game/js/binnenset.js');
const SH = await import('../game/js/interiorcutshader.js');
const Z = await import('../game/js/interiorvolume.js');
const RS = await import('../game/js/roadsurface.js');
const CUT = await import('../game/js/interiorcut3d.js');

let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// de getekende straat boven het maaiveld z: elke laag van roadGroup plus de stoeprand en de dikste verflaag
const L = RS.STREET_LIFT;
// (plus het routelint van de navigatie, scene3d/routeribbon3d.js, op 0,045 m)
const drawn = (z) => [z + L.road, z + L.sidewalk, z + L.sidewalk + RS.KERB_TOP_LIFT, z + L.marking, z + L.marking + 0.008, z + L.road - 0.004, z + 0.045];
ok(Math.max(...drawn(0)) > 0.15 && Math.min(...drawn(0)) > 0, 'de straatlagen liggen boven het maaiveld (tot de stoeprand op ~16 cm)', drawn(0).join(' '));

// --- 1 en 2. elke binnenset, op vlakke grond en op een helling (de vloer = het hoogste grondmonster, roomspec.js roomBaseHeight) ------
const grounds = { vlak: () => 0, helling: (x, y) => 0.04 * (x - 1000) + 0.02 * (y - 2000) };
for (const [gname, gfn] of Object.entries(grounds)) {
  for (const kind of SS.STAGE_SETS) {
    Z.clearInteriorVolumes();
    const scene = new THREE.Scene();
    const world = { map: { groundHeightAt: (x, y) => gfn(x, y) } };
    const set = SS.buildStageSet(world, kind, { x: 1000, y: 2000, angle: 0 }, scene, { noReal: true, gebouwOk: true, noSearch: true });
    if (!set) { ok(false, `${kind} (${gname}): de set wordt gebouwd`); continue; }
    const vols = Z.interiorVolumes();
    const vol = vols.find((v) => v.id === 'binnenset');
    ok(vol && vol.floor === set.base, `${kind} (${gname}): het volume kent de vloerhoogte van de kamer`, vol && `${vol.floor} ${set.base}`);
    const A = [], Bv = [], S = [];
    const nv = SH.packVolumes(vols, A, Bv, null, S);
    const fp = B.setFootprint(kind, set.layout);
    let door = 0, punten = 0, buitenWeg = 0, buitenPunten = 0, onder = 0;
    for (let u = -fp.hw + 0.05; u <= fp.hw - 0.05; u += 0.25) {
      for (let v = -fp.hd + 0.05; v <= fp.hd - 0.05; v += 0.25) {
        const x = fp.cx + u, y = fp.cy + v, g = gfn(x, y);
        for (const h of drawn(g)) {
          if (h <= set.base) { onder++; continue; } // onder de vloer: de vloer dekt hem
          punten++;
          if (!SH.insideVolumes(nv, A, Bv, x, h, y, S)) door++;
        }
      }
    }
    ok(punten > 0 || gname === 'helling', `${kind} (${gname}): er ligt straat boven de vloer om te toetsen`, `${punten}`);
    ok(door === 0, `${kind} (${gname}): geen getekend straatpunt boven de vloer blijft staan`, `${door}/${punten} door`);
    // tot STREET_WALL_MARGIN buiten de wanden gaat de straat ook (geen streep langs de plint), daarna blijft hij
    for (const [u, v] of [[fp.hw + 0.3, 0], [-fp.hw - 0.3, 0], [0, fp.hd + 0.3], [0, -fp.hd - 0.3]]) {
      const x = fp.cx + u, y = fp.cy + v;
      for (const h of drawn(gfn(x, y))) if (h > set.base && !SH.insideVolumes(nv, A, Bv, x, h, y, S)) door++;
    }
    ok(door === 0, `${kind} (${gname}): ook vlak achter de wand (de naad met de vloer) is de straat weg`, `${door}`);
    for (const [u, v] of [[fp.hw + 0.6, 0], [-fp.hw - 0.6, 0], [0, fp.hd + 0.6], [0, -fp.hd - 0.6]]) {
      const x = fp.cx + u, y = fp.cy + v;
      for (const h of drawn(gfn(x, y))) { buitenPunten++; if (SH.insideVolumes(nv, A, Bv, x, h, y, S)) buitenWeg++; }
    }
    ok(buitenWeg === 0, `${kind} (${gname}): de straat buiten de kamer blijft staan`, `${buitenWeg}/${buitenPunten}`);
    // de gewone lagen (meubilair, bomen, peuken en putdeksels die plat op de straat liggen) snijden in een kamer met een eigen vloer vanaf
    // dezelfde hoogte als de straat: niets van de straat ligt nog op de vloer
    ok(SH.insideVolumes(nv, A, Bv, fp.cx, set.base + 0.008, fp.cy) && SH.insideVolumes(nv, A, Bv, fp.cx, set.base + 0.5, fp.cy), `${kind} (${gname}): ook wat plat op de straat ligt (gewone laag) is weg`);
    // en ver onder de vloer (een tunnel) blijft de straat ook
    ok(!SH.insideVolumes(nv, A, Bv, fp.cx, set.base - 3, fp.cy, S), `${kind} (${gname}): een weg ver onder de kamer (tunnel) blijft staan`);
    SS.disposeStageSet(set);
    ok(!Z.interiorVolumes().some((v) => v.id === 'binnenset'), `${kind} (${gname}): weg met de set is ook de snede weg`);
  }
}

// --- 2b. een hal in een echt pand heeft geen eigen vloer: de straatsnede doet daar niets -----------------------------------------
{
  Z.clearInteriorVolumes();
  Z.addInteriorVolume('hal', Z.volumeOfRoom(0, 0, 4, 3, 0, 0 + Z.CUT_FLOOR, 3.4));
  const A = [], Bv = [], S = [];
  const nv = SH.packVolumes(Z.interiorVolumes(), A, Bv, null, S);
  ok(S[0] === SH.NO_STREET_CUT, 'een hal zonder floor krijgt geen straatsnede', String(S[0]));
  ok(!drawn(0).some((h) => SH.insideVolumes(nv, A, Bv, 0, h, 0, S)), 'in een hal van een echt pand blijft de straat staan (zoals voor F3p)');
  ok(Bv[0][2] === Z.CUT_FLOOR && !SH.insideVolumes(nv, A, Bv, 0, 0.01, 0) && SH.insideVolumes(nv, A, Bv, 0, 0.5, 0), 'en de gewone snede van een hal is ongewijzigd (vanaf CUT_FLOOR)');
  Z.clearInteriorVolumes();
}

// --- 3. de shader en de bedrading ---------------------------------------------------------------------------------------------
{
  const mk = () => ({ vertexShader: 'a\n#include <common>\nvoid main() {\n#include <begin_vertex>\n}', fragmentShader: 'b\n#include <common>\nvoid main() {\n#include <clipping_planes_fragment>\n}' });
  const gewoon = mk(), straat = mk();
  SH.patchInteriorShader(gewoon); SH.patchInteriorShader(straat, { street: true });
  ok(!gewoon.fragmentShader.includes('uIntS') && /vIntW\.y > ib\.z/.test(gewoon.fragmentShader), 'een gewone laag houdt dezelfde shader (geen nieuw programma)');
  ok(/uniform float uIntS\[6\]/.test(straat.fragmentShader) && /vIntW\.y > uIntS\[i\]/.test(straat.fragmentShader), 'een straatlaag snijdt vanaf uIntS');
  ok(CUT.CUT_UNIFORMS.uIntS && CUT.CUT_UNIFORMS.uIntS.value.length === SH.MAX_VOLUMES && CUT.CUT_UNIFORMS.uIntS.value.every((v) => v === SH.NO_STREET_CUT), 'uIntS staat in de uniforms, zonder volumes nergens een straatsnede');
  CUT.setInteriorCutVolumes([{ ...Z.volumeOfRoom(5, 5, 2, 2, 0, 0.03, 3), floor: 0 }, Z.volumeOfRoom(50, 5, 2, 2, 0, 0.03, 3)]);
  ok(CUT.CUT_UNIFORMS.uIntS.value[0] === -SH.STREET_BELOW && CUT.CUT_UNIFORMS.uIntS.value[1] === SH.NO_STREET_CUT, 'setInteriorCutVolumes zet de straatsnede alleen voor een kamer met een eigen vloer');
  CUT.setInteriorCutVolumes([]);
  const m = CUT.applyInteriorCut(new THREE.MeshStandardMaterial(), { street: true });
  ok(m.userData.interiorCutStreet === true && /^intcut-straat\|/.test(m.customProgramCacheKey()), 'applyInteriorCut({ street }) markeert het materiaal en geeft een eigen programmasleutel');
  const rs = lees('roadsurface.js');
  ok(/applyWetGround\(m, SURF_SHADER\);[\s\S]{0,200}applyInteriorCut\(m, \{ street: true \}\);[\s\S]{0,40}PAVED_MATS\.push\(m\)/.test(rs), 'roadsurface.js: elke straatlaag (wegdek, stoep, markering) draagt de straatsnede, na de natte-grondshader');
  ok(/sidewalk\.position\.y = STREET_LIFT\.sidewalk/.test(rs) && /road\.position\.y = STREET_LIFT\.road/.test(rs) && /mark\.position\.y = STREET_LIFT\.marking/.test(rs), 'roadsurface.js tekent op de hoogtes die deze test toetst (STREET_LIFT)');
  const rr = readFileSync(new URL('../game/js/scene3d/routeribbon3d.js', import.meta.url), 'utf8');
  ok(/routeRibbonMesh = new THREE\.Mesh\(new THREE\.BufferGeometry\(\), applyInteriorCut\(/.test(rr) && /\}\), \{ street: true \}\)\);/.test(rr) && /routeRibbonMesh\.position\.y = 0\.045;/.test(rr), 'het routelint van de navigatie (op 0,045 m) draagt de straatsnede');
  ok(/openInteriorVolume\('binnenset', \{ \.\.\.volumeOfRoom\([^\n]*floor: base \}\)/.test(lees('stagesets.js')), 'stagesets.js meldt de vloer van de binnenset aan');
  ok(/openInteriorVolume\(setVolume, \{ \.\.\.volumeOfRoom\([^\n]*floor: setBox\.z0 \}\)/.test(lees('cutscenehost.js')), 'cutscenehost.js meldt de vloer van een cutsceneset aan');
  ok(/openInteriorVolume\('beppe-huis', \{ \.\.\.volumeOfRoom\([^\n]*floor: base \}\)/.test(lees('beppe_binnen.js')), "beppe_binnen.js meldt de vloer van Beppe's kamer aan");
  ok(!/floor:/.test((lees('interiors.js').match(/openInteriorVolume\([^\n]*/) || [''])[0]), 'interiors.js (hal van een echt pand) heeft geen eigen-vloer-snede');
}

console.log(`${n} checks, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
