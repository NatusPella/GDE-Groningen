// De rit naar het verhaaldoel voorverwarmen (#1052, #1046, S9b): game/js/ritwarm.js.
//   node scripts/ritwarm_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { guideKey, routeLine, ritWarmPlan, createRitWarm, RIT_MIN_M, RIT_MAX_M, RIT_PREWARM_AT } from '../game/js/ritwarm.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// de sleutel: zelfde stap en plek op 50 m is hetzelfde doel
ok(guideKey(null) === null && guideKey({ x: NaN, y: 0 }) === null, 'geen gids, geen sleutel');
ok(guideKey({ step: 'h1-vismarkt', x: 1000, y: 2000 }) === guideKey({ step: 'h1-vismarkt', x: 1010, y: 1990 }), 'een paar meter verschuiven is hetzelfde doel');
ok(guideKey({ step: 'a', x: 0, y: 0 }) !== guideKey({ step: 'b', x: 0, y: 0 }), 'een andere stap is een ander doel');

// de lijn
const line = routeLine(0, 0, 1000, 0, 200);
ok(line.length === 6 && line[0][0] === 0 && line[5][0] === 1000, 'de lijn heeft begin, eind en een punt om de 200 m');

// het plan
const p0 = { x: 0, y: 0 };
ok(ritWarmPlan({ step: 's', x: 100, y: 0 }, p0, null).points === null, 'dichtbij: niets te warmen');
ok(ritWarmPlan({ step: 's', x: RIT_MAX_M + 10, y: 0 }, p0, null).points === null, 'een verre reis warmt zijn eigen vervoer');
const plan = ritWarmPlan({ step: 's', x: 0, y: 2500 }, p0, null);
ok(plan && plan.points.length >= 13, 'de lijn naar een doel 2,5 km verderop');
ok(plan.prewarm.length === RIT_PREWARM_AT.length && plan.prewarm.every(([x, y]) => x === 0 && y > 0 && y < 600), 'de voorbouwpunten liggen op de eerste stukken, in de richting van het doel');
ok(ritWarmPlan({ step: 's', x: 0, y: 300 }, p0, null).prewarm.length === 1, 'een kort doel: alleen de punten voor het doel');
ok(ritWarmPlan({ step: 's', x: 0, y: 2500 }, p0, plan.key) === null, 'hetzelfde doel wordt niet nog eens gewarmd');
ok(RIT_MIN_M > 100, 'lopen naar een doel om de hoek warmt niets');

// de planning: één keer per doel, om de seconde gekeken
const routes = [], spots = [];
const rw = createRitWarm({ warmRoute: (pts) => routes.push(pts), prewarmAt: (x, y, s, r) => spots.push([x, y, s, r]) });
const g = { step: 'h1-vismarkt', x: 0, y: 2500 };
rw.tick(1.1, g, p0);
ok(routes.length === 1 && spots.length === 3, 'het doel wordt gewarmd');
for (let i = 0; i < 30; i++) rw.tick(0.1, g, { x: i, y: i });
ok(routes.length === 1, 'niet elke seconde opnieuw');
rw.tick(1.1, { step: 'M01', x: 3000, y: 0 }, p0);
ok(routes.length === 2 && rw.warmed().length === 2, 'een nieuw doel wordt gewarmd');
rw.tick(1.1, null, p0);
ok(routes.length === 2, 'zonder gids gebeurt er niets');
const boom = createRitWarm({ warmRoute: () => { throw new Error('weg'); }, prewarmAt: () => { throw new Error('weg'); } });
ok(boom.tick(1.1, g, p0) !== null, 'een fout in de haken breekt het spel niet');

// bedrading: main.js maakt hem met warmRoute en prewarmStreamAt en tikt hem elke frame met de gids en de hoofdspeler
const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/createRitWarm\(\{[^\n]*warmRoute[^\n]*prewarmAt: prewarmStreamAt/.test(main), 'main.js maakt de ritwarmer met warmRoute en prewarmStreamAt');
ok(/ritWarm\.tick\(dt, world\.storyGuide, hoofdspeler\(world\)\)/.test(main), 'main.js tikt hem met de gids en de hoofdspeler');

console.log('ritwarm_test: ' + n + ' controles groen');
