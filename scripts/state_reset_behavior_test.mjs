// Gedragstest bij de audit toestandsmachines (13-12, docs/STATEMACHINE-FIXES-13-12.md): wat een lading moet opruimen en wat een
// mislukte lading bij het opstarten niet mag overschrijven. Draait de echte applySave, loadBootSave, saveGame, muggings.js,
// storytalk.js en balloonride.js met een nepwereld (naar het voorbeeld van load_rollback_behavior_test.mjs). De opslag is die van
// node3d.mjs (geheugen): nooit de echte sleutels.
//   nr. 1   laden tijdens een beroving: geen dief, geen geld onderweg, en inhalen levert niets meer op
//   nr. 2   een mislukte lading bij het opstarten zet bewaren uit: de autosave schrijft geen nieuw spel over de save
//   nr. 5   een afgekapt gesprek meldt zijn wachter "afgebroken" (stopTalk roept onDone aan)
//   nr. 14  laden tijdens een ballonvaart: uit de mand
//   nr. 15  laden midden in een missiegesprek: het gesprek stopt
//   nr. 34  laden onder water: de duikstand gaat mee
//   node scripts/state_reset_behavior_test.mjs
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
  skipIfThreeMissing('state_reset_behavior_test.mjs', e); // alleen een ontbrekende three.js buiten CI is een SKIP
}
const SS = await import('../game/js/saveslots.js');
const WORLD = await import('../game/js/world.js');
const KEYS = await import('../game/js/storagekeys.js');
const HOME = await import('../game/js/home.js');
const SJ = await import('../game/js/sidejobs.js');
const MU = await import('../game/js/muggings.js');
const TALK = await import('../game/js/storytalk.js');
const BALLON = await import('../game/js/balloonride.js');
const LC = await import('../game/js/lifecycle.js');
const INV = await import('../game/js/invariants.js');

// muggings.js vraagt of het telefoongesprek loopt via een klasse op body; node3d.mjs heeft geen body
if (!document.body) document.body = document.createElement('div');

let n = 0, fails = 0;
const ok = (fn, name) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${String(e.message).split('\n').slice(0, 4).join(' / ')}`); } };

const mk = (over = {}) => ({
  stats: { ...WORLD.STAT_DEFAULTS },
  player: { x: 12.5, y: -3, angle: 0, character: 'tammo', inVehicle: null },
  companion: null,
  vehicles: [], pedestrians: [], onRespawn: [],
  messages: [],
  addMessage(t) { this.messages.push({ text: t }); },
  map: { nearestRoadPoint: () => null, findOpenSpawn: (x, y) => ({ x, y }), escapeBuilding: (x, y) => [x, y], buildingsNear: () => [], meta: {} },
  money: 777, ammo: {}, weapon: 'fists', health: 100, armor: 0, time: 100, clock: 2, paused: false,
  ...over,
});
const stil = (f) => { const ce = console.error; console.error = () => {}; try { return f(); } finally { console.error = ce; } };
stil(() => { try { SJ.initSideJobs(mk()); } catch (e) { /* de nepkaart heeft geen ankers */ } });

const app = (w, d) => { HOME.__zetHome(null); return SG.applySave(w, d); };
const sla = (w, o) => { HOME.__zetHome({ center: { x: 1e6, y: 1e6 } }); return SG.saveGame(w, o); };
const BASIS = JSON.parse(fs.readFileSync(path.join(DIR, '0.36-nieuw-verhaal-akte5.json'), 'utf8')).save;
const zetSave = () => { localStorage.clear(); SS.resetReadCache(); localStorage.setItem(KEYS.slotKey(1), JSON.stringify(BASIS)); };
const goed = () => { zetSave(); return SG.readSaveInfo(1).data; };

ok(() => {
  for (const naam of ['muggings', 'ballon', 'verhaalpraat', 'audio-detectors', 'filmcamera']) assert.ok(LC.resetNames('load').includes(naam), `${naam} is aangemeld voor een lading`);
}, 'de modules melden zich aan bij lifecycle.js');

// ---------------------------------------------------------------- nr. 1: laden tijdens een beroving
// de dief pakt je portemonnee en rent weg: het geld gaat van je af en staat "onderweg"
function beroof(w) {
  MU.initMuggings(w);
  assert.equal(window.__muggings.mug(), true, 'de dief komt eraan');
  for (let i = 0; i < 400 && !(w.walletInFlight > 0); i++) { MU.updateMuggings(0.05, w); w.time += 0.05; }
  assert.equal(window.__muggings.state().phase, 'chase', 'de jacht loopt');
  return w.walletInFlight;
}

ok(() => {
  const d = goed();
  const w = mk({ money: 500 });
  const buit = beroof(w);
  assert.ok(buit > 0 && w.money === 500 - buit && w.pedestrians.length === 1, 'beroofd: geld onderweg en een dief in de wereld');
  assert.equal(app(w, d), true, 'de lading lukt');
  const geladen = w.money;
  assert.equal(w.walletInFlight, 0, 'na de lading is er geen geld meer onderweg');
  assert.equal(w.muggerChase, null, 'en geen dief meer op de kaart');
  assert.equal(window.__muggings.state().phase, null, 'de jacht is voorbij');
  assert.equal(w.pedestrians.length, 0, 'de dief is uit de wereld');
  // de oude fout: de dief liep er nog, en hem inhalen gaf het bedrag nog een keer bovenop het geld van de save
  for (let i = 0; i < 100; i++) { MU.updateMuggings(0.05, w); w.time += 0.05; }
  assert.equal(w.money, geladen, 'doorspelen na de lading levert geen tweede keer geld op');
  assert.deepEqual(INV.brokenNow(w).filter((b) => /geld|jacht/.test(b.id)), [], 'de invarianten over geld onderweg houden');
}, 'nr. 1: laden tijdens een beroving wist de dief en het geld onderweg (geen geld dupliceren)');

ok(() => {
  // snel opslaan tijdens de jacht en weer laden, drie keer: het geld groeit niet
  zetSave();
  const w = mk({ money: 500 });
  assert.equal(app(w, SG.readSaveInfo(1).data), true);
  const start = w.money;
  for (let ronde = 0; ronde < 3; ronde++) {
    const buit = beroof(w);
    assert.ok(buit > 0);
    assert.equal(sla(w, { toast: false, manual: true }), true, 'F5 tijdens de jacht');
    SS.resetReadCache();
    assert.equal(app(w, SG.readSaveInfo().data), true, 'F9');
    assert.equal(w.walletInFlight, 0);
    assert.equal(w.money, start, `ronde ${ronde + 1}: het geld van de save, niet meer`);
  }
}, 'nr. 1: drie rondes F5 en F9 tijdens een jacht leveren geen cent op');

// ---------------------------------------------------------------- nr. 2: een mislukte lading bij het opstarten
ok(() => {
  zetSave();
  // één herstelstap struikelt één keer (de plek zoeken); de terugval naar de verse wereld van de boot slaagt daarna
  let gooi = 1;
  const w = mk({ money: 123 });
  w.map.findOpenSpawn = (x, y) => { if (gooi-- > 0) throw new Error('struikelende herstelstap'); return { x, y }; };
  HOME.__zetHome({ center: { x: 1e6, y: 1e6 } });
  const voor = localStorage.getItem(KEYS.slotKey(1));
  assert.equal(stil(() => SG.loadBootSave(w)), false, 'de lading bij het opstarten mislukt');
  assert.equal(w.money, 123, 'de wereld is de verse wereld van de boot (teruggezet)');
  assert.equal(SG.bewarenGeblokkeerd(), true, 'bewaren staat uit: dit nieuwe spel mag niet over de save');
  assert.equal(sla(w, { toast: false }), true, 'de autosave meldt true maar slaat over');
  assert.equal(sla(w, { toast: false, manual: true }), false, 'een handmatige save weigert');
  assert.equal(localStorage.getItem(KEYS.slotKey(1)), voor, 'de save op de plek is niet aangeraakt');
  assert.ok(w.messages.some((m) => m.text === SG.BOOT_LADEN_MISLUKT_TEKST), 'de speler hoort het');
  assert.match(SG.BOOT_LADEN_MISLUKT_TEKST, /niet wordt bewaard.*opgeslagen spel blijft heel/);
  // een gelukte lading zet bewaren weer aan
  SS.resetReadCache();
  const schoon = mk({ money: 5 });
  assert.equal(app(schoon, SG.readSaveInfo(1).data), true);
  assert.equal(SG.bewarenGeblokkeerd(), false);
}, 'nr. 2: een mislukte lading bij het opstarten zet bewaren uit en laat de save heel');

ok(() => {
  zetSave();
  const w = mk();
  HOME.__zetHome(null);
  assert.equal(SG.loadBootSave(w), true, 'een gewone lading bij het opstarten lukt');
  assert.equal(SG.bewarenGeblokkeerd(), false);
  localStorage.clear(); SS.resetReadCache();
  assert.equal(SG.loadBootSave(mk()), false, 'zonder save is er niets te laden');
  assert.equal(SG.bewarenGeblokkeerd(), false, 'en dat zet bewaren niet uit: een nieuw spel mag gewoon bewaren');
}, 'nr. 2: een gelukte lading en een lege opslag veranderen niets');

// ---------------------------------------------------------------- nr. 5 en 15: een afgekapt gesprek
ok(() => {
  const klaar = [];
  TALK.playTalk([{ speaker: 'Tammo', text: 'Een.' }, { speaker: 'Tessa', text: 'Twee.' }], { id: 'bridge:test', onDone: (r) => klaar.push(r || 'af') });
  TALK.playTalk([{ speaker: 'Tammo', text: 'Drie.' }], { id: 'wacht', onDone: (r) => klaar.push(r || 'af') });
  assert.equal(TALK.talkActive(), true);
  TALK.stopTalk();
  assert.equal(TALK.talkActive(), false);
  assert.deepEqual(klaar, [{ aborted: true }, { aborted: true }], 'elk gesprek met een wachter hoort dat het is afgekapt');
  TALK.stopTalk();
  assert.equal(klaar.length, 2, 'een tweede stop meldt niets dubbel');
  // een wachter die bij het afkappen een nieuw gesprek start, raakt dat niet meteen weer kwijt
  TALK.playTalk([{ speaker: 'Tammo', text: 'Vier.' }], { id: 'a', onDone: () => TALK.playTalk([{ speaker: 'Tessa', text: 'Vijf.' }], { id: 'b' }) });
  TALK.stopTalk();
  assert.deepEqual(TALK.talkState().queued, ['b']);
  TALK.stopTalk();
}, 'nr. 5: stopTalk meldt de wachter van een afgekapt gesprek (de overgangsscène blijft niet "bezig")');

ok(() => {
  const d = goed();
  const w = mk();
  let afgekapt = 0;
  TALK.playTalk([{ speaker: 'Tammo', text: 'Midden in de missie.' }], { id: 'M18:talk', onDone: (r) => { if (r && r.aborted) afgekapt++; } });
  assert.equal(app(w, d), true);
  assert.equal(TALK.talkActive(), false, 'het missiegesprek praat niet door na de lading');
  assert.equal(afgekapt, 1);
}, 'nr. 15: een lading stopt het lopende missiegesprek');

// ---------------------------------------------------------------- nr. 14: laden tijdens een ballonvaart
ok(() => {
  const d = goed();
  const w = mk();
  const mand = { x: 40, y: 40, opWater: false, onGround: false, driver: 'player', passengers: [], flight: { z: 120, fuel: 0.5 } };
  w.balloonRide = { craft: mand, t: 30, camYaw: null, flown: 400, prevHide: false, rewarded: false };
  w.cinematicHidePlayers = true;
  assert.equal(app(w, d), true);
  assert.equal(w.balloonRide, null, 'na de lading zit de speler niet meer in de mand');
  assert.equal(mand.driver, null, 'en de mand heeft geen piloot meer');
  assert.equal(w.cinematicHidePlayers, false, 'de speler is weer zichtbaar');
  assert.equal(BALLON.stopBalloonRide(w), false, 'er is geen vaart meer om te stoppen');
}, 'nr. 14: laden tijdens een ballonvaart haalt de speler uit de mand');

// ---------------------------------------------------------------- nr. 34: de duikstand
ok(() => {
  const d = { ...goed(), pos: { x: 50, y: 60 } }; // de plek van de oude save valt buiten de kaart van nu; met een geldige plek zet de lading de speler neer
  const w = mk();
  let verlaten = 0;
  Object.assign(w.player, { water: 'swim', swimming: true, dive: { depth: 3, air: 0.2 }, leaveWater() { verlaten++; this.water = null; this.swimming = false; this.dive = { depth: 0, air: 1 }; } });
  assert.equal(app(w, d), true);
  assert.equal(verlaten, 1, 'de lading laat het water via leaveWater los');
  assert.deepEqual(w.player.dive, { depth: 0, air: 1 }, 'de duikstand (diepte, adem) is terug op nul');
}, 'nr. 34: laden onder water zet de duikstand terug');

console.log(fails ? `state_reset_behavior_test: ${fails} van ${n} fout` : `state_reset_behavior_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
