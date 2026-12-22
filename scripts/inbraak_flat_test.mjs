// Inbreken bij de buren in een flat (#1401): het slot aan de gang met F, en daarna staat de woning open (ook voor een medespeler).
//   node scripts/inbraak_flat_test.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./lib/threemock_loader.mjs', import.meta.url);
const { inbraakGangTik, appartementOpen } = await import('../game/js/inbraak.js');
const { maakPick, pickTik, pickDruk, pickZone } = await import('../game/js/inbraakregels.js');

let druk = false;
const w = { time: 0, player: { x: 0, y: 0 }, input: { wasPressed: (k) => druk && k === 'f', consume: () => { druk = false; } }, messages: [] };
const deur = { seed: 4242, x: 0, y: 0, number: 101 };
assert.equal(appartementOpen(w, deur.seed), false);
assert.equal(inbraakGangTik(w, deur, 0.02), false); // zonder F gebeurt er niets
druk = true; inbraakGangTik(w, deur, 0.02);          // F start het slot
const schaduw = maakPick(deur.seed);
let open = false;
for (let i = 0; i < 4000 && !open; i++) {
  pickTik(schaduw, 0.02);
  const z = pickZone(schaduw);
  druk = Math.abs(schaduw.pos - z.midden) < z.breed / 4;
  if (druk) pickDruk(schaduw);
  open = inbraakGangTik(w, deur, 0.02);
}
assert.ok(open, 'het slot gaat open');
assert.equal(appartementOpen(w, deur.seed), true);
assert.equal(appartementOpen(w, deur.seed + 1), false, 'de buren ernaast blijven dicht');
assert.equal(w.stats.inbraken, 1);
const { noteOntdekt, burenSave, burenLaad } = await import("../game/js/inbraakburen.js");
const a = { time: 100 }; noteOntdekt(a, 10, 10, 7, 100); noteOntdekt(a, 20, 20, 8, 100);
const b = { time: 5 }; burenLaad(b, JSON.parse(JSON.stringify(burenSave(a))));
assert.equal(noteOntdekt(b, 10, 10, 7, 5).rep, 0, "dezelfde woning telt na het laden niet opnieuw");
assert.equal(noteOntdekt(b, 30, 30, 9, 5).n, 3);
burenLaad(b, "kapot"); assert.equal(burenSave(b).length, 0);
console.log("inbraak_flat_test: ok");
