// Zitten (#1400): wat E, de toetstip en de tik doen. Puur (geen three.js, geen DOM): de koppelingen met het spel (de botsing bij het opstaan,
// de klok die T versnelt, de knop van de controller) komen via setSitEnv uit sitplay.js, zodat een test dit met nepwerelden draait.
// De regels zelf staan in sitspots.js. Zie dat bestand voor het overzicht en voor Samen spelen.
import { hoofdspeler } from './players.js';
import { zetZitKlok } from './terraceseats.js';
import {
  SIT_LABEL, STAND_LABEL, SIT_SUB, STAND_SUB, WARP_SUB, SIT_WARP, SIT_TEXT, SIT_REACH,
  nearestFreeSeat, nearestSeatAny, sitBlock, startSit, stepSit, stopSit, trackHurt, warpAllowed,
} from './sitspots.js';

const env = {
  freeFor: () => () => true,    // (w, b) => (x, y) => vrij om op te staan?
  warp: () => {},               // (w, dt) de klok loopt extra
  padActive: () => false,       // speelt de speler met een controller? (dan geen T-tip)
  boek: null,                   // (seat) => regel uit het bankjesboek van die plek (#1641), of null
};
export function setSitEnv(o) { Object.assign(env, o); }

const note = (w, t) => { if (w.addMessage) w.addMessage(t, 3, { kind: 'tip' }); };

// De toetstip. early: alleen 'Opstaan' (dat gaat voor alles, zodat E tijdens het zitten niets anders lijkt te doen); anders 'Gaan zitten'.
export function sitPrompt(w, early = false) {
  const p = hoofdspeler(w);
  if (!p) return null;
  if (p.zit) {
    if (!early) return null;
    return { id: 'zit-op', x: p.x, y: p.y, h: 1.0, key: 'E', label: STAND_LABEL, sub: warpAllowed(w) && !env.padActive() ? WARP_SUB : STAND_SUB, ring: true };
  }
  if (early || p.sofaSeat != null || sitBlock(w, p)) return null;
  const seat = nearestFreeSeat(w, p);
  if (!seat) return null;
  return { id: 'zit-' + seat.kind, x: seat.x, y: seat.y, h: 0.9, key: 'E', label: SIT_LABEL, sub: SIT_SUB[seat.kind] || '', ring: true };
}

export function sitDown(w) {
  const p = hoofdspeler(w);
  if (!p || p.zit || p.sofaSeat != null) return false;
  const block = sitBlock(w, p, { health: w.health });
  if (block) { if (block === 'druk') note(w, SIT_TEXT.druk); return false; }
  const seat = nearestFreeSeat(w, p);
  if (!seat) { if (nearestSeatAny(w, p)) note(w, SIT_TEXT.bezet); return false; }
  startSit(w, p, seat);
  if (seat.kind === 'bench' && env.boek) { let r = ''; try { r = env.boek(seat); } catch (e) { r = ''; } if (r) note(w, r); } // #1641: het bankjesboek
  return true;
}

// E: opstaan (vóór alle andere E-handelingen, anders vangt een winkel naast je stoel de toets)
export function tryStandUp(w) {
  const input = w && w.input, p = hoofdspeler(w);
  if (!input || !p || !p.zit || !(input.wasPressed('e') || input.wasPressed('f'))) return false;
  input.consume('e'); input.consume('f');
  stopSit(w, p, env.freeFor(w, p));
  return true;
}

// E: gaan zitten (op de plek van de andere uitjes in de E-keten, na winkels en voertuigen)
export function trySit(w) {
  const input = w && w.input;
  if (!input || !(input.wasPressed('e') || input.wasPressed('f'))) return false;
  if (!sitPrompt(w)) return false;
  input.consume('e'); input.consume('f');
  return sitDown(w);
}

// Elke tik: bijhouden of je net pijn had, zitten (vast op je plek, rusten, opstaan) en T.
export function updateSit(dt, w) {
  const p = hoofdspeler(w);
  if (!p) return;
  zetZitKlok(Number(w.time) || 0);
  trackHurt(w, w.health);
  if (!p.zit) return;
  const input = w.input;
  const [ax, ay] = input && input.axis ? input.axis() : [0, 0];
  const mv = { ax, ay, jump: !!(input && input.wasPressed && input.wasPressed(' ')), stand: false, health: w.health };
  const heal = (n) => { if (w.health < 100) w.health = Math.min(100, w.health + n); };
  if (!stepSit(w, p, dt, mv, { isFree: env.freeFor(w, p), heal, say: (t) => note(w, t) })) return;
  if (warpAllowed(w) && !w.paused && !w.uiPaused && input && input.isDown && input.isDown('t')) env.warp(w, dt * (SIT_WARP - 1));
}

// Samen spelen, aan de kant van de gast: wat doet E nu? 'zit' (een vrije plek dichtbij), 'op' (hij zit al) of null.
export function gastZitKeuze(w, alleenOp = false) {
  const p = hoofdspeler(w);
  if (!p) return null;
  if (p.zit) return 'op';
  if (alleenOp || p.sofaSeat != null || sitBlock(w, p)) return null;
  return nearestFreeSeat(w, p, SIT_REACH) ? 'zit' : null;
}
