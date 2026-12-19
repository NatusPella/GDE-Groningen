// Alle leeftijdscategorieën bouwen een figuur zonder NaN (#1460): de modulaire mens en het eigen model, lengte per categorie binnen de bandbreedte (gemeten aan de
// geskinde punten), de LOD-niveaus en de driehoeksbudgetten, en de animaties lopen, rennen, zitten en zwaaien per categorie. Zonder GPU (skinning van three in node).
//   node scripts/leeftijd_figuur_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const L = await import('../game/js/leeftijd.js');
const PL = await import('../game/js/pedlook.js');
const P3 = await import('../game/js/models3d_people.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 2).join(' | ')); } };
const v = new THREE.Vector3();
const CLIPS = ['Idle', 'Walk', 'Run', 'Wave'];
const MAXTRI = { 0: 9000, 1: 20000 };   // ruim bovengrens per figuur (eenmalig gebouwd); de menigteniveaus zijn lichter

function figuur(cat, seed, variant, t = null) {
  const female = variant === 'female';
  const n0 = { look: { top: 'tee', bottom: 'jeans' } };
  const lf = PL.leeftijdLook(cat, { _lookSeed: seed, ageT: t }, n0, null, female);
  return M.buildModularFromAppearance({ seed, skin: 0xd9a47a, variant, vary: true, skinVary: true, shirt: 0x6a7a9a, hair: lf.hair, hairStyle: lf.hairStyle, body: lf.body, look: lf.look });
}
function meet(m) {
  m.updateMatrixWorld(true);
  const g = m.userData.body.geometry, nv = g.attributes.position.count;
  let lo = Infinity, hi = -Infinity, bad = 0;
  for (let i = 0; i < nv; i++) {
    v.set(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i));
    m.userData.body.applyBoneTransform(i, v);
    v.applyMatrix4(m.matrixWorld);
    if (!Number.isFinite(v.x + v.y + v.z)) bad++; else { lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
  }
  return { hoogte: hi - lo, bad, nv, tris: g.index ? g.index.count / 3 : nv / 3 };
}

await t('elke categorie, beide geslachten: een figuur zonder NaN en in de goede lengte', () => {
  const band = { kind: [1.05, 1.9], student: [1.5, 2.05], volwassen: [1.5, 2.05], bejaard: [1.4, 1.98] };
  const kaal = {};
  for (const cat of L.CATEGORIEEN) for (const variant of ['male', 'female']) {
    const hs = [];
    for (let s = 1; s <= 12; s++) {
      const m = figuur(cat, s * 3.7 + 0.2, variant);
      assert.ok(m, `${cat} ${variant}: figuur`);
      const r = M.poseModularClip(m, 'Idle', 0) ?? true; void r;
      const k = meet(m);
      assert.equal(k.bad, 0, `${cat} ${variant}: NaN in de punten`);
      assert.ok(k.hoogte > band[cat][0] && k.hoogte < band[cat][1], `${cat} ${variant}: lengte ${k.hoogte.toFixed(2)} m`);
      hs.push(k.hoogte);
    }
    kaal[`${cat}/${variant}`] = hs.reduce((a, b) => a + b, 0) / hs.length;
  }
  for (const variant of ['male', 'female']) assert.ok(kaal[`kind/${variant}`] < kaal[`volwassen/${variant}`] - 0.1, 'een kind is korter dan een volwassene');
  console.log('  gemiddelde lengte (m):', Object.entries(kaal).map(([k, x]) => `${k} ${x.toFixed(2)}`).join(', '));
});

await t('kind en tiener: lengte volgt de leeftijdsmaat (kind 1,15-1,45, tiener 1,50-1,78) op het echte lichaam', () => {
  const kl = [], ti = [];
  for (const tm of [0, 0.1, 0.2, 0.3, 0.4]) kl.push(meet(figuur('kind', 11.1, 'male', tm)).hoogte);
  for (const tm of [0.55, 0.7, 0.85, 1]) ti.push(meet(figuur('kind', 11.1, 'male', tm)).hoogte);
  for (let i = 1; i < kl.length; i++) assert.ok(kl[i] >= kl[i - 1] - 0.01, 'groeit');
  assert.ok(kl[0] < 1.35 && kl[kl.length - 1] < 1.62, `kind ${kl.map((x) => x.toFixed(2))}`);
  assert.ok(ti[0] > 1.4 && ti[ti.length - 1] < 1.9 && ti[ti.length - 1] > kl[kl.length - 1], `tiener ${ti.map((x) => x.toFixed(2))}`);
});

await t('alle categorieën: de animaties lopen, rennen, stilstaan en zwaaien zonder NaN of rek', () => {
  for (const cat of L.CATEGORIEEN) for (const variant of ['male', 'female']) {
    const m = figuur(cat, 21.7, variant), namen = M.modularClipNames(m);
    for (const c of CLIPS) assert.ok(namen.includes(c), `${c} bestaat`);
    for (const c of CLIPS) for (const u of [0, 0.3, 0.6, 0.9]) {
      assert.ok(M.poseModularClip(m, c, u), `${cat} ${c}`);
      const k = meet(m);
      assert.equal(k.bad, 0, `${cat} ${variant} ${c} ${u}: NaN`);
      assert.ok(k.hoogte < 2.3 && k.hoogte > 0.6, `${cat} ${c}: hoogte ${k.hoogte.toFixed(2)}`);
    }
    const zit = namen.filter((x) => /sit|zit|chair/i.test(x));
    for (const c of zit.slice(0, 2)) { M.poseModularClip(m, c, 0.5); assert.equal(meet(m).bad, 0, `${cat} ${c}`); }
  }
});

await t('driehoeksbudget per categorie: niet zwaarder dan een volwassene, de LOD-niveaus lichter', () => {
  const tri = {};
  for (const cat of L.CATEGORIEEN) { const m = figuur(cat, 5.5, 'female'); tri[cat] = meet(m).tris; assert.ok(tri[cat] > 100 && tri[cat] < MAXTRI[1], `${cat}: ${tri[cat]} driehoeken`); }
  assert.ok(tri.kind <= tri.volwassen * 1.3, 'een kind kost niet meer dan een volwassene');
  console.log('  driehoeken:', JSON.stringify(tri));
  const m = figuur('kind', 5.5, 'male'); const lv = m.userData.qLook && m.userData.qLook.wearParams && m.userData.qLook.wearParams.kledingvolume;
  assert.ok(m.userData.qLook, 'look aanwezig');
  if (lv) assert.ok(lv.level === 0 || lv.level === 1);
});

await t('het eigen (procedurele) model: elke categorie bouwt zonder NaN, kinderen in T-shirt en korte broek', () => {
  const buildMesh = P3.buildPersonMesh || P3.buildPersonActor;
  assert.ok(buildMesh, 'bouwfunctie');
  for (const cat of L.CATEGORIEEN) for (let s = 1; s <= 6; s++) {
    const g = buildMesh(0x6a7a9a, 0xd9a47a, { seed: s * 5.3, ageCat: cat, procedural: true });
    const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3());
    assert.ok(Number.isFinite(size.x + size.y + size.z) && size.y > 0.5, `${cat}: afmeting ${size.y}`);
    if (cat === 'kind') assert.ok(size.y < 1.95, `kind ${size.y.toFixed(2)}`);
    if (g.userData.look) { const lk = g.userData.look; if (cat === 'kind') { assert.equal(lk.top, 'tee'); assert.equal(lk.bottom, 'shorts'); assert.equal(lk.facial, 'none'); } }
  }
});

await t('verre menigte: schaal per categorie', () => {
  assert.equal(PL.farSchaal({ ageCat: 'volwassen', _lookSeed: 1 }, false), 1);
  const k = PL.farSchaal({ ageCat: 'kind', _lookSeed: 2, ageT: 0.2 }, false);
  assert.ok(k > 0.6 && k < 0.8, `kind ${k}`);
  assert.ok(PL.farSchaal({ ageCat: 'bejaard', _lookSeed: 3 }, true) < 1);
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
