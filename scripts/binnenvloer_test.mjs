// F3p (kwaliteitsronde 0.70, #1460): geen straat of stoep door de vloer van een binnenset. Een kamer met een eigen vloer (een binnenset
// van een missiestap, de set van een cutscene, Beppe's kamer) staat los op de straat, met de vloer op het maaiveld (daar staat de speler).
// De straatlagen van roadsurface.js liggen 2 tot 16 cm hoger (wegdek, stoep met stoeprand, markering) en winnen met hun polygonOffset ook
// van een vloer die een paar cm omhoog gaat: in de kroeg en de garage in de Herestraat lag de bestrating over de vloer (F3m, beelden 6 en 8).
// De oplossing: het volume van zo'n kamer heeft een `floor`, en de straatlagen snijden zich daar weg (interiorcutshader.js streetCutFrom).
// Deze test bewaakt de vloerhoogte tegen het getekende oppervlak, voor elke binnenset (dezelfde lijst als binnenwanden_test):
//   1. elk getekend straatpunt boven de vloer (wegdek, stoep, stoeprand, markering, ook op een helling onder de kamer) valt in de snede;
//   2. buiten de kamer, en in een hal van een echt pand (geen eigen vloer), blijft de straat staan; de gewone lagen snijden zoals altijd;
//   3. de straatlagen dragen de straatsnede (roadsurface.js makeMaterial) en elke kamer met een eigen vloer meldt die vloer aan.
//   4. (F3s) een set op gras of een akker: de grondlagen (grasvulling, randstrook, sprieten en bloemen, struik en heg, gewas, balen,
//      plein, parkeerplaats, voetbalveld, vetspoor, verharding en riet op het land, de vlakke LOD-grond, talud en beton van
//      een ophoging) dragen dezelfde snede; elk punt ervan boven de vloer is weg.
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
  ok(/routeRibbonMesh = new THREE\.Mesh\(emptyRibbonGeometry\(\), applyInteriorCut\(/.test(rr) && /\}\), \{ street: true \}\)\);/.test(rr) && /routeRibbonMesh\.position\.y = 0\.045;/.test(rr), 'het routelint van de navigatie (op 0,045 m) draagt de straatsnede');
  ok(/openInteriorVolume\('binnenset', \{ \.\.\.volumeOfRoom\([^\n]*floor: base \}\)/.test(lees('stagesets.js')), 'stagesets.js meldt de vloer van de binnenset aan');
  ok(/openInteriorVolume\(setVolume, \{ \.\.\.volumeOfRoom\([^\n]*floor: setBox\.z0 \}\)/.test(lees('cutscenehost.js')), 'cutscenehost.js meldt de vloer van een cutsceneset aan');
  ok(/openInteriorVolume\('beppe-huis', \{ \.\.\.volumeOfRoom\([^\n]*floor: base \}\)/.test(lees('beppe_binnen.js')), "beppe_binnen.js meldt de vloer van Beppe's kamer aan");
  ok(!/floor:/.test((lees('interiors.js').match(/openInteriorVolume\([^\n]*/) || [''])[0]), 'interiors.js (hal van een echt pand) heeft geen eigen-vloer-snede');
}

// --- 4. F3s: een set op gras of een akker -----------------------------------------------------------------------------------
// De grondlagen buiten de straat liggen ook boven het maaiveld, met een polygonOffset naar voren: de grasvulling (grass.js GREEN_Y) en
// de randstrook, het plein bij een monument (4 cm), de sprieten en bloemen (tot ~0,8 m), struik en heg (tot ~1,8 m), het gewas en de
// balen op een akker (tot ~1,5 m). Op vlakke grond en op een helling valt elk punt daarvan boven de vloer in de snede.
{
  const grassSrc = lees('grass.js');
  const greenY = Number((grassSrc.match(/const GREEN_Y = ([\d.]+);/) || [])[1]);
  ok(greenY > 0 && greenY < 0.05, 'grass.js: de grasvulling ligt net boven het maaiveld (GREEN_Y)', String(greenY));
  const groen = (z) => [z + greenY, z + 0.04, z + 0.08, z + 0.3, z + 0.8, z + 1.2, z + 1.8];
  for (const [gname, gfn] of Object.entries(grounds)) {
    for (const kind of SS.STAGE_SETS) {
      Z.clearInteriorVolumes();
      const world = { map: { groundHeightAt: (x, y) => gfn(x, y) } };
      const set = SS.buildStageSet(world, kind, { x: 1000, y: 2000, angle: 0 }, new THREE.Scene(), { noReal: true, gebouwOk: true, noSearch: true });
      if (!set) { ok(false, `${kind} (${gname}, gras): de set wordt gebouwd`); continue; }
      const A = [], Bv = [], S = [];
      const nv = SH.packVolumes(Z.interiorVolumes(), A, Bv, null, S);
      const fp = B.setFootprint(kind, set.layout);
      let door = 0, punten = 0;
      for (let u = -fp.hw - 0.3; u <= fp.hw + 0.3; u += 0.25) {
        for (let v = -fp.hd - 0.3; v <= fp.hd + 0.3; v += 0.25) {
          const x = fp.cx + u, y = fp.cy + v;
          for (const h of groen(gfn(x, y))) {
            if (h <= set.base || h >= Bv[0][3]) continue; // onder de vloer of boven het plafond: niet in de kamer
            punten++;
            if (!SH.insideVolumes(nv, A, Bv, x, h, y, S)) door++;
          }
        }
      }
      ok(punten > 0 && door === 0, `${kind} (${gname}): geen gras, gewas of plein boven de vloer blijft staan`, `${door}/${punten} door`);
      let buiten = 0;
      for (const [u, v] of [[fp.hw + 0.6, 0], [-fp.hw - 0.6, 0], [0, fp.hd + 0.6], [0, -fp.hd - 0.6]]) {
        const x = fp.cx + u, y = fp.cy + v;
        for (const h of groen(gfn(x, y))) if (SH.insideVolumes(nv, A, Bv, x, h, y, S)) buiten++;
      }
      ok(buiten === 0, `${kind} (${gname}): het gras buiten de kamer blijft staan`, String(buiten));
      SS.disposeStageSet(set);
    }
  }
  Z.clearInteriorVolumes();

  // de echte materialen, door hun hele onBeforeCompile-keten (natte grond, open snede, de eigen shader van de sprieten) heen:
  // de straatsnede moet er aan het eind nog in zitten
  const LIB = { MeshStandardMaterial: 'standard', MeshLambertMaterial: 'lambert', MeshBasicMaterial: 'basic' };
  const keten = (m) => {
    const lib = THREE.ShaderLib[LIB[m.type]];
    if (!lib) return false;
    const sh = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: { ...lib.uniforms } };
    m.onBeforeCompile(sh, null);
    return /vIntW\.y > uIntS\[i\]/.test(sh.fragmentShader) && /vIntW = \(modelMatrix/.test(sh.vertexShader) && !!sh.uniforms.uIntS
      && /^intcut-straat\|/.test(m.customProgramCacheKey());
  };
  const G = await import('../game/js/grass.js');
  const sc = new THREE.Scene();
  G.initGrass(sc, { greenGrid: null, greenNear: () => [], groundHeightAt: () => 0 }, { polyGeometry: () => null });
  const tuftMats = new Set();
  sc.traverse((o) => { if (o.isInstancedMesh && /^grass-/.test(o.name)) tuftMats.add(o.material); });
  ok(tuftMats.size === 2 && [...tuftMats].every(keten), 'grass.js: sprieten, bloemen, struiken en heg dragen de straatsnede (na hun eigen shader)', String(tuftMats.size));
  const FC = await import('../game/js/farmcrops3d.js');
  ok(keten(FC.plantMateriaal()), 'farmcrops3d.js: het gewas op een akker (ook in de boerderijwereld) draagt de straatsnede');
  const CG = await import('../game/js/countryglow.js');
  ok(keten(CG.glowMaterial()), 'countryglow.js: de lichtplas op het land draagt de straatsnede');
  const FT = await import('../game/js/fattrail3d.js');
  ok(keten(FT.buildFatTrail().material), 'fattrail3d.js: het vetspoor draagt de straatsnede');
  const MD = await import('../game/js/monumentdecor3d.js');
  ok(keten(MD.buildPleinFloor({ plein: { radius: 5, at: [0, 0] } }, { groundHeightAt: () => 0 }).material), 'monumentdecor3d.js: het plein bij een monument draagt de straatsnede');
  // wat de test niet los kan bouwen: in de bron
  ok(/applyCutMask\(m, 'vWetXZ'\);\n\s*applyInteriorCut\(m, \{ street: true \}\);[^\n]*\n\s*GRASS_MATS\.push\(m\)/.test(grassSrc), 'grass.js: grasvulling en randstrook (withUniforms) dragen de straatsnede, na natte grond en open snede');
  ok(/for \(const m of \[propMat, reedMat, pavingMat\]\) applyInteriorCut\(m, \{ street: true \}\);/.test(lees('countryside.js')), 'countryside.js: verharding, riet en de props op het land dragen de straatsnede');
  ok(/for \(const m of \[quads, bales, shrubs, troughs, canopy\]\) applyInteriorCut\(m\.material, \{ street: true \}\);/.test(lees('parcelambience3d.js')), 'parcelambience3d.js: maaistroken, balen, struiken, waterbakken en staand gewas dragen de straatsnede');
  ok(/for \(const m of \[asphalt, paint\]\) applyInteriorCut\(m, \{ street: true \}\);/.test(lees('parkinglots3d.js')), 'parkinglots3d.js: asfalt en vakken van een parkeerplaats dragen de straatsnede');
  ok(/for \(const m of Object\.values\(mats\)\) \{ m\.userData\.shared = true; applyInteriorCut\(m, \{ street: true \}\); \}/.test(lees('soccerfield3d.js')), 'soccerfield3d.js: veld, doelen en net dragen de straatsnede');
  // gezien in M20 (Bourtange, F3s): de vlakke LOD-grond van een gestroomde tegel (groen tot bij de speler, op het maaiveld met een
  // kleine polygonOffset: een groene driehoek op de vloer) en het beton en talud van een ophoging (de wallen) lagen ook op de vloer
  ok(/for \(const k of \['green', 'path', 'road', 'greenNear', 'water', 'waterStream'\]\) applyInteriorCut\(MATS\[k\], \{ street: true, onDemand: true \}\);/.test(lees('farlod.js')), 'farlod.js: de vlakke LOD-grond (groen, pad, weg, water) draagt de straatsnede (op afroep, G20)');
  ok(/mats\[name\] = applyInteriorCut\(new THREE\.MeshStandardMaterial\(\{ \.\.\.spec, \.\.\.off, flatShading: true, side: THREE\.DoubleSide \}\), \{ street: true \}\);/.test(lees('roadstructures3d.js')), 'roadstructures3d.js: talud, beton en keerwanden van een ophoging dragen de straatsnede');
}

// --- 5. G20: de straatsnede op afroep (de grote grondvlakken van farlod.js) -------------------------------------------------------
// F4l: de snede in de shader van de verre grond en het verre water kostte 5-8 ms per beeld op het water, ook zonder volume. Zo'n
// materiaal heeft nu twee programma's: zonder snede, en met snede zolang een kamer met een eigen vloer open is. Het programma met snede
// komt bij het laden uit een tweeling (cutTwinOf) met dezelfde programmasleutel, zodat de wissel een al gelinkt programma pakt.
{
  CUT.setInteriorCutVolumes([]);
  const lib = THREE.ShaderLib.lambert;
  const bouw = (m) => { const sh = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: { ...lib.uniforms } }; m.onBeforeCompile(sh, null); return sh; };
  const gesneden = (sh) => /vIntW\.y > uIntS\[i\]/.test(sh.fragmentShader) && /vIntW = \(modelMatrix/.test(sh.vertexShader) && !!sh.uniforms.uIntS;
  // zoals farlod.js groundMaterial: een eigen onBeforeCompile met een eigen uniform
  const grond = () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = (sh) => { sh.uniforms.uEigen = { value: 1 }; sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uEigen;\nvoid main() {'); }; return m; };
  const m = CUT.applyInteriorCut(grond(), { street: true, onDemand: true });
  const vast = CUT.applyInteriorCut(new THREE.MeshLambertMaterial(), { street: true });
  ok(m.userData.interiorCutStreet && m.userData.interiorCutOnDemand && !CUT.floorCutLive(), 'onDemand markeert het materiaal; zonder volumes geen kamer met eigen vloer');
  const uitKey = m.customProgramCacheKey(), uitSh = bouw(m);
  ok(/^intcut-straat-uit\|/.test(uitKey) && !gesneden(uitSh) && !/vIntW/.test(uitSh.vertexShader) && !!uitSh.uniforms.uEigen, 'zonder kamer met eigen vloer: geen snede (geen discard, geen varying) in het programma, de eigen shader blijft', uitKey.slice(0, 30));
  ok(CUT.cutTwinOf(vast) === null && /^intcut-straat\|/.test(vast.customProgramCacheKey()) && gesneden(bouw(vast)), 'een straatlaag zonder onDemand (wegdek, gras) houdt de snede altijd, zonder tweeling');
  const twin = CUT.cutTwinOf(m);
  ok(!!twin && twin !== m && twin.userData.interiorCutTwin && twin.userData.shared && CUT.cutTwinOf(twin) === null && CUT.cutTwinOf(m) === twin, 'cutTwinOf: één vaste tweeling per materiaal (gedeeld, zelf geen tweeling)');
  const twinKey = twin.customProgramCacheKey(), twinSh = bouw(twin);
  ok(/^intcut-straat\|/.test(twinKey) && gesneden(twinSh) && !!twinSh.uniforms.uEigen, 'de tweeling heeft de snede altijd aan (programmasleutel en shader), met de eigen shader van het materiaal');
  ok(m.customProgramCacheKey() === uitKey && !gesneden(bouw(m)), 'het opwarmen van de tweeling zet de snede van het echte materiaal niet aan');
  ok(twin.vertexColors === m.vertexColors && twin.type === m.type, 'de tweeling heeft dezelfde instellingen (zelfde programmaparameters)');
  // een binnenset opent: het echte materiaal krijgt precies het programma van de tweeling
  const v0 = m.version, vv0 = vast.version;
  CUT.setInteriorCutVolumes([{ ...Z.volumeOfRoom(5, 5, 2, 2, 0, 0.03, 3), floor: 0 }]);
  ok(CUT.floorCutLive() && m.version > v0 && vast.version === vv0, 'een kamer met eigen vloer zet de snede aan: alleen het onDemand-materiaal krijgt een nieuwe versie');
  ok(m.customProgramCacheKey() === twinKey && bouw(m).fragmentShader === twinSh.fragmentShader && bouw(m).vertexShader === twinSh.vertexShader, 'met de kamer open: dezelfde programmasleutel en dezelfde shader als de tweeling (three deelt het al gelinkte programma)');
  const v1 = m.version;
  CUT.setInteriorCutVolumes([{ ...Z.volumeOfRoom(5, 5, 2, 2, 0, 0.03, 3), floor: 0 }]);
  ok(m.version === v1, 'dezelfde stand opnieuw zetten geeft geen nieuwe versie (geen programmawissel per beeld)');
  // de kopie in een pool (multidraw3d.js): volgt het origineel en heeft een eigen tweeling met de sleutel van de pool
  const MD = await import('../game/js/multidraw3d.js');
  const pc = MD.createDrawHub('g20-test').materialFor(m);
  const ptwin = CUT.cutTwinOf(pc);
  ok(!!ptwin && ptwin !== twin && /\|pool$/.test(ptwin.customProgramCacheKey()) && ptwin.customProgramCacheKey() === pc.customProgramCacheKey(), 'een pool-kopie heeft een eigen tweeling met dezelfde sleutel als de kopie bij een open kamer');
  ok(gesneden(bouw(pc)) && bouw(pc).fragmentShader === bouw(ptwin).fragmentShader, 'en dezelfde shader');
  // een hal in een echt pand (geen eigen vloer): de snede gaat weer uit
  CUT.setInteriorCutVolumes([Z.volumeOfRoom(0, 0, 4, 3, 0, Z.CUT_FLOOR, 3.4)]);
  ok(!CUT.floorCutLive() && m.customProgramCacheKey() === uitKey && /-uit\|/.test(pc.customProgramCacheKey()) && !gesneden(bouw(pc)), 'een hal zonder eigen vloer: de snede op afroep staat uit (ook in de pool-kopie)');
  ok(m.version > v1,'terug naar buiten geeft weer een nieuwe versie (three pakt het programma zonder snede terug)');
  CUT.setInteriorCutVolumes([]);
  // scene3d.js drawHub.onPool compileert de tweeling meteen bij het ontstaan van de pool, in beide lichtstanden (niet via de opwarmrij:
  // die raakt na het laadscherm niet leeg, en de tweeling was dan bij de eerste kamer nog niet aan de beurt)
  const s3 = lees('scene3d.js');
  ok(/drawHub\.onPool = \(p\) => \{[\s\S]{0,1200}const twin = cutTwinOf\(p\.material\);[\s\S]{0,300}precompileNow\(t\);\s*if \(both\) withLightRig\(!isLightRigOn\(\), \(\) => precompileNow\(t\)\);/.test(s3), 'scene3d.js: de tweeling van een nieuwe pool wordt meteen gecompileerd, in beide lichtstanden');
  ok(/t\.isBatchedMesh = true;[\s\S]{0,120}t\.receiveShadow = p\.receiveShadow;/.test(s3), 'scene3d.js: de tweeling compileert als pool (batching, schaduwontvangst van de pool): zelfde programmaparameters');
  ok(!/cutTwinOf/.test(readFileSync(new URL('../game/js/scene3d/prewarm3d.js', import.meta.url), 'utf8')), 'prewarm3d.js: geen tweelingen in de opwarmrij');
}

console.log(`${n} checks, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
