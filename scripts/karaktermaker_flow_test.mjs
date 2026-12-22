// Karaktermaker (19-12): de stappen van de drie plekken met de echte modules (karaktermaker.js, clothing.js, uiterlijk.js), zonder GPU.
// begin -> opties -> klaar -> opslaan -> laden; de kast toont alleen bezit; de winkel: passen -> kopen -> ontgrendeld -> kast, geen aankoop zonder
// geld; Tammo kiest een jurk en lang haar, Tessa een pak en een baard; de outfit-code rondreis; Samen spelen: per speler en zichtbaar voor anderen.
//   node scripts/karaktermaker_flow_test.mjs
import assert from 'node:assert/strict';
import '../scripts/node3d.mjs';
import * as C from '../game/js/clothing.js';
import * as U from '../game/js/uiterlijk.js';
import * as M from '../game/js/karaktermaker.js';
import { parsePiece, SHOP_ITEMS } from '../game/js/clothingdata.js';
import { createRoster, wijsPlekToe, zetAvatar, lijstBerichten, leesLijstEvent } from '../game/js/coopplayers.js';
import { avatarVan, avatarLook } from '../game/js/coopspeler.js';

let n = 0;
const t = (name, f) => { C.resetClothing(); U.resetUiterlijk(); f(); n++; console.log('  ok ' + name); };
const portemonnee = (geld) => { const p = { geld, uit: [] }; p.pay = (x) => { if (x > p.geld) return false; p.geld -= x; p.uit.push(x); return true; }; return p; };
const find = (pred) => SHOP_ITEMS.find(pred);

t('begin: standaard is al een geldige keuze; overslaan verandert niets', () => {
  const voor = JSON.stringify([C.getClothingSave(), U.getUiterlijkSave()]);
  const st = M.openMaker('begin');
  assert.deepEqual(st.drafts.tammo, U.defaultUiterlijk('tammo'));
  assert.equal(JSON.stringify([C.getClothingSave(), U.getUiterlijkSave()]), voor, 'openen en sluiten zonder Klaar raakt de save niet');
  assert.equal(U.uiterlijkGekozen('tammo'), false);
});
t('begin: kiezen, Willekeurig en Standaard', () => {
  let st = M.openMaker('begin');
  st = M.kies(st, 'huid', 'koffie'); st = M.kies(st, 'haarstijl', 'bun'); st = M.kies(st, 'lengte', 1);
  assert.equal(st.drafts.tammo.huid, 'koffie'); assert.equal(st.drafts.tammo.lengte, 1);
  assert.equal(M.kies(st, 'huid', 'bestaatniet'), st, 'een onbekende optie verandert niets');
  assert.equal(M.kies(st, 'sproeten', 'veel'), st, 'wat het model nog niet tekent staat niet in de maker');
  st = M.wisselPersonage(st, 'anita'); assert.equal(st.drafts.anita.huid, 'zomer', 'elk personage heeft zijn eigen keuze');
  const w1 = M.willekeurig(st), w2 = M.willekeurig(w1);
  assert.notDeepEqual(w1.drafts.anita, w2.drafts.anita);
  assert.deepEqual(M.standaard(w2).drafts.anita, U.defaultUiterlijk('anita'));
  assert.deepEqual(M.standaard(w2).drafts.tammo, st.drafts.tammo, 'Standaard geldt alleen voor het gekozen personage');
  assert.ok(M.velden(st).length >= 6 && M.ANIMATIES.map((a) => a[0]).join() === 'staan,lopen,zwaaien');
  assert.equal(M.wisselAnimatie(st, 'lopen').anim, 'lopen'); assert.equal(M.wisselAnimatie(st, 'dansen').anim, 'staan');
});
t('Tammo kiest een jurk en lang haar, Tessa een pak en een baard: Klaar zet het in het spel, de outfit-code rondreis en opslaan en laden', () => {
  let st = M.openMaker('begin');
  st = M.kies(st, 'haarstijl', 'long'); st = M.kies(st, 'haarkleur', 'karmijn'); st = M.kies(st, 'gezicht', 'geen'); st = M.kies(st, 'bouw', 'breed');
  st = M.wisselPersonage(st, 'anita');
  st = M.kies(st, 'haarstijl', 'bald'); st = M.kies(st, 'gezicht', 'volbaard'); st = M.kiesStartkleur(st, 'outer', 'groen');
  const r = M.klaarBegin(st);
  assert.ok(r.ok);
  assert.equal(C.getHair('tammo'), 'long.karmijn'); assert.equal(C.getBody('tammo'), 'breed'); assert.equal(C.getHair('anita'), 'bald.naturel');
  assert.equal(C.wornPieces('anita').face, 'volbaard.natuur'); assert.ok(!C.wornPieces('tammo').face, 'Tammo is gladgeschoren');
  assert.equal(C.wornPieces('anita').outer, 'korte_jas.groen', 'de startjas in een kleur uit het spelpalet');
  // Tammo trekt een jurk aan (kleding is niet aan een personage gebonden), Tessa een pak
  const jurk = 'jurk.mint', blazer = 'colbert.marine';
  assert.ok(C.givePiece('tammo', jurk) && C.wearPiece('tammo', jurk).ok);
  assert.ok(C.givePiece('anita', blazer) && C.wearPiece('anita', blazer).ok);
  const pantalon = 'pantalon.marine'; if (parsePiece(pantalon)) { C.givePiece('anita', pantalon); assert.ok(C.wearPiece('anita', pantalon).ok); }
  for (const ch of C.CHARS) {
    const worn = C.ownWorn(ch);
    const back = C.decodeOutfit(C.encodeOutfit(worn));
    assert.equal(back.hair, worn.hair); assert.equal(back.body || 'gemiddeld', worn.body);
    for (const [slot, p] of Object.entries(C.wornPieces(ch))) assert.equal(back[slot], p, `${ch} ${slot}`);
  }
  // opslaan en laden: niets gaat verloren
  const save = JSON.parse(JSON.stringify({ kleding: C.getClothingSave(), uiterlijk: U.getUiterlijkSave() }));
  C.resetClothing(); U.resetUiterlijk();
  C.applyClothingSave(save.kleding); U.applyUiterlijkSave(save.uiterlijk);
  assert.equal(C.wornPieces('tammo').top, jurk); assert.equal(C.wornPieces('anita').outer, blazer);
  assert.equal(C.getHair('anita'), 'bald.naturel'); assert.equal(U.getUiterlijk('tammo').haarkleur, 'karmijn');
  assert.ok(U.uiterlijkGekozen('tammo') && U.uiterlijkGekozen('anita'));
});
t('Klaar: altijd gewone kleding aan, en Klaar kan niet buiten het begin', () => {
  assert.equal(M.klaarBegin(M.openMaker('kast')).ok, false);
  assert.equal(M.isGekleed(M.ensureDressed({}, 'tammo')), true);
  assert.equal(M.isGekleed(M.ensureDressed({ top: 'jurk.mint' }, 'anita')), true);
  const w = M.ensureDressed({ top: 'jurk.mint', shoes: 'gympen.wit' }, 'tammo');
  assert.ok(!w.bottom, 'een jurk heeft geen broek nodig');
  assert.equal(M.isGekleed({}), false);
  M.klaarBegin(M.openMaker('begin'));
  for (const ch of C.CHARS) assert.ok(M.isGekleed(C.wornPieces(ch)), ch);
});
t('de kast: alleen kleding en haar die je hebt; bouw en gezicht zijn vast', () => {
  let st = M.openMaker('kast');
  assert.deepEqual(M.velden(st), ['haarstijl', 'haarkleur']);
  assert.equal(M.kies(st, 'bouw', 'breed'), st); assert.equal(M.kies(st, 'huid', 'koffie'), st); assert.equal(M.kies(st, 'gezicht', 'volbaard'), st);
  assert.equal(M.kies(st, 'haarstijl', 'mohawk'), st, 'dat kapsel heb je niet');
  C.setHair('tammo', 'short', 'naturel');
  U.ontgrendelHaar('tammo', 'bun', 'zwart');
  assert.ok(M.veldOpties(st, 'haarstijl').some((o) => o.id === 'bun'));
  assert.ok(!M.veldOpties(st, 'haarstijl').some((o) => o.id === 'mohawk'));
  const kast = M.kastStukken('tammo');
  assert.ok(kast.length > 0);
  for (const g of kast) for (const s of g.stukken) assert.ok(C.ownsPiece('tammo', s.stuk));
  assert.equal(M.kastAan('tammo', 'jurk.mint').ok, false, 'wat je niet hebt trek je niet aan');
  C.givePiece('tammo', 'jurk.mint');
  assert.ok(M.kastStukken('tammo', 'dames').some((g) => g.stukken.some((s) => s.stuk === 'jurk.mint')), 'tab Dames sorteert');
  assert.ok(M.kastStukken('tammo', 'alles').some((g) => g.stukken.some((s) => s.stuk === 'jurk.mint')), 'tab Alles toont alles');
  assert.ok(M.kastAan('tammo', 'jurk.mint').ok);
});
t('de winkel: passen verandert de kast niet, kopen ontgrendelt, Terug geeft je eigen outfit terug', () => {
  const p = portemonnee(1000);
  let ps = M.openPashokje('tammo', 'kleding', 3);
  const aanbod = M.aanbod(ps);
  assert.ok(aanbod.length > 3, 'de winkel heeft aanbod');
  const stuk = aanbod.find((x) => { const q = parsePiece(x); return q && !C.ownsPiece('tammo', x) && q.item.slot === 'top'; });
  assert.ok(stuk, 'een bovenstuk dat je nog niet hebt');
  const eigen = JSON.stringify(C.wornPieces('tammo'));
  ps = M.pas(ps, stuk);
  assert.equal(ps.worn.top, stuk); assert.ok(ps.gepast.includes(stuk));
  assert.equal(JSON.stringify(C.wornPieces('tammo')), eigen, 'passen raakt de kast niet');
  assert.ok(!C.ownsPiece('tammo', stuk));
  const bon = M.bon(ps);
  assert.ok(bon.totaal > 0 && bon.regels.length === 1 && bon.regels[0].prijs === M.prijsVan(ps, stuk));
  const terug = M.pashokjeTerug(ps);
  assert.equal(terug.worn.top, ps.eigen.top); assert.equal(terug.gepast.length, 0);
  const k = M.koop(ps, p);
  assert.ok(k.ok); assert.equal(p.geld, 1000 - bon.totaal);
  assert.ok(C.ownsPiece('tammo', stuk), 'ontgrendeld'); assert.equal(C.wornPieces('tammo').top, stuk);
  assert.ok(M.kastStukken('tammo').some((g) => g.stukken.some((s) => s.stuk === stuk)), 'staat daarna in de kast');
  assert.equal(M.bon(k.ps).totaal, 0);
  assert.ok(M.isGekleed(C.wornPieces('tammo')));
});
t('de winkel: een hele look kopen, prijs per stuk en totaal; zonder geld gebeurt er niets', () => {
  const p = portemonnee(5);
  let ps = M.openPashokje('anita', 'kleding', 5);
  const slots = new Set();
  const nieuw = M.aanbod(ps).filter((x) => !C.ownsPiece('anita', x)).filter((x) => { const sl = parsePiece(x).item.slot; if (slots.has(sl)) return false; slots.add(sl); return true; }).slice(0, 3);
  for (const s of nieuw) ps = M.pas(ps, s);
  const bon = M.bon(ps);
  assert.equal(bon.totaal, bon.regels.reduce((a, r) => a + r.prijs, 0)); assert.ok(bon.regels.length >= 2);
  const voor = JSON.stringify([C.ownedPieces('anita'), C.wornPieces('anita')]);
  const arm = M.koop(ps, p);
  assert.equal(arm.ok, false); assert.equal(p.geld, 5); assert.equal(p.uit.length, 0);
  assert.equal(JSON.stringify([C.ownedPieces('anita'), C.wornPieces('anita')]), voor, 'zonder geld verandert er niets');
  const rijk = portemonnee(10000);
  const r = M.koop(ps, rijk);
  assert.ok(r.ok && r.gekocht.length === bon.regels.length && rijk.geld === 10000 - bon.totaal);
  for (const s of r.gekocht) assert.ok(C.ownsPiece('anita', s));
});
t('de winkel: een los stuk kopen laat de rest van je pas-look in het pashokje', () => {
  const p = portemonnee(10000);
  let ps = M.openPashokje('tammo', 'kleding', 2);
  const nieuw = M.aanbod(ps).filter((x) => !C.ownsPiece('tammo', x));
  const a = nieuw.find((x) => parsePiece(x).item.slot === 'top'), b = nieuw.find((x) => parsePiece(x).item.slot === 'shoes');
  ps = M.pas(M.pas(ps, a), b);
  const r = M.koop(ps, p, { stuk: b });
  assert.ok(r.ok && C.ownsPiece('tammo', b) && !C.ownsPiece('tammo', a));
  assert.equal(p.uit.length, 1);
});
t('pashokje: alles uit om te passen mag, maar naar buiten ga je gekleed', () => {
  let ps = M.openPashokje('anita', 'kleding', 1);
  for (const s of Object.keys(ps.worn)) ps = M.pasUit(ps, s);
  assert.equal(M.isGekleed(ps.worn), false);
  assert.ok(M.isGekleed(M.pashokjeUit(ps)), 'ondergoed in de straat bestaat niet');
});
t('Samen spelen: per speler een eigen keuze en eigen bezit; de anderen zien de code', () => {
  // speler A (Tammo) kiest, speler B (Tessa) kiest anders; in één spel staat maar één van hen op dit apparaat, de codes gaan over het net
  M.klaarBegin(Object.assign(M.openMaker('begin', { chars: ['tammo'] }), {}));
  const stA = M.kies(M.openMaker('begin', { chars: ['tammo'] }), 'huid', 'ebbenhout');
  M.klaarBegin(stA);
  U.setLokaalPersonage(() => 'tammo');
  const codeA = U.localUiterlijkCode();
  const outA = C.encodeOutfit(C.ownWorn('tammo'));
  U.resetUiterlijk();
  const stB = M.kies(M.openMaker('begin', { chars: ['anita'] }), 'huid', 'porselein');
  M.klaarBegin(stB);
  U.setLokaalPersonage(() => 'anita');
  const codeB = U.localUiterlijkCode();
  assert.notEqual(codeA, codeB);
  const r = createRoster(4);
  zetAvatar(r, 0, { naam: 'A', outfit: outA, ui: codeA });
  const b = wijsPlekToe(r); zetAvatar(r, b.slot, { naam: 'B', outfit: C.encodeOutfit(C.ownWorn('anita')), ui: codeB }, { join: true });
  const l = leesLijstEvent(JSON.parse(JSON.stringify(lijstBerichten(r)[0])));
  assert.equal(avatarLook(avatarVan(l.spelers[0], 0)).skin, 0x3e2517);
  assert.equal(avatarLook(avatarVan(l.spelers[1], 1)).skin, 0xf1d3bd);
  // kopen is per speler: wat A koopt heeft B niet
  const p = portemonnee(10000);
  const ps = M.pas(M.openPashokje('tammo', 'kleding', 4), M.aanbod(M.openPashokje('tammo', 'kleding', 4)).find((x) => !C.ownsPiece('tammo', x) && !C.ownsPiece('anita', x)));
  const gekocht = M.koop(ps, p).gekocht[0];
  assert.ok(C.ownsPiece('tammo', gekocht) && !C.ownsPiece('anita', gekocht));
});
t('een oude save: het uiterlijk is het huidige standaarduiterlijk en er verandert niets aan het model', () => {
  C.applyClothingSave(null); U.applyUiterlijkSave(undefined);
  for (const ch of C.CHARS) { assert.equal(U.overlayVoor(ch), null); assert.equal(U.localUiterlijkCode(ch), null); }
  const app = { skin: 1, look: { x: 1 } };
  assert.equal(U.pasOverlayToe(app, 'tammo'), app); assert.deepEqual(app, { skin: 1, look: { x: 1 } });
  assert.equal(C.wornPieces('tammo').jewel, undefined);
});
t('begin: complete outfit en stuk per slot; Klaar trekt precies dat aan; niets kiezen houdt de gewone kleren', () => {
  let st = M.openMaker('begin');
  assert.equal(M.outfitNu(st), 'eigen');
  for (const ch of C.CHARS) {
    const l = M.outfits(ch);
    assert.ok(l.length >= 4 && new Set(l.map((o) => o.label)).size === l.length, 'outfits met een eigen naam: ' + ch);
  }
  const look = M.outfits('tammo').find((o) => o.worn && o.worn.bottom);
  st = M.kiesOutfit(st, look.id);
  assert.equal(M.outfitNu(st), look.id);
  assert.deepEqual(M.voorbeeld(st).kledingNu.top, look.worn.top, 'het voorbeeld draagt de outfit');
  st = M.kiesStuk(st, 'hat', 'sportpet'); st = M.kiesKleur(st, 'hat', parsePiece('sportpet.marine').item.colors[1]);
  assert.equal(M.outfitNu(st), '', 'een eigen mix');
  assert.equal(M.kiesStuk(st, 'top', ''), st, 'zonder bovenstuk kan niet');
  assert.equal(M.kiesKleur(st, 'hat', 'bestaatniet'), st);
  const gekozen = { ...M.kledingVan(st) };
  st = M.wisselPersonage(st, 'anita');
  st = M.kiesStuk(st, 'outer', ''); st = M.kiesStuk(st, 'top', 'halter_minijurk');
  assert.ok(!M.kledingVan(st).bottom, 'onder een jurk geen broek');
  assert.ok(M.rijenVoor(st).find((r) => r.id === 'stuk:bottom').opties.length === 0);
  assert.ok(M.klaarBegin(st).ok);
  for (const [slot, p] of Object.entries(gekozen)) assert.equal(C.wornPieces('tammo')[slot], p, slot);
  assert.equal(C.wornPieces('anita').top.split('.')[0], 'halter_minijurk');
  assert.ok(!C.wornPieces('anita').outer, 'wat op Niets staat gaat uit'); // de broek onder een jurk blijft (verplicht slot, de jurk dekt hem)
  const save = JSON.parse(JSON.stringify(C.getClothingSave()));
  C.resetClothing(); C.applyClothingSave(save);
  assert.equal(C.wornPieces('tammo').top, gekozen.top, 'na opslaan en laden');
});
t('begin: elke rij stapt door al zijn opties zonder fout, Standaard wist de kledingkeuze', () => {
  let st = M.openMaker('begin');
  for (const id of M.rijenVoor(st).map((r) => r.id)) {
    const rij = M.rijenVoor(st).find((r) => r.id === id);
    for (let i = 0; i <= rij.opties.length; i++) st = M.stapRij(st, M.rijenVoor(st).find((r) => r.id === id), 1);
  }
  assert.equal(M.standaard(st).kleding[st.ch], null);
});
console.log(`${n} tests ok`);
