// Gedragstest voor #1604 punt 19 (besluit 0.72): gezocht wordt nooit bewaard en elke lading begint rustig. Draait de echte
// applySave en saveGame met een nepwereld; de opslag is die van node3d.mjs (geheugen): nooit de echte sleutels.
//   node scripts/gezocht_laden_test.mjs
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

const app = (w, d) => { HOME.__zetHome(null); return stil(() => SG.applySave(w, d)); };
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
  const w = mk({ wanted: 4, wantedDecayTimer: 17 });
  assert.equal(sla(w, { toast: false }), true, 'de save slaagt met gezocht-niveau 4');
  const bewaard = JSON.parse(localStorage.getItem(KEYS.slotKey(SS.activeSlot ? SS.activeSlot() : 1)) || localStorage.getItem(KEYS.slotKey(1)));
  const tekst = JSON.stringify(bewaard);
  assert.ok(!('wanted' in bewaard) && !('gezocht' in bewaard), 'de save kent geen gezocht-veld');
  assert.ok(!/"wanted(Level|DecayTimer)?"/.test(tekst), 'ook niet verstopt in een sectie');
}, 'gezocht gaat niet de save in (ontwerpkeuze: een nieuwe lading begint rustig)');

ok(() => {
  const d = goed();
  const w = mk({ wanted: 5, wantedDecayTimer: 40 });
  assert.equal(app(w, d), true, 'de lading lukt');
  assert.equal(w.wanted, 0, 'na het laden is niemand meer op zoek naar je');
  assert.equal(w.wantedDecayTimer, 0, 'en de afkoeltimer staat op nul');
}, 'laden zet gezocht op nul, ook als de speler net met vijf sterren speelde');

console.log(fails ? `gezocht_laden_test: ${fails} van ${n} fout` : `gezocht_laden_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
