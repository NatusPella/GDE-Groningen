// Haarkleur werkt (bug eigenaar: "haarkleur lijkt niet te werken in de HTML"): in het spel loopt de gekozen kleur via look.hair naar de vertexkleur van haar en wenkbrauwen, voor elke haarstijl (elk
// hoofd van het pack) van beide mensen en elke gevraagde kleur, zonder dat de huid verandert; en de galerij heeft een haarkleurkiezer die dezelfde punten omkleurt. Zonder GPU.
//   node scripts/kleding_haar_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const H = await import('../game/js/haarkleur.js');
const G3 = await import('./lib/kleding_galerij3d.mjs');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const ol = C.outfitToLook({}, {});
const mk = (variant, seed, hair) => { const look = M.modularLook(seed, { female: variant === 'female' }); return M.buildModularPerson(seed, { look: { ...look, hair, skin: 0xd9a47a, wear: null } }); };
// elk hoofd (haarstijl) van het pack: het eerste zaad dat het kiest
const heads = (variant) => { const out = new Map(); for (let sd = 1; sd <= 80; sd++) { const h = mk(variant, sd, 0x333333).userData.qLook.parts.hoofd; if (!out.has(h)) out.set(h, sd); } return [...out.entries()]; };
const build = (variant, seed, hair) => mk(variant, seed, hair);
const colors = (m) => m.userData.body.geometry.attributes.color.array;
const lin = (hex) => new THREE.Color(hex);
for (const variant of ['male', 'female']) {
  const hs = heads(variant);
  ok(hs.length >= 4, `${variant}: ${hs.length} hoofden (haarstijlen)`);
  for (const [head, sd] of hs) {
    const base = build(variant, sd, 0x333333), a = colors(base);
    for (const id of H.HAAR_IDS) {
      const want = lin(H.HAAR_PALET[id][1]), m = build(variant, sd, H.HAAR_PALET[id][1]), b = colors(m);
      ok(b.length === a.length, 'zelfde aantal punten');
      let sum = [0, 0, 0], cnt = 0, same = 0;
      for (let i = 0; i < b.length; i += 3) {
        const changed = Math.abs(b[i] - a[i]) + Math.abs(b[i + 1] - a[i + 1]) + Math.abs(b[i + 2] - a[i + 2]) > 1e-5;
        if (changed) { cnt++; sum[0] += b[i]; sum[1] += b[i + 1]; sum[2] += b[i + 2]; } else same++;
      }
      ok(cnt > 4, `${variant} ${head} ${id}: ${cnt} haarpunten`);
      // het gemiddelde van haar (x1) en wenkbrauwen (x0,8) ligt tussen 0,8 en 1 keer de gevraagde kleur
      if (cnt >= 40) for (let k = 0; k < 3; k++) { const mean = sum[k] / cnt, w = [want.r, want.g, want.b][k]; ok(mean <= w + 0.02 && mean >= w * 0.78 - 0.02, `${variant} ${head} ${id} kanaal ${k}: ${mean.toFixed(3)} tegen ${w.toFixed(3)}`); }
    }
  }
}
// de huid verandert niet met de haarkleur
{
  const a = colors(build('male', heads('male')[0][1], 0x111111)), b = colors(build('male', heads('male')[0][1], 0xe8e8e8)), skin = lin(0xd9a47a);
  let skinPts = 0, moved = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - skin.r) < 0.08 && Math.abs(a[i + 1] - skin.g) < 0.08) { skinPts++; if (a[i] !== b[i] || a[i + 1] !== b[i + 1]) moved++; }
  ok(skinPts > 100 && moved === 0, `huid: ${skinPts} punten, ${moved} veranderd`);
}
// deterministisch
{ const x = colors(build('female', heads('female')[0][1], 0x7a3b22)), y = colors(build('female', heads('female')[0][1], 0x7a3b22)); ok(x.every((v, i) => v === y[i]), 'deterministisch'); }
// de interface
{ const r = H.kleurVanHaar('kort', 'koper'); ok(r.haar === 0xa8481f && r.wenkbrauw === 0x863a19, 'kleurVanHaar'); ok(H.kleurVanHaar('x', 'onbekend') === null, 'onbekende kleur'); }
// de galerij: kiezer in de pagina en gevlagde haarpunten in de basisfiguur
{
  const html = G3.galerij3dHtml();
  ok(html.includes('data-a="haar"') && html.includes('HAIR_FLAG'), 'haarkleurkiezer in de pagina');
  const data = G3.galerij3dData(), fig = data.outfits[0].figuren.male, g = data.geos[fig.base];
  ok(g.pal.some((h) => h & 0x1000000), 'de basisfiguur heeft haarpunten met een vlag in het palet');
  ok(data.haar.length >= 12, 'palet van de kiezer');
}
console.log(`kleding_haar_test: ${n} controles groen`);
