// Aankoop terugdraaien (game/js/purchaseundo.js) en de bedrading in het winkelscherm en de winkels:
//   node scripts/purchaseundo_test.mjs
import fs from 'node:fs';
import { createUndo, undoValid, undoSecondsLeft, undoLabel, undoDoneLine, runUndo, UNDO_MS } from '../game/js/purchaseundo.js';

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const is = (a, b, name) => ok(a === b, name, `${a} != ${b}`);

// alleen een regel met een eigen undo en een echt betaald bedrag is terug te draaien
is(createUndo({ id: 'a', label: 'Turbo', buy() {} }, 400), null, 'zonder undo geen aanbod');
is(createUndo({ id: 'a', label: 'Turbo', undo() {} }, 0), null, 'niets betaald: geen aanbod');
is(createUndo({ id: 'a', label: 'Turbo', undo() {} }, -5), null, 'een verkoop is geen aankoop');
is(createUndo({ id: 'a', label: 'Turbo', undo() {} }, NaN), null, 'geen bedrag: geen aanbod');
is(createUndo(null, 10), null, 'geen regel');

const T0 = 1000000;
let terug = 0;
const u = createUndo({ id: 'u-turbo', label: 'Turbo', undo() { terug++; return true; } }, 360.004, T0);
ok(u && u.id === 'u-turbo' && u.paid === 360 && u.until === T0 + UNDO_MS, 'het aanbod onthoudt wat er betaald is (met korting, afgerond op centen)');
ok(undoValid(u, T0) && undoValid(u, T0 + UNDO_MS - 1), 'geldig binnen het venster');
ok(!undoValid(u, T0 + UNDO_MS), 'verlopen na het venster');
ok(!undoValid(null, T0), 'niets is niet geldig');
is(undoSecondsLeft(u, T0), UNDO_MS / 1000, 'seconden over aan het begin');
is(undoSecondsLeft(u, T0 + UNDO_MS - 10), 1, 'de laatste seconde telt als 1');
is(undoSecondsLeft(u, T0 + UNDO_MS + 1), 0, 'daarna 0');
ok(/Terugdraaien/.test(undoLabel(u)) && undoLabel(u).includes('360'), 'de knop noemt het bedrag', undoLabel(u));
ok(undoDoneLine(u).includes('Turbo') && undoDoneLine(u).includes('360'), 'de statusregel noemt wat en hoeveel');
is(undoLabel(null), '', 'geen aanbod, geen label');

// uitvoeren: undo en dan pas het geld; false of een fout laat het geld staan
let geld = 0;
let r = runUndo(u, (b) => { geld += b; }, T0 + 5000);
ok(r.ok && terug === 1 && geld === 360, 'terugdraaien zet de aankoop terug en geeft het bedrag terug');
r = runUndo(u, (b) => { geld += b; }, T0 + UNDO_MS + 5);
ok(!r.ok && terug === 1 && geld === 360, 'te laat: niets gebeurt');
const weg = createUndo({ id: 'x', label: 'Lak', undo: () => false }, 60, T0);
r = runUndo(weg, (b) => { geld += b; }, T0 + 1);
ok(!r.ok && geld === 360 && /kan niet meer/.test(r.text), 'undo zegt nee (voertuig weg): geen geld terug');
const stuk = createUndo({ id: 'y', label: 'Lak', undo() { throw new Error('x'); } }, 60, T0);
r = runUndo(stuk, (b) => { geld += b; }, T0 + 1);
ok(!r.ok && geld === 360, 'een fout in undo geeft geen geld terug');
const stil = createUndo({ id: 'z', label: 'Velg', undo() {} }, 10, T0);
ok(runUndo(stil, null, T0 + 1).ok, 'undo zonder antwoord telt als gelukt');

// bedrading (brontest; shops.js en shopui.js laden three.js en de DOM)
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const ui = src('shopui.js'), shops = src('shops.js'), garages = src('garages.js'), css = src('shopui.css');
ok(/setUndo\(typeof shop\.refund === 'function' && it\.story !== 'ok' \? createUndo\(it, before - world\.money\) : null\)/.test(ui), 'het scherm biedt alleen terugdraaien met een refund van de winkel en niet op een missie-aankoop');
ok(/settleUndo\(lastUndo\); lastUndo = null;[^\n]*\n\s*syncUndo\(\);/.test(ui), 'sluiten laat het aanbod vervallen (en boekt wat uitgesteld stond)');
ok(/settleUndo\(lastUndo\); lastUndo = null;[^\n]*\n\s*tab = '';/.test(ui), 'openen begint zonder aanbod');
ok(/k === 'Delete' \|\| lower === 'z'\) && undoValid\(lastUndo\)/.test(ui), 'Z en X op de controller (delete) draaien terug');
ok(/sm-hundo/.test(ui) && /PG\('x'\), 'terugdraaien'/.test(ui) && /cap\('Z'\), 'terugdraaien'/.test(ui), 'de voet toont de toets alleen zolang het kan');
ok(/class="sm-undorow" hidden/.test(ui) && /\.sm-undorow\[hidden\] \{ display: none; \}/.test(css), 'de rij is verborgen zonder aanbod');
ok(/export function refundPurchase\(world, paid\)[\s\S]{0,400}recordStat\(world, 'purchases', -1\);\s*recordStat\(world, 'spent', -paid\);/.test(shops), 'refund haalt de aankoop uit de tellers');
is(shops.split('undo: () => removeUpgrade(v, u.id)').length - 1, 2, 'beide upgradelijsten (winkel en garage) kunnen terug');
ok(/world\.wanted > 0 \|\| !cur \? \{\} : \{ undo\(\)/.test(shops), 'een spuitbeurt die de politie afschudt kan niet terug');
ok(/function removeUpgrade\(v, id\)[\s\S]{0,500}_baseModel\[k\]/.test(shops), 'de laatste upgrade eraf zet de basiswaarden terug');
is(shops.split('refund: (paid) => refundPurchase(world, paid)').length - 1, 5, 'winkelmenu, spuitcabine, pashokje, kledingtoonbank en kapper geven een refund mee');
ok(/refund: \(paid\) => refundPurchase\(w, paid\)/.test(garages), 'de garage geeft een refund mee');
// geen netwerk: terugdraaien is lokaal, per speler
ok(!/coopnet|sendExtra|EXTRA/.test(src('purchaseundo.js')), 'purchaseundo stuurt niets over de lijn');

// --- besluit 12 en 13 (13-12): kapper, kleding en wapens binnen 60 s terug, zonder prestatie-telling ---------------------------------------
import { UNDO_MS_LANG, terugHouder, uitgesteld, settleUndo, weaponUndo } from '../game/js/purchaseundo.js';
import { wardrobeSnapshot, wardrobeRestore, givePiece, ownsPiece, resetClothing, boughtCount, wornPieces, ownedPieces, wearPiece } from '../game/js/clothing.js';
is(UNDO_MS_LANG, 60000, 'het lange venster is 60 seconden');
const lang = createUndo({ id: 'k', label: 'Kapsel', undoMs: UNDO_MS_LANG, undo() { return true; } }, 25, T0);
ok(undoValid(lang, T0 + 59999) && !undoValid(lang, T0 + 60000) && lang.ms === 60000, 'kapper, kleding en wapens: 60 s, niet 20');
ok(createUndo({ id: 'u', label: 'Turbo', undo() { return true; } }, 25, T0).ms === UNDO_MS, 'een upgrade houdt zijn 20 s');
// de prestaties tellen pas als het terugdraaien niet meer kan
{
  let geboekt = 0; const h = terugHouder(); let teruggezet = 0;
  h.zet(() => { teruggezet++; return true; }, () => { geboekt++; });
  const it = { id: 'k', label: 'Kapsel', undoMs: UNDO_MS_LANG, undo: () => h.undo(), settle: () => h.settle() };
  const a = createUndo(it, 30, T0);
  is(geboekt, 0, 'direct na het kopen is er nog niets in de prestaties gezet');
  ok(runUndo(a, () => {}, T0 + 30000).ok && teruggezet === 1, 'terugdraaien binnen 60 s lukt');
  settleUndo(a); is(geboekt, 0, 'een teruggedraaide aankoop komt nooit in de prestaties');
  const h2 = terugHouder(); let g2 = 0; h2.zet(() => true, () => { g2++; });
  const b = createUndo({ id: 'k', label: 'Kapsel', undoMs: UNDO_MS_LANG, undo: () => h2.undo(), settle: () => h2.settle() }, 30, T0);
  settleUndo(b); settleUndo(b); is(g2, 1, 'voorbij de minuut (of sluiten, of een volgende aankoop) telt de aankoop precies één keer');
  h2.zet(() => true, () => { g2++; }); h2.zet(() => true, () => { g2++; }); is(g2, 2, 'een nieuwe aankoop boekt de vorige eerst');
  ok(!uitgesteld(() => {}).cancel() === false, 'een uitgestelde boeking kan vervallen');
}
// wapens en munitie
{
  const w = { ammo: { pistool: 6 }, weapon: 'pistool' };
  w.ammo.pistool = 18; ok(weaponUndo(w, 'pistool', 6, 'pistool', 18) && w.ammo.pistool === 6, 'munitie erbij: terug naar wat je had');
  const v = { ammo: {}, weapon: 'fists' }; v.ammo.geweer = 8; v.weapon = 'geweer';
  ok(weaponUndo(v, 'geweer', undefined, 'fists', 8) && !('geweer' in v.ammo) && v.weapon === 'fists', 'een nieuw wapen: weg uit je zak en je hand is weer leeg');
  const g = { ammo: { geweer: 8 }, weapon: 'geweer' }; g.ammo.geweer = 3;
  is(weaponUndo(g, 'geweer', undefined, 'fists', 8), false, 'munitie al gebruikt: het kan niet meer');
  ok(g.ammo.geweer === 3, 'en dan blijft alles zoals het is');
  const s = { ammo: { slaan: 1 }, weapon: 'slaan' };
  ok(weaponUndo(s, 'slaan', undefined, 'fists', 1) && !('slaan' in s.ammo), 'een slagwapen: terug in de winkel');
}
// kleding: de kast na het terugdraaien is gelijk aan de kast ervoor, ook de teller van winkelaankopen
{
  resetClothing();
  const voor = JSON.stringify({ o: ownedPieces('tammo').sort(), w: wornPieces('tammo'), b: boughtCount() });
  const snap = wardrobeSnapshot(); const voorBought = boughtCount();
  ok(givePiece('tammo', 'hoodie.zwart', { fromShop: true }) && givePiece('anita', 'jurk.mint', { fromShop: true }), 'twee stukken gekocht, ook voor de ander');
  ok(wearPiece('tammo', 'hoodie.zwart').ok && boughtCount() === voorBought + 2 && ownsPiece('tammo', 'hoodie.zwart'), 'het stuk is van jou en aan');
  wardrobeRestore(snap);
  ok(!ownsPiece('tammo', 'hoodie.zwart') && !ownsPiece('anita', 'jurk.mint'), 'beide stukken zijn weer weg');
  is(JSON.stringify({ o: ownedPieces('tammo').sort(), w: wornPieces('tammo'), b: boughtCount() }), voor, 'na het terugdraaien is de kast precies zoals ervoor, ook de aankoopteller');
}
// bedrading
{
  const panel = src('clothingpanel.js'), clothing = src('clothing.js');
  ok(/woreLater\(ctx, t, snap, piece\)/.test(panel) && /woreLater\(ctx, t, snap, s\.pieces\[0\]\)/.test(panel), 'een gekocht stuk en een gekochte set boeken pas na het terugdraaien');
  ok(/export function wardrobeSnapshot/.test(clothing) && /export function wardrobeRestore/.test(clothing), 'de kast heeft een momentopname');
  ok(/undoMs: UNDO_MS_LANG, terug: terugHouder, snapshot: wardrobeSnapshot, restore: wardrobeRestore/.test(shops), 'de kledingwinkel geeft de 60 s en de momentopname mee');
  ok(/h\.zet\(\(\) => \{ setHair\(ch, cur\.style, cur\.color\)[\s\S]{0,200}recordUnique\(world, 'kapsels'/.test(shops), 'een kapsel telt pas als het terugdraaien niet meer kan');
  ok(/h\.zet\(\(\) => weaponUndo\(world, w\.key, prev, prevWeapon, 1\)\)/.test(shops) && /weaponUndo\(world, w\.key, prev, prevWeapon, world\.ammo\[w\.key\]\)/.test(shops), 'wapens en munitie draaien terug');
  ok(/settleUndo\(lastUndo\)/.test(ui) && /\(u\.ms \|\| UNDO_MS\) \+ 50/.test(ui), 'het scherm boekt bij verlopen, sluiten en een volgende aankoop');
}

console.log(fails ? `${fails} van ${n} mislukt` : `purchaseundo_test: ${n} controles geslaagd`);
process.exit(fails ? 1 : 0);
