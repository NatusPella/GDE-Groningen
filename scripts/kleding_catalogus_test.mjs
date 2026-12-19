// Kleding als data (blok B, kledingcatalogus.js): elk nieuw stuk is geldig (soort, kleuren, volume, slot), alle looks bestaan, het advies ligt tussen 0 en 1, en elk
// volumestuk bouwt op beide lichamen met een eindig aantal punten en zonder NaN. Zonder GPU.   node scripts/kleding_catalogus_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const D = await import('../game/js/clothingdata.js');
const K = await import('../game/js/kledingcatalogus.js');
const V = await import('../game/js/kledingvolume.js');
const VD = await import('../game/js/volumedefs.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const ids = new Set();
for (const r of K.CAT_ROWS) {
  const [id, slot, kind, naam, prijs, rar, prof, kleuren, desc, vol, meta] = r;
  ok(!ids.has(id), `uniek id ${id}`); ids.add(id);
  ok(D.SLOT_IDS.includes(slot), `${id}: slot`);
  ok(D.KIND_LOOK[kind], `${id}: soort ${kind} bestaat`);
  ok(kleuren.length > 0 && kleuren.every((c) => D.PALETTE[c]), `${id}: kleuren in het palet`);
  ok(prof.every((p) => D.PROFILES[p]), `${id}: afdelingen`);
  ok(['heren', 'dames', 'uni'].includes(meta.cat), `${id}: categorielabel`);
  ok(meta.a.length === 3 && meta.a.every((x) => x >= 0 && x <= 1), `${id}: advies 0 tot 1`);
  ok(naam.length > 2 && desc.length > 8 && prijs > 0, `${id}: tekst en prijs`);
  if (vol) ok(VD.VOLUME_ITEMS[id] && ['torso', 'broek', 'rok', 'schoen', 'hoed', 'sjaal', 'tas', 'bril', 'handschoen', 'schort'].includes(vol[0]), `${id}: volumemodel`);
  ok(!/\b(nike|adidas|puma|reebok|fila|umbro|kappa|asics|lacoste|hummel|carhartt|champion|supreme|north face|patagonia|zara|h&m|levi)/i.test(naam + ' ' + desc), `${id}: geen echte merknaam`);
  ok(!/winter|sneeuw|ski|bont|wollen muts/i.test(naam + ' ' + desc), `${id}: alleen zomer`);
}
for (const l of D.LOOKS) for (const p of l.pieces) ok(D.parsePiece(p), `look ${l.id}: stuk ${p} bestaat`);
ok(K.CAT_LOOKS.length >= 35, 'minstens 35 nieuwe looks');
const stud = K.CAT_LOOKS.filter((l) => l.id.startsWith('stud_')).length;
ok(stud >= 20 && stud <= 30, `studentenset ${stud} looks (20-30)`);
for (const h of [0, 2, 4, 6, 9, 12]) ok(K.CAT_ROWS.some((r) => r[10].hak === h), `hakhoogte ${h} cm komt voor`);
ok(D.SLOT_IDS.includes('prop') && D.ITEMS.filter((i) => i.prop).length === 6, 'voorwerpen in de hand');
const st = C.outfitToLook({ top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit', prop: 'rollator.grijs' }, {});
ok(st.look.prop === 'rollator', 'look.prop volgt het voorwerp');
// outfit-code rondreis met een nieuw stuk
const w = { top: 'bikinitop_triangel.koraal', bottom: 'bikinibroekje.koraal', shoes: 'pumps_h9.cognac', prop: 'bidon.wit' };
const back = C.decodeOutfit(C.encodeOutfit(w));
ok(JSON.stringify(back) === JSON.stringify(w), 'outfit-code rondreis');
// bouwen op beide lichamen
for (const variant of ['male', 'female']) {
  const ol = C.outfitToLook({}, {});
  const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look });
  const rig = m.userData.qRig, look = m.userData.qLook, face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face, ctx = M.wearContext(rig, look, face);
  for (const id of Object.keys(K.CAT_VOLUME)) for (const level of [0, 1]) {
    const def = VD.VOLUME_ITEMS[id], parts = [[def[0], def[1]]]; if (def[2]) parts.push(def[2]);
    for (const [model, prm] of parts) {
      const g = V.buildVolume(model, ctx, { ...prm, color: 0x884455, skin: 0xd9a47a }, level);
      ok(g.pos.length > 0 && g.pos.every(Number.isFinite), `${variant} ${id}/${level}: eindige punten`);
      ok(g.pos.length / 3 < 6000, `${variant} ${id}/${level}: driehoekenbudget (${g.pos.length / 3} punten)`);
    }
  }
  // hakken: de hiel ligt hoger dan de teen en de hak staat op de grond
  const lo = V.buildVolume('schoen', ctx, { type: 'leather', color: 0x222222 }, 1), hi = V.buildVolume('schoen', ctx, { type: 'leather', hak: 9, stiletto: true, color: 0x222222 }, 1);
  const llI = [ctx.bone('LowerLegL').i, ctx.bone('LowerLegR').i], ymax = (g) => { let m2 = 0; for (let i = 1; i < g.pos.length; i += 3) if (!llI.includes(g.bone[(i - 1) / 3])) m2 = Math.max(m2, g.pos[i]); return m2; };   // de schil van de voet; de opening en de schacht hangen aan het onderbeen
  ok(hi.pos.length > lo.pos.length, `${variant}: een hak voegt geometrie toe`);
  ok(ymax(hi) > ymax(lo) + 0.01, `${variant}: de schil buigt omhoog (${ymax(lo).toFixed(3)} -> ${ymax(hi).toFixed(3)})`);
}
// de schoen met hak verbergt het lijf-voet
const spec = VD.hideSpec([['schoen', { hak: 9 }]]);
ok(spec && spec.feet, 'hak verbergt de blote voet');
console.log(`kleding_catalogus_test: ${n} controles OK; ${D.ITEMS.length} stukken, ${D.LOOKS.length} looks`);
