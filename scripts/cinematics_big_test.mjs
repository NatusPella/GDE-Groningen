// De grote titel van een film (#1405) blijft niet de hele scène over de gezichten staan: met bigFor verdwijnt hij na dat aantal
// seconden, zonder bigFor blijft hij zoals voorheen (de openings- en slotkaarten). Het gedrag loopt via de echte updateCinematics.
//   GDE_VENDOR_CACHE=<vendor-cache> node scripts/cinematics_big_test.mjs
import './node3d.mjs';

let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info !== '' ? ` (${info})` : ''}`); } };

const cls = () => { const s = new Set(); return { s, toggle: (c, f) => { if (f === undefined ? !s.has(c) : f) s.add(c); else s.delete(c); }, add: (...c) => c.forEach((x) => s.add(x)), remove: (...c) => c.forEach((x) => s.delete(x)), contains: (c) => s.has(c) }; };
const gemaakt = [];
const mkEl = () => {
  const kids = new Map();
  const el = { classList: cls(), style: { setProperty() {}, removeProperty() {} }, dataset: {}, children: [], hidden: false, textContent: '', _html: '', setAttribute() {}, appendChild() {}, remove() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) };
  el.querySelector = (sel) => { if (!kids.has(sel)) kids.set(sel, mkEl()); return kids.get(sel); };
  el.querySelectorAll = () => [];
  Object.defineProperty(el, 'innerHTML', { get() { return this._html; }, set(v) { this._html = v; } });
  gemaakt.push(el);
  return el;
};
const body = mkEl();
const doc = globalThis.document;
doc.body = body;
doc.createElement = () => mkEl();
doc.getElementById = () => null;
globalThis.addEventListener = () => {};

const C = await import('../game/js/cinematics.js');
const speler = { x: 0, y: 0, angle: 0, inVehicle: null };
const w = {
  time: 100, wanted: 0, vehicles: [], onRespawn: [], paused: false, uiPaused: false, timeScale: 1, players: [speler], player: speler,
  input: { wasPressed: () => false, isDown: () => false }, addMessage() {}, cameraOverride: null, clock: 12,
};
w.me = speler; w.localPlayer = speler; w.localId = 0; w.map = { meta: { landmarks: [] }, buildingsNear: () => [], heightAt: () => 0, surfaceAt: () => 0 }; w.districts = []; w.messages = [];
let nu = 1000;
globalThis.performance = { now: () => nu };
body.classList.add('game-started');
C.setOpeningDueProbe(() => true);
C.updateCinematics(0.016, w);
const tik = (s) => { for (let t = 0; t < s; t += 0.05) { nu += 50; C.updateCinematics(0.05, w); } };
const root = () => gemaakt.find((e) => e.classList.contains('active') || e.classList.contains('has-big') || e.classList.contains('letterbox'));
const metBig = () => { const r = gemaakt.find((e) => e.classList.contains('active')); return !!r && r.classList.contains('has-big'); };

const lijnen = [{ speaker: 'Tessa', text: 'Dag.', at: 2.2, dur: 2 }];
// 1. met bigFor staat de titel in het begin en is hij daarna weg, terwijl de scène doorloopt
C.playCinematic({ id: 'flat-a', priority: 2, duration: 12, pause: true, letterbox: true, skippable: true, big: 'Half drie', bigFor: 2.2, lines: lijnen });
tik(1);
ok(metBig(), 'de titel staat in het begin van de scène');
tik(2);
ok(!metBig(), 'na bigFor is de titel weg', String(metBig()));
ok(C.isCinematicActive('flat-a'), 'de scène loopt dan nog door');
C.skipAllCinematics(); nu += 1000; C.updateCinematics(0.016, w);

// 2. zonder bigFor blijft de titel de hele scène (de openings- en slotkaarten)
C.playCinematic({ id: 'kaart-b', priority: 2, duration: 12, pause: true, letterbox: true, skippable: true, big: 'Einde', lines: lijnen });
tik(8);
ok(metBig(), 'zonder bigFor blijft de titel staan');
C.skipAllCinematics();

console.log(`${n} cinematics_big ok`, fails ? `${fails} FOUT` : '');
process.exit(fails ? 1 : 0);
