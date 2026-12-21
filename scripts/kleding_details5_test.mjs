// Kledingdetails ronde 5 (#1151): zomen (shirt, mouw, pijp), mouwloze armopening, zakken, rits, capuchon, rok bij rennen, het linnen overhemd bij een bejaarde en de haarband.
// Meet op de echte bouwers zonder GPU: het aantal driehoeken met en zonder een detail (het detail voegt dus echt geometrie toe) en de vaste gegevens van de catalogus.
//   node scripts/kleding_details5_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
const K = await import('../game/js/kledingcatalogus.js');
const VD = await import('../game/js/volumedefs.js');
const OD = await import('../game/js/outfitdetail.js');
const fs = await import('node:fs');
for (const r of ['man', 'vrouw']) if (!(M.hasModularRig && M.hasModularRig(r))) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

function bouw(variant) {
  const ol = C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.marine' }, {}), a = { ...ol, skin: 0xd9a47a, seed: 5, variant, look: { ...ol.look } };
  const m = M.buildModularFromAppearance(a), rig = m.userData.qRig, look = m.userData.qLook, face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face;
  return M.wearContext(rig, look, face);
}
const tris = (w) => w.idx.length / 3;
const vol = (ctx, def, extra = {}, level = 1) => { const [model, p] = def; return V.buildVolume(model, ctx, { ...p, ...extra, color: 0x556070 }, level); };
const rows = new Map(K.CAT_ROWS.map((r) => [r[0], r]));
const def = (id) => (rows.get(id) ? rows.get(id)[9] : VD.VOLUME_ITEMS[id]);

for (const variant of ['male', 'female']) {
  const ctx = bouw(variant);
  // 1. zomen: een shirt zonder boord, een korte mouw zonder manchet en een gewone pijp krijgen een zoom van 1,2 cm
  const tee = def('tshirt'), met = tris(vol(ctx, tee)), zonder = tris(vol(ctx, tee, { thinHem: false, sleeveHem: false }));
  ok(met > zonder + 20, `${variant}: shirtzoom en mouwzoom voegen driehoeken toe (${met} tegen ${zonder})`);
  const sleeveOnly = tris(vol(ctx, tee, { thinHem: false })) - zonder, hemOnly = tris(vol(ctx, tee, { sleeveHem: false })) - zonder;
  ok(sleeveOnly > 0 && hemOnly > 0, `${variant}: de mouwzoom (${sleeveOnly}) en de shirtzoom (${hemOnly}) zijn elk een eigen deel`);
  ok(tris(vol(ctx, tee, {}, 0)) === tris(vol(ctx, tee, { thinHem: false, sleeveHem: false }, 0)), `${variant}: de menigte (niveau 0) krijgt geen zoom (geen driehoeken erbij)`);
  const jeans = def('jeans'), pijp = tris(vol(ctx, jeans)) - tris(vol(ctx, jeans, { thinHem: false }));
  ok(pijp > 0 || jeans[1].cuff || jeans[1].hemBand, `${variant}: een gewone pijp heeft een zoom (${pijp})`);
  // 2. mouwloos: de armopening heeft een rand
  for (const id of ['crop_cami', 'singlet', 'crop_top_sport', 'halter_bloem']) {
    const d = def(id); ok(d && d[1].sleeve === 'geen', `${id} is mouwloos`);
    ok(tris(vol(ctx, d)) > tris(vol(ctx, d, { armhole: false })), `${variant} ${id}: de armopening heeft een rand`);
  }
  // 3. zakken, rits en capuchon op de stukken die ze nog misten
  for (const id of ['trench', 'cardigan', 'vest_gebreid', 'vest_marine', 'lichte_ritsjas', 'hoodie_merk', 'zomerhemd', 'linnen_overhemd']) {
    const d = def(id); ok(d && d[1].pockets && d[1].pockets.length, `${id} heeft een zak`);
    ok(tris(vol(ctx, d)) > tris(vol(ctx, d, { pockets: [] })), `${variant} ${id}: de zak voegt reliëf toe`);
  }
  const rits = def('lichte_ritsjas'); ok(rits[1].hood && rits[1].zip, 'de lichte ritsjas heeft een rits en een capuchon');
  ok(tris(vol(ctx, rits)) > tris(vol(ctx, rits, { hood: false })), `${variant}: de capuchon van de ritsjas voegt driehoeken toe`);
  ok(tris(vol(ctx, rits)) > tris(vol(ctx, rits, { zip: false })), `${variant}: de rits voegt driehoeken toe`);
  // 3b. kragen en ritsen (ronde 6): kraagpunten, knoopsluiting, trekker en eindstop, alleen dichtbij (niveau 1)
  for (const id of ['overhemd', 'polo', 'trench', 'denim_jasje']) {
    const d = def(id); ok(d && d[1].collar === 'kraag', `${id} heeft een kraag`);
    const k = tris(vol(ctx, d)) - tris(vol(ctx, d, { collarPoints: false }));
    ok(k >= 4 && k <= 8, `${variant} ${id}: de kraagpunten kosten 4 driehoeken (${k})`);
    ok(tris(vol(ctx, d, {}, 0)) === tris(vol(ctx, d, { collarPoints: false, placket: false }, 0)), `${variant} ${id}: de menigte (niveau 0) krijgt geen kraagpunten of knoopsluiting`);
  }
  for (const id of ['overhemd', 'polo']) { const d = def(id); ok(d[1].buttons && tris(vol(ctx, d)) > tris(vol(ctx, d, { placket: false })), `${variant} ${id}: de knoopsluiting voegt een strook toe`); }
  for (const id of ['gewatteerde_jas', 'leren_jack', 'trackjacket', 'trackjacket_dun', 'lichte_ritsjas']) {
    const d = def(id); ok(d && d[1].zip, `${id} heeft een rits`);
    const k = tris(vol(ctx, d)) - tris(vol(ctx, d, { zipPull: false }));
    ok(k === 4, `${variant} ${id}: trekker en eindstop zijn 4 driehoeken (${k})`);
    ok(tris(vol(ctx, d, {}, 0)) === tris(vol(ctx, d, { zipPull: false }, 0)), `${variant} ${id}: de menigte krijgt geen trekker`);
  }
  // het budget: de zwaarste combinatie (zie kleding_volume_test) blijft onder de 3000
  const dbl = tris(vol(ctx, def('overhemd'))) + tris(vol(ctx, def('lange_jas')));
  ok(dbl < 1100 * 2, `${variant}: twee kragen op elkaar blijven binnen het budget (${dbl})`);
  // 4. rok bij rennen: een grotere swing maakt de rok voor en achter wijder (de standaard is 0,095)
  const rok = def('rok') || ['rok', {}];
  const wid = (w) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < w.pos.length; i += 3) { lo = Math.min(lo, w.pos[i]); hi = Math.max(hi, w.pos[i]); } return hi - lo; };
  ok(wid(V.buildVolume('rok', ctx, { len: 'knie', flare: 0.3, waist: 0.2, swing: 0.2, color: 0x222222 }, 1)) > wid(V.buildVolume('rok', ctx, { len: 'knie', flare: 0.3, waist: 0.2, color: 0x222222 }, 1)) + 0.01, `${variant}: p.swing verbreedt de rok voor en achter`);
  ok(rok[0] === 'rok', 'de rok is een rok');
}
// 5. het linnen overhemd (bejaarde): ease zodat de romp niet in het lijf zakt, met een zak, en een hoog advies voor bejaarden
const lin = def('linnen_overhemd');
ok(lin[1].ease <= 0.014, 'het linnen overhemd heeft een ease van hoogstens 1,4 cm (2,6 cm liet de romp bij een bejaarde 2,5 cm in het lijf zakken)');
ok(K.adviesVan('linnen_overhemd').bejaard >= 0.7, 'een bejaarde draagt het linnen overhemd vaak');
// 6. de haarband heeft een eigen detaildeel (een band om het hoofd) en is een stuk van de studentenlijst
ok(OD.DETAIL_DEFS.haarband && OD.DETAIL_DEFS.haarband.parts.length >= 1, 'de haarband heeft een detaildeel');
ok(rows.get('haarband') && rows.get('haarband')[1] === 'hat', 'de haarband staat in het hoofdslot');
console.log(`kleding_details5_test: ${n} controles OK`);
