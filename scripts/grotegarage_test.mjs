// Het slotje wijst de weg (game/js/grotegarage.js): de dichtstbijzijnde grote garage, afstandstekst en de bedrading. Pure test.
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const { dichtstbijGroteGarage, afstandTekst, isGroteGarageSlot, groteGarageRegel } = await import('../game/js/grotegarage.js');
const { garageLevel } = await import('../game/js/tuningoffer.js');

// zoek namen die niveau 3 krijgen en niet
const groot = [], klein = [];
for (let i = 0; i < 300 && (groot.length < 2 || klein.length < 2); i++) { const s = { name: 'G' + i, kind: 'garage' }; (garageLevel(s) === 3 ? groot : klein).push(s); }
assert.ok(groot.length >= 2 && klein.length >= 2);
const sites = [{ ...klein[0], x: 5, y: 0 }, { ...groot[0], x: 900, y: 0 }, { ...groot[1], x: 300, y: 400 }, { name: 'Pomp', kind: 'pomp', x: 1, y: 1 }, null, { name: 'kapot', kind: 'garage' }];
const hit = dichtstbijGroteGarage(sites, 0, 0);
assert.equal(hit.site.name, groot[1].name, 'de dichtstbijzijnde van niveau 3, niet de dichtstbijzijnde garage');
assert.equal(Math.round(hit.afstand), 500);
assert.equal(dichtstbijGroteGarage([{ ...klein[0], x: 1, y: 1 }], 0, 0), null);
assert.equal(dichtstbijGroteGarage(null, 0, 0), null);
assert.equal(dichtstbijGroteGarage(sites, NaN, 0), null);

assert.equal(afstandTekst(450), '450 m');
assert.equal(afstandTekst(3), '10 m');
assert.equal(afstandTekst(2340), '2,3 km');
assert.equal(afstandTekst(12400), '12 km');

assert.equal(isGroteGarageSlot('Alleen bij een grote garage'), true);
assert.equal(isGroteGarageSlot('Alleen bij een garage met meer gereedschap'), false);
const regel = groteGarageRegel('Alleen bij een grote garage', hit);
assert.match(regel, new RegExp(`${groot[1].name}, 500 m van hier`));
assert.equal(groteGarageRegel('Alleen bij een grote garage', null), 'Alleen bij een grote garage');

// bedrading
const ui = fs.readFileSync('game/js/tuningworkshopui.js', 'utf8');
assert.match(ui, /dichtstbijGroteGarage/);
assert.match(ui, /setUserWaypoint/);
console.log('grotegarage_test ok');
