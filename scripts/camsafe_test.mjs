// #1449: de camera die in een gevel zit, schuift naar buiten; niets gebeurt als hij vrij is, hoog staat of de speler binnen staat.
//   node scripts/camsafe_test.mjs
import { pullOutOfFacade, CAM_WALL_LOW_M } from '../game/js/camsafe.js';
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
// een gebouw van 10 x 10 m van (0,0) tot (10,10)
const inside = (x, y) => x >= 0 && x <= 10 && y >= 0 && y <= 10;
const eye = { x: 15, y: 1.6, z: 5 };
const wall = pullOutOfFacade(inside, { x: 3, y: 1.8, z: 5 }, eye, 0);
ok(wall && !inside(wall.x, wall.z), 'een camera in de gevel komt buiten het gebouw', JSON.stringify(wall));
ok(wall && wall.x > 10 && wall.x < 15, 'en blijft tussen de gevel en de speler', JSON.stringify(wall));
ok(pullOutOfFacade(inside, { x: 20, y: 1.8, z: 5 }, eye, 0) === null, 'een vrije camera blijft staan');
ok(pullOutOfFacade(inside, { x: 3, y: 1.8 + CAM_WALL_LOW_M, z: 5 }, eye, 0) === null, 'een camera boven het dak blijft staan');
ok(pullOutOfFacade(inside, { x: 3, y: 1.8, z: 5 }, { x: 8, y: 1.6, z: 5 }, 0) === null, 'een speler binnen het pand: het interieur regelt de camera');
ok(pullOutOfFacade(null, { x: 3, y: 1.8, z: 5 }, eye, 0) === null && pullOutOfFacade(inside, null, eye, 0) === null, 'geen toets of stand: niets');
const hoog = pullOutOfFacade(inside, { x: 3, y: 31.8, z: 5 }, { x: 15, y: 31.6, z: 5 }, 30);
ok(hoog && !inside(hoog.x, hoog.z), 'op een viaduct (baseH 30) telt de hoogte boven de speler');
console.log(fails ? `${fails} van ${n} mislukt` : `camsafe_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
