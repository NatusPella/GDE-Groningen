// Karaktermaker (19-12), Samen spelen: het uiterlijk van elke speler gaat mee in de spelerslijst (avatar.ui) met de echte modules
// (coopplayers.js, coopspeler.js, uiterlijk.js, clothing.js), zonder netwerk of GPU. Drie spelers: iedereen ziet elkaars uiterlijk, een late
// join krijgt het in de eerstvolgende lijst, wegvallen en een hostwissel verliezen niets (elke speler heeft zijn eigen code), en een lijst
// zonder het veld (een oude client) blijft byte voor byte gelijk.
//   node scripts/coop/uiterlijk_net_test.mjs
import assert from 'node:assert/strict';
import '../node3d.mjs';
import { createRoster, wijsPlekToe, zetAvatar, verwijder, lijstEvent, lijstBerichten, leesLijstEvent, leesOutfitsEvent, voegOutfitsSamen, LIJST_BUDGET } from '../../game/js/coopplayers.js';
import { avatarVan, avatarLook, lookMeshArgs } from '../../game/js/coopspeler.js';
import { figureKey } from '../../game/js/multiplayerfigure.js';
import { encodeOutfit } from '../../game/js/clothing.js';
import { encodeUiterlijk, defaultUiterlijk, decodeUiterlijk, UITERLIJK_CODE_LEN } from '../../game/js/uiterlijk.js';

let n = 0;
const t = (name, f) => { f(); n++; console.log('  ok ' + name); };
const uiA = encodeUiterlijk({ ...defaultUiterlijk('tammo'), huid: 'ebbenhout', lengte: 2, ogen: 'groen' }, 'tammo');
const uiB = encodeUiterlijk({ ...defaultUiterlijk('anita'), huid: 'porselein', lengte: -2, ogen: 'blauw' }, 'anita');
const uiC = encodeUiterlijk({ ...defaultUiterlijk('anita'), huid: 'olijf', ogen: 'grijs' }, 'anita');
const outA = encodeOutfit({ hair: 'bun.zwart', body: 'breed', top: 'jurk.mint' });
const outB = encodeOutfit({ hair: 'bald.naturel', body: 'smal', outer: 'colbert.marine', face: 'volbaard.natuur' });

function drieSpelers() {
  const r = createRoster(6);
  zetAvatar(r, 0, { naam: 'Host', kleur: '#112233', outfit: outA, ui: uiA });
  const b = wijsPlekToe(r); zetAvatar(r, b.slot, { naam: 'Bea', outfit: outB, ui: uiB }, { join: true });
  const c = wijsPlekToe(r); zetAvatar(r, c.slot, { naam: 'Cas', ui: uiC }, { join: true });
  return { r, b: b.slot, c: c.slot };
}
const ontvang = (r, budget = LIJST_BUDGET) => {
  const [ev, ...rest] = lijstBerichten(r, budget);
  const l = leesLijstEvent(JSON.parse(JSON.stringify(ev)));
  assert.ok(l, 'de lijst is geldig');
  let ros = l.spelers;
  for (const o of rest) ros = voegOutfitsSamen(ros, leesOutfitsEvent(JSON.parse(JSON.stringify(o))));
  return ros;
};
const uiVan = (ros, slot) => (ros.find((s) => s.slot === slot).avatar || {}).ui || null;

t('de code is kort en rondreis geeft dezelfde keuze', () => {
  assert.ok(uiA.length === UITERLIJK_CODE_LEN && uiA.length < 40);
  const d = decodeUiterlijk(uiA);
  assert.equal(d.huid, 'ebbenhout'); assert.equal(d.lengte, 2); assert.equal(d.ogen, 'groen');
  assert.equal(decodeUiterlijk('u9' + uiA.slice(2)), null, 'onbekende versie: niets');
  assert.equal(decodeUiterlijk('onzin'), null);
});
t('drie spelers: iedereen ziet de uiterlijk-code van de ander in de lijst', () => {
  const { r, b, c } = drieSpelers();
  const ros = ontvang(r);
  assert.equal(uiVan(ros, 0), uiA); assert.equal(uiVan(ros, b), uiB); assert.equal(uiVan(ros, c), uiC);
});
t('een kleine budget haalt de codes uit de lijst en brengt ze mee in de outfit-berichten', () => {
  const { r, b } = drieSpelers();
  const ev = lijstEvent(r, 330);
  const ros = ontvang(r, 330);
  assert.ok(ev.lijst.every((s) => !(s.avatar && s.avatar.ui)), 'de lijst zelf draagt ze niet meer');
  assert.equal(uiVan(ros, b), uiB, 'via het outfits-bericht');
});
t('de figuur van een medespeler krijgt huid, lengte en ogen uit zijn code', () => {
  const { r, b } = drieSpelers();
  const ros = ontvang(r);
  const av = avatarVan(ros.find((s) => s.slot === b), b);
  assert.equal(av.ui, uiB);
  const look = avatarLook(av);
  assert.equal(look.skin, 0xf1d3bd);
  assert.equal(look.opts.look.eyeColor, 0x4a78a8);
  assert.ok(Math.abs(look.opts.look.heightScale - 0.97) < 1e-9);
  const args = lookMeshArgs(look, {});
  assert.equal(args[1], 0xf1d3bd);
});
t('een speler die Tammo of Tessa speelt wordt op zijn eigen huid getekend (story-figuur)', () => {
  const av = avatarVan({ slot: 1, avatar: { naam: 'Dirk', fig: 'tammo', outfit: outA, ui: uiA } }, 1);
  const l = avatarLook(av);
  assert.equal(l.story, 'tammo'); assert.equal(l.skin, 0x3e2517);
  assert.equal(lookMeshArgs(l, { tammo: { skin: 1, shirt: 2 } })[1], 0x3e2517);
  const zonder = avatarLook(avatarVan({ slot: 1, avatar: { naam: 'Dirk', fig: 'tammo', outfit: outA } }, 1));
  assert.equal(lookMeshArgs(zonder, { tammo: { skin: 1, shirt: 2 } })[1], 1, 'zonder code: de huid van het personage');
});
t('de modelsleutel verandert met het uiterlijk, en blijft gelijk zonder', () => {
  const basis = { fig: 'tammo', outfit: outA };
  assert.equal(figureKey(basis), figureKey({ ...basis }));
  assert.notEqual(figureKey({ ...basis, ui: uiA }), figureKey(basis));
  assert.ok(!figureKey(basis).includes('u1'), 'zonder code is de sleutel zoals voorheen');
});
t('late join: een nieuwe speler staat meteen met zijn code in de lijst, de anderen blijven gelijk', () => {
  const { r } = drieSpelers();
  const d = wijsPlekToe(r); zetAvatar(r, d.slot, { naam: 'Dolf', outfit: outB, ui: uiA }, { join: true });
  const ros = ontvang(r);
  assert.equal(uiVan(ros, d.slot), uiA); assert.equal(uiVan(ros, 0), uiA);
});
t('wegvallen: de rest houdt zijn code; hostwissel: elke speler heeft zijn eigen code, niets is host-eigen', () => {
  const { r, b, c } = drieSpelers();
  assert.ok(verwijder(r, b));
  const ros = ontvang(r);
  assert.equal(uiVan(ros, c), uiC); assert.equal(uiVan(ros, 0), uiA); assert.equal(ros.find((s) => s.slot === b), undefined);
  // de nieuwe host is plek c: hij bouwt de lijst opnieuw uit de codes die hij van iedereen heeft gekregen
  const nieuw = createRoster(6);
  for (const s of ros) { if (s.slot === 0) zetAvatar(nieuw, 0, { naam: 'Cas', ui: uiVan(ros, c) }); }
  zetAvatar(nieuw, 0, { ui: uiC });
  assert.equal(uiVan(ontvang(nieuw), 0), uiC);
});
t('een oude client: zonder veld blijft de lijst byte voor byte gelijk; een ongeldige code valt weg', () => {
  const r = createRoster(6);
  zetAvatar(r, 0, { naam: 'Host', kleur: '#112233', outfit: outA });
  const voor = JSON.stringify(lijstBerichten(r));
  zetAvatar(r, 0, { ui: 'onzin' }); zetAvatar(r, 0, { ui: 'u1zzzzzzzzzzzzzz!' });
  assert.equal(JSON.stringify(lijstBerichten(r)), voor);
  assert.ok(!('ui' in r.spelers[0].avatar));
  const oud = avatarVan({ slot: 0, avatar: { naam: 'Oud', outfit: outA } }, 0);
  assert.equal(oud.ui, undefined);
  assert.equal(avatarLook(oud).opts.look.heightScale, undefined, 'zonder code geen overlay');
});
console.log(`${n} tests ok`);
