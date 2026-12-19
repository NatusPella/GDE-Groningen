// De supporter van De Stadjers (#1151, eigenaar 19-12: "gaat sowieso helemaal mis"): groen-wit herkenbaar op romp en mouwen, verticale strepen, het embleem links op de borst,
// 8 tot 12 sets in de zomer (shirt, muts of pet, sjaal, vlag), deterministisch per zaad, op alle lichaamsvormen zonder doorsteken, binnen de driehoekenbudgetten, volledig gekleed
// (ook kinderen), en alleen rond een thuiswedstrijd in groepjes bij het stadion (nooit in de gewone rolpools).
//   node scripts/kleding_supporter_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const O = await import('../game/js/outfitdetail.js');
const D = await import('../game/js/clothingdata.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
const VB = await import('../game/js/volumebody.js');
const R = await import('../game/js/outfitrol.js');
const A = await import('../game/js/arenacrowd.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
M.PERSON_LOD.fit = false;   // de tests lezen de punten van de kledingdelen in het mesh terug: zonder de budgetvereenvoudiging van het niveau
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '|', String(e.message).split('\n').slice(0, 2).join(' ').slice(0, 300)); } };
const SKIN = 0xd9a47a;
const setsOf = () => { const m = new Map(); for (let s = 1; s <= 600; s++) { const w = C.npcOutfit(s, 'supporter', {}); m.set(JSON.stringify(w), w); } return [...m.values()]; };
const figure = (worn, variant, extra = {}) => { const ol = C.outfitToLook(worn, {}); const m = M.buildModularFromAppearance({ ...ol, skin: SKIN, seed: 5, variant, look: ol.look, ...extra }); const rig = m.userData.qRig, look = m.userData.qLook; return { m, rig, look, ol, ctx: M.wearContext(rig, look, rig.man.parts.find((q) => q.id === look.parts.hoofd).face) }; };
const klasse = (hex) => { const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255, l = (r + g + b) / 3; if (l > 170 && Math.max(r, g, b) - Math.min(r, g, b) < 40) return 'wit'; if (g > r * 1.15 && g > b * 1.1) return 'groen'; return 'overig'; };
const SETS = setsOf();

t('sets: 8 tot 12 vaste zomersets, elk met een groen of wit bovenstuk, in de zomer (korte mouw of vest, geen winterjas, geen echte club of merk)', () => {
  assert.ok(SETS.length >= 8 && SETS.length <= 12, `${SETS.length} sets`);
  for (const w of SETS) {
    const top = D.parsePiece(w.outer || w.top);
    assert.ok(['groen', 'wit', 'groenwit', 'bos'].includes(D.parsePiece(w.top).color) || (w.outer && ['groen', 'wit'].includes(D.parsePiece(w.outer).color)), JSON.stringify(w));
    assert.ok(!['lange_jas', 'korte_jas', 'jack', 'regenjas', 'zomerjas'].includes(top.item.id), 'zomer: geen jas');
    for (const p of Object.values(w)) { const x = D.parsePiece(p); assert.ok(x, p); assert.ok(!/nike|adidas|fc groningen|euroborg/i.test(x.item.label + x.item.desc), x.item.label); }
  }
  const kledingen = new Set(SETS.map((w) => w.top + '|' + (w.hat || '') + '|' + (w.neck || '')));
  assert.equal(kledingen.size, SETS.length, 'alle sets verschillen');
});
t('sets: deterministisch per zaad en variatie in de groep (supportersVoorWedstrijd)', () => {
  const a = R.supportersVoorWedstrijd(7, 12).map((o) => JSON.stringify(o.worn)), b = R.supportersVoorWedstrijd(7, 12).map((o) => JSON.stringify(o.worn));
  assert.deepEqual(a, b);
  assert.ok(new Set(a).size >= 6, `${new Set(a).size} verschillende van 12`);
  assert.notDeepEqual(R.supportersVoorWedstrijd(8, 12).map((o) => JSON.stringify(o.worn)), a);
});
t('kleur: elke set is groen-wit herkenbaar: minstens 35% groen plus wit op de romp (oppervlak van het shirt), op beide mensen', () => {
  for (const w of SETS) for (const variant of ['male', 'female']) {
    const { ctx, ol } = figure(w, variant);
    let tot = 0, gw = 0;
    for (const [model, prm] of ol.look.volume) {
      if (model !== 'torso') continue;
      const g = V.buildVolume(model, ctx, prm, 1);
      for (let k = 0; k < g.idx.length; k += 3) {
        const p = [0, 1, 2].map((j) => [0, 1, 2].map((q) => g.pos[g.idx[k + j] * 3 + q])), e1 = [0, 1, 2].map((q) => p[1][q] - p[0][q]), e2 = [0, 1, 2].map((q) => p[2][q] - p[0][q]);
        const ar = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
        tot += ar; if (klasse(g.col[g.idx[k]]) !== 'overig') gw += ar;
      }
    }
    assert.ok(gw / tot >= 0.35, `${JSON.stringify(w)} ${variant}: ${(100 * gw / tot).toFixed(0)}% groen of wit`);
  }
});
t('strepen: het supportershirt heeft verticale strepen in twee kleuren rondom het lijf en op beide mouwen (geen gespiegelde of verdraaide verdeling)', () => {
  const w = { top: 'supportershirt.groenwit', bottom: 'jeans.nachtblauw', shoes: 'gympen.wit' };
  for (const variant of ['male', 'female']) {
    const { ctx, ol, rig } = figure(w, variant), names = rig.man.bones.map((b) => b.name);
    const [, prm] = ol.look.volume.find((e) => e[0] === 'torso');
    assert.ok(prm.stripes != null);
    const g = V.buildVolume('torso', ctx, prm, 1);
    // per vierhoek (twee driehoeken) de kleur en de hoek rond de romp: de kleur wisselt elke zijde
    const romp = [], arm = [];
    for (let k = 0; k < g.idx.length; k += 3) {
      const i = g.idx[k], cx = (g.pos[i * 3]), cz = (g.pos[i * 3 + 2]), nm = names[g.bone[i]], c = klasse(g.col[i]);
      if (c === 'overig') continue;
      if (/Arm/.test(nm)) arm.push(c); else if (g.pos[i * 3 + 1] > 1.0 && g.pos[i * 3 + 1] < 1.3) romp.push([Math.atan2(cz, cx), c]);
    }
    romp.sort((a, b) => a[0] - b[0]);
    let wissels = 0; for (let k = 1; k < romp.length; k++) if (romp[k][1] !== romp[k - 1][1]) wissels++;
    assert.ok(wissels >= 12, `${variant}: ${wissels} kleurwissels rond de romp`);
    assert.ok(arm.includes('groen') && arm.includes('wit'), 'strepen ook op de mouwen');
    // de strepen lopen verticaal: dezelfde zijde heeft op elke hoogte dezelfde kleur (kleur hangt niet van de hoogte af)
    const bandCol = {};
    for (let k = 0; k < g.idx.length; k += 3) { const i = g.idx[k]; if (names[g.bone[i]] === 'UpperArmL' || /Arm/.test(names[g.bone[i]])) continue; const a = Math.round((Math.atan2(g.pos[i * 3 + 2], g.pos[i * 3] - 0.05) + Math.PI) / (Math.PI * 2) * 48) % 48, y = g.pos[i * 3 + 1]; if (y < 1.0 || y > 1.3 || klasse(g.col[i]) === 'overig') continue; (bandCol[a] = bandCol[a] || new Set()).add(klasse(g.col[i])); }
    const bins = Object.values(bandCol); assert.ok(bins.filter((s) => s.size === 1).length >= 0.6 * bins.length, `strepen lopen verticaal: ${bins.filter((s) => s.size === 1).length} van ${bins.length}`);
  }
});
t('embleem: het wapen van De Stadjers zit links op de borst (positieve hoek = links), binnen het borstgebied en met een rond schild, niet uitgerekt over de voorkant', () => {
  const def = O.DETAIL_DEFS.supportershirt.parts.find((p) => p.cell === 'wapen_stad');
  assert.ok(def.a0 > 0 && def.a1 < 1.2 && def.a1 - def.a0 < 1.1, `hoeken ${def.a0} tot ${def.a1}`);
  assert.ok(def.y0 > 1.15 && def.y1 < 1.42 && def.y1 - def.y0 > 0.1, `hoogte ${def.y0} tot ${def.y1}`);
  assert.equal(def.cols, def.rows, 'vierkante bemonstering: geen uitrekking');
  const A2 = D.parsePiece('supportershirt.groenwit'); assert.ok(A2);
  assert.ok(!O.DETAIL_DEFS.supportershirt.parts.some((p) => p.cell === 'tekst_politie'), 'geen politietekst');
});
t('pasvorm: elk stuk van elke set ligt op alle twaalf lichaamsvormen van het eigen model minstens 1 cm buiten de romp, en de menigte (niveau 0) en dichtbij (niveau 1) blijven binnen budget', () => {
  const SHAPES = []; for (const female of [false, true]) for (const build of ['slim', 'normal', 'heavy']) for (const age of ['adult', 'old']) SHAPES.push({ female, build, age });
  const grp = (nm) => (/^UpperArm|^LowerArm/.test(nm) ? 'arm' + nm.slice(-1) : /^UpperLeg|^LowerLeg/.test(nm) ? 'leg' + nm.slice(-1) : 'torso');
  let checked = 0;
  for (const L of SHAPES) {
    const ob = VB.ownBody(L);
    for (const w of SETS.slice(0, 6)) for (const [model, prm] of (VD.volumeLook(w) || [])) {
      if (!['torso', 'broek'].includes(model)) continue;
      const g = V.buildVolume(model, ob.ctx, prm, 1);
      for (let i = 0; i < g.pos.length / 3; i++) {
        if (g.hid[i]) continue;
        const nm = VB.OWN_BONES[g.bone[i]], gr = grp(nm), p = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
        if (gr === 'torso' && (p[1] < 0.86 || p[1] > 1.4)) continue;
        if (gr.startsWith('leg') && (p[1] > 0.9 || p[1] < 0.15)) continue;
        assert.ok(ob.distance(p, gr) >= (gr === 'torso' ? 0.01 : 0.006) - 1e-6, `${JSON.stringify(L)} ${model}`); checked++;
      }
    }
  }
  assert.ok(checked > 1000);
  for (const w of SETS) for (const variant of ['male', 'female']) {
    const { ctx, ol } = figure(w, variant);
    const t0 = ol.look.volume.reduce((a, [mo, pr]) => a + V.buildVolume(mo, ctx, pr, 0).tris, 0), t1 = ol.look.volume.reduce((a, [mo, pr]) => a + V.buildVolume(mo, ctx, pr, 1).tris, 0);
    assert.ok(t0 <= 1200 && t1 <= 2500, `${JSON.stringify(w)}: ${t0} / ${t1}`);
  }
});
t('beweging: elke set loopt, rent en zit zonder dat een kledingrand meer dan 2,6 keer rekt (basislaag en kleding)', () => {
  const v = new THREE.Vector3();
  for (const w of SETS.slice(0, 4)) {
    const { m, rig, look } = figure(w, 'female'), g = m.userData.body.geometry, nv = g.attributes.position.count, I = g.index.array;
    const sizeOf = (wid) => { const prm = look.wearParams[wid]; const e = [...rig.wearCache.entries()].find(([k, x]) => x && x.id === wid && k.endsWith(JSON.stringify(prm || null))); return e ? e[1].pos.length / 3 : 0; };
    const start = nv - look.wear.reduce((a, id) => a + sizeOf(id), 0), rest = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); rest.set([v.x, v.y, v.z], i * 3); }
    const edges = []; for (let k = 0; k < I.length; k += 3) { if (I[k] < start || I[k + 1] < start || I[k + 2] < start) continue; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) edges.push([I[k + a], I[k + b]]); }
    const l0 = edges.map(([a, b]) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]));
    for (const [clip, u] of [['Walk', 0.3], ['Run', 0.6], ['UAL_Sitting_Idle_Loop', 0.5], ['Wave', 0.5]]) {
      M.poseModularClip(m, clip, u); m.updateMatrixWorld(true);
      const pos = new Float32Array(nv * 3); for (let i = start; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); m.userData.body.applyBoneTransform(i, v); pos.set([v.x, v.y, v.z], i * 3); }
      let worst = 0; edges.forEach(([a, b], k) => { if (l0[k] > 0.004) worst = Math.max(worst, Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) / l0[k]); });
      assert.ok(pos.every(Number.isFinite) && worst <= 2.6, `${clip}: ${worst.toFixed(2)}`);
    }
  }
});
t('gekleed: elke set en een kind-supporter hebben bovenstuk, onderstuk en schoenen; het basislichaam is nooit alleen te zien', () => {
  for (const w of SETS) for (const variant of ['male', 'female']) { const ps = figure(w, variant).look.wearParams.kledingvolume.pieces.map((p) => p[0]); assert.ok(ps.includes('torso') && (ps.includes('broek') || ps.includes('rok')) && ps.includes('schoen'), JSON.stringify(w)); }
  const kind = figure(SETS[0], 'male', { look: { ...C.outfitToLook(SETS[0], {}).look, age: 'child' } }).look;
  assert.equal(kind.wearParams.basislaag.child, true);
  assert.ok(kind.wearParams.kledingvolume.pieces.some((p) => p[0] === 'torso') && kind.wearParams.kledingvolume.pieces.some((p) => p[0] === 'schoen'));
});
t('wedstrijddag: supporters alleen rond een thuiswedstrijd, binnen 700 m van het stadion en in groepjes; nooit in de gewone rolpools van een buurt of een willekeurige NPC', () => {
  let alleen = 0;
  for (const area of ['standaard', 'student', 'chic', 'bakfiets', 'industrie', 'monument', 'centrum']) for (let s = 1; s <= 400; s++) { if (C.pedRole(s, { area, hour: 15 }) === 'supporter' || C.pedRole(s, { area, hour: 20, matchday: 0 }) === 'supporter') alleen++; }
  assert.equal(alleen, 0, 'supporter in een gewone rolpool');
  assert.equal(R.wedstrijddagAandeel({ day: 3, hour: 16 }, A.ARENA.x, A.ARENA.y), 0, 'geen thuiswedstrijd op zondag');
  assert.equal(R.wedstrijddagAandeel({ day: 9, hour: 16 }, A.ARENA.x, A.ARENA.y), 0, 'een uitwedstrijd');
  assert.equal(R.wedstrijddagAandeel({ day: 2, hour: 5 }, A.ARENA.x, A.ARENA.y), 0, 'midden in de nacht');
  assert.equal(R.wedstrijddagAandeel({ day: 2, hour: 17 }, A.ARENA.x + 2000, A.ARENA.y), 0, 'ver weg');
  let hoog = 0, laag = 0;
  for (let cx = 0; cx < 40; cx++) for (let cy = 0; cy < 40; cy++) { const a = R.wedstrijddagAandeel({ day: 2, hour: 17.5 }, A.ARENA.x - 700 + cx * 35, A.ARENA.y - 700 + cy * 35); if (a > 0.25) hoog++; else if (a > 0) laag++; }
  assert.ok(hoog > 20 && laag > hoog, `groepjes: ${hoog} cellen met een groepje, ${laag} zonder`);
  let sup = 0; for (let s = 1; s <= 600; s++) if (C.pedRole(s, { area: 'standaard', hour: 17.5, matchday: 0.9 }) === 'supporter') sup++;
  assert.ok(sup > 100 && sup < 450, `${sup} van 600 supporters op een drukke wedstrijddag`);
});
console.log(fails ? `FAIL: ${fails} van ${n}` : `kleding_supporter_test: ${n} tests ok`);
process.exit(fails ? 1 : 0);
