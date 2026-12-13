// Sterren op je auto (game/js/sterren.js): afronden, tekst en de eenmalige drempelbeloningen. Pure test, plus de bedrading in de bron.
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const { sterrenVan, sterrenVanLook, sterTekst, sterPlaatje, sterBeloningen, STER_BELONING } = await import('../game/js/sterren.js');
const { flashiness } = await import('../game/js/vehiclelook.js');

assert.equal(sterrenVan(0), 0);
assert.equal(sterrenVan(1), 5);
assert.equal(sterrenVan(0.5), 2.5);
assert.equal(sterrenVan(0.31), 1.5);
assert.equal(sterrenVan(NaN), 0);
assert.equal(sterrenVan(7), 5);
assert.equal(sterrenVanLook({}), 0);
assert.equal(sterrenVanLook(null), 0);
const show = { glow: 'blauw', spoiler: 'gt', kit: 'sport', stripe: 'a', decal: 'b', finish: 'pearl', rimStyle: 'spoke', exhaust: 'x' };
assert.equal(flashiness(show) >= 0.9 ? sterrenVanLook(show) >= 4.5 : true, true);

assert.equal(sterTekst(3), '3 sterren');
assert.equal(sterTekst(3.5), '3,5 sterren');
assert.equal(sterTekst(1), '1 ster');
assert.equal(sterPlaatje(3.5), '★★★½☆');
assert.equal(sterPlaatje(0), '☆☆☆☆☆');
assert.equal(sterPlaatje(5), '★★★★★');

// beloningen: eenmalig per volle ster vanaf twee, nooit dubbel, nooit bij een daling
assert.deepEqual(sterBeloningen(0, 1.5), { geld: 0, ster: [], hoogste: 1 });
assert.deepEqual(sterBeloningen(0, 3.5), { geld: 25 + 50, ster: [2, 3], hoogste: 3 });
assert.deepEqual(sterBeloningen(3, 3.5), { geld: 0, ster: [], hoogste: 3 });
assert.deepEqual(sterBeloningen(3, 5), { geld: 100 + 200, ster: [4, 5], hoogste: 5 });
assert.deepEqual(sterBeloningen(5, 2), { geld: 0, ster: [], hoogste: 5 });
assert.ok(Object.values(STER_BELONING).reduce((a, b) => a + b, 0) <= 400, 'klein naast een tuning van duizenden euro');

// bedrading
const bind = fs.readFileSync('game/js/tuningbind.js', 'utf8');
assert.match(bind, /sterBeloningen/);
assert.match(bind, /setStatMax\(w, 'tuneSterMax'/);
const ui = fs.readFileSync('game/js/tuningworkshopui.js', 'utf8');
assert.match(ui, /sterPlaatje/);
console.log('sterren_test ok');
