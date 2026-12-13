// Toestands-fuzz, de headless spelkern voor één speler (QA 13-12). De ECHTE modules van het spel (Player, Vehicle, Input, World,
// GameMap, safety.js, cinematics.js, savegame.js) op een kleine kunstkaart: twee wegen, een pand, een vijver, drie voertuigen.
// Geen three-scene, geen verkeer, geen verhaal: wat hier draait is lopen, in- en uitstappen, rijden, zwemmen, een filmpje,
// neergaan en terugkomen, pauze (menu), bewaren en laden, en het vangnet (Vastgelopen). De keuring is game/js/invariantswatch.js,
// na elk beeld en vóór het vangnet van safety.js (een NaN die het vangnet zou herstellen telt hier dus wel).
// De opslag is die van node3d.mjs (geheugen): nooit de echte sleutels.
import '../../node3d.mjs';
import { registerHooks } from 'node:module';
import { domStub } from '../../lib/domstub.mjs';
import { mulberry } from './fuzzlib.mjs';

// home.js bouwt zijn indeling pas in het echte spel; saveGame leest alleen home.center (zoals scripts/compat_saves_test.mjs)
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/home\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport function __zetHome(h) { home = h; }\n', shortCircuit: true };
    return r;
  },
});

const sq = (x, y, s) => [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]];
const KAART = {
  meta: { bounds: [-500, -500, 500, 500] },
  roads: [{ pts: [[-400, 0], [400, 0]], width: 8, kind: 'residential' }, { pts: [[0, -400], [0, 400]], width: 8, kind: 'residential' }],
  buildings: [{ pts: sq(60, 60, 12), height: 9 }], water: [{ pts: sq(-150, 150, 60) }], green: [], trees: [],
};
// vaste plekken waar een missie, een reis of een lading de speler kan neerzetten
export const PLEKKEN = { start: [5, 3], auto: [10, 2.2], auto2: [-40, -2.2], brommer: [2.2, 30], water: [-150, 150], oever: [-88.5, 150], pand: [60, 60], gevel: [47.5, 60], weg: [120, 0], hoek: [0.5, 0.5] };
const TOETSEN = ['w', 'a', 's', 'd', 'w', 'w', 'shift', ' ', 'e', 'e', 'f', 'k', 'c', 'q', 'r', '6', 'backspace', 'enter', 'j', 'n', 'escape'];
const DTS = [1 / 60, 1 / 60, 1 / 60, 1 / 30, 1 / 144, 0.1, 0.25];

export const VOCAB = [
  { naam: 'toets', gewicht: 30, maak: (r) => ({ a: 'toets', k: r.kies(TOETSEN), n: r.int(1, 90) }) },
  { naam: 'in', gewicht: 12, maak: (r) => ({ a: 'in', k: r.kies(TOETSEN) }) },
  { naam: 'los', gewicht: 8, maak: (r) => ({ a: 'los', k: r.kies(TOETSEN) }) },
  { naam: 'tik', gewicht: 16, maak: (r) => ({ a: 'tik', n: r.int(1, 240), dt: r.kies(DTS) }) },
  { naam: 'pad', gewicht: 6, maak: (r) => ({ a: 'pad', x: +(r() * 2 - 1).toFixed(2), y: +(r() * 2 - 1).toFixed(2), n: r.int(5, 120) }) },
  { naam: 'muis', gewicht: 4, maak: (r) => ({ a: 'muis', dx: r.int(-4000, 4000), n: r.int(1, 30) }) },
  { naam: 'menu', gewicht: 6, maak: (r) => ({ a: 'menu', open: r.kans(0.5) }) },
  { naam: 'plek', gewicht: 9, maak: (r) => ({ a: 'plek', naar: r.kies(Object.keys(PLEKKEN)) }) },
  { naam: 'stapin', gewicht: 7, maak: (r) => ({ a: 'stapin', naar: r.kies(['auto', 'auto2', 'brommer']) }) },
  { naam: 'film', gewicht: 4, maak: (r) => ({ a: 'film', s: r.int(1, 8) }) },
  { naam: 'filmweg', gewicht: 2, maak: () => ({ a: 'filmweg' }) },
  { naam: 'neer', gewicht: 3, maak: (r) => ({ a: 'neer', gepakt: r.kans(0.4) }) },
  { naam: 'geld', gewicht: 3, maak: (r) => ({ a: 'geld', n: r.int(0, 5000) }) },
  { naam: 'bewaar', gewicht: 3, maak: () => ({ a: 'bewaar' }) },
  { naam: 'laad', gewicht: 3, maak: () => ({ a: 'laad' }) },
  { naam: 'vrij', gewicht: 2, maak: () => ({ a: 'vrij' }) },
];

export const MUTANTEN = Object.freeze(['nan-uitstap', 'dubbele-modus', 'bevroren', 'teller-terug']);

let M = null;
async function laad() {
  if (M) return M;
  domStub();
  // het spel is gestart: safety.js en cinematics.js kijken naar deze klasse voordat ze iets doen
  const klassen = new Set(['game-started']);
  document.body.classList = { contains: (c) => klassen.has(c), add: (...c) => c.forEach((x) => klassen.add(x)), remove: (...c) => c.forEach((x) => klassen.delete(x)), toggle: (c, aan) => ((aan === undefined ? !klassen.has(c) : aan) ? klassen.add(c) : klassen.delete(c)) };
  const imp = (f) => import(new URL('../../../game/js/' + f, import.meta.url).href);
  const [mapdata, player, input, world, vehicle, safety, cinematics, savegame, home, sidejobs, busy, inv, betekenisM] = await Promise.all(
    ['mapdata.js', 'player.js', 'input.js', 'world.js', 'vehicle.js', 'safety.js', 'cinematics.js', 'savegame.js', 'home.js', 'sidejobs.js', 'busy.js', 'invariantswatch.js', 'invariants.js'].map(imp));
  M = { mapdata, player, input, world, vehicle, safety, cinematics, savegame, home, sidejobs, busy, inv, betekenis: betekenisM };
  return M;
}

// De modules houden eenmalige toestand bij (cinematics.js speelt één keer per proces de start van het spel, savestore.js maakt
// één keer een spel-id). Eén wegwerpkern die dat eenmalige opmaakt, zodat elke run daarna met dezelfde modulestaat begint:
// anders verschilt de eerste run van een proces van alle volgende en is een reproductie niet herhaalbaar.
let warm = null;
async function opwarmen() {
  const k = await maakSoloKern({ seed: 0, koud: true });
  k.pas({ a: 'tik', n: 400, dt: 1 / 30 }); k.pas({ a: 'bewaar' }); k.pas({ a: 'laad' }); k.pas({ a: 'neer' }); k.pas({ a: 'tik', n: 900, dt: 1 / 30 }); k.pas({ a: 'vrij' }); k.eind();
  k.sluit();
}

// -> een verse kern. opt: { seed, mutant }
export async function maakSoloKern(opt = {}) {
  if (!opt.koud) await (warm || (warm = opwarmen()));
  const { mapdata, player: PL, input: IN, world: WO, vehicle: V, safety: S, cinematics: C, savegame: SG, home: HOME, sidejobs: SJ, busy: B, inv: I, betekenis } = await laad();
  const echt = { random: Math.random, now: performance.now.bind(performance), error: console.error, warn: console.warn, log: console.log };
  Math.random = mulberry((opt.seed | 0) ^ 0x9e3779b9);
  const stil = () => {}; console.error = stil; console.warn = stil; console.log = stil; // het spel meldt zijn eigen herstel; de keuring is de uitslag
  try { localStorage.clear(); } catch (e) { /* geen opslag */ }
  const map = new mapdata.GameMap(JSON.parse(JSON.stringify(KAART)));
  const luisteraars = {};
  const input = new IN.Input({ addEventListener: (t, f) => (luisteraars[t] = luisteraars[t] || []).push(f) });
  const stuur = (type, k) => { for (const f of luisteraars[type] || []) f({ key: k, code: '', target: {}, preventDefault() {}, stopPropagation() {} }); };
  const p = new PL.Player(PLEKKEN.start[0], PLEKKEN.start[1]);
  const w = new WO.World(map, input, p);
  performance.now = () => 1e6 + w.time * 1000; // de klok van het spel, niet die van de machine: zelfde zaad, zelfde afloop
  const modellen = V.TRAFFIC_MODELS();
  w.vehicles.push(new V.Vehicle(10, 0, 0, modellen[0]), new V.Vehicle(-40, 0, Math.PI, modellen[1 % modellen.length]), new V.Vehicle(0, 30, Math.PI / 2, V.MOPED_MODEL));
  w.stats.missionsDone = 3;
  S.initSafety(w);
  C.initCinematics(w);
  try { SJ.initSideJobs(w); } catch (e) { /* de kunstkaart heeft geen ankers; de module kent nu wel de wereld */ }
  const watch = I.createInvariantWatch();
  const vast = new Set();
  let menu = false, bevroren = false, wasIn = false;
  const bereikt = new Set();
  const ctx = () => ({ busy: B.playerBusy(w).busy, cinematic: C.isCinematicActive(), menuOpen: menu });

  function beeld(dt, uit) {
    if (!w.paused) {
      w.time += dt;
      if (!C.cinematicPausesGameplay() && !w.challengeHoldPlayer && !bevroren) p.update(dt, w);
    }
    if (opt.mutant === 'nan-uitstap' && wasIn && !p.inVehicle && input.isDown('a')) p.x = NaN;
    if (opt.mutant === 'dubbele-modus' && p.water === 'swim' && input.isDown('k')) { w.pigeonMode = {}; w.heliRun = {}; }
    wasIn = !!p.inVehicle;
    if (p.inVehicle) { bereikt.add('in-voertuig'); if (Math.abs(p.inVehicle.speed) > 3) bereikt.add('rijden'); }
    if (p.water === 'swim') bereikt.add('zwemmen');
    if (p.water && p.water !== 'swim') bereikt.add('waden');
    if (w.pendingRespawn) bereikt.add('neer');
    if (C.isCinematicActive()) bereikt.add('film');
    if (w.paused) bereikt.add('pauze');
    if (p.ragdoll) bereikt.add('liggen');
    if (p.vault || p.climb) bereikt.add('klimmen');
    for (const v of watch.check(w, ctx(), dt)) if (!uit.some((u) => u.id === v.id)) uit.push(v);
    // de betekenisregels van golf3-p30 (invariants.js: geld zonder dief, pauze zonder houder, ...) naast de regels over tijd en getallen
    for (const b of betekenis.brokenNow(w, { cinematic: C.isCinematicActive(), screens: { pauzemenu: menu } })) if (!uit.some((u) => u.id === b.id)) uit.push({ id: b.id, ernst: 'fout', tekst: b.detail });
    S.updateSafety(dt, w);
    C.updateCinematics(dt, w);
    input.endFrame();
  }
  const beelden = (n, dt, uit) => { for (let i = 0; i < n && !uit.some((v) => v.ernst === 'fout'); i++) beeld(dt, uit); return uit; };

  function zet(naar) {
    const [x, y] = PLEKKEN[naar] || PLEKKEN.start;
    if (p.inVehicle) S.resetVehicle(p.inVehicle, PLEKKEN.weg[0] + (x % 7), 0, 0, 0); // een voertuig komt altijd op de weg terecht
    else S.resetWalker(p, x, y, 0);
  }

  function pas(a) {
    const uit = [];
    switch (a.a) {
      case 'toets': stuur('keydown', a.k); beelden(a.n | 0, 1 / 60, uit); stuur('keyup', a.k); vast.delete(a.k); beelden(1, 1 / 60, uit); break;
      case 'in': stuur('keydown', a.k); vast.add(a.k); beelden(1, 1 / 60, uit); break;
      case 'los': stuur('keyup', a.k); vast.delete(a.k); beelden(1, 1 / 60, uit); break;
      case 'tik': beelden(a.n | 0, a.dt, uit); break;
      case 'pad': input.padAxis = [a.x, a.y]; beelden(a.n | 0, 1 / 60, uit); input.padAxis = [0, 0]; break;
      case 'muis': input.mouse.locked = true; for (let i = 0; i < (a.n | 0); i++) { input.mouse.dx = a.dx; beelden(1, 1 / 60, uit); } break;
      case 'menu': menu = !!a.open; w.paused = menu; input.menuStand(menu); beelden(2, 1 / 60, uit); break;
      case 'plek': zet(a.naar); beelden(2, 1 / 60, uit); break;
      case 'stapin': if (!p.inVehicle) { zet(a.naar); beelden(2, 1 / 60, uit); stuur('keydown', 'e'); beelden(2, 1 / 60, uit); stuur('keyup', 'e'); beelden(90, 1 / 60, uit); } break;
      case 'film':
        if (opt.mutant === 'bevroren' && menu) bevroren = true;
        C.playCinematic({ id: 'fuzz', duration: a.s, skippable: true, shots: [{ t: 0, cam: { x: p.x + 6, y: p.y, z: 3 }, look: { x: p.x, y: p.y, z: 1 } }] });
        beelden(2, 1 / 60, uit); break;
      case 'filmweg': C.skipCinematic(); beelden(2, 1 / 60, uit); break;
      case 'neer': WO.requestRespawn(w, { busted: !!a.gepakt }); beelden(2, 1 / 60, uit); break;
      case 'geld':
        w.money += Math.max(0, a.n | 0);
        if (opt.mutant === 'teller-terug' && p.water === 'swim') w.stats.missionsDone--;
        beelden(1, 1 / 60, uit); break;
      case 'bewaar': HOME.__zetHome({ center: { x: 1e6, y: 1e6 } }); try { if (SG.saveGame(w, { toast: false })) bereikt.add('bewaard'); } finally { HOME.__zetHome(null); } beelden(1, 1 / 60, uit); break;
      case 'laad': { const d = SG.readSave(); if (d) { HOME.__zetHome(null); if (SG.applySave(w, d)) { watch.noteLoad(); bereikt.add('geladen'); } } beelden(2, 1 / 60, uit); break; }
      case 'vrij': w.safetyActions.unstuck(); beelden(2, 1 / 60, uit); break;
      default: throw new Error('onbekende actie ' + JSON.stringify(a));
    }
    return uit;
  }

  // De uitweg: wat de speler ook deed, na "Vastgelopen? Zet me vrij" moet hij weer kunnen bewegen. Laat alles los, sluit het
  // menu, wacht een lopende respawn af (hooguit 45 s speltijd), kies Vastgelopen en loop: geen meter in vier richtingen = vastloper.
  function eind() {
    const uit = [];
    for (const k of [...vast]) stuur('keyup', k);
    vast.clear(); input.padAxis = [0, 0];
    menu = false; w.paused = false; input.menuStand(false);
    C.skipCinematic();
    for (let i = 0; i < 45 * 30 && (w.pendingRespawn || C.isCinematicActive()); i++) beelden(1, 1 / 30, uit);
    if (uit.some((v) => v.ernst === 'fout')) return uit;
    w.safetyActions.unstuck();
    beelden(30, 1 / 60, uit);
    let beste = 0;
    for (const k of ['w', 'd', 's', 'a']) {
      const lichaam = p.inVehicle || p, x0 = lichaam.x, y0 = lichaam.y;
      stuur('keydown', k); beelden(150, 1 / 60, uit); stuur('keyup', k); beelden(2, 1 / 60, uit);
      beste = Math.max(beste, Math.hypot((p.inVehicle || p).x - x0, (p.inVehicle || p).y - y0));
      if (beste > 0.5 || uit.some((v) => v.ernst === 'fout')) break;
    }
    if (!(beste > 0.5) && !uit.some((v) => v.ernst === 'fout')) uit.push({ id: 'vastloper', ernst: 'fout', tekst: `na Vastgelopen beweegt de speler niet (${beste.toFixed(2)} m): ${staat()}` });
    return uit;
  }

  const r2 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : String(v));
  function staat() {
    return JSON.stringify({ x: r2(p.x), y: r2(p.y), z: r2(p.z), hoek: r2(p.angle), in: p.inVehicle ? w.vehicles.indexOf(p.inVehicle) : -1, water: p.water || null, geld: r2(w.money), gezond: r2(w.health), tijd: r2(w.time),
      neer: !!w.pendingRespawn, pauze: !!w.paused, film: C.isCinematicActive(), v: w.vehicles.map((v) => [r2(v.x), r2(v.y), r2(v.speed)]) });
  }

  function sluit() {
    try { C.skipCinematic(); } catch (e) { /* niets te sluiten */ }
    Math.random = echt.random; performance.now = echt.now; console.error = echt.error; console.warn = echt.warn; console.log = echt.log;
  }
  return { pas, eind, staat, sluit, wereld: w, dekking: () => [...bereikt] };
}
