// Tests voor de landingskaart (game/js/landinggrade.js, golf 4 g4): het cijfer, de plek op de baan, de kaarttekst, de terugblik.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makeStrip } from '../game/js/planecontrol.js';
import { gradeLanding, stripPositie, mikpuntVan, landingKaart, landingRegel, landingRecordId, terugblikPose, TERUGBLIK_DUUR, medailleVoor } from '../game/js/landinggrade.js';

const strip = makeStrip({ x: 100, y: 200, heading: 0.5, length: 520, width: 34 });
const op = (along, across = 0) => strip.point(along, across);

// de plek op de baan komt overeen met strip.point
const q = stripPositie(strip, op(300, 7).x, op(300, 7).y);
assert.ok(Math.abs(q.along - 300) < 1e-6 && Math.abs(q.across - 7) < 1e-6, 'stripPositie is de omgekeerde van strip.point');
assert.strictEqual(stripPositie(null, 0, 0), null);

const mik = mikpuntVan(strip);
const goed = gradeLanding({ sink: 0.8, speed: 26, stall: 22, strip, ...op(mik, 0) });
assert.ok(goed.cijfer >= 9.5, 'een zachte landing op het mikpunt op de middenlijn is bijna een tien: ' + goed.cijfer);
assert.strictEqual(goed.medaille, 3);

// elk deel telt: slechter op één punt geeft een lager cijfer
const basis = { sink: 1, speed: 27, stall: 22, strip, ...op(mik, 0) };
const c0 = gradeLanding(basis).cijfer;
assert.ok(gradeLanding({ ...basis, sink: 3.5 }).cijfer < c0, 'harder zakken is lager');
assert.ok(gradeLanding({ ...basis, ...op(mik + 200, 0) }).cijfer < c0, 'ver voorbij het mikpunt is lager');
assert.ok(gradeLanding({ ...basis, ...op(mik - 60, 0) }).cijfer < c0, 'te vroeg is ook lager');
assert.ok(gradeLanding({ ...basis, ...op(mik, 9) }).cijfer < c0, 'naast de middenlijn is lager');
assert.ok(gradeLanding({ ...basis, speed: 40 }).cijfer < c0, 'te snel is lager');
assert.ok(gradeLanding({ ...basis, ...op(mik, -9) }).cijfer === gradeLanding({ ...basis, ...op(mik, 9) }).cijfer, 'links en rechts tellen gelijk');

// een harde landing is nooit hoger dan 5, en alles blijft tussen 1 en 10
const hard = gradeLanding({ ...basis, hard: true });
assert.ok(hard.cijfer <= 5 && hard.hard, 'hard is hooguit een 5');
const ramp = gradeLanding({ sink: 30, speed: 90, stall: 22, strip, ...op(2000, 80), hard: true });
assert.strictEqual(ramp.cijfer, 1, 'de ondergrens is een 1');
assert.ok(c0 <= 10 && c0 >= 1);
assert.strictEqual(gradeLanding(null), null);
assert.strictEqual(gradeLanding({ sink: NaN, speed: 20 }), null, 'zonder getallen geen cijfer');
assert.ok(gradeLanding({ sink: 1, speed: 25, strip: null, x: 0, y: 0 }).cijfer >= 1, 'zonder baan geen NaN');
assert.deepStrictEqual([5.9, 6, 7.5, 9].map(medailleVoor), [0, 1, 2, 3]);

// de kaart: Nederlands, met komma, en het record
const kaart = landingKaart(gradeLanding({ ...basis, ...op(mik + 40, 5), sink: 2.2 }), 'Eelde', { newBest: true, prevBest: 6.2 });
assert.ok(/^\d+,\d: /.test(kaart.title) && /Eelde/.test(kaart.kicker), 'cijfer met komma in de titel');
assert.ok(/m\/s/.test(kaart.body) && /voorbij het mikpunt/.test(kaart.body) && /naast de middenlijn/.test(kaart.body) && /Nieuw record/.test(kaart.body), kaart.body);
assert.ok(!/\b(the|and|landing score)\b/i.test(kaart.body));
assert.strictEqual(landingKaart(null), null);
assert.ok(landingRegel(goed).length <= 90 && /^Landing (9|10),\d/.test(landingRegel(goed)));
assert.strictEqual(landingRecordId('veld-2'), 'landing-veld-2');
assert.strictEqual(landingRecordId(), 'landing-eelde');

// de terugblik: de camera staat naast de landingsplek en kijkt naar het toestel
const t0 = terugblikPose({ x: 0, y: 0, z: 5 }, { x: 40, y: 0, z: 5 }, 0, 0);
assert.ok(Math.abs(t0.position.y) > 20 && t0.position.x === 0 && t0.lookAt.x === 40, 'zijkant, kijkt naar het toestel');
assert.ok(Math.abs(terugblikPose({ x: 0, y: 0, z: 5 }, { x: 40, y: 0, z: 5 }, 0, TERUGBLIK_DUUR).position.y) < Math.abs(t0.position.y), 'schuift naar het toestel toe');
assert.strictEqual(terugblikPose(null, null, 0), null);

// planeflight.js gebruikt de module en slaat de schoolkist over (de lessen hebben hun eigen medaille)
const src = readFileSync(new URL('../game/js/planeflight.js', import.meta.url), 'utf8');
assert.ok(/gradeLanding\(/.test(src) && /recordChallengeResult\(/.test(src) && /schoolKist/.test(src.slice(src.indexOf('function landingBeoordeel'))), 'planeflight telt de landing');
console.log('landinggrade_test ok');
