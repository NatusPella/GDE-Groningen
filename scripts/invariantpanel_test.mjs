// Het invariantenpaneel (F7, alleen met ?dev) op een nep-DOM:  node scripts/invariantpanel_test.mjs
// Laadt de echte game/js/invariantpanel.js (met busy, cinematics, pausestate en errorlog erachter) en tikt hem met de hand:
// een gezonde wereld geeft niets, een NaN in het geld komt in het paneel en in de run-samenvatting, een lading wist de vergelijking.
// Niet in beeld bekeken: hoe het paneel eruitziet in het spel zelf.
import './node3d.mjs';
import assert from 'node:assert/strict';
import { domStub } from './lib/domstub.mjs';
import { skipIfThreeMissing } from './lib/threeskip.mjs';

domStub();
const gemaakt = [];
document.createElement = (tag) => { const el = { tag, style: {}, textContent: '', append() {}, appendChild() {} }; gemaakt.push(el); return el; };
document.body.append = () => {};
const toetsen = [];
const echtAdd = window.addEventListener ? window.addEventListener.bind(window) : null;
window.addEventListener = (type, fn, ...rest) => { if (type === 'keydown') toetsen.push(fn); else if (echtAdd) echtAdd(type, fn, ...rest); };
const regels = []; const log = console.log; console.log = (...a) => { const t = a.join(' '); if (t.startsWith('[run-samenvatting] ')) regels.push(JSON.parse(t.slice(19))); else log(...a); };

let P;
try { P = await import('../game/js/invariantpanel.js'); } catch (e) { skipIfThreeMissing('invariantpanel_test.mjs', e); }
let n = 0, fails = 0;
const ok = (name, fn) => { n++; try { fn(); } catch (e) { fails++; log(`FAIL ${name}: ${e.message}`); } };

const w = { player: { x: 1, y: 2, z: 0, angle: 0, inVehicle: null }, money: 100, health: 100, wanted: 0, clock: 12, time: 1, vehicles: [], stats: { missionsDone: 4 }, input: {}, loadCount: 0 };
P.initInvariantPanel(w);
const api = window.__invarianten;
const [panel, badge] = gemaakt.slice(-2);
const f7 = toetsen[toetsen.length - 1]; // de laatste luisteraar is die van het paneel (andere modules luisteren ook naar toetsen)

ok('een gezonde wereld: niets geschonden, geen badge, één samenvatting (schoon)', () => {
  api.tick(); api.tick();
  assert.deepEqual(api.nu(), []); assert.equal(badge.style.display, 'none');
  assert.equal(regels.length, 1); assert.equal(regels[0].oordeel, 'schoon'); assert.equal(regels[0].staat.geld, 100);
});
ok('een NaN in het geld: in de lijst, de badge aan, een nieuwe samenvatting met oordeel fout', () => {
  w.money = NaN; api.tick();
  assert.deepEqual(api.nu().map((v) => v.id), ['nan-geld']);
  assert.equal(badge.style.display, 'block'); assert.match(badge.textContent, /Invariant geschonden \(1\)/);
  assert.equal(regels.length, 2); assert.equal(regels[1].oordeel, 'fout'); assert.equal(regels[1].invarianten[0].id, 'nan-geld');
});
ok('F7 opent het paneel met de regels; de badge gaat dan weg', () => {
  assert.equal(typeof f7, 'function');
  f7({ key: 'F7', preventDefault() {} });
  assert.equal(panel.style.display, 'block'); assert.equal(badge.style.display, 'none');
  assert.match(panel.textContent, /Nu geschonden: 1/); assert.match(panel.textContent, /FOUT {2}nan-geld/);
  w.money = 50; api.tick();
  assert.match(panel.textContent, /Nu geschonden: niets/); assert.match(panel.textContent, /Eerder in deze sessie:/);
  f7({ key: 'F7', preventDefault() {} });
  assert.equal(panel.style.display, 'none');
});
ok('een teller die terugloopt is een fout, behalve na een lading (loadCount) of het aansluiten bij een sessie (coopRole)', () => {
  w.stats.missionsDone = 3; api.tick();
  assert.deepEqual(api.nu().map((v) => v.id), ['teller-terug']);
  w.stats.missionsDone = 1; w.loadCount = 1; api.tick();
  assert.deepEqual(api.nu(), [], 'na een lading');
  w.stats.missionsDone = 0; w.coopRole = 'client'; api.tick();
  assert.deepEqual(api.nu(), [], 'na het aansluiten');
});
ok('de kleuren en de letter komen uit de tokens van het design system', () => {
  for (const el of [panel, badge]) for (const k of ['background', 'color', 'font']) if (el.style[k]) assert.match(String(el.style[k]), /var\(--ds-/, `${k}: ${el.style[k]}`);
});

log(`${n - fails}/${n} invariantpanel`);
process.exit(fails ? 1 : 0);
