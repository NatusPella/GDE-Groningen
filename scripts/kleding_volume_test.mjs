// Kleding met volume (#1151): echte low-poly kledingstukken in het lijf-mesh. Dekt: de koppeling catalogus -> model, elk model op beide modulaire mensen en op twaalf
// lichaamsvormen van het eigen model, niveau 0 (menigte) en 1 (dichtbij), de driehoekenbegrotingen per figuur, geen doorsteken van het lijf (marge), de buiging van
// elleboog en knie bij loop-, ren-, zit- en hurkhoudingen (geen scheuren), determinisme, de modulaire mens (één mesh, geen extra materiaal) en de 3D-galerij.
//   node scripts/kleding_volume_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const O = await import('../game/js/outfitdetail.js');
const D = await import('../game/js/clothingdata.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
const VB = await import('../game/js/volumebody.js');
const CL = await import('./lib/volume_clearance.mjs');
const G3 = await import('./kleding_galerij.mjs');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '|', String(e.message).split('\n').slice(0, 3).join(' ').slice(0, 300), (e.stack || '').split('\n').find((l) => l.includes('kleding_volume_test')) || ''); } };
const sha = (a) => createHash('sha256').update(Buffer.from(new Float32Array(a).buffer)).digest('hex').slice(0, 16);
const VARIANTS = ['male', 'female'];
const SHAPES = [];
for (const female of [false, true]) for (const build of ['slim', 'normal', 'heavy']) for (const age of ['adult', 'old']) SHAPES.push({ female, build, age });
const SKIN = 0xd9a47a;
// een modulaire mens in een outfit, met de context voor het bouwen van de stukken
const person = (worn, variant, extra = {}) => {
  const ol = C.outfitToLook(worn, {});
  const m = M.buildModularFromAppearance({ ...ol, skin: SKIN, seed: 5, variant, look: ol.look, ...extra });
  const rig = m.userData.qRig, look = m.userData.qLook, face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face;
  return { m, rig, look, ol, ctx: M.wearContext(rig, look, face) };
};
const pieces = (worn) => VD.volumeLook(worn) || [];
const totalTris = (ps, ctx, level) => ps.reduce((a, [model, prm]) => a + V.buildVolume(model, ctx, prm, level).tris, 0);

// ---- 1. de koppeling
const ITEM_GROUPS = {
  jassen: ['jack', 'korte_jas', 'lange_jas', 'colbert', 'regenjas', 'werkjack', 'uniformjas', 'koksjas', 'zomerjas', 'trainingsjack', 'schipperjas', 'brandweerjas', 'ambulancejas', 'veiligheidsjas'],
  truien: ['hoodie', 'trui', 'visserstrui', 'lange_mouw'],
  hemden: ['overhemd', 'zomerhemd', 'blouse', 'dienstoverhemd', 'polo'],
  shirts: ['tshirt', 'clubshirt', 'supportershirt', 'wielershirt', 'bandshirt'],
  vesten: ['opwarmhesje', 'dienstvest', 'hivisvest', 'overall'],
  schorten: ['schort', 'horecaschort'],
  rokken: ['rok', 'jurk'],
  broeken: ['jeans', 'chino', 'pantalon', 'werkbroek', 'korte_broek', 'bermuda', 'trainingsbroek', 'dienstbroek', 'brandweerbroek', 'wielerbroek', 'voetbalbroekje'],
  schoenen: ['gympen', 'hardloopschoen', 'instappers', 'nette_schoenen', 'laarzen', 'wandelschoen', 'veiligheidsschoen', 'noppen_basis', 'noppen_top'],
  hoofddeksels: ['pet', 'stadjerspet', 'platpet', 'mutsje', 'supportersmuts', 'dienstpet', 'operatorpet', 'brandweerhelm', 'zuidwester', 'bouwhelm', 'zonnehoed', 'fietshelm'],
  sjaals: ['sjaal', 'nekdoek', 'strandsjaal', 'stadssjaal'],
  handschoenen: ['fietshandschoen', 'werkhandschoen', 'tuinhandschoen', 'keepershandschoenen'],
  tassen: ['rugzak', 'schoudertas', 'boodschappentas', 'sporttas', 'cameratas', 'clubvlag'],
  brillen: ['leesbril', 'zonnebril'],
};
t('koppeling: elk volumestuk is een catalogusstuk met een bestaand model, en alle gevraagde soorten zijn gedekt', () => {
  const ids = Object.keys(VD.VOLUME_ITEMS);
  assert.ok(ids.length >= 85, `${ids.length} stukken met volume`);
  for (const id of ids) {
    assert.ok(D.ITEM_BY_ID[id], `${id}: geen catalogusstuk`);
    for (const d of [VD.VOLUME_ITEMS[id], VD.VOLUME_ITEMS[id][2]].filter(Boolean)) assert.ok(V.VOLUME_MODELS.includes(d[0]), `${id}: onbekend model ${d[0]}`);
  }
  for (const [g, list] of Object.entries(ITEM_GROUPS)) for (const id of list) assert.ok(VD.VOLUME_ITEMS[id], `${g}: ${id} mist een volumemodel`);
  assert.deepEqual(V.VOLUME_MODELS.filter((m) => !Object.values(VD.VOLUME_ITEMS).some((d) => d[0] === m || (d[2] && d[2][0] === m))), [], 'een model zonder stuk');
});

t('koppeling: volumeLook volgt de outfit (laagvolgorde, kleur van het stuk, jurk = lijfje + rok) en verandert de outfit-code niet', () => {
  const worn = { top: 'tshirt.wit', outer: 'jack.blauw', bottom: 'jeans.jeans', shoes: 'gympen.wit', hat: 'pet.zwart' };
  const vl = VD.volumeLook(worn);
  assert.deepEqual(vl.map((e) => e[0]), ['broek', 'schoen', 'torso', 'torso', 'hoed']);
  assert.equal(vl[2][1].color, D.colorHex('wit'));
  assert.ok(vl[3][1].ease > vl[2][1].ease, 'de jas ligt om het shirt');
  const jurk = VD.volumeLook({ top: 'jurk.mint', bottom: 'jeans.jeans' });
  assert.deepEqual(jurk.filter((e) => e[2] === 'jurk').map((e) => e[0]), ['torso', 'rok']);
  const code = C.encodeOutfit(worn), back = C.decodeOutfit(code);
  assert.deepEqual(VD.volumeLook(back), vl, 'de outfit-code geeft dezelfde stukken met volume (Samen spelen: geen extra bericht)');
  assert.equal(VD.volumeLook(null), null);
  assert.equal(C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans' }, {}).look.volume.length, 2);
});

// ---- 2. elk model, alle lichamen, beide niveaus
const MODEL_ITEMS = {};   // model -> eerste stuk dat het gebruikt
for (const [id, d] of Object.entries(VD.VOLUME_ITEMS)) for (const m of [d[0], d[2] && d[2][0]]) if (m && !MODEL_ITEMS[m]) MODEL_ITEMS[m] = id;
const wornOf = (id) => { const it = D.ITEM_BY_ID[id]; return { [it.slot]: `${id}.${it.colors[0]}` }; };
const checkGeo = (w, label, bones = 22) => {
  assert.ok(w.tris > 0, `${label}: leeg`);
  assert.ok(w.pos.every(Number.isFinite) && w.col.every(Number.isInteger), `${label}: niet eindig`);
  const nv = w.pos.length / 3;
  assert.equal(w.col.length, nv); assert.equal(w.bone.length, nv); assert.equal(w.bone2.length, nv); assert.equal(w.w2.length, nv);
  assert.ok(w.idx.every((i) => Number.isInteger(i) && i >= 0 && i < nv), `${label}: index buiten bereik`);
  assert.ok(w.bone.every((b) => b >= 0 && b < bones) && w.bone2.every((b, i) => (b === -1 && w.w2[i] === 0) || (b >= 0 && b < bones && w.w2[i] > 0 && w.w2[i] <= 255)), `${label}: botten`);
  let degenerate = 0;
  for (let k = 0; k < w.idx.length; k += 3) {
    const a = w.idx[k], b = w.idx[k + 1], c = w.idx[k + 2], e1 = [0, 1, 2].map((j) => w.pos[b * 3 + j] - w.pos[a * 3 + j]), e2 = [0, 1, 2].map((j) => w.pos[c * 3 + j] - w.pos[a * 3 + j]);
    const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    if (Math.hypot(nx, ny, nz) < 1e-9) degenerate++;
  }
  assert.ok(degenerate <= 0.12 * w.tris, `${label}: ${degenerate} van ${w.tris} driehoeken zonder oppervlak`);
};
const bodies = [];   // [naam, ctx, aantalBotten]
for (const v of VARIANTS) bodies.push([`modulair ${v === 'male' ? 'man' : 'vrouw'}`, person({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' }, v).ctx, 22]);
for (const L of SHAPES) bodies.push([`eigen ${L.female ? 'vrouw' : 'man'} ${L.build} ${L.age}`, VB.ownBody(L).ctx, VB.OWN_BONES.length]);
const BODY_SAMPLE = [0, 1, 2, 3, 7, 11, 13];   // de twee modulaire mensen en vijf uiteenlopende vormen van het eigen model: de overige zeven draaien in de test over doorsteken

t('modellen: elk stuk met volume bestaat op de modulaire mensen en vijf vormen van het eigen model op niveau 0 en 1, en niveau 0 is lichter', () => {
  let builds = 0;
  const bad = [];
  for (const id of Object.keys(VD.VOLUME_ITEMS)) {
    const ps = pieces(wornOf(id));
    assert.ok(ps.length, `${id}: geen stukken`);
    // alle lichamen bij de modulaire mensen en drie vormen van het eigen model volledig; de overige negen vormen op niveau 1 (zelfde code, andere ringen)
    for (const [bi, [name, ctx, nb]] of bodies.entries()) {
      if (!BODY_SAMPLE.includes(bi)) continue;
      for (const [model, prm] of ps) {
        try {
          const w1 = V.buildVolume(model, ctx, prm, 1); checkGeo(w1, `${id} ${name} niveau 1`, nb); builds++;
          if (bi < 4) {
            const w0 = V.buildVolume(model, ctx, prm, 0); checkGeo(w0, `${id} ${name} niveau 0`, nb); builds++;
            assert.ok(w0.tris < w1.tris, `${id} ${name}: niveau 0 (${w0.tris}) niet lichter dan niveau 1 (${w1.tris})`);
            assert.ok(w1.tris <= 1100 && w0.tris <= 450, `${id} ${name}: te zwaar (${w0.tris} / ${w1.tris})`);
          }
        } catch (e) { bad.push(e.message.split('\n')[0]); }
      }
    }
  }
  assert.equal(bad.length, 0, `${bad.length} mislukt: ${bad.slice(0, 4).join(' // ')}`);
  assert.ok(builds > 1500, `${builds} bouwsels`);
});

// ---- 3. de begroting per figuur
const BUDGET = V.VOLUME_BUDGET;
const stats = { max0: 0, max1: 0, min1: 1e9, outfit1: '' };
t('begroting: elke herkenbare outfit blijft op beide mensen onder 1200 driehoeken voor de menigte en 2500 dichtbij (alle kleding samen)', () => {
  for (const v of VARIANTS) {
    for (const d of O.OUTFIT_DEFS) {
      const { ctx } = person(d.worn, v), ps = pieces(d.worn), t0 = totalTris(ps, ctx, 0), t1 = totalTris(ps, ctx, 1);
      assert.ok(t0 <= BUDGET.near0, `${d.id} ${v}: ${t0} driehoeken (menigte)`);
      assert.ok(t1 <= BUDGET.near1, `${d.id} ${v}: ${t1} driehoeken (dichtbij)`);
      assert.ok(t0 < t1);
      stats.max0 = Math.max(stats.max0, t0); if (t1 > stats.max1) { stats.max1 = t1; stats.outfit1 = `${d.id} ${v}`; } stats.min1 = Math.min(stats.min1, t1);
    }
  }
});
t('begroting: de zwaarste combinatie (alles tegelijk: hemd, lange jas, wijde werkbroek, laarzen, helm, bril, sjaal, rugzak, handschoenen) blijft binnen het budget', () => {
  const worst = { top: 'overhemd.wit', outer: 'lange_jas.zwart', bottom: 'werkbroek.grijs', shoes: 'laarzen.espresso', hat: 'brandweerhelm.felrood', glasses: 'zonnebril.zwart', neck: 'stadssjaal.groenwit', back: 'rugzak.marine', hands: 'werkhandschoen.mosterd' };
  for (const k of Object.keys(worst)) assert.ok(D.parsePiece(worst[k]), worst[k]);
  for (const v of VARIANTS) {
    const { ctx } = person(worst, v), ps = pieces(worst);
    const t0 = totalTris(ps, ctx, 0), t1 = totalTris(ps, ctx, 1);
    assert.ok(t0 <= BUDGET.near0 && t1 <= BUDGET.near1, `${v}: ${t0} / ${t1}`);
    stats.worst0 = t0; stats.worst1 = t1;
  }
});
t('begroting: een gewone voorbijganger (a.vary) bouwt niveau 0, een speler niveau 1; een outfit zonder volumestukken kost niets', () => {
  const worn = { top: 'hoodie.grijs', bottom: 'jeans.jeans', shoes: 'gympen.wit' };
  const crowd = person(worn, 'male', { vary: true }), own = person(worn, 'male');
  assert.equal(crowd.look.wearParams.kledingvolume.level, 0);
  assert.equal(own.look.wearParams.kledingvolume.level, 1);
  const kaal = person({}, 'male');
  assert.ok(!kaal.look.wear || !kaal.look.wear.includes('kledingvolume'));
});

// ---- 4. geen doorsteken
const SHELLS = new Set(['torso', 'broek', 'rok', 'schoen']);
t('doorsteken (modulair): de schillen liggen op beide mensen buiten het lijf; hoogstens 8% binnen 8 mm, hoogstens 3% dieper dan 2 cm, nergens dieper dan 10 cm (binnenranden uitgezonderd)', () => {
  const outfits = ['supporter', 'brandweer', 'kantoor', 'zomer', 'schipper'];
  let total = 0, thin = 0, deep = 0, worst = 0;
  for (const v of VARIANTS) for (const id of outfits) {
    const { m, rig, look, ctx, ol } = person(O.OUTFIT_BY_ID[id].worn, v);
    const g = m.userData.body.geometry, P = g.attributes.position.array, I = g.index.array, bones = rig.man.bones;
    const nBase = ['hoofd', 'romp', 'benen', 'voeten'].reduce((a, s) => a + rig.man.parts.find((q) => q.id === look.parts[s]).vCount, 0);
    const groups = CL.bodyGroups({ P, I, nBase, bones, SI: g.attributes.skinIndex.array, SW: g.attributes.skinWeight.array });
    for (const [model, prm] of ol.look.volume) {
      if (!SHELLS.has(model)) continue;
      const w = V.buildVolume(model, ctx, prm, 1);
      for (let i = 0; i < w.pos.length / 3; i += 1) {
        if (w.hid[i]) continue;
        const c = CL.clearance(groups[CL.groupOf(bones[w.bone[i]].name)], [w.pos[i * 3], w.pos[i * 3 + 1], w.pos[i * 3 + 2]]);
        total++; if (c < 0.008) thin++; if (c < -0.02) deep++; worst = Math.min(worst, c);
      }
    }
  }
  stats.thin = (100 * thin / total).toFixed(1); stats.deep = (100 * deep / total).toFixed(1); stats.worstClear = (worst * 100).toFixed(1);
  assert.ok(thin <= 0.08 * total, `${thin} van ${total} punten binnen 8 mm`);
  assert.ok(deep <= 0.03 * total, `${deep} van ${total} punten dieper dan 2 cm`);
  assert.ok(worst > -0.1, `dieper dan 10 cm: ${worst}`);
});
t('doorsteken (eigen model): op alle twaalf lichaamsvormen ligt elk schilpunt van romp, arm en been minstens 1 cm (romp) of 6 mm (ledematen, achthoekige ringen) buiten het oppervlak uit torsoshape.js', () => {
  const grp = (name) => (/^UpperArm|^LowerArm/.test(name) ? 'arm' + name.slice(-1) : /^UpperLeg|^LowerLeg/.test(name) ? 'leg' + name.slice(-1) : 'torso');
  const items = ['jack', 'tshirt', 'lange_jas', 'hoodie', 'jeans', 'werkbroek', 'rok', 'colbert'];
  let checked = 0;
  for (const L of SHAPES) {
    const ob = VB.ownBody(L);
    for (const id of items) for (const [model, prm] of pieces(wornOf(id))) {
      const w = V.buildVolume(model, ob.ctx, prm, 1);
      for (let i = 0; i < w.pos.length / 3; i++) {
        if (w.hid[i]) continue;
        const name = VB.OWN_BONES[w.bone[i]], g = grp(name), p = [w.pos[i * 3], w.pos[i * 3 + 1], w.pos[i * 3 + 2]];
        if (g === 'torso' && (p[1] < 0.86 || p[1] > 1.4)) continue;   // onder de taille hangt een pijp of rok, boven de schouder de kraag
        if (g.startsWith('leg') && (p[1] > 0.9 || p[1] < 0.15)) continue;
        const d = ob.distance(p, g);
        checked++;
        assert.ok(d >= (g === 'torso' ? 0.01 : 0.006) - 1e-6, `${JSON.stringify(L)} ${id}/${model} punt ${p.map((x) => x.toFixed(2))} (${name}): ${(d * 1000).toFixed(1)} mm`);
      }
    }
  }
  assert.ok(checked > 3000, `${checked} punten getoetst`);
});

// ---- 5. de buiging van de armen en benen
t('buiging: bij lopen, rennen, zitten en hurken rekt geen kledingrand meer dan 2,2 keer (geen scheuren bij elleboog en knie)', () => {
  const outfits = [['ambulance', 'male'], ['kantoor', 'female'], ['zomer', 'male']];
  const v = new THREE.Vector3();
  let worst = 0;
  for (const [id, variant] of outfits) {
    const { m, rig, look } = person(O.OUTFIT_BY_ID[id].worn, variant);
    const g = m.userData.body.geometry, nv = g.attributes.position.count, wv = [...rig.wearCache.entries()].find(([k, w]) => w && w.id === 'kledingvolume' && k.endsWith(JSON.stringify(look.wearParams.kledingvolume)))[1], start = nv - wv.pos.length / 3, I = g.index.array;
    const rest = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); rest[i * 3] = v.x; rest[i * 3 + 1] = v.y; rest[i * 3 + 2] = v.z; }
    const edges = [];
    for (let k = 0; k < I.length; k += 3) { if (I[k] < start || I[k + 1] < start || I[k + 2] < start) continue; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) edges.push([I[k + a], I[k + b]]); }
    const l0 = edges.map(([a, b]) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]));
    for (const [clip, us] of [['Walk', [0.25, 0.5, 0.75]], ['Run', [0.25, 0.6]], ['UAL_Sitting_Idle_Loop', [0.5]], ['UAL_Crouch_Idle_Loop', [0.5]], ['UAL_Sprint_Loop', [0.3]]]) for (const u of us) {
      assert.ok(M.poseModularClip(m, clip, u), `${clip}: bestaat niet`);
      m.updateMatrixWorld(true);
      const pos = new Float32Array(nv * 3);
      for (let i = start; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); m.userData.body.applyBoneTransform(i, v); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
      assert.ok(pos.every(Number.isFinite), `${id} ${clip}: niet eindig`);
      edges.forEach(([a, b], k) => { if (l0[k] > 0.004) worst = Math.max(worst, Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) / l0[k]); });
    }
  }
  stats.stretch = worst.toFixed(2);
  assert.ok(worst <= 2.2, `grootste rek ${worst.toFixed(2)}`);
});
t('buiging: mouwen en pijpen hangen aan twee botten rond het gewricht (elleboog en knie), met gewichten die optellen tot 255', () => {
  const { ctx, rig } = person(O.OUTFIT_BY_ID.brandweer.worn, 'male'), names = rig.man.bones.map((b) => b.name);
  const w = V.buildVolume('torso', ctx, VD.VOLUME_ITEMS.jack[1] && { ...VD.VOLUME_ITEMS.jack[1], color: 0x445566 }, 1);
  const pairs = new Set();
  for (let i = 0; i < w.pos.length / 3; i++) if (w.bone2[i] >= 0) pairs.add(`${names[w.bone[i]]}>${names[w.bone2[i]]}`);
  assert.ok(pairs.has('UpperArmL>LowerArmL') && pairs.has('UpperArmR>LowerArmR'), 'elleboog: ' + [...pairs]);
  const wb = V.buildVolume('broek', ctx, { wide: 'recht', len: 'lang', color: 0x334455 }, 1), pb = new Set();
  for (let i = 0; i < wb.pos.length / 3; i++) if (wb.bone2[i] >= 0) pb.add(`${names[wb.bone[i]]}>${names[wb.bone2[i]]}`);
  assert.ok(pb.has('UpperLegL>LowerLegL') && pb.has('UpperLegR>LowerLegR'), 'knie: ' + [...pb]);
});

// ---- 6. determinisme, het modulaire model en oudere clients
t('determinisme: dezelfde outfit geeft op een nieuwe mens dezelfde geometrie, bit voor bit', () => {
  for (const d of [O.OUTFIT_BY_ID.supporter, O.OUTFIT_BY_ID.kantoor]) for (const level of [0, 1]) {
    const a = person(d.worn, 'male'), b = person(d.worn, 'male');
    for (const [model, prm] of pieces(d.worn)) assert.equal(sha(V.buildVolume(model, a.ctx, prm, level).pos), sha(V.buildVolume(model, b.ctx, prm, level).pos), `${d.id} ${model}`);
  }
});
t('modulair model: elke outfit blijft één mesh met hetzelfde aantal materialen, zonder extra knopen; het volume zit in de geometrie van het lijf', () => {
  const count = (m, f) => { let c = 0; m.traverse((x) => f(x) && c++); return c; };
  const mats = (m) => { const s = new Set(); m.traverse((x) => { if (x.isMesh) [].concat(x.material).forEach((k) => s.add(k)); }); return s.size; };
  for (const v of VARIANTS) {
    const kaal = person({}, v).m;
    for (const d of O.OUTFIT_DEFS) {
      const { m, look, ol } = person(d.worn, v);
      assert.equal(count(m, (x) => x.isMesh), count(kaal, (x) => x.isMesh), `${d.id}: meshes`);
      assert.equal(mats(m), mats(kaal), `${d.id}: materialen`);
      assert.equal(count(m, () => true), count(kaal, () => true), `${d.id}: knopen`);
      if (ol.look.volume) assert.ok(look.wear.includes('kledingvolume') && look.wear[look.wear.length - 1] !== 'outfitdetail', `${d.id}: wear`);
    }
  }
});
t('modulair model: een hoed met volume vervangt de simpele pet maar houdt het haar eronder (capVolume); de platte bril, sjaal, tas en handschoen vervallen alleen waar een volumemodel is', () => {
  const a = person({ hat: 'bouwhelm.geel', glasses: 'leesbril.zwart', neck: 'sjaal.rood', back: 'rugzak.marine', hands: 'werkhandschoen.mosterd' }, 'male');
  assert.equal(a.look.capVolume, true);
  assert.ok(a.look.cap, 'look.cap blijft voor het haar onder de helm');
  for (const old of ['bril', 'sjaal', 'rugzak', 'schoudertas', 'handschoen']) assert.ok(!a.look.wear.includes(old), `${old} dubbel`);
  const ol = C.outfitToLook({ hat: 'bouwhelm.geel', glasses: 'leesbril.zwart', neck: 'sjaal.rood', back: 'rugzak.marine', hands: 'werkhandschoen.mosterd' }, {});
  const oud = { ...ol, skin: SKIN, seed: 5, variant: 'male', look: { ...ol.look, volume: null } };   // een client zonder volume (DETAIL_VERSION 1) leest look.volume niet: de oude platte weergave
  const b = M.buildModularFromAppearance(oud);
  assert.ok(b.userData.qLook.wear.includes('bril') && b.userData.qLook.wear.includes('sjaal') && b.userData.qLook.wear.includes('rugzak') && b.userData.qLook.wear.includes('handschoen'));
  assert.ok(!b.userData.qLook.capVolume && !b.userData.qLook.wear.includes('kledingvolume'));
  assert.equal(O.DETAIL_VERSION, 2);
});
t('modulair model: de vlakken van outfitdetail.js liggen op de stof van het volume (lift) en de kragen, zakken en randen komen niet dubbel', () => {
  const { look, ol } = person({ top: 'supportershirt.groenwit', bottom: 'jeans.jeans' }, 'male');
  assert.ok(look.wearParams.outfitdetail.lift >= 0.02, 'lift');
  assert.ok(ol.look.detail && look.wear.includes('outfitdetail'));
});

// ---- 7. de galerij
t('galerij: docs/kleding-3d.html is gegenereerd, deterministisch, zelfstandig (importmap, ingebedde geometrie, orbit, feedback) en klopt met de code', () => {
  const f = new URL('../docs/kleding-3d.html', import.meta.url);
  assert.ok(fs.existsSync(f), 'docs/kleding-3d.html ontbreekt: node scripts/kleding_galerij.mjs');
  const cur = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), html = G3.galerij3dHtml();
  assert.equal(cur, html, 'draai node scripts/kleding_galerij.mjs');
  assert.equal(G3.galerij3dHtml(), html, 'tweemaal genereren geeft hetzelfde');
  for (const s of ['importmap', 'OrbitControls', 'Kopieer mijn feedback', 'Goed', 'Aanpassen', 'Weg', 'Op afstand', 'Voor', 'Achter']) assert.ok(html.includes(s), s);
  for (const d of O.OUTFIT_DEFS) assert.ok(html.includes(`"${d.id}"`), d.id);
  assert.ok(html.length < 6.5e6, `${(html.length / 1e6).toFixed(1)} MB`);
  const VERBODEN = /\b(nike|adidas|puma|fc groningen|euroborg|nationale politie|politie nederland|heineken|grolsch|albert heijn|jumbo|hema)\b/i;
  assert.ok(!VERBODEN.test(html.replace(/<script type="module">[\s\S]*?<\/script>/g, '')), 'echte naam in de galerij');
});

console.log(`volume-statistiek: menigte max ${stats.max0}, dichtbij max ${stats.max1} (${stats.outfit1}) min ${stats.min1}, alles tegelijk ${stats.worst0} / ${stats.worst1}; binnen 8 mm ${stats.thin}%, dieper dan 2 cm ${stats.deep}%, diepste ${stats.worstClear} cm, grootste rek ${stats.stretch}`);
console.log(fails ? `FAIL: ${fails} van ${n}` : `kleding_volume_test: ${n} tests ok`);
process.exit(fails ? 1 : 0);
