// Golf, de nieuwe plekken in het spel (#1673, #1666): de driving ranges (dichtst bij de vlag) en de midgetgolfbanen, als onderdeel van Pitch & putt (activiteit
// 'pitchputt': zelfde bord, zelfde kaartpictogram, zelfde record- en medaillekaart). De regels staan in golfplekken.js en golfslag.js (puur, getoetst); hier
// zit het beeld, de invoer en de uitslag. Eén spel tegelijk; A en D richten (Shift: fijn), Spatie vasthouden en loslaten slaat, op de range kiezen W en S hoog of laag.
// Samen spelen: elke speler speelt zijn eigen ronde lokaal (per speler, record en geld in de eigen opslag, #429); de gast kan deze plekken nog niet starten
// (hij ziet de melding van Pitch & putt: de gastheer opent het spel), zie docs/COOP-GAST.md.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, disposeObject } from './scene3d.js';
import { claimCamera, releaseCamera } from './camerahouder.js';
import { hoofdspeler } from './players.js';
import { activityBlock } from './activitykit.js';
import { createBoard, key, geo, makeRng, clamp, stopPressed, easeCamera } from './minigamekit.js';
import { showCard } from './hudcards.js';
import { recordChallengeResult, getChallengeRecord, MEDALS } from './achievements.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { loadEchtePlekken, golfVenues } from './echteplekken.js';
import { PITCH_MAX } from './puttinglogic.js';
import { kiesLoft, loftVan, windVoorBaan, windOpAim } from './golfslag.js';
import {
  rangesVoorVenues, vlagVoorBal, rangeUitslag, RANGE_VLAGGEN, MIDGET_PLEKKEN, midgetSlag, richtingNaarKop, midgetKaart, midgetMedaille, MIDGET_MAX_SLAGEN, molenY,
} from './golfplekken.js';

const USE_RADIUS = 5;
const CHARGE_S = 1.4;          // seconden vasthouden voor volle kracht
const BAL_R = 0.06;
const RANGE_PRIJS = [0, 20, 45, 90];   // geld per medaille (loopbaanvak golf, per plek)
const MIDGET_PRIJS = [0, 15, 35, 70];

let ranges = [];               // [{ id, naam, x, y }] uit de echte golfbanen
let midgets = [];              // [{ plek, x, y }] de drie midgetgolfplekken
let game = null;
let board = null;

// --- de plekken in de wereld ---------------------------------------------------------------------------------------------------

export function plekInit(w, { rangeLijst = null } = {}) {
  midgets = MIDGET_PLEKKEN.map((p) => ({ plek: p, ...geo(p.lat, p.lon) })).filter((m) => Number.isFinite(m.x) && Number.isFinite(m.y));
  if (rangeLijst) ranges = rangeLijst;   // de tests geven de ranges mee (het laden van de echte plekken is async)
  else loadEchtePlekken().then((data) => { ranges = rangesVoorVenues(golfVenues(data)); }).catch(() => {});
}
// De spots voor de kaart en de dichtbijfilter van activities.js.
export const plekSpots = () => [
  ...ranges.map((r) => ({ id: 'golfrange-' + r.id, name: r.naam, x: r.x, y: r.y })),
  ...midgets.map((m) => ({ id: 'golf-' + m.plek.id, name: m.plek.naam, x: m.x, y: m.y })),
];
function dichtbij(w) {
  const p = hoofdspeler(w);
  if (!p || game || w.pigeonMode || w.heliRun || p.inVehicle || p.swimming) return null;
  let best = null, bd = USE_RADIUS;
  for (const r of ranges) { const d = Math.hypot(p.x - r.x, p.y - r.y); if (d < bd) { bd = d; best = { soort: 'range', r, x: r.x, y: r.y }; } }
  for (const m of midgets) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < bd) { bd = d; best = { soort: 'midget', m, x: m.x, y: m.y }; } }
  return best;
}
const recSleutel = (s) => 'golf-' + (s.soort === 'range' ? s.r.id : s.m.plek.id);
const recTekst = (s) => {
  const rec = getChallengeRecord(recSleutel(s));
  if (!rec || rec.best == null) return null;
  return s.soort === 'range' ? `Record: ${rec.best} punten${rec.medal ? ' · ' + MEDALS[rec.medal].toLowerCase() : ''}` : `Record: ${rec.best > 0 ? '+' : ''}${rec.best} t.o.v. par${rec.medal ? ' · ' + MEDALS[rec.medal].toLowerCase() : ''}`;
};
export function plekPrompt(w) {
  const s = dichtbij(w);
  if (!s) return null;
  const why = activityBlock(w);
  const naam = s.soort === 'range' ? s.r.naam : s.m.plek.naam;
  return { id: 'golfplek', x: s.x, y: s.y, h: 2.2, key: 'E', label: s.soort === 'range' ? 'Oefenrange' : 'Midgetgolf', sub: why || recTekst(s) || (s.soort === 'range' ? 'Dichtst bij de vlag · gratis' : `Zes banen · ${naam.replace('Midgetgolf ', '')} · gratis`), ring: true, dim: !!why };
}
export function plekInteract(w) {
  const s = dichtbij(w);
  if (!s) return false;
  const why = activityBlock(w);
  if (why) { w.addMessage(why, 2.5); return true; }
  return start(w, s);
}

// --- het spel ------------------------------------------------------------------------------------------------------------------

const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function mesh(geom, m, x, y, z, parent) { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); if (parent) parent.add(o); return o; }
function ensureBoard() { if (!board) board = createBoard('pitchputt'); return board; }
const grondOp = (w, x, y) => { try { const g = w.map && w.map.groundHeightAt ? w.map.groundHeightAt(x, y, 0) : 0; return Number.isFinite(g) ? g : 0; } catch { return 0; } };

function bouwRange(g) {
  const root = new THREE.Group();
  const gz = g.gz;
  mesh(new THREE.BoxGeometry(2.2, 0.05, 1.6), mat(0x2f6f3a), g.o.x, gz + 0.03, g.o.y, root);          // de afslagmat
  g.flags = RANGE_VLAGGEN.map((d, i) => {
    const f = { d, x: g.o.x + d, y: g.o.y + [-6, 5, -3, 7][i % 4] };
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 6), mat(0xeeeeee), f.x, gz + 1.5, f.y, root);
    mesh(new THREE.PlaneGeometry(0.9, 0.55), mat([0xd0342c, 0xf0c020, 0x2f9e5b, 0x2f6fb5][i % 4], { side: THREE.DoubleSide }), f.x + 0.45, gz + 2.7, f.y, root);
    mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.04, 20), mat(0x5fa84a), f.x, gz + 0.03, f.y, root);   // een green om de vlag
    return f;
  });
  const bal = mesh(new THREE.SphereGeometry(BAL_R * 1.4, 10, 8), mat(0xf6f3ea), g.o.x, gz + 0.1, g.o.y, root);
  g.bal = bal; g.root = root;
  const sc = getScene(); if (sc) sc.add(root);
}
function bouwMidget(g) {
  if (g.root) { const sc = getScene(); if (sc) sc.remove(g.root); disposeObject(g.root); }
  const b = g.baan, root = new THREE.Group(), gz = g.gz;
  g.root = root;
  // lokaal (x dwars, y in de lengte) naar de wereld: x -> x, y -> y vanaf de plek
  mesh(new THREE.BoxGeometry(b.breedte, 0.06, b.lengte + 1.2), mat(0x3f9a4a), g.o.x, gz + 0.03, g.o.y + (b.lengte + 0.6) / 2 - 0.6, root);
  for (const zij of [-1, 1]) mesh(new THREE.BoxGeometry(0.12, 0.22, b.lengte + 1.2), mat(0xb48a55), g.o.x + zij * (b.breedte / 2 + 0.06), gz + 0.12, g.o.y + (b.lengte + 0.6) / 2 - 0.6, root);
  mesh(new THREE.BoxGeometry(b.breedte, 0.22, 0.12), mat(0xb48a55), g.o.x, gz + 0.12, g.o.y + b.lengte + 0.66, root);
  mesh(new THREE.BoxGeometry(b.breedte, 0.22, 0.12), mat(0xb48a55), g.o.x, gz + 0.12, g.o.y - 0.66, root);
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), mat(0x111111), g.o.x + b.kopX, gz + 0.07, g.o.y + b.lengte, root);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), mat(0xeeeeee), g.o.x + b.kopX, gz + 0.8, g.o.y + b.lengte, root);
  mesh(new THREE.PlaneGeometry(0.5, 0.3), mat(0xd0342c, { side: THREE.DoubleSide }), g.o.x + b.kopX + 0.25, gz + 1.4, g.o.y + b.lengte, root);
  g.molens = [];
  for (const h of b.hindernissen) {
    const m = mesh(new THREE.BoxGeometry(h.b, 0.4, h.d), mat(h.soort === 'molen' ? 0xe8c93a : 0x8a5a3a), g.o.x + (h.x || 0), gz + 0.25, g.o.y + h.y, root);
    if (h.soort === 'molen') g.molens.push({ h, m });
  }
  g.bal = mesh(new THREE.SphereGeometry(BAL_R * 1.4, 10, 8), mat(0xf6f3ea), g.o.x + g.pos.x, gz + 0.1, g.o.y + g.pos.y, root);
  const sc = getScene(); if (sc) sc.add(root);
}

function start(w, s) {
  if (game) return false;
  const p = hoofdspeler(w);
  if (p.inVehicle && p.exitVehicle) p.exitVehicle(w.map, w);
  const o = { x: s.x, y: s.y };
  game = { soort: s.soort, spot: s, o, gz: grondOp(w, s.x, s.y), t: 0, fase: 'richt', faseT: 0, yaw: 0, laad: 0, laadt: false, rng: makeRng(Math.round(Math.abs(s.x) * 7 + Math.abs(s.y)) + 1), cam: null, dt: 0.016, flash: null, root: null };
  if (s.soort === 'range') {
    game.loft = 'normaal'; game.dists = []; game.ball = 0; game.wind = windVoorBaan(7);
    bouwRange(game);
  } else {
    game.banen = s.m.plek.banen; game.i = 0; game.slagen = []; game.baan = game.banen[0]; game.pos = { x: 0, y: 0 }; game.n = 0; game.molenT = 0;
    game.yaw = richtingNaarKop(game.baan, game.pos);
    bouwMidget(game);
  }
  p.x = s.x - (s.soort === 'range' ? 0.9 : 0.6); p.y = s.y; p.vx = 0; p.vy = 0;
  ensureBoard().show();
  showCard(w, { kind: 'tip', kicker: s.soort === 'range' ? 'Oefenrange' : 'Midgetgolf', title: s.soort === 'range' ? 'Dichtst bij de vlag' : s.m.plek.naam.replace('Midgetgolf ', 'Midgetgolf: '), body: s.soort === 'range' ? `{A} {D} richten, {W} {S} hoog of laag, {SPACE} vasthouden en loslaten om te slaan. Drie ballen; de beste telt helemaal mee.` : `{A} {D} richten, {SPACE} vasthouden en loslaten om te slaan. Zes banen, hoogstens ${MIDGET_MAX_SLAGEN} slagen per baan; zacht genoeg valt de bal in de kop.`, key: 'golfplek-start', voice: false });
  return true;
}

function eind(w, { quit = false } = {}) {
  const g = game;
  if (!g) return;
  game = null;
  if (g.root) { const sc = getScene(); if (sc) sc.remove(g.root); disposeObject(g.root); }
  releaseCamera(w, 'golfplekken');
  if (board) board.hide();
  if (quit) { w.addMessage(g.soort === 'range' ? 'Oefenrange verlaten' : 'Midgetgolf gestopt', 2.5); return; }
  if (g.soort === 'range') {
    const u = rangeUitslag(g.dists);
    const rec = recordChallengeResult(w, 'golf-' + g.spot.r.id, { value: u.punten, medal: u.medaille });
    const prijs = RANGE_PRIJS[u.medaille] ? loopbaanVerdien(w, 'golf', RANGE_PRIJS[u.medaille], { xp: 8 + 4 * u.medaille, n: 1, uniek: 'golfrange', deel: false }) : 0;
    showCard(w, { kind: 'prestatie', kicker: 'Oefenrange', title: u.medaille ? `${MEDALS[u.medaille]}: ${u.punten} punten` : `${u.punten} punten`, body: `${u.tekst}${rec && rec.newBest ? ' · nieuw record' : ''}${prijs ? ` · €${prijs}` : ''}`, key: 'golfrange-eind', voice: false });
  } else {
    const k = midgetKaart(g.spot.m.plek, g.slagen), med = midgetMedaille(k.verschil);
    const rec = recordChallengeResult(w, 'golf-' + g.spot.m.plek.id, { value: k.verschil, medal: med, lower: true });
    const prijs = MIDGET_PRIJS[med] ? loopbaanVerdien(w, 'golf', MIDGET_PRIJS[med], { xp: 8 + 4 * med, n: 1, uniek: 'midgetgolf', deel: false }) : 0;
    showCard(w, { kind: 'prestatie', kicker: 'Midgetgolf', title: med ? `${MEDALS[med]}: ${k.totaal} slagen` : `${k.totaal} slagen`, body: `Par ${k.par}, jij ${k.verschil > 0 ? '+' : ''}${k.verschil}${rec && rec.newBest ? ' · nieuw record' : ''}${prijs ? ` · €${prijs}` : ''}`, key: 'midget-eind', voice: false });
  }
}

export const plekActive = () => !!game;
export const plekQuit = (w) => eind(w, { quit: true });

function laad(g, input, dt) {
  const vast = input.isDown(' ');
  if (vast) { g.laadt = true; g.laad = Math.min(1, g.laad + dt / CHARGE_S); return false; }
  if (g.laadt) { g.laadt = false; const k = g.laad; g.laad = 0; return k > 0.05 ? k : false; }
  return false;
}

export function plekUpdate(dt, w) {
  const g = game;
  if (!g) return;
  g.dt = dt; g.t += dt; g.faseT += dt;
  if (w.pendingRespawn || stopPressed(w.input)) { eind(w, { quit: true }); return; }
  const input = w.input;
  const draai = ((input.isDown('d') || input.isDown('arrowright') ? 1 : 0) - (input.isDown('a') || input.isDown('arrowleft') ? 1 : 0)) * (input.isDown('shift') ? 0.25 : 1) * dt * 0.9;
  if (g.fase === 'richt') {
    g.yaw += draai;
    if (g.soort === 'range') {
      g.yaw = clamp(g.yaw, -0.6, 0.6);
      if (input.wasPressed('w') || input.wasPressed('arrowup')) g.loft = kiesLoft(g.loft, 1);
      if (input.wasPressed('s') || input.wasPressed('arrowdown')) g.loft = kiesLoft(g.loft, -1);
    } else g.yaw = clamp(g.yaw, -1.2, 1.2);
    const k = laad(g, input, dt);
    if (k) (g.soort === 'range' ? slaRange : slaMidget)(w, g, k);
  } else if (g.fase === 'bal') {
    animeer(w, g);
  } else if (g.fase === 'klaar') {
    if (g.faseT > 1.6) {
      if (g.soort === 'range') { if (g.dists.length >= 3) { eind(w); return; } g.fase = 'richt'; g.faseT = 0; resetBal(g); }
      else volgendeBaan(w, g);
    }
  }
  if (g.soort === 'midget') { g.molenT += dt; for (const mo of g.molens) mo.m.position.x = g.o.x + molenY(mo.h, g.molenT); }
}

// --- de range ------------------------------------------------------------------------------------------------------------------

const vlagIndex = (g) => RANGE_VLAGGEN.indexOf(vlagVoorBal(g.spot.r, g.ball));
function slaRange(w, g, k) {
  const l = loftVan(g.loft);
  const gauss = () => (g.rng() + g.rng() + g.rng() - 1.5) / 0.75;
  const wi = windOpAim(g.wind, g.yaw);   // mee en zij in m/s: een zacht zetje op de afstand en op de koers (de volle windmotor zit in pitchputt)
  const carry = Math.max(1, PITCH_MAX * k * l.carry * (1 + gauss() * 0.025) * (1 + wi.mee * 0.012));
  const hoek = g.yaw + gauss() * 0.014 + wi.zij * 0.003;
  const naar = { x: g.o.x + Math.cos(hoek) * carry, y: g.o.y + Math.sin(hoek) * carry };
  g.vlucht = { van: { ...g.o }, naar, duur: 0.9 + carry * 0.03, hoog: carry * (g.loft === 'hoog' ? 0.32 : g.loft === 'laag' ? 0.12 : 0.2) };
  g.fase = 'bal'; g.faseT = 0;
  w.audioEvents && w.audioEvents.push({ kind: 'whoosh', x: g.o.x, y: g.o.y, strength: 0.4 });
}
function resetBal(g) { g.bal.position.set(g.o.x, g.gz + 0.1, g.o.y); }

// --- de midgetbaan -------------------------------------------------------------------------------------------------------------

function slaMidget(w, g, k) {
  const spoor = [];
  const uit = midgetSlag(g.baan, g.pos, g.yaw, k, g.molenT, spoor);
  g.n++;
  g.uit = uit; g.spoor = spoor; g.spoorT = 0; g.fase = 'bal'; g.faseT = 0;
}
function volgendeBaan(w, g) {
  g.slagen.push(g.uit && g.uit.binnen ? g.n : MIDGET_MAX_SLAGEN);
  if (++g.i >= g.banen.length) { eind(w); return; }
  g.baan = g.banen[g.i]; g.pos = { x: 0, y: 0 }; g.n = 0; g.molenT = 0; g.fase = 'richt'; g.faseT = 0; g.cam = null;
  g.yaw = richtingNaarKop(g.baan, g.pos);
  bouwMidget(g);
}

function animeer(w, g) {
  if (g.soort === 'range') {
    const f = g.vlucht, u = Math.min(1, g.faseT / f.duur);
    g.bal.position.set(f.van.x + (f.naar.x - f.van.x) * u, g.gz + 0.1 + 4 * f.hoog * u * (1 - u), f.van.y + (f.naar.y - f.van.y) * u);
    if (u >= 1) {
      const vl = g.flags[vlagIndex(g)];
      const d = Math.hypot(f.naar.x - vl.x, f.naar.y - vl.y);
      g.dists.push(d); g.ball++;
      g.fase = 'klaar'; g.faseT = 0;
      g.flash = `${d.toFixed(1).replace('.', ',')} m van de vlag`;
      w.addMessage(g.flash, 2.2);
    }
    return;
  }
  g.spoorT += g.dt;
  const sp = g.spoor, tNu = g.faseT;
  let i = 0; while (i < sp.length - 1 && sp[i + 1][2] <= tNu) i++;
  const p = sp.length ? sp[Math.min(i, sp.length - 1)] : [g.pos.x, g.pos.y];
  g.bal.position.set(g.o.x + p[0], g.gz + 0.1, g.o.y + p[1]);
  if (!sp.length || tNu >= sp[sp.length - 1][2]) {
    g.pos = { x: g.uit.x, y: g.uit.y };
    if (g.uit.binnen) { g.fase = 'klaar'; g.faseT = 0; w.addMessage(g.n === 1 ? 'In één slag!' : `In de kop na ${g.n} slagen`, 2.2); }
    else if (g.n >= MIDGET_MAX_SLAGEN) { g.fase = 'klaar'; g.faseT = 0; w.addMessage(`Zes slagen: de baan is uit`, 2.2); }
    else { g.fase = 'richt'; g.faseT = 0; g.yaw = richtingNaarKop(g.baan, g.pos); }
  }
}

// --- camera en bord ------------------------------------------------------------------------------------------------------------

export function plekCamera(w) {
  const g = game;
  if (!g) return;
  let pos, at;
  if (g.soort === 'range') {
    const b = g.bal.position;
    const vol = g.fase === 'bal';
    pos = { x: (vol ? b.x : g.o.x) - Math.cos(g.yaw) * (vol ? 9 : 4.5) , y: (vol ? b.z : g.o.y) - Math.sin(g.yaw) * (vol ? 9 : 4.5) - 0.8, z: g.gz + (vol ? 4 + b.y * 0.4 : 2.1) };
    at = { x: (vol ? b.x : g.o.x) + Math.cos(g.yaw) * 12, y: (vol ? b.z : g.o.y) + Math.sin(g.yaw) * 12, z: g.gz + (vol ? b.y * 0.6 : 2.5) };
  } else {
    const b = g.bal.position;
    pos = { x: g.o.x + g.pos.x - Math.sin(g.yaw) * 3, y: g.o.y + g.pos.y - Math.cos(g.yaw) * 3 - 0.0, z: g.gz + 1.9 };
    pos.y = Math.min(pos.y, b.z - 0.5);
    at = { x: g.o.x + g.baan.kopX, y: g.o.y + g.baan.lengte, z: g.gz + 0.2 };
  }
  const c = easeCamera(g, pos, at, g.fase === 'bal' ? 0.2 : 0.1);
  claimCamera(w, 'golfplekken', { position: c.position, lookAt: c.lookAt, fov: 56, cut: true });
}

export function plekTick(dt, w) {
  const g = game;
  if (!g || !board) return;
  const kracht = Math.round(g.laad * 100);
  if (g.soort === 'range') {
    const rij = [['Bal', `${Math.min(3, g.ball + (g.fase === 'klaar' ? 0 : 1))} van 3`], ['Hoogte', g.loft], ['Wind', windTekst(g)]];
    board.set({ row: rij.map(([a, b]) => `${a}: ${b}`).join(' · '), cells: null, extra: g.dists.length ? g.dists.map((d) => `${d.toFixed(1).replace('.', ',')} m`).join(' · ') : '', meter: g.fase === 'richt' ? { v: g.laad, mark: 1, color: '#e8c93a', text: `${kracht}%` } : null, flash: g.fase === 'klaar' ? g.flash : '', bad: false, help: `${key('A')} ${key('D')} richten · ${key('W')} ${key('S')} hoog of laag · ${key('SPACE')} slaan · ${key('BACKSPACE')} stoppen` });
  } else {
    const par = g.baan.par;
    board.set({ row: `Baan ${g.i + 1} van ${g.banen.length}: ${g.baan.naam} · par ${par} · slag ${Math.min(g.n + (g.fase === 'richt' ? 1 : 0), MIDGET_MAX_SLAGEN)}`, cells: null, extra: g.slagen.length ? `Eerder: ${g.slagen.join(' ')}` : '', meter: g.fase === 'richt' ? { v: g.laad, mark: 1, color: '#e8c93a', text: `${kracht}%` } : null, flash: g.fase === 'klaar' && g.uit && g.uit.binnen ? 'In de kop!' : '', bad: false, help: `${key('A')} ${key('D')} richten · ${key('SPACE')} slaan · ${key('BACKSPACE')} stoppen` });
  }
}
const windTekst = (g) => windOpAim(g.wind, g.yaw).tekst.toLowerCase();
