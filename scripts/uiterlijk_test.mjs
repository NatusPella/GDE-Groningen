// Karaktermaker (19-12): uiterlijk.js, de gegevens van het uiterlijk van Tammo en Tessa. Puur, zonder GPU of opslag.
//   node scripts/uiterlijk_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as U from '../game/js/uiterlijk.js';
import { HAIR_STYLE_IDS, HAIR_COLORS, BODY_TYPES } from '../game/js/clothinghair.js';
import { ITEMS, ITEM_BY_ID, parsePiece } from '../game/js/clothingdata.js';
import { TAMMO_SKIN } from '../game/js/castskin.js';
import * as C from '../game/js/clothing.js';

let n = 0;
const t = (name, f) => { f(); n++; console.log('  ok ' + name); };

t('de catalogus is groot genoeg en kent geen geslachtsfilter', () => {
  assert.ok(U.HUID.length >= 8 && U.HUID.length <= 10);
  assert.ok(U.HAARSTIJLEN.length >= 12);
  assert.ok(U.HAARKLEUREN.length >= 12 && U.HAARKLEUREN.some((c) => c.speels));
  assert.equal(U.BOUW.length, 3);
  assert.ok(U.OGEN.length >= 5 && U.GEZICHT.length >= 4);
  const bron = fs.readFileSync(new URL('../game/js/uiterlijk.js', import.meta.url), 'utf8');
  assert.ok(!/mannelijk|vrouwelijk/i.test(bron.replace(/\/\/.*$/gm, '')), 'geen beperkende woorden in de UI-teksten');
  for (const [, label] of U.KLEDING_TABS) assert.ok(/^(Alles|Heren|Dames|Uni)$/.test(label));
});
t('elke optie bestaat in de figuurbouwer: haarstijlen, kleuren, bouwen en gezichtsstukken', () => {
  for (const s of U.HAARSTIJLEN) assert.ok(HAIR_STYLE_IDS.includes(s.id), s.id);
  for (const k of U.HAARKLEUREN) assert.ok(HAIR_COLORS.some((c) => c.id === k.id), k.id);
  for (const b of U.BOUW) assert.ok(BODY_TYPES[b.id], b.id);
  for (const g of U.GEZICHT) if (g.stuk) { const x = parsePiece(g.stuk); assert.ok(x && x.item.slot === 'face', g.stuk); }
  const ids = U.HUID.map((h) => h.id); assert.equal(new Set(ids).size, ids.length);
  assert.equal(U.HUID_BY_ID.zomer.hex, TAMMO_SKIN, 'de standaardhuid is de huidige');
});
t('standaard per personage is geldig en gelijk aan het huidige uiterlijk', () => {
  for (const ch of U.CHAR_IDS) {
    const d = U.defaultUiterlijk(ch);
    assert.deepEqual(U.validateUiterlijk(d, ch), { ok: true, fouten: [] });
    const n2 = U.naarLook(d, ch);
    assert.equal(n2.worn.hair, C.getHair(ch), 'het standaardkapsel is dat van de kast');
    assert.equal(n2.appearance.skin, TAMMO_SKIN);
  }
  assert.equal(U.defaultUiterlijk('tammo').haarstijl, 'short'); assert.equal(U.defaultUiterlijk('anita').haarstijl, 'long');
});
t('geen enkele keuze is aan een personage verboden: alles geldt voor beide', () => {
  for (const ch of U.CHAR_IDS) {
    const u = { ...U.defaultUiterlijk(ch), haarstijl: 'bun', gezicht: 'volbaard', haarkleur: 'paars', bouw: 'breed', onderbroek: 'bikinislip', ondertop: 'sportbh' };
    assert.deepEqual(U.cleanUiterlijk(u, ch), { ...u, startkleur: {} });
    assert.equal(U.validateUiterlijk(u, ch).ok, true);
  }
});
t('schoonmaken: onzin valt terug op de standaard, nooit een fout', () => {
  for (const raw of [null, undefined, 5, 'x', [], { huid: 'groen' }, { lengte: 99, haarstijl: 3 }, { startkleur: { outer: 'bestaatniet' } }]) {
    const c = U.cleanUiterlijk(raw, 'anita');
    assert.equal(U.validateUiterlijk(c, 'anita').ok, true);
  }
  assert.equal(U.cleanUiterlijk({ huid: 'ebbenhout', lengte: 3 }, 'tammo').lengte, 0);
});
t('validatie meldt wat fout is', () => {
  const v = U.validateUiterlijk({ ...U.defaultUiterlijk('tammo'), huid: 'x', lengte: 7 }, 'tammo');
  assert.ok(!v.ok && v.fouten.includes('huid') && v.fouten.includes('lengte'));
});
t('serialisatie: de code is kort en rondreis behoudt elke gecodeerde keuze, ook in 200 willekeurige uiterlijken', () => {
  for (let i = 0; i < 200; i++) {
    const ch = U.CHAR_IDS[i % 2];
    const u = U.randomUiterlijk(i, ch);
    const code = U.encodeUiterlijk(u, ch);
    assert.ok(code.length === U.UITERLIJK_CODE_LEN && code.length < 40);
    const d = U.decodeUiterlijk(code);
    for (const veld of U.VELDEN) assert.equal(d[veld], u[veld], veld);
    assert.equal(U.encodeUiterlijk(U.cleanUiterlijk(d, ch), ch), code);
  }
});
t('de code: onbekende nummers en rommel geven niets of vallen terug', () => {
  assert.equal(U.decodeUiterlijk(''), null); assert.equal(U.decodeUiterlijk('u1'), null); assert.equal(U.decodeUiterlijk('k3abcdefghijklmn'), null);
  assert.equal(U.cleanUiterlijkCode('u1zzzzzzzzzzzzzz!'), null);
  const d = U.decodeUiterlijk('u1zzzzzzzzzzzzzz');
  assert.ok(d && !('huid' in d), 'een onbekend nummer wordt overgeslagen');
});
t('willekeurig is deterministisch per zaad en geldig, en gebruikt alleen getekende opties', () => {
  assert.deepEqual(U.randomUiterlijk(7, 'tammo'), U.randomUiterlijk(7, 'tammo'));
  assert.notDeepEqual(U.randomUiterlijk(7, 'tammo'), U.randomUiterlijk(8, 'tammo'));
  for (let i = 0; i < 100; i++) { const u = U.randomUiterlijk(i, 'anita'); assert.ok(U.validateUiterlijk(u, 'anita').ok); assert.equal(u.sproeten, 'geen'); }
});
t('naarLook: opties voor de figuurbouwer, hoogte binnen een klein bereik', () => {
  const u = { ...U.defaultUiterlijk('tammo'), lengte: 2, ogen: 'blauw', huid: 'espresso', haarstijl: 'braid', haarkleur: 'zilver' };
  const n2 = U.naarLook(u, 'tammo');
  assert.ok(n2.look.heightScale > 1 && n2.look.heightScale <= 1.04);
  assert.equal(n2.appearance.hairStyle, 'braid'); assert.equal(n2.worn.hair, 'braid.zilver'); assert.equal(n2.appearance.hair, 0x9a9aa0);
  for (let l = -2; l <= 2; l++) { const h = U.naarLook({ ...u, lengte: l }, 'tammo').look.heightScale; assert.ok(h >= 0.96 && h <= 1.04); }
});
t('startkleuren: alleen kleuren die het stuk in het spelpalet kent', () => {
  const opt = U.startkleurOpties('tammo');
  assert.ok(opt.outer && opt.outer.kleuren.includes('olijf'));
  const met = U.startKledingMet('tammo', { startkleur: { outer: 'olijf', bottom: 'bestaatniet', shoes: 'wit' } });
  assert.equal(met.outer, 'jack.olijf'); assert.equal(met.shoes, 'gympen.wit'); assert.equal(met.bottom, 'jeans.nachtblauw');
  for (const ch of U.CHAR_IDS) for (const [slot, p] of Object.entries(U.startOutfit(ch))) assert.ok(parsePiece(p), `${ch} ${slot}`);
});
t('save: een save zonder blok houdt het standaarduiterlijk; een keuze overleeft opslaan en laden', () => {
  U.resetUiterlijk();
  assert.equal(U.applyUiterlijkSave(undefined), 'leeg'); assert.equal(U.uiterlijkGekozen('tammo'), false); assert.equal(U.overlayVoor('tammo'), null); assert.equal(U.localUiterlijkCode('tammo'), null);
  assert.deepEqual(U.getUiterlijkSave(), { v: 1 });
  U.zetUiterlijk('anita', { ...U.defaultUiterlijk('anita'), huid: 'koffie', lengte: -1, haarstijl: 'braid' });
  const save = JSON.parse(JSON.stringify(U.getUiterlijkSave()));
  U.resetUiterlijk();
  assert.equal(U.applyUiterlijkSave(save), 'nieuw');
  assert.equal(U.getUiterlijk('anita').huid, 'koffie'); assert.equal(U.uiterlijkGekozen('tammo'), false);
  assert.equal(U.overlayVoor('anita').skin, 0x74482d);
  assert.ok(U.localUiterlijkCode('anita').startsWith('u1'));
  U.applyUiterlijkSave({ anita: { u: { huid: 'bestaatniet', lengte: 'x' } }, tammo: 5 }); // kapotte save: geen fout
  assert.equal(U.getUiterlijk('anita').huid, 'zomer');
  U.resetUiterlijk();
});
t('haar in de kast: alleen wat je hebt gekozen of gekocht', () => {
  U.resetUiterlijk();
  let b = U.haarBezit('tammo', 'short.naturel');
  assert.deepEqual(b.stijlen, ['short']); assert.deepEqual(b.kleuren, ['naturel']);
  U.ontgrendelHaar('tammo', 'bun', 'zwart');
  assert.ok(U.haarMagInKast('tammo', 'bun', 'naturel') && U.haarMagInKast('tammo', 'short', 'zwart'));
  assert.ok(!U.haarMagInKast('tammo', 'mohawk', 'naturel'));
  assert.ok(!U.haarMagInKast('anita', 'bun', 'zwart'), 'per personage');
  U.resetUiterlijk();
});
t('tabs: Heren, Dames en Uni sorteren, Alles toont alles; elk stuk valt in precies één tab', () => {
  for (const it of ITEMS) { assert.ok(['heren', 'dames', 'uni'].includes(U.kledingTab(it.id))); assert.ok(U.inTab(it.id, 'alles')); }
  assert.equal(U.kledingTab('jurk'), 'dames'); assert.equal(U.kledingTab('rok'), 'dames'); assert.equal(U.kledingTab('jeans'), 'uni');
  assert.ok(U.inTab('jeans', 'dames') && U.inTab('jeans', 'heren'), 'neutrale stukken staan in elke tab');
});
t('alle stukken zijn te dragen door beide personages: de outfit-code rondreis per personage en bouw', () => {
  for (const ch of C.CHARS) for (const b of Object.keys(BODY_TYPES)) {
    for (const it of ITEMS) {
      const worn = { body: b, hair: 'braid.paars', [it.slot]: `${it.id}.${it.colors[0]}` };
      const back = C.decodeOutfit(C.encodeOutfit(worn));
      assert.ok(back && back[it.slot] === worn[it.slot], `${ch} ${b} ${it.id}`);
      assert.equal(back.hair, 'braid.paars');
    }
  }
});
console.log(`${n} tests ok`);
