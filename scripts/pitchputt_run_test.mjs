// Pitch & putt in de speellus (#453), echt gedraaid in node met een eigen THREE-scene en een nep-DOM: de rollende bal met events en
// geluiden, het water met strafslag, het bord met scorebord en iconen, en een ronde met een gast (uitnodiging, beurt, slag van de gast,
// te lange beurt, de stand voor de gasten). Zonder de gevendorde three.js (cd desktop && npm run stage) slaat de test zichzelf over.
//   node scripts/pitchputt_run_test.mjs        (GDE_NODE3D=<pad naar node3d.mjs> voor een andere kopie van de lader)
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

let THREE = null;
try {
  await import(process.env.GDE_NODE3D || './node3d.mjs');
  THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
} catch (e) {
  console.log('SKIP pitchputt_run_test.mjs:', String(e.message).split('\n')[0]);
  process.exit(0);
}

// scene3d.js maakt zijn scène pas bij init3D (WebGL): de test zet er een eigen neer
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/scene3d\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport function __zetScene(s) { scene = s; }\n', shortCircuit: true };
    return r;
  },
});

// een nep-DOM waarin het bord zijn tekst kwijt kan en de test hem terug kan lezen
const noop = () => {};
const nepEl = () => {
  const e = {
    style: { setProperty: noop }, hidden: false, innerHTML: '', textContent: '', dataset: {}, children: [], _q: {},
    classList: { toggle: noop, add: noop, remove: noop, contains: () => false },
    appendChild: noop, addEventListener: noop, removeEventListener: noop, remove: noop, setAttribute: noop, querySelectorAll: () => [],
    querySelector(sel) { return this._q[sel] || (this._q[sel] = nepEl()); },
  };
  return e;
};
const origCreate = document.createElement;
document.createElement = (tag) => (tag === 'canvas' ? origCreate(tag) : nepEl());
document.body = nepEl();
document.getElementById = () => null;
let boards = [];
const origDiv = document.createElement;
document.createElement = (tag) => { const e = origDiv(tag); if (tag === 'div') boards.push(e); return e; };

const root = new URL('../game/js/', import.meta.url).href;
const sc = await import(root + 'scene3d.js');
sc.__zetScene(new THREE.Scene());
const PP = await import(root + 'puttinglogic.js');
const C = await import(root + 'golfcoop.js');
const { PITCHPUTT } = await import(root + 'pitchputt.js');
const { slagBericht } = C;

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

// --- een nep-wereld ---
const keys = new Set(), was = new Set();
const input = { keys, padKeys: new Set(), stil: 0, isDown: (k) => keys.has(k), wasPressed: (k) => was.has(k), consume: (k) => was.delete(k), blocked: false };
const msgs = [];
function maakWereld(extra = {}) {
  return {
    player: { x: 0, y: 0, angle: 0, speed: 0, moving: false, vx: 0, vy: 0, z: 0, inVehicle: null, swimming: false, exitVehicle: noop },
    map: { surfaceAt: () => ({ z: 0 }) }, input, addMessage: (m) => msgs.push(m), time: 0, audioEvents: [], extraSpeakers: [], companionHold: null,
    cameraOverride: null, pigeonMode: false, heliRun: false, ...extra,
  };
}
let w = maakWereld();
PITCHPUTT.init(w);
const dbg = window.__pitchputt;
const frame = (dt = 1 / 60, k = 1) => { for (let i = 0; i < k; i++) { w.time += dt; was.clear(); PITCHPUTT.update(dt, w); PITCHPUTT.tick(dt, w); } };
const bordTekst = () => { const b = boards.find((x) => x._q['.mg-row']); return b ? { row: b._q['.mg-row'].innerHTML, extra: b._q['.mg-extra'].innerHTML, flash: b._q['.mg-flash'].textContent, help: b._q['.mg-help'].innerHTML, meterT: b._q['.mg-meter-t'].textContent, cells: b._q['.mg-cells'].innerHTML } : null; };
const wachtOp = (f, max = 60 * 90) => { let i = 0; while (!f() && i++ < max) frame(); return i < max; };
const golfSubs = () => w.audioEvents.filter((e) => e.kind === 'golf').map((e) => e.sub);
const schiet = (frames) => { keys.add(' '); frame(1 / 60, frames); keys.delete(' '); frame(); };

// --- eenspeler: een slag rolt met geluiden ---
{
  ok(dbg.start(true), 'de ronde start');
  frame(1 / 60, 3);
  let b = bordTekst();
  ok(b && /Baan <b>1<\/b>\/6/.test(b.row) && /gf-ic/.test(b.row) && /Wedge/.test(b.row), 'het bord toont baan, iconen en stok: ' + (b && b.row));
  ok(/mg-cells|<i/.test(b.cells) || b.cells !== '', 'één speler: de cellen van de scorekaart');
  ok(b.extra === '', 'één speler: geen scorebord per speler');
  ok(dbg.state().phase === 'aim' && dbg.state().mode === 'pitch', 'richten, met de wedge');
  keys.add(' '); frame(1 / 60, 20);
  b = bordTekst();
  ok(/^\d+%$/.test(b.meterT) && +b.meterT.replace('%', '') > 10, `de krachtbalk toont een getal: ${b.meterT}`);
  const pv = w.audioEvents.length;
  keys.delete(' '); frame();
  ok(dbg.state().phase === 'ball', 'loslaten slaat de bal');
  ok(wachtOp(() => dbg.state() && dbg.state().phase !== 'ball'), 'de bal komt tot rust');
  const subs = golfSubs();
  ok(subs.includes('slag') && subs.includes('stuiter'), `slag en stuiter klinken: ${subs.slice(0, 8)}`);
  ok(w.audioEvents.every((e) => e.kind !== 'golf' || (Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.strength))), 'de events zijn eindig');
  void pv;
  ok(dbg.state().strokes === 1, 'één slag geteld');
  // op de green: een putt rolt (rol-geluid) en kan vallen
  wachtOp(() => dbg.state().phase === 'aim', 600);
  dbg.quit();
  ok(dbg.state() === null, 'stoppen ruimt op');
}

// --- water: strafslag en de bal gaat terug ---
{
  w.audioEvents.length = 0;
  dbg.start(true); frame(1 / 60, 3);
  dbg.goto(3);
  const h = dbg.holes()[3], vijver = h.water[0];
  const cup = h.cup, hd = Math.atan2(cup.y - h.tee.y, cup.x - h.tee.x);
  const van = { x: vijver.x - Math.cos(hd) * 40, y: vijver.y - Math.sin(hd) * 40 };
  frame(); ok(dbg.zet(van.x, van.y), 'de bal ligt 40 m voor de vijver');
  const yaw = Math.atan2(vijver.y - van.y, vijver.x - van.x);
  ok(dbg.shoot(PP.powerForCarry(40), { yaw }), 'slag naar de vijver');
  ok(wachtOp(() => dbg.state().phase !== 'ball'), 'de bal komt tot rust');
  ok(golfSubs().includes('plons'), 'plons klinkt');
  const st = dbg.state();
  ok(st.strokes === 2, `slag plus strafslag: ${st.strokes}`);
  ok(Math.hypot(st.lie.x - van.x, st.lie.y - van.y) < 1e-6, 'de bal ligt weer waar je sloeg');
  const b = bordTekst();
  ok(/Plons/.test(b.flash), 'het bord zegt het: ' + b.flash);
  wachtOp(() => dbg.state().phase === 'aim', 600);
  ok(dbg.state().phase === 'aim' && /Slag <b>3<\/b>/.test(bordTekst().row), 'daarna slag 3');
  dbg.quit();
}

// --- samen: een gast doet mee ---
{
  w = maakWereld({ coopRoster: [{ slot: 0, naam: 'Tammo', verbinding: 'ok' }, { slot: 1, naam: 'Tessa', verbinding: 'ok' }] });
  PITCHPUTT.init(w);
  let wacht = 2;
  const haak = { uitgenodigd: 0, einde: 0, meldingen: [] };
  w.coopMinigame = {
    uitnodigen: () => { haak.uitgenodigd++; return 1; },
    stand: () => (wacht > 0 ? { wacht: 1, ja: [], rest: wacht } : { wacht: 0, ja: [1], rest: 0 }),
    einde: () => { haak.einde++; }, melding: (t) => haak.meldingen.push(t),
  };
  ok(window.__pitchputt.start(true), 'de ronde start met een gast in de sessie');
  frame(1 / 60, 4);
  ok(haak.uitgenodigd === 1, 'de gast is uitgenodigd (J of N)');
  ok(window.__pitchputt.state().phase === 'invite', 'de host wacht op het antwoord');
  ok(/Wachten op meedoen/.test(bordTekst().flash), 'het bord zegt waarop: ' + bordTekst().flash);
  ok(w.golfStand() === null, 'tijdens het wachten is er nog geen stand voor de gast');
  wacht = 0; frame(1 / 60, 2);
  const co = window.__pitchputt.coop();
  ok(co && co.spelers.length === 2 && co.spelers[0].slot === 0 && co.spelers[1].slot === 1 && co.spelers[1].naam === 'Tessa', 'twee spelers: ' + JSON.stringify(co && co.spelers));
  ok(co.aan === 0 && co.fase === 'aim', 'de host heeft de eer');
  let b = bordTekst();
  ok(/gf-score/.test(b.extra) && /Tammo/.test(b.extra) && /Tessa/.test(b.extra), 'het scorebord toont beide spelers');
  ok(/Tammo/.test(b.row) && /gf-wie/.test(b.row), 'de rij toont wie aan de beurt is');
  ok(b.cells === '' || b.cells === undefined, 'met meer spelers geen losse cellen');
  // de stand voor de gasten
  const s0 = C.leesGolf(C.codeerGolf(w.golfStand()));
  ok(s0 && s0.fase === 'aim' && s0.aanSlot === 0 && s0.spelers.length === 2 && s0.banen === 6, 'de stand is te coderen en te lezen');
  ok(!w.golfHost.slag(1, slagBericht(0, 0.5)), 'de gast slaat niet als de host aan de beurt is');
  // pass-and-play-toetsen doen niets zodra er gasten zijn
  was.add('3'); frame(); ok(window.__pitchputt.coop().spelers.length === 2, 'de toets 3 maakt er geen spelers bij');
  // de host slaat
  schiet(40);
  ok(window.__pitchputt.state().phase === 'ball', 'de host slaat');
  ok(C.leesGolf(C.codeerGolf(w.golfStand())).fase === 'bal', 'de gasten zien een rollende bal');
  ok(wachtOp(() => window.__pitchputt.state().phase === 'landed' || window.__pitchputt.state().phase === 'aim'), 'de bal ligt');
  wachtOp(() => window.__pitchputt.state().phase === 'aim', 600);
  const co2 = window.__pitchputt.coop();
  ok(co2.aan === 1, `de verste bal slaat: nu de gast (aan = ${co2.aan})`);
  b = bordTekst();
  ok(/Tessa/.test(b.row), 'de rij noemt de gast');
  // de gast slaat: een onjuiste afzender of een tweede slag telt niet
  ok(!w.golfHost.slag(2, slagBericht(0, 0.5)), 'een andere plek mag niet');
  ok(!w.golfHost.slag(1, { k: 'golfslag', yaw: 'x', power: 1 }), 'onzin wordt geweigerd');
  ok(w.golfHost.slag(1, slagBericht(window.__pitchputt.state() && Math.atan2(0, 1), 0.6)), 'de gast mag slaan');
  ok(!w.golfHost.slag(1, slagBericht(0, 0.6)), 'maar één keer per beurt');
  frame();
  ok(window.__pitchputt.state().phase === 'ball', 'de slag van de gast rolt');
  ok(wachtOp(() => window.__pitchputt.state().phase !== 'ball'), 'tot rust');
  // een gast die niet slaat: na 40 s speelt de host de slag; is hij weg, na 8 s
  wachtOp(() => window.__pitchputt.state().phase === 'aim', 600);
  let aan = window.__pitchputt.coop().aan, wasSlagen = window.__pitchputt.state().strokes;
  for (let i = 0; i < 4 && aan !== 1; i++) { schiet(10); wachtOp(() => window.__pitchputt.state().phase === 'aim'); aan = window.__pitchputt.coop().aan; }
  if (aan === 1) {
    w.coopRoster[1].verbinding = 'lost';
    const t0 = w.time;
    ok(wachtOp(() => window.__pitchputt.state().phase === 'ball', 60 * 20), 'een gast die weg is: de host speelt de slag');
    ok(w.time - t0 < 12, `na ongeveer 8 s (${(w.time - t0).toFixed(1)} s)`);
    ok(/te lang weg/.test(bordTekst().flash), 'het bord zegt het');
  }
  void wasSlagen;
  window.__pitchputt.quit();
  ok(haak.einde >= 1, 'stoppen sluit de uitnodiging');
}

// --- de gast: bord, richten en laden, de slag versturen, de bal van de host zien ---
{
  const GG = await import(root + 'golfgast.js');
  const stand = {
    fase: 'aim', baan: 1, banen: 6, par: 3, aanSlot: 1, putt: false, kracht: 0, mark: 0.7, yaw: 0.4, bal: { x: 12, y: 34, h: 0 }, lie: { x: 12, y: 34 }, cup: { x: 40, y: 50 },
    pars: [2, 3, 3, 3, 2, 3], spelers: [{ slot: 0, klaar: false, slagen: 1, kaart: [2, 0, 0, 0, 0, 0] }, { slot: 1, klaar: false, slagen: 0, kaart: [3, 0, 0, 0, 0, 0] }],
  };
  const verstuurd = [];
  const gw = maakWereld({
    time: 10, coopRoster: [{ slot: 0, naam: 'Tammo' }, { slot: 1, naam: 'Tessa' }],
    coopNet: { role: 'client', joined: true, session: { slot: 1, sendEvent: (b) => { verstuurd.push(b); return true; } } },
    coopExtra: { at: 10, misc: new Map([[C.MISC_GOLF, { data: C.codeerGolf(stand), at: 10 }]]) },
  });
  const gframe = (k = 1, dt = 1 / 60) => { let r = false; for (let i = 0; i < k; i++) { gw.time += dt; gw.coopExtra.at = gw.time; const e = gw.coopExtra.misc.get(C.MISC_GOLF); if (e) e.at = gw.time; r = GG.updateGolfGast(gw, dt); } return r; };
  const gbord = () => { const b = [...boards].reverse().find((x) => x._q['.mg-row'] && /Tessa|Jij/.test(x._q['.mg-flash'].textContent + x._q['.mg-extra'].innerHTML)); return b ? { row: b._q['.mg-row'].innerHTML, extra: b._q['.mg-extra'].innerHTML, flash: b._q['.mg-flash'].textContent, help: b._q['.mg-help'].innerHTML, meterT: b._q['.mg-meter-t'].textContent } : null; };
  ok(gframe(2) === true, 'de gast is aan de beurt');
  let b = gbord();
  ok(b && /Jij bent aan de beurt/.test(b.flash) && /gf-score/.test(b.extra) && /Tammo/.test(b.extra) && /Tessa/.test(b.extra), 'het bord van de gast: ' + JSON.stringify(b && b.flash));
  ok(/Baan <b>2<\/b>\/6/.test(b.row) && /Slag <b>1<\/b>/.test(b.row), 'baan 2, slag 1');
  ok(input.stil > 0, 'het lichaam staat stil zolang je richt (input.stil)');
  keys.add(' '); gframe(30);
  ok(/^\d+%$/.test(gbord().meterT) && parseInt(gbord().meterT, 10) > 20, 'de gast laadt: ' + gbord().meterT);
  ok(verstuurd.length === 0, 'nog niets verstuurd');
  keys.delete(' '); gframe(2);
  ok(verstuurd.length === 1 && verstuurd[0].k === 'golfslag' && verstuurd[0].power > 0.3 && Number.isFinite(verstuurd[0].yaw), 'loslaten verstuurt de slag: ' + JSON.stringify(verstuurd));
  gframe(30);
  ok(verstuurd.length === 1, 'één keer per beurt');
  ok(/onderweg/.test(gbord().flash), 'je slag is onderweg');
  // de volgende beurt van een ander: de gast kijkt
  const andere = { ...stand, aanSlot: 0, baan: 1 };
  gw.coopExtra.misc.set(C.MISC_GOLF, { data: C.codeerGolf(andere), at: gw.time });
  ok(gframe(2) === false, 'niet aan de beurt: geen invoer');
  ok(/Tammo is aan de beurt/.test(gbord().flash), 'het bord zegt wie slaat');
  // de bal van de host is te zien bij de gast (de baan is gebouwd door tick)
  gw.coopExtra.misc.set(C.MISC_GOLF, { data: C.codeerGolf({ ...stand, fase: 'bal', bal: { x: 20, y: 30, h: 1.5 } }), at: gw.time });
  for (let i = 0; i < 90; i++) { gframe(1); PITCHPUTT.tick(1 / 60, gw); }
  const bal = sc.getScene().children.find((c) => c.isMesh && c.geometry && c.geometry.type === 'SphereGeometry' && c.visible);
  ok(bal && Math.abs(bal.position.x - 20) < 0.3 && Math.abs(bal.position.z - 30) < 0.3 && Math.abs(bal.position.y - (0.05 + 1.5)) < 0.1, 'de gast ziet de bal van de host: ' + (bal && JSON.stringify(bal.position)));
  // zonder stand (de ronde is voorbij): het bord gaat weg en de bal verdwijnt
  gw.coopExtra.misc.delete(C.MISC_GOLF);
  gframe(2); PITCHPUTT.tick(1 / 60, gw);
  ok(!sc.getScene().children.some((c) => c.isMesh && c.geometry && c.geometry.type === 'SphereGeometry' && c.visible), 'na de ronde is de bal weg');
  // een toeschouwer (geen speler)
  const kijker = maakWereld({ time: 10, coopRoster: gw.coopRoster, coopNet: { role: 'client', joined: true, session: { slot: 2, sendEvent: () => true } }, coopExtra: { at: 10, misc: new Map([[C.MISC_GOLF, { data: C.codeerGolf(stand), at: 10 }]]) } });
  ok(GG.updateGolfGast(kijker, 1 / 60) === false, 'een toeschouwer is nooit aan de beurt');
  ok(/kijkt mee|late instap/.test([...boards].reverse().map((x) => x._q['.mg-flash'] && x._q['.mg-flash'].textContent).find((t) => /kijkt/.test(t || '')) || ''), 'een toeschouwer leest dat er geen late instap is');
}

console.log(`pitchputt_run_test ok (${n} controles)`);
