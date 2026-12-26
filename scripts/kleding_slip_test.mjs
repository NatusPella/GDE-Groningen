// Slip en bikinibroekje (#1611): de huid van het basislijf (heup en bovenbenen) mag niet door het broekje steken. Per punt van het lijf tussen
// de beenopening en de tailleband gaat een straal waterpas naar buiten: daar moet nog stof zitten.
//   node scripts/kleding_slip_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
const { rayRange } = await import('./lib/kleding_clipping.mjs');
for (const r of ['man', 'vrouw'])
  M.registerModularRig(
    r,
    JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))),
    fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)),
  );
M.PERSON_LOD.fit = false;

const briefs = Object.keys(VD.VOLUME_ITEMS).filter(
  (id) => VD.VOLUME_ITEMS[id][0] === 'broek' && VD.VOLUME_ITEMS[id][1].brief && VD.VOLUME_ITEMS[id][1].cut,
);
assert.ok(briefs.length >= 3, `slips en bikinibroekjes: ${briefs.join(', ')}`);
let fails = 0,
  total = 0;
for (const variant of ['male', 'female'])
  for (const id of briefs) {
    const look = C.outfitToLook({}, {});
    const m = M.buildModularFromAppearance({ ...look, skin: 0xd9a47a, seed: 5, variant, noHide: true });
    const rig = m.userData.qRig,
      q = m.userData.qLook;
    const ctx = M.wearContext(rig, q, rig.man.parts.find((p) => p.id === q.parts.hoofd).face);
    const prm = VD.VOLUME_ITEMS[id][1],
      F = V.frameOf(ctx);
    const body = V.buildVolume('basis', ctx, { ...q.wearParams.basislaag, hide: null }, 1),
      brief = V.buildVolume('broek', ctx, { ...prm, color: 0xffffff }, 1);
    const tris = [];
    for (let k = 0; k < brief.idx.length; k += 3)
      tris.push(Float64Array.from([0, 1, 2].flatMap((j) => [0, 1, 2].map((c) => brief.pos[brief.idx[k + j] * 3 + c]))));
    const lo = F.crotch + 0.02 + prm.cut,
      hi = F.at(prm.waist) - 0.01;
    const cx = 0.03; // de as van de heup, iets voor de oorsprong
    const lijf = new Set(['Hips', 'Abdomen', 'Torso', 'UpperLegL', 'UpperLegR'].map((n) => ctx.bone(n).i)); // handen en armen hangen ook op heuphoogte
    let checked = 0,
      bad = 0,
      worst = 0;
    // per driehoek de hoeken, de middens van de zijden en het zwaartepunt: het lijf is grof
    const W = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0.5, 0.5, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [1 / 3, 1 / 3, 1 / 3],
    ];
    const samples = [];
    for (let k = 0; k < body.idx.length; k += 3) {
      const t = [0, 1, 2].map((j) => body.idx[k + j]);
      if (!t.every((i) => lijf.has(body.bone[i]))) continue;
      for (const w of W)
        samples.push(
          [0, 1, 2].map(
            (c) => w[0] * body.pos[t[0] * 3 + c] + w[1] * body.pos[t[1] * 3 + c] + w[2] * body.pos[t[2] * 3 + c],
          ),
        );
    }
    for (const [x, y, z] of samples) {
      const d = Math.hypot(x - cx, z);
      if (y < lo || y > hi || d < 0.02) continue;
      const ux = (x - cx) / d,
        uz = z / d;
      checked++;
      const far = tris.reduce((best, t) => Math.max(best, rayRange(t, cx, y, 0, ux, 0, uz)?.tmin ?? 0), 0);
      if (process.env.DBG && far < d - 0.006)
        console.log(y.toFixed(3), x.toFixed(3), z.toFixed(3), far.toFixed(3), d.toFixed(3));
      if (far < d - 0.006) {
        bad++;
        worst = Math.max(worst, d - far);
      }
    }
    const ok = bad <= checked * 0.03;
    total += checked;
    if (!ok) fails++;
    console.log(
      `${ok ? 'ok  ' : 'FOUT'} ${id} ${variant}: ${bad} van ${checked} punten door de stof, diepste ${(worst * 1000).toFixed(0)} mm`,
    );
  }
assert.ok(total > 60, `${total} punten getoetst`);
console.log(fails ? `FAIL: ${fails}` : 'kleding_slip_test: ok');
process.exit(fails ? 1 : 0);
