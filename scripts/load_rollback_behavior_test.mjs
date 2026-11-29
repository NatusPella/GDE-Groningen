// Gedragstest voor #1073 en #1298: een mislukte lading (een stap halverwege gooit) zet de oude stand terug en laat de
// autosave niets overschrijven; een kapotte terugval zet bewaren uit tot een gelukte lading. Draait de echte applySave en
// saveGame met een nepwereld (vervangt de bronregex-checks van laadterugval_test op savegame.js). De opslag is die van
// node3d.mjs (geheugen): nooit de echte sleutels.
//   node scripts/load_rollback_behavior_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import { skipIfThreeMissing } from './lib/threeskip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'scripts/fixtures/saves');

// home.js bouwt zijn indeling pas in het echte spel; saveGame leest alleen home.center. De test zet een stand-in neer.
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/home\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport function __zetHome(h) { home = h; }\n', shortCircuit: true };
    return r;
  },
});

let SG;
try {
  SG = await import('../game/js/savegame.js');
} catch (e) {
  skipIfThreeMissing('load_rollback_behavior_test.mjs', e); // alleen een ontbrekende three.js buiten CI is een SKIP
}
const SS = await import('../game/js/saveslots.js');
const WORLD = await import('../game/js/world.js');
const KEYS = await import('../game/js/storagekeys.js');
const HOME = await import('../game/js/home.js');
const SJ = await import('../game/js/sidejobs.js');

let n = 0, fails = 0;
const ok = (fn, name) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

const mk = (over = {}) => ({
  stats: { ...WORLD.STAT_DEFAULTS },
  player: { x: 12.5, y: -3, angle: 0, character: 'tammo', inVehicle: null },
  companion: null,
  vehicles: [],
  messages: [],
  addMessage(t) { this.messages.push({ text: t }); },
  map: { nearestRoadPoint: () => null, findOpenSpawn: (x, y) => ({ x, y }), escapeBuilding: (x, y) => [x, y], meta: {} },
  money: 777, ammo: {}, weapon: 'fists', health: 100, armor: 0,
  ...over,
});
const stil = (f) => { const ce = console.error; console.error = () => {}; try { return f(); } finally { console.error = ce; } };
stil(() => { try { SJ.initSideJobs(mk()); } catch (e) { /* de nepkaart heeft geen ankers */ } });

const app = (w, d) => { HOME.__zetHome(null); return SG.applySave(w, d); };
const sla = (w, o) => { HOME.__zetHome({ center: { x: 1e6, y: 1e6 } }); return SG.saveGame(w, o); };
const BASIS = JSON.parse(fs.readFileSync(path.join(DIR, '0.36-nieuw-verhaal-akte5.json'), 'utf8')).save;
const goed = () => { localStorage.clear(); SS.resetReadCache(); localStorage.setItem(KEYS.slotKey(1), JSON.stringify(BASIS)); return SG.readSaveInfo(1).data; };
// een veld dat gooit zodra applySaveRaw het leest (een late stap: applyGoalSave(d.doel))
const kapotteLading = (d) => {
  const k = JSON.parse(JSON.stringify(d));
  Object.defineProperty(k, 'doel', { get() { throw new Error('kapot veld'); }, enumerable: true });
  return k;
};

ok(() => {
  const d = goed();
  const w = mk({ money: 123 });
  assert.equal(app(w, d), true, 'een goede lading lukt');
  assert.equal(SG.bewarenGeblokkeerd(), false);
  const geld = w.money;
  HOME.__zetHome({ center: { x: 1e6, y: 1e6 } }); // de terugvalkopie (serialize) heeft de plek van het huis nodig
  const r = stil(() => SG.applySave(w, kapotteLading(d)));
  assert.equal(r, false, 'de mislukte lading meldt false');
  assert.equal(w.money, geld, 'het geld staat terug op de stand van vóór de poging');
  assert.equal(SG.bewarenGeblokkeerd(), false, 'de terugval slaagde: bewaren blijft aan');
  assert.equal(sla(w, { toast: false }), true, 'de autosave schrijft de oude, hele stand');
}, 'een fout in een late stap zet de oude stand terug en bewaren blijft werken');

ok(() => {
  const d = goed();
  const w = mk({ money: 123 });
  w.stats = null; // de wereld is zelf onbruikbaar: geen terugvalstand, dus kapot
  assert.equal(stil(() => app(w, kapotteLading(d))), false);
  assert.equal(SG.bewarenGeblokkeerd(), true, 'zonder terugvalstand staat bewaren uit');
  const voor = localStorage.getItem(KEYS.slotKey(1));
  assert.equal(sla(w, { toast: false }), true, 'de autosave meldt true maar slaat over');
  assert.equal(sla(w, { toast: false, manual: true }), false, 'een handmatige save weigert');
  assert.equal(localStorage.getItem(KEYS.slotKey(1)), voor, 'de opslag is niet aangeraakt');
  assert.ok(w.messages.some((m) => /Er wordt niets bewaard/.test(m.text)), 'de speler hoort het');
  const schoon = mk({ money: 5 });
  assert.equal(app(schoon, d), true, 'een gelukte lading');
  assert.equal(SG.bewarenGeblokkeerd(), false, 'zet bewaren weer aan');
  assert.equal(sla(schoon, { toast: false }), true);
}, 'een kapotte terugval zet bewaren uit tot een gelukte lading');

console.log(fails ? `load_rollback_behavior_test: ${fails} van ${n} fout` : `load_rollback_behavior_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
