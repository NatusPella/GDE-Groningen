// #1616 vervolg: bukken met een tik (bukken.js), camera terugdraaien instelbaar (camerarecenter.js) en het wiel dat sluit als de situatie wisselt (holds.js).
//   node scripts/besturing_vervolg_test.mjs
import assert from 'node:assert/strict';
import { maakBuk, stepBuk, bukKeuze, TIK_S } from '../game/js/bukken.js';
import { terugInstelling, TERUG_KEUZES } from '../game/js/camerarecenter.js';
import { wielSituatie, wielVolgt } from '../game/js/holds.js';
import { getSettings } from '../game/js/settings.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const DT = 1 / 60;
// houd de knop `secs` seconden ingedrukt en laat los; geeft de reeks standen
function druk(st, mode, secs, uit = false) {
  const r = [];
  for (let i = 0; i < Math.max(1, Math.round(secs / DT)); i++) r.push(stepBuk(st, mode, true, DT, uit));
  r.push(stepBuk(st, mode, false, DT, uit));
  return r;
}
const stil = (st, mode, secs) => { let r = false; for (let i = 0; i < Math.round(secs / DT); i++) r = stepBuk(st, mode, false, DT); return r; };

t('houd: gebukt zolang je vasthoudt, daarna rechtop (zoals het was)', () => {
  const st = maakBuk();
  const r = druk(st, 'houd', 0.5);
  assert.ok(r.slice(0, -1).every(Boolean));
  assert.equal(r[r.length - 1], false);
  assert.equal(stil(st, 'houd', 1), false);
});
t('tik: een tik zet het bukken vast, de tweede tik zet het uit', () => {
  const st = maakBuk();
  druk(st, 'tik', 0.1);
  assert.equal(stil(st, 'tik', 1), true, 'blijft gebukt na loslaten');
  druk(st, 'tik', 0.1);
  assert.equal(stil(st, 'tik', 1), false);
});
t('tik: springen of sprinten maakt je weer rechtop en haalt het slot eraf', () => {
  const st = maakBuk();
  druk(st, 'tik', 0.1);
  assert.equal(stepBuk(st, 'tik', false, DT, true), false);
  assert.equal(stil(st, 'tik', 0.5), false, 'het slot is weg');
});
t('beide: een korte tik zet vast, vasthouden bukt alleen zolang je vasthoudt', () => {
  const st = maakBuk();
  druk(st, 'beide', TIK_S / 2);
  assert.equal(stil(st, 'beide', 0.5), true, 'korte tik: vast');
  druk(st, 'beide', TIK_S / 2);
  assert.equal(stil(st, 'beide', 0.5), false, 'tweede tik: los');
  const lang = druk(st, 'beide', 1);
  assert.equal(lang[lang.length - 3], true, 'tijdens vasthouden gebukt');
  assert.equal(stil(st, 'beide', 0.5), false, 'na een lange druk rechtop');
});
t('een onbekende keuze valt terug op vasthouden', () => {
  assert.equal(bukKeuze('xx'), 'houd');
  const st = maakBuk();
  assert.equal(stepBuk(st, 'xx', true, DT), true);
  assert.equal(stepBuk(st, 'xx', false, DT), false);
});
t('camera: normaal is ongewijzigd, snel wacht korter, traag langer, uit nooit', () => {
  assert.deepEqual(terugInstelling('normaal', 2, 2), { delay: 2, rate: 2 });
  const s = terugInstelling('snel', 2, 2), tr = terugInstelling('traag', 2, 2), u = terugInstelling('uit', 2, 2);
  assert.ok(s.delay < 2 && s.rate > 2);
  assert.ok(tr.delay > 2 && tr.rate < 2);
  assert.equal(u.delay, Infinity);
  assert.equal(u.rate, 0);
  assert.deepEqual(terugInstelling('rommel', 2, 2), { delay: 2, rate: 2 });
  assert.deepEqual([...TERUG_KEUZES], ['normaal', 'snel', 'traag', 'uit']);
});
t('de nieuwe instellingen hebben een standaard en een keuzelijst', () => {
  const s = getSettings();
  assert.equal(s.cameraTerug, 'normaal');
  assert.equal(s.bukMode, 'houd');
});
t('wiel: sluit als je uit het voertuig stapt, niet zolang de situatie gelijk blijft', () => {
  const auto = { id: 7 };
  const w = (p) => wielSituatie({}, p);
  let st = { open: false, key: '' };
  st = wielVolgt(st, false, w({ inVehicle: auto }));
  st = wielVolgt(st, true, w({ inVehicle: auto }));
  assert.equal(st.sluit, false);
  st = wielVolgt(st, true, w({ inVehicle: auto }));
  assert.equal(st.sluit, false, 'zelfde auto');
  st = wielVolgt(st, true, w({ inVehicle: null }));
  assert.equal(st.sluit, true, 'uitgestapt');
  st = wielVolgt(st, false, w({ inVehicle: null }));
  assert.deepEqual(st, { open: false, key: 'voet', sluit: false });
});
t('wiel: een andere auto, water, neergaan en een filmpje sluiten ook', () => {
  const sl = (a, b) => wielVolgt(wielVolgt({ open: false, key: '' }, true, wielSituatie({}, a)), true, wielSituatie({}, b)).sluit;
  assert.equal(sl({ inVehicle: { id: 1 } }, { inVehicle: { id: 2 } }), true);
  assert.equal(sl({}, { swimming: true }), true);
  assert.equal(sl({}, { dead: true }), true);
  assert.equal(wielSituatie({ cinematicHidePlayers: true }, {}), 'film');
  assert.equal(wielSituatie({ health: 0 }, {}), 'neer');
  assert.equal(wielSituatie(null, null), '');
});
console.log(`besturing_vervolg: alle ${n} checks groen`);
