// golf4-g1 (audit vracht #9): urgency kinds on the board: plain, spoed (tighter, +20%) and vandaag nog (very tight, +40%).
//   node scripts/vracht_urgentie_test.mjs
import { URGENTIE, urgentieVan, makeBoard, makeOrder, readOrder, deadlineFor, priceFor } from '../game/js/vrachtbeurs.js';
import { beursModel } from '../game/js/vrachtmodel.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
ok(urgentieVan('a') === urgentieVan('a') && ['gewoon', 'spoed', 'vandaag'].includes(urgentieVan('xyz')), 'the kind is a pure function of the id');
const kinds = { gewoon: 0, spoed: 0, vandaag: 0 };
for (let i = 0; i < 2000; i++) kinds[urgentieVan('order-' + i)]++;
ok(kinds.gewoon > 1100 && kinds.spoed > 250 && kinds.vandaag > 60 && kinds.vandaag < kinds.spoed, `most plain, some rush, few "today" (${JSON.stringify(kinds)})`);
ok(URGENTIE.spoed.slack < 1 && URGENTIE.vandaag.slack < URGENTIE.spoed.slack && URGENTIE.spoed.prijs === 1.2 && URGENTIE.vandaag.prijs === 1.4, 'tighter deadline, higher price');
let gezien = { gewoon: 0, spoed: 0, vandaag: 0 };
for (let s = 1; s <= 60; s++) for (const o of makeBoard(s * 131, 5, 'groningen')) {
  gezien[o.urgentie]++;
  const norm = deadlineFor(o.km, o.cls, o.loadS, o.unloadS), u = URGENTIE[o.urgentie];
  if (o.deadlineS !== Math.max(30, Math.round(norm * u.slack))) ok(false, 'deadline follows the kind ' + o.id);
  if (o.price !== Math.round(priceFor(o.km, o.tons, o.kind, o.cls) * u.prijs)) ok(false, 'price follows the kind ' + o.id);
}
ok(gezien.gewoon > 0 && gezien.spoed > 0, `boards contain plain and rushed orders (${JSON.stringify(gezien)})`);
const o = makeBoard(7, 5, 'groningen')[0];
ok(readOrder(o).urgentie === o.urgentie && readOrder({ ...o, urgentie: 'zomaar' }).urgentie === 'gewoon' && readOrder({ ...o, urgentie: undefined }).urgentie === 'gewoon', 'a save or message keeps a known kind, anything else is plain');
const rij = beursModel({ rank: 5, board: makeBoard(11, 5, 'groningen').concat([{ ...o, urgentie: 'spoed' }]) }).rows;
ok(rij.some((r) => r.urgentie === 'Spoed') && rij.every((r) => typeof r.urgentie === 'string'), 'the board shows a chip for a rush');
ok(readFileSync(new URL('../game/js/vrachtui.js', import.meta.url), 'utf8').includes('chip(r.urgentie)'), 'the board screen draws the chip (source scan)');
console.log(`vracht_urgentie_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
