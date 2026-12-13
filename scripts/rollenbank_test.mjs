// De rollenbank van Henk (game/js/vehicle/rollenbank.js): cijfers uit playerTune, voor en na een onderdeel. Pure test.
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const { rollenbank, rollenbankMet, rollenbankRijen } = await import('../game/js/vehicle/rollenbank.js');
const auto = { model: { name: 'sedan', maxSpeed: 40, accel: 9, brake: 11, len: 4.4 }, driver: 'player' };

const a = rollenbank(auto);
assert.ok(a.t0100 > 2 && a.t0100 < 20, `0-100 verstandig: ${a.t0100}`);
assert.equal(a.top, 144);
assert.ok(a.remweg > 20 && a.remweg < 60, `remweg: ${a.remweg}`);
assert.equal(a.remVan, 100);

// een trage auto haalt de 100 niet; de remweg gaat dan van zijn topsnelheid
const trager = rollenbank({ ...auto, model: { ...auto.model, maxSpeed: 20 } });
assert.equal(trager.t0100, null);
assert.equal(trager.remVan, 72);

// onderdelen veranderen de cijfers de goede kant op
const stock = rollenbankMet(auto, {});
assert.deepEqual(stock, a, 'zonder onderdelen gelijk aan af fabriek');
const { OPTIONS } = await import('../game/js/tuningplan.js');
const kracht = OPTIONS.find((o) => o.kinds.includes('auto') && o.fx && o.fx.kracht > 1);
const banden = OPTIONS.find((o) => o.kinds.includes('auto') && o.fx && o.fx.grip > 1.05);
assert.ok(kracht && banden, 'er zijn onderdelen met trek en grip');
const m1 = rollenbankMet(auto, { [kracht.part]: kracht.id });
assert.ok(m1.t0100 < a.t0100, 'trek maakt 0-100 sneller');
const m2 = rollenbankMet(auto, { [banden.part]: banden.id });
assert.ok(m2.remweg < a.remweg, 'banden korten de remweg');

// rijen: beter/slechter, streepje bij een onhaalbare 0-100
const rijen = rollenbankRijen(a, m1);
assert.equal(rijen[0].beter, 1);
assert.match(rijen[0].voor, /^\d+,\d$/);
assert.equal(rollenbankRijen(trager, trager)[0].na, '-');
assert.equal(rollenbankRijen(trager, trager)[0].beter, 0);

// bedrading: de werkplaats toont de rollenbank
const ui = fs.readFileSync('game/js/tuningworkshopui.js', 'utf8');
assert.match(ui, /rollenbankMet/);
assert.match(ui, /tm-bank/);
console.log('rollenbank_test ok');
