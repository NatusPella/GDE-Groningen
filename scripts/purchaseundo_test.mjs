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
ok(/lastUndo = null;\s*\n\s*syncUndo\(\);/.test(ui), 'sluiten laat het aanbod vervallen');
ok(/lastUndo = null;\s*\n\s*tab = '';/.test(ui), 'openen begint zonder aanbod');
ok(/k === 'Delete' \|\| lower === 'z'\) && undoValid\(lastUndo\)/.test(ui), 'Z en X op de controller (delete) draaien terug');
ok(/sm-hundo/.test(ui) && /PG\('x'\), 'terugdraaien'/.test(ui) && /cap\('Z'\), 'terugdraaien'/.test(ui), 'de voet toont de toets alleen zolang het kan');
ok(/class="sm-undorow" hidden/.test(ui) && /\.sm-undorow\[hidden\] \{ display: none; \}/.test(css), 'de rij is verborgen zonder aanbod');
ok(/export function refundPurchase\(world, paid\)[\s\S]{0,400}recordStat\(world, 'purchases', -1\);\s*recordStat\(world, 'spent', -paid\);/.test(shops), 'refund haalt de aankoop uit de tellers');
is(shops.split('undo: () => removeUpgrade(v, u.id)').length - 1, 2, 'beide upgradelijsten (winkel en garage) kunnen terug');
ok(/world\.wanted > 0 \|\| !cur \? \{\} : \{ undo\(\)/.test(shops), 'een spuitbeurt die de politie afschudt kan niet terug');
ok(/function removeUpgrade\(v, id\)[\s\S]{0,500}_baseModel\[k\]/.test(shops), 'de laatste upgrade eraf zet de basiswaarden terug');
is(shops.split('refund: (paid) => refundPurchase(world, paid)').length - 1, 2, 'winkelmenu en spuitcabine geven een refund mee');
ok(/refund: \(paid\) => refundPurchase\(w, paid\)/.test(garages), 'de garage geeft een refund mee');
// geen netwerk: terugdraaien is lokaal, per speler
ok(!/coopnet|sendExtra|EXTRA/.test(src('purchaseundo.js')), 'purchaseundo stuurt niets over de lijn');

console.log(fails ? `${fails} van ${n} mislukt` : `purchaseundo_test: ${n} controles geslaagd`);
process.exit(fails ? 1 : 0);
