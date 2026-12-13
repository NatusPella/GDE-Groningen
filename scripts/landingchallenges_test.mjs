// Tests voor de landingsuitdagingen (game/js/landingchallenges.js, #1635).
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makeStrip } from '../game/js/planecontrol.js';
import { gradeLanding, mikpuntVan, landingKaart } from '../game/js/landinggrade.js';
import { LANDING_UITDAGINGEN, gehaaldeUitdagingen, uitdagingRegel, uitdagingNaam } from '../game/js/landingchallenges.js';

const strip = makeStrip({ x: 0, y: 0, heading: 0, length: 520, width: 34 });
const mik = mikpuntVan(strip);
const land = (o = {}) => gradeLanding({ sink: 0.8, speed: 26, stall: 22, strip, ...strip.point(mik, 0), ...o });

assert.strictEqual(LANDING_UITDAGINGEN.length, 6);
assert.strictEqual(new Set(LANDING_UITDAGINGEN.map((u) => u.id)).size, 6, 'ids zijn uniek');
assert.ok(LANDING_UITDAGINGEN.every((u) => u.naam && u.uitleg && typeof u.haal === 'function'));

const top = gehaaldeUitdagingen(land());
assert.deepStrictEqual(top.sort(), LANDING_UITDAGINGEN.map((u) => u.id).sort(), 'een perfecte landing haalt alles');
assert.ok(!gehaaldeUitdagingen(land({ sink: 3 })).includes('boterzacht'), 'harder zakken haalt boterzacht niet');
assert.ok(!gehaaldeUitdagingen(land(strip.point(mik + 90, 0))).includes('op-het-mikpunt'), 'ver voorbij het mikpunt');
assert.ok(!gehaaldeUitdagingen(land(strip.point(mik, 8))).includes('middenlijn'), 'naast de middenlijn');
assert.ok(!gehaaldeUitdagingen(land({ speed: 40 })).includes('rustig-aan'), 'te snel');
assert.deepStrictEqual(gehaaldeUitdagingen(land({ hard: true })), [], 'een harde landing haalt niets');
assert.deepStrictEqual(gehaaldeUitdagingen(null), []);
assert.ok(land().vaart > 1 && land().vaart < 1.3, 'gradeLanding geeft de vaart mee');

assert.strictEqual(uitdagingNaam('schoon'), 'Schoon');
assert.strictEqual(uitdagingRegel([]), '');
assert.match(uitdagingRegel(['schoon', 'boterzacht'], ['schoon']), /^Uitdagingen: Schoon \(nieuw\), Boterzacht\.$/);
const kaart = landingKaart(land(), 'Eelde', null, uitdagingRegel(['schoon']));
assert.ok(kaart.body.includes('Uitdagingen: Schoon.'), 'de kaart toont de uitdagingen');

const src = readFileSync(new URL('../game/js/planeflight.js', import.meta.url), 'utf8');
assert.ok(/gehaaldeUitdagingen\(/.test(src) && /recordUnique\(w, 'landingUitdaging'/.test(src), 'planeflight telt de uitdagingen per speler');
console.log('landingchallenges_test ok');
