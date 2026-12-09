// #1479 (S7, reizen-audit K2): een speld in een groot gebouw telt bij de gevel, want daar stopt de route. Daarbuiten: 8 m van de speld.
//   node scripts/goalreach_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REACH_M, goalBuilding, outlineDistance, placeReached } from '../game/js/goalreach.js';

// een markthal van 80 x 60 m met de speld in het midden
const hal = { pts: [[0, 0], [80, 0], [80, 60], [0, 60], [0, 0]], bounds: [0, 0, 80, 60] };
const map = { buildingsNear: () => [hal] };
const speld = { x: 40, y: 30 };

assert.equal(goalBuilding(map, 40, 30), hal, 'de speld ligt in de hal');
assert.equal(goalBuilding(map, 120, 30), null, 'buiten de hal: geen pand');
assert.equal(goalBuilding(null, 1, 1), null, 'zonder kaart: geen pand');
assert.equal(outlineDistance(hal, 40, -5), 5, 'afstand tot de gevel');

// zonder pand: alleen de 8 m rond de speld
assert.ok(placeReached(speld, { x: 44, y: 30 }), 'binnen 8 m van de speld');
assert.ok(!placeReached(speld, { x: 40, y: -3 }), 'zonder pand telt de gevel niet');
// met pand: aan de gevel ben je er, aan elke kant
const b = goalBuilding(map, speld.x, speld.y);
assert.ok(placeReached(speld, { x: 40, y: -3 }, b), 'aan de zuidgevel: doel bereikt');
assert.ok(placeReached(speld, { x: 85, y: 30 }, b), 'aan de oostgevel: doel bereikt');
assert.ok(!placeReached(speld, { x: 40, y: -REACH_M - 2 }, b), 'verder dan 8 m van de gevel: nog niet');
assert.ok(!placeReached(speld, { x: 200, y: 200 }, b), 'ver weg: nog niet');

// goal.js gebruikt het, één keer per doel
const src = fs.readFileSync(new URL('../game/js/goal.js', import.meta.url), 'utf8');
assert.ok(/placeReached\(goal, p, reachBuilding\)/.test(src) && /reachFor !== goal/.test(src), 'goal.js laat de gevel tellen');
console.log('goalreach_test ok');

// K1: een doel op land zonder route geeft een melding, één keer per doel en vervoermiddel, niet vlak bij het doel
await import('./node3d.mjs'); // routing.js haalt THREE binnen
const { noRouteNotice, NO_ROUTE_NEAR_M } = await import('../game/js/routing.js');
const doel = { x: 100.2, y: 50 };
const a = noRouteNotice('', doel, 'drive', true, 500);
assert.ok(/^Geen route over de weg naar dit doel/.test(a.text), 'zonder route: een melding');
assert.equal(noRouteNotice(a.key, doel, 'drive', true, 480).text, '', 'opnieuw berekend voor hetzelfde doel: niet nog eens');
assert.ok(noRouteNotice(a.key, doel, 'walk', true, 480).text.includes('te voet'), 'ander vervoermiddel: wel weer');
assert.equal(noRouteNotice('', doel, 'drive', false, 500).text, '', 'met route: niets');
assert.equal(noRouteNotice('', doel, 'drive', true, NO_ROUTE_NEAR_M - 1).text, '', 'vlak bij het doel: niets');
console.log('goalreach_test (geen route) ok');
