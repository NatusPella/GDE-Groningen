// Rokken en jurken (bug eigenaar, poppetjesmaker): de rok is een eigen wijde schil rond de heup; de benen eronder houden hun eigen dikte en steken in rust en tijdens lopen niet door de schil.
// Meet op de echte bouwers, zonder GPU, voor rok, plooirok, ruches, tennisrok, knielang en maxi, voor man en vrouw, op L0 en L1:
//   (1) bovenbeenomtrek (radiale grootste straal van de basislaag op 3 hoogtes) met rok verschilt hoogstens MAX_DIK van zonder rok, in rust en bij lopen;
//   (2) de benen steken niet door de rok (binnen de rokhoogte): hoogstens MAX_STEEK punten buiten de schil in rust, MAX_STEEK_LOOP bij lopen/rennen;
//   (3) lengtes: mini < knie < maxi (zoomhoogte), de zoom hangt op de verwachte plek ten opzichte van de knie.
//   node scripts/kleding_rok_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
const fs = await import('node:fs');
for (const r of ['man', 'vrouw']) if (!(M.hasModularRig && M.hasModularRig(r))) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const MAX_DIK = 0.004, MAX_STEEK = 6, MAX_STEEK_LOOP = 11;
const ROKKEN = ['rok.zwart', 'rokje_plooi.zwart', 'rokje_ruches.roze', 'tennisrokje.wit', 'rokje_plooi_lang.marine', 'rok_maxi.zwart'].filter((p) => C.parsePiece(p));
let n = 0; const fails = [];
const check = (c, m) => { n++; if (!c) fails.push(m); };
const SKIN = 0xd9a47a, POSES = [['rust', null, 0], ['Walk', 'Walk', 0.3], ['Walk2', 'Walk', 0.8], ['Run', 'Run', 0.4]];
function bouw(variant, bottom) {
  const worn = { top: 'tshirt.wit', shoes: 'gympen.wit', ...(bottom ? { bottom } : {}) };
  const ol = C.outfitToLook(worn, {}), a = { ...ol, skin: SKIN, seed: 5, variant, look: { ...ol.look } };
  const m = M.buildModularFromAppearance(a), rig = m.userData.qRig, look = m.userData.qLook, face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face;
  return { m, rig, look, ctx: M.wearContext(rig, look, face) };
}
const mats = (sk) => sk.bones.map((bn, i) => new THREE.Matrix4().multiplyMatrices(bn.matrixWorld, sk.boneInverses[i]));
function skin(w, mt) {
  const out = new Float64Array(w.pos.length), v = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < w.pos.length / 3; i++) {
    v.set(w.pos[i * 3], w.pos[i * 3 + 1], w.pos[i * 3 + 2]);
    const b2 = w.bone2 && w.bone2[i] >= 0 && w.w2[i] > 0 ? w.bone2[i] : -1, k2 = b2 >= 0 ? w.w2[i] / 255 : 0;
    t.copy(v).applyMatrix4(mt[w.bone[i]]).multiplyScalar(1 - k2);
    if (b2 >= 0) t.addScaledVector(v.clone().applyMatrix4(mt[b2]), k2);
    out[i * 3] = t.x; out[i * 3 + 1] = t.y; out[i * 3 + 2] = t.z;
  }
  return out;
}
function volumes(b, lvl) {
  const body = V.buildVolume('basis', b.ctx, { ...b.look.wearParams.basislaag, hide: null, level: lvl }, lvl);
  const pcs = (b.look.wearParams.kledingvolume && b.look.wearParams.kledingvolume.pieces) || [];
  return { body, cloth: pcs.map((p) => V.buildVolume(p[0], b.ctx, p[1] || {}, lvl)).filter(Boolean) };
}
// grootste horizontale afstand tot de lijnas van het been, over de punten van de basislaag die aan dat been hangen, op een hoogte
function dikte(body, pos, names, side, F, h) {
  const idx = names.indexOf('UpperLeg' + side); let mx = 0, cx = 0, cz = 0, m = 0;
  const pts = [];
  for (let i = 0; i < body.bone.length; i++) if (body.bone[i] === idx && Math.abs(pos[i * 3 + 1] - h) < 0.03) { pts.push([pos[i * 3], pos[i * 3 + 2]]); cx += pos[i * 3]; cz += pos[i * 3 + 2]; m++; }
  if (m < 3) return null; cx /= m; cz /= m;
  for (const [x, z] of pts) mx = Math.max(mx, Math.hypot(x - cx, z - cz));
  return mx;
}
// punt buiten de rokschil: horizontaal verder van de rokas dan de dichtstbijzijnde ring van de rok op die hoogte (in dezelfde richting)
function buitenRok(rok, rpos, p) {
  let best = Infinity;
  const ring = [];
  for (let i = 0; i < rpos.length; i += 3) if (Math.abs(rpos[i + 1] - p[1]) < 0.06) ring.push([rpos[i], rpos[i + 1], rpos[i + 2]]);
  if (ring.length < 6) return false;
  let cx = 0, cz = 0; for (const q of ring) { cx += q[0]; cz += q[2]; } cx /= ring.length; cz /= ring.length;
  const ang = Math.atan2(p[2] - cz, p[0] - cx), rp = Math.hypot(p[0] - cx, p[2] - cz);
  for (const q of ring) { const a = Math.atan2(q[2] - cz, q[0] - cx); let da = Math.abs(a - ang); if (da > Math.PI) da = 2 * Math.PI - da; if (da < 0.5) best = Math.min(best, Math.hypot(q[0] - cx, q[2] - cz) + 0); }
  return best < Infinity && rp > best - 0.002;
}
let gemeten = 0; const lijst = [];
for (const variant of ['male', 'female']) {
  const zonder = bouw(variant, null), mtZ = (sk) => sk.bones.map(() => new THREE.Matrix4());
  for (const lvl of [1, 0]) {
    const F = V.frameOf(zonder.ctx), names = zonder.rig.man.bones.map((x) => x.name), Z = volumes(zonder, lvl);
    const base = {}; // rust, zonder rok
    for (const pn of POSES) {
      const [pname, clip, u] = pn, skZ = zonder.m.userData.body.skeleton;
      if (clip) { if (!M.poseModularClip(zonder.m, clip, u)) continue; } else if (M.modularClipNames(zonder.m).includes('Idle')) M.poseModularClip(zonder.m, 'Idle', 0);
      zonder.m.updateMatrixWorld(true);
      const bz = skin(Z.body, pname === 'rust' ? skZ.bones.map(() => new THREE.Matrix4()) : mats(skZ));
      for (const side of ['L', 'R']) for (const h of [F.crotch - 0.08, F.crotch - 0.16, F.crotch - 0.24]) base[pname + side + h] = dikte(Z.body, bz, names, side, F, h);
      for (const piece of ROKKEN) {
        const b = bouw(variant, piece), sk = b.m.userData.body.skeleton, V1 = volumes(b, lvl), rok = V1.cloth.find((w) => w.id === 'rok');
        if (!rok) { check(false, `${piece}: geen rokvolume`); continue; }
        if (clip) { M.poseModularClip(b.m, clip, u); } else if (M.modularClipNames(b.m).includes('Idle')) M.poseModularClip(b.m, 'Idle', 0);
        b.m.updateMatrixWorld(true);
        const mt = pname === 'rust' ? sk.bones.map(() => new THREE.Matrix4()) : mats(sk), bp = skin(V1.body, mt), rp = skin(rok, mt);
        let steek = 0, dik = 0;
        for (const side of ['L', 'R']) for (const h of [F.crotch - 0.08, F.crotch - 0.16, F.crotch - 0.24]) {
          const d1 = dikte(V1.body, bp, names, side, F, h), d0 = base[pname + side + h];
          if (d1 != null && d0 != null) dik = Math.max(dik, Math.abs(d1 - d0));
        }
        // de benen binnen de rok: punten van het been (onder het kruis) tussen kruis en zoom
        let hemY = Infinity; for (let i = 1; i < rp.length; i += 3) hemY = Math.min(hemY, rp[i]);
        for (let i = 0; i < V1.body.bone.length; i++) {
          const nm = names[V1.body.bone[i]]; if (!/UpperLeg|LowerLeg/.test(nm)) continue;
          const p = [bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]]; if (p[1] > F.crotch - 0.02 || p[1] < hemY + 0.03) continue;
          if (buitenRok(rok, rp, p)) steek++;
        }
        const tag = `${variant} L${lvl} ${pname} ${piece}`;
        check(dik <= MAX_DIK, `${tag}: bovenbeen ${(dik * 1000).toFixed(1)} mm dikker/dunner dan zonder rok (max ${MAX_DIK * 1000} mm)`);
        if (process.env.LIJST) console.log('  steek', tag, steek, dik.toFixed(4)); check(steek <= (pname === 'rust' ? MAX_STEEK : MAX_STEEK_LOOP), `${tag}: ${steek} beenpunten steken door de rokschil`);
        if (pname === 'rust') lijst.push([piece, variant, lvl, hemY.toFixed(2), F.kneeY.toFixed(2)]);
        gemeten++;
      }
    }
  }
}
// lengtes: per variant en niveau mini < knie < maxi
for (const variant of ['male', 'female']) {
  const b = bouw(variant, 'rok.zwart'), F = V.frameOf(b.ctx), hem = (len) => { const w = V.buildVolume('rok', b.ctx, { len, flare: 0.3, waist: 0.2, color: 0x222222 }, 1); let m = Infinity; for (let i = 1; i < w.pos.length; i += 3) m = Math.min(m, w.pos[i]); return m; };
  const mini = hem('kort'), knie = hem('knie'), maxi = hem('lang');
  check(mini > knie && knie > maxi, `${variant}: rokhoogtes mini ${mini.toFixed(2)} knie ${knie.toFixed(2)} maxi ${maxi.toFixed(2)} horen aflopend te zijn`);
  check(mini > F.kneeY + 0.08, `${variant}: mini hoort boven de knie te eindigen`);
  check(maxi < F.kneeY, `${variant}: maxi hoort onder de knie te eindigen`);
}
if (process.env.LIJST) for (const l of lijst) console.log('  ', l.join(' '));
for (const f of fails.slice(0, 40)) console.log('  FOUT', f);
console.log(`kleding_rok_test: ${gemeten} metingen, ${fails.length} fouten van ${n} controles`);
if (fails.length) { console.error(`${fails.length} fouten`); process.exit(1); }
console.log('kleding_rok_test: groen');
