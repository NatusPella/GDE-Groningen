// #1298: bewaren bij sluiten, snelopslaan (F5) en herstel uit de herstelkopie met de echte savegame.js, in plaats van regexen op de brontekst.
// Opslag is de geheugenopslag van node3d.mjs, nooit de echte sleutels. Zonder de gevendorde three.js: SKIP.
//   node scripts/savegame_behavior_test.mjs
import './node3d.mjs';
import { registerHooks } from 'node:module';
import { skipIfThreeMissing } from './lib/threeskip.mjs';

registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/home\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport function __zetHome(h) { home = h; }\n', shortCircuit: true };
    return r;
  },
});

let SG, SS, KEYS, WORLD;
try { SG = await import('../game/js/savegame.js'); } catch (e) { skipIfThreeMissing('savegame_behavior_test.mjs', e); }
SS = await import('../game/js/saveslots.js');
KEYS = await import('../game/js/storagekeys.js');
WORLD = await import('../game/js/world.js');
const HOME = await import('../game/js/home.js');
const SJ = await import('../game/js/sidejobs.js');
HOME.__zetHome({ center: { x: 1e6, y: 1e6 } });

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// de luisteraars die initSaveGame zet, zelf afvuren
const luister = { document: {}, window: {} };
const vang = (waar) => (naam, fn) => { (luister[waar][naam] ||= []).push(fn); };
const vuur = (waar, naam, ev = {}) => (luister[waar][naam] || []).forEach((f) => f(ev));
globalThis.window = globalThis.window || globalThis;
window.addEventListener = vang('window');
document.addEventListener = vang('document');
const classes = new Set(['game-started']);
document.body = { classList: { contains: (c) => classes.has(c), add: (c) => classes.add(c), remove: (c) => classes.delete(c) } };
const getEl = document.getElementById;
document.getElementById = (id) => (id === 'hud' ? null : getEl && getEl.call(document, id));

const w = {
  stats: { ...WORLD.STAT_DEFAULTS },
  player: { x: 0, y: 0, angle: 0, character: 'tammo', inVehicle: null },
  companion: null, vehicles: [], messages: [],
  addMessage(t) { this.messages.push(t); },
  map: { nearestRoadPoint: () => null, findOpenSpawn: (x, y) => ({ x, y }), escapeBuilding: (x, y) => [x, y], meta: {} },
  money: 100, ammo: {}, weapon: 'fists', health: 100, armor: 0,
};

// sidejobs houdt de wereld in een modulevariabele; de init valt over de nepkaart maar zet die wel (laden leest hem)
try { SJ.initSideJobs(w); } catch (e) { /* de nepkaart heeft geen ankers */ }
localStorage.clear();
SS.resetReadCache();
SS.setActive(null, 1);
SG.bindSlot();
SG.initSaveGame(w);
const opslag = () => localStorage.getItem(KEYS.slotKey(1));
const geld = () => { const t = opslag(); if (!t) return null; const d = JSON.parse(t); return d.money ?? d.player?.money ?? null; };

// bij sluiten van het venster
ok(['pagehide', 'beforeunload', 'pageshow'].every((e) => (luister.window[e] || []).length === 1), 'de sluit-luisteraars staan aan', Object.keys(luister.window).join());
vuur('window', 'pagehide');
ok(geld() === 100, 'pagehide bewaart de stand', geld());
w.money = 200; vuur('window', 'beforeunload');
ok(geld() === 100, 'pagehide en beforeunload delen één save per sluiten', geld());
vuur('window', 'pageshow'); vuur('window', 'beforeunload');
ok(geld() === 200, 'na terugkeer uit de cache bewaart de volgende keer weer', geld());

// venster naar de achtergrond
w.money = 250; document.hidden = true; vuur('document', 'visibilitychange'); document.hidden = false;
ok(geld() === 250, 'verbergen bewaart', geld());

// F5: snel opslaan, de browser mag niet herladen
w.money = 300; let tegen = 0;
vuur('document', 'keydown', { key: 'F5', preventDefault: () => tegen++, stopPropagation() {}, target: null });
vuur('document', 'keyup', { key: 'F5' });
ok(geld() === 300 && tegen === 1, 'F5 bewaart en houdt het herladen tegen', `${geld()}/${tegen}`);
ok(w.messages.includes('Snel opgeslagen'), 'F5 meldt het');

// herstel uit de herstelkopie (#590): de kapotte save wordt teruggeschreven en de speler hoort het
const goed = opslag();
localStorage.setItem(KEYS.slotKey(1), '{kapot');
localStorage.setItem(KEYS.slotRecoveryKey(1), goed);
SS.resetReadCache();
const info = SG.readSaveInfo(1);
ok(info.state === 'hersteld' && !!info.data, 'readSaveInfo zegt dat hij uit de herstelkopie komt', info.state);
w.messages.length = 0;
HOME.__zetHome(null); // laden draait zonder indeling van de flat
const geladen = SG.loadBootSave(w);
HOME.__zetHome({ center: { x: 1e6, y: 1e6 } });
ok(geladen === true, 'de boot laadt de herstelde save');
ok(w.messages.some((m) => /beschadigd/.test(m)), 'de speler hoort dat de vorige goede versie hersteld is', w.messages.join(' | '));
let leesbaar = false; try { JSON.parse(opslag()); leesbaar = true; } catch (e) { /* nog kapot */ }
ok(leesbaar, 'de herstelde save staat meteen weer in de plek');

// preventCloseSave (Nieuw spel): daarna schrijft niets meer over de nieuwe plek
localStorage.clear(); SS.resetReadCache(); SG.preventCloseSave();
vuur('window', 'pageshow'); vuur('window', 'pagehide'); document.hidden = true; vuur('document', 'visibilitychange');
vuur('document', 'keydown', { key: 'F5', preventDefault() {}, stopPropagation() {}, target: null }); vuur('document', 'keyup', { key: 'F5' });
ok(opslag() === null, 'na preventCloseSave bewaart sluiten, verbergen en F5 niets');

console.log(`${n - fails}/${n} savegame_behavior`);
process.exit(fails ? 1 : 0);
