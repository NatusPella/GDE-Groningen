// Bijbaantjes: repeatable side jobs next to the story missions. Each job
// lives in its own sidejob_*.js file; this module places their start
// points, runs the shift (rounds, streak, pay, timers, fail/quit), publishes
// world.sideJob for the HUD, map and routing, and keeps the per-save levels.
//
// A job module exports a definition object:
//   id, name, color, glyph, boss, blurb, intro[], anchor(map) -> {x, y}
//   start(ctx) -> true | reason       set up the shift (vehicle, props)
//   round(ctx)                        begin the next round
//   update(dt, ctx)                   per frame; ctx.complete()/ctx.fail()
//   view(ctx) -> { marker, dots, progress, goal }
//   interact(ctx) -> bool, prompt(ctx), secondary(ctx)   optional, on foot
//   needsVehicle(ctx) -> bool         optional: abandon checks on ctx.vehicle
//   stop(ctx)                         clean up
// Everything a job spawns that the core should tidy goes through ctx.

import { SMS_SAY } from './smsvoice.js';
import { devWarn } from './devwarn.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, addNavBadgeHider } from './scene3d.js';
import { buildWorldMarker3D, updateWorldMarker3D } from './worldmarker3d.js';
import { markerBaseY } from './beacon_base.js'; // 29-11: een baken op het water staat op het water, niet 2,3 m erboven
import { isMissionActive, getActiveRace } from './missionquery.js';
import { isCinematicActive, playMissionIntro, showBanner } from './cinematics.js';
import { isShopOpen } from './shopui.js';
import { recordStat, setStatMax, recordUnique, unlockAchievement } from './achievements.js';
import { dist, isInWater } from './util.js';
import { releaseVehicle, removeVehicle, removePed, euro, maakContextregister } from './sidejobkit.js';
import { jobVoiceFor, sayJobLine, sayDuoJobLine } from './sidejobvoice.js';
import { metGroepsbonus, groepsbonus, GROEPSBONUS_UITLEG } from './groepsbonus.js';
import { beleidBijbaanfactor } from './beleidswinkel.js'; // #492: de bijbaansubsidie van deze speler (lokaal)
import bezorger from './sidejob_bezorger.js';
import nachtbezorger from './sidejob_nightdelivery.js'; // G42 (#1460): de nachtdienst van Hap & Rap, alleen 's nachts (nightjobs.js)
import { nightGate, nightBonus, hourOfWorld } from './nightjobs.js'; // G42: nachtklussen (taxi na sluitingstijd, nachtbezorging)
import krantenwijk from './sidejob_krantenwijk.js';
import taxi from './sidejob_taxi.js';
import bus from './sidejob_bus.js';
import rondvaart from './sidejob_rondvaart.js';
import rondvaarttour from './sidejob_rondvaarttour.js';
import fietsdepot from './sidejob_fietsdepot.js';
import verhuizing from './sidejob_verhuizing.js';
import boa from './sidejob_boa.js';
import rechtbank from './sidejob_rechtbank.js';
import cabaret from './sidejob_cabaret.js';
import vracht from './sidejob_vracht.js';
import lijn from './sidejob_lijn.js';
import { BIJBAAN_JOBS } from './sidejob_bijbaan.js';
import { veerdienst } from './sidejob_veer.js';
import { zeeschipLauwersoog, zeeschipEemshaven } from './sidejob_zeeschip.js';
import { binnenvaart } from './sidejob_binnenvaart.js';
import { PANEEL_JOBS } from './sidejob_paneel.js';
import tjalke from './sidejob_tjalke.js';
import { loket, studiestaat, vigilantia, promotie, kamerkoning, wolkenhal, helix, niemeyer, bernard, energielabel } from './sidejob_keuze.js';
import { STAD_JOBS } from './sidejob_stad.js';
import bietenoogst from './sidejob_bieten.js';
import boerderij from './sidejob_boerderij.js';
import snackoverlast from './sidejob_snackbar.js';
import snackwagen from './sidejob_fryer.js'; // G42 (#1460): achter het luik van de snackwagen, het bakspel (snackfryrules.js)
import { PACK_SIDE_JOBS } from './sidejob_pack.js'; // het bijbanenpakket van 22-11: vismarktkoerier, studentenfeest, marktkraam, toeristengids
import { FARM_CHORE_JOBS } from './sidejob_farmchores.js'; // bijbanen op het land (besluit eigenaar 11-12): hooien, melken, fruit plukken
import { SIDEJOB_PAY_MULT, SIDEJOB_LEVEL_BONUS, SIDEJOB_ACCIDENT_FINE } from './economy.js';
import { jobFactorNow, recordJobDone } from './reputationlive.js'; // G38: je reputatie maakt klussen beter (of minder) betaald
import { registerBusyProbe } from './busy.js';
import { gateWhy, registerGateStop } from './playergate.js';
import { lichaamVan, invoerVan, bestuurLos } from './coopbestuur.js';
import { dichtsteHalte, halteOpties } from './ovmissie.js';
import { getBusLines } from './vehicle/buspop.js';
import { waarschuwVoorStart } from './coopstatus.js';
import { jobBonusHook } from './latehooks.js';
import { startKaart, toonRegelkaart } from './regelkaart.js'; // AAA bijbanen: de regelkaart bij de eerste diensten
import { stingen } from './sfx/stingen.js';
import { bijbaanKaart, kaartNodig } from './bijbaan_aaa.js';
import { openingVan, klantPraatje, draaiPraatje, reeksMelding, reeksTekst, eindregel, loonOpbouw } from './sidejobbeats.js'; // AAA bijbanen: begin- en eindritueel, klantpraatjes, zichtbare reeks
import { noteMoney } from './finance.js';
import { loopbaanLoon, loopbaanTel, loopbaanDeel } from './loopbaanlive.js';
import { begrensLoon } from './loonstapel.js';
import { vakVanBaan } from './loopbaan.js';
import { werkkledingAan, werkkledingUit } from './werkkleding.js'; // golf4-g2: werkkleding aan bij de start van een dienst en uit bij het einde
import { storyWorldOpen, storyGateHint, currentStep } from './storyquery.js';
import { isLoopbaanGestart } from './loopbaanlive.js';
import { sideJobGate } from './sidejobgate.js'; // #1131: a side job opens through the story (unlockgate.js); closed = dimmed, with the character's line
import { sfeerVan } from './carrieresfeer.js'; // #631: de sfeer van het vak bij de baan (naam in de kaart)
import { jobLevel as niveauVanRondes, titelVanNiveau, rondeWaarde, sidejobProfiel, accentVast } from './sidejobprofiel.js'; // #631/#667/#668
import { bewaakGastWereld, spelerBeeld } from './sidejobwereld.js';
import { tempoBonus, tempoTekst, reeksNaTegenslag, aanrijdingReeksTekst, rapportRegel } from './sidejobfeel.js'; // game feel 22-11: tempo bonus and a streak that survives bad luck
import { hoofdspeler } from './spelersregister.js';
import { klokFactorVan, klokDt } from './bijbaanklok.js'; // Meer tijd voor de bijbaanklok, per speler
import { shiftLengthFor, shiftState, shiftTail } from './shiftlength.js'; // G42 (#1460): een dienst duurt 3-6 minuten, stoppen mag altijd, verdiend blijft verdiend // de speler achter dit scherm doet de dienst (#446); een gast heeft zijn eigen wereldstaat (contexts, #492) en ziet die via coopbijbaan.js

export const SIDE_JOBS = [bezorger, nachtbezorger, snackwagen, krantenwijk, taxi, bus, rondvaart, fietsdepot, verhuizing, rondvaarttour, boa, rechtbank, cabaret, vracht, loket, studiestaat, vigilantia, promotie, kamerkoning, wolkenhal, helix, niemeyer, bernard, energielabel, tjalke, lijn, ...BIJBAAN_JOBS, veerdienst, zeeschipLauwersoog, zeeschipEemshaven, binnenvaart, ...PANEEL_JOBS, ...STAD_JOBS, ...PACK_SIDE_JOBS, ...FARM_CHORE_JOBS, bietenoogst, boerderij, snackoverlast];
const BY_ID = new Map(SIDE_JOBS.map((j) => [j.id, j]));
// The unlock gate per start spot (#1131): only for the player behind this screen (owner 0); a guest on the host is never closed.
const STORY_GATE = { open: storyWorldOpen, begun: isLoopbaanGestart, hint: storyGateHint };
// G42 (#1460): een nachtklus (nightjobs.js) is overdag dicht, voor iedereen (de klok is van de wereld); daarna de poort van het verhaal
const gateReason = (job, owner = 0) => nightGate(job.id, hourOfWorld(world)) || sideJobGate(job.id, STORY_GATE, { owner, played: rec(job.id).rounds > 0 });
// For the map (mapview.js): the character's line while this side job is still closed, else null.
export function sideJobGateHint(id) { const job = BY_ID.get(id); return job ? gateReason(job) : null; }

import { markerColors } from './a11y.js';
import { betaaldAantal, mijlpaalNaRit, mijlpaalTekst } from './taximijlpalen.js'; // #1622
import { phosphorInBox, PH_JOB } from './mapglyphs.js';
import { bijbaanPromptToegestaan } from './missiestart.js';
import { findEnterableVehicle } from './vehicle/enter.js';
import { loonSchatting } from './bijbaanregels.js';
import { earnMoney } from './wallet.js';
// #631: de klus-marker volgt de kleurenblindmodus (dezelfde bron als de kaartmarkers), geen eigen oranje.
export const JOB_TARGET_COLOR = markerColors().job;
const USE_RADIUS = 2.4;
const ABANDON_DIST = 70;
const ABANDON_TIME = 60;
const NEXT_ROUND_DELAY = 1.6;
const RESTART_COOLDOWN = 3;

let world = null;
let spots = [];
// De wereldstaat per speler (#492): plek 0 is wie het spel opende (de host), elke gast heeft
// zijn eigen dienst. `ctx` blijft de alias voor de dienst van de host, zodat de bestaande
// eenvoudige paden (HUD, interactie, kaart) precies doen wat ze deden.
const contexts = maakContextregister();
let ctx = null;
const cooldowns = new Map();
let leftover = null; // het leenvoertuig van de vorige dienst van de host (zoals voorheen)
const leftoverGast = new Map(); // hetzelfde per gast (#492)
let progress = {};
let seen = new Set();
let hintAt = -Infinity;
let lastEnd = null;
let debugApi = null;
const pub = { active: false, id: null, label: '', color: JOB_TARGET_COLOR, marker: null, dots: [], progress: '', timeLeft: null, goal: null, bus: null };

// De context van een speler (0 = de host), of null.
const contextVan = (owner = 0) => contexts.van(owner);
const cooldownVan = (owner = 0) => cooldowns.get(owner) || 0;
const zetCooldown = (owner, at) => { cooldowns.set(owner, at); };
// Loopt er een eigen dienst van een gast? Voor de poorten van een wedstrijd of opdracht (#492, busy.js).
const gastActief = () => contexts.lijst().some((c) => (c.owner | 0) > 0);
registerBusyProbe('gastSideJob', () => gastActief());
// Draait deze gast op dit apparaat zijn eigen baan? (het scherm van de gast, voor Stoppen in het pausemenu)
function eigenGastBaan(w) {
  const n = w && w.coopNet;
  if (!n || n.role !== 'client' || !n.session) return null;
  const G = w.coopBijbaanGast;
  if (!G || !G.deelt || !G.id || (G.owner | 0) !== (n.session.slot | 0)) return null;
  return G;
}

// Een gast ziet en bestuurt zijn eigen lichaam en invoer; de rest van de wereld (kaart, verkeer,
// tijd, voertuigen, peds, de baan zelf) blijft van de host.
function gastWereld(w, slot) {
  const cw = Object.create(w);
  cw.player = spelerBeeld(lichaamVan(w, slot)) || hoofdspeler(w);
  cw.input = invoerVoor(w, slot);
  cw.sideJobOwner = slot;
  cw.addMessage = (text, s = 3) => meldAanSpeler(w, slot, text, s);
  cw.sideJob = null; // een gast ziet zijn eigen baan via coopbijbaan.js, niet die van de host
  // de gast zelf is cw.player en geen helper van zijn eigen baan (anders kreeg een gast alleen twee bezorgadressen)
  cw.coopHelpers = () => (w.coopBijbaanHelpers ? (w.coopBijbaanHelpers(slot) || []).filter((h) => h.slot !== slot) : null);
  return bewaakGastWereld(cw, w, slot); // schrijfhaken voor gezocht en geld, en een waarschuwing bij een directe schrijfactie
}
function invoerVoor(w, slot) {
  const ruw = invoerVan(w, slot);
  // In de gedeelde banen (taxi, bezorger, krantenwijk, vracht) bestuurt de invoer het voertuig via
  // coopbestuur.js; de baan zelf leest geen toetsen van de gast. Deze adapter houdt een baan die
  // dat wel zou doen veilig (geen toetsen van de host op de dienst van een gast).
  return {
    wasPressed: () => false,
    consume: () => {},
    isDown: () => false,
    axis: () => (ruw ? [Number(ruw.mx) || 0, Number(ruw.my) || 0] : [0, 0]),
  };
}
function meldAanSpeler(w, slot, text, s = 4) {
  const t = String(text == null ? '' : text);
  if (w.coopMeld) w.coopMeld(slot, t.slice(0, 90));
  else if (w.addMessage) w.addMessage(t, s);
}

// --- levels -----------------------------------------------------------------

function rec(id) {
  return progress[id] || (progress[id] = { rounds: 0, earned: 0, bestStreak: 0, shifts: 0 });
}

// #1622: een mijlpaal van de taxi (taximijlpalen.js): na de rit uitbetaald als nieuw geld aan wie de rit reed, één keer per mijlpaal, in de eigen voortgang.
function taxiMijlpaal(r, w) {
  const m = mijlpaalNaRit(r.rounds, betaaldAantal({ rounds: Math.max(0, r.rounds - 1), mijl: r.mijl })); // zonder opslag telt de stand van vóór deze rit
  r.mijl = m.betaald;
  if (!m.bedrag || !w) return 0;
  noteMoney('Bijbaantjes'); earnMoney(w, m.bedrag, 'career'); // #1653: de schrijfpoort van world.money
  for (const x of m.nieuw) w.addMessage(mijlpaalTekst(x), 5, { kind: 'bijbaan' });
  return m.bedrag;
}

export function jobLevel(id) {
  const r = rec(id);
  return niveauVanRondes(Number.isFinite(r.levelRondes) ? r.levelRondes : r.rounds);
}

// Samen spelen (#1609): een gast die een ronde bij een ander werkte, boekt die in zijn EIGEN voortgang: rondes, verdiensten, baanniveau
// (de eerste ronde telt dubbel, #668), de teller van de reputatie en de statistieken. De beloning komt eenmalig per gebeurtenis-id (coopnet.js).
// stand (#1609): { reeks, dienst } van de dienst waar de gast aan meewerkte (de host stuurt ze mee): zijn eigen beste reeks en dienstrecord, zoals bij de host.
export function boekGastRonde(id, geld = 0, stand = null) {
  if (!BY_ID.has(id)) return null;
  const r = rec(id), voor = jobLevel(id);
  const gewogen = Number.isFinite(r.levelRondes) ? r.levelRondes : r.rounds;
  r.levelRondes = gewogen + rondeWaarde(gewogen);
  r.rounds++;
  r.earned += Math.max(0, Math.floor(Number(geld) || 0));
  if (id === 'taxi') taxiMijlpaal(r, world);
  if (world) {
    recordStat(world, 'sjRounds'); recordStat(world, 'sjEarned', Math.max(0, Math.floor(Number(geld) || 0))); recordUnique(world, 'sjJobs', id);
    try { recordJobDone(world); } catch (e) { devWarn('g38', e); }
  }
  const reeks = Math.max(0, Math.min(9999, Math.floor(Number(stand && stand.reeks) || 0))), dienst = Math.max(0, Math.min(1e7, Math.floor(Number(stand && stand.dienst) || 0)));
  const record = reeks > (r.bestStreak || 0);
  if (record) r.bestStreak = reeks;
  if (world) {
    if (reeks > 0) setStatMax(world, `sj_${id}_streak`, reeks);
    if (dienst > 0) setStatMax(world, `sj_${id}_shift`, dienst);
    if (record && reeks >= 3) world.addMessage(`Nieuw record bij ${BY_ID.get(id).name}: ${reeks} bijbanen op rij!`, 4);
  }
  const na = jobLevel(id);
  if (na > voor && world) world.addMessage(`${BY_ID.get(id).name}: niveau ${na}, ${levelTitle(na)}!`, 4.5);
  return { voor, na };
}

// Samen spelen (ADR 0069): werkte wie het spel opende mee aan de baan van een ander (J op Meedoen?), dan telt die ronde ook in zijn eigen
// voortgang, net als bij een gast (#1609). Zonder dit stond zijn verhaalstap met een dienst (h3x) stil zodra een gast de baan startte.
export function boekMeeRonde(owner, hostMee, id, geld, stand = null) {
  return owner && hostMee ? boekGastRonde(id, geld, stand) : null;
}

export function levelTitle(lvl) {
  return titelVanNiveau(lvl);
}

export function getSideJobList() {
  return spots.map((s) => {
    const r = rec(s.job.id);
    const lvl = jobLevel(s.job.id);
    const pr = sidejobProfiel(s.job.id);
    return { id: s.job.id, name: s.job.name, blurb: s.job.blurb, x: s.x, y: s.y, fallback: !!s.fallback, regio: s.regio || null, level: lvl, title: levelTitle(lvl), rounds: r.rounds, earned: r.earned, bestStreak: r.bestStreak, active: !!ctx && ctx.job === s.job, familie: pr.familie, familieNaam: pr.familieNaam, sfeer: pr.sfeer };
  });
}

// Rough pay per round for the phone's job app until the player has own figures.
// S1 (#1468): de paneelbanen (balie, snackbar, BOA, cabaret) betalen sinds de kwaliteitsronde per ronde een tiende van vroeger, met een
// eigen plek per ronde; hun schatting hier volgt dat (economie_bronnen_test.mjs rekent het per uur na).
const PAY_GUESS = { lijn: [60, 120], bezorger: [27, 55], nachtbezorger: [34, 69], snackwagen: [5, 9], krantenwijk: [24, 46], taxi: [25, 60], bus: [90, 140], rondvaart: [55, 105], rondvaarttour: [40, 80], fietsdepot: [45, 90], verhuizing: [80, 180], boa: [5, 30], rechtbank: [60, 105], cabaret: [3, 26], vracht: [70, 130], loket: [6, 30], studiestaat: [8, 32], vigilantia: [6, 30], promotie: [8, 32], kamerkoning: [6, 30], wolkenhal: [8, 32], helix: [6, 30], niemeyer: [6, 31], bernard: [6, 28], energielabel: [6, 30], tjalke: [300, 400], binnenvaart: [90, 200], museumbus: [48, 86], suikerbieten: [50, 90], bietenoogst: [70, 110], boerderij: [40, 250], herstelploeg: [66, 96], oogtv: [69, 93], telefoonrave: [40, 85], vandermeden: [56, 90], schouwburg: [56, 92], bernardrit: [52, 84], snackoverlast: [8, 27], vismarktkoerier: [36, 66], studentenfeest: [16, 42], marktkraam: [46, 90], toeristengids: [50, 90], hooien: [18, 36], melken: [14, 30], fruitplukken: [8, 23] };

// Phone job app: every job with pay, distance and why it can't start now.
export function getSideJobOffers(w) {
  const p = hoofdspeler(w);
  const why = blockReason(w);
  return spots.map((s) => {
    const r = rec(s.job.id);
    const [lo, hi] = r.rounds >= 2 ? [Math.round(r.earned / r.rounds * 0.75), Math.round(r.earned / r.rounds * 1.25)] : PAY_GUESS[s.job.id] || loonSchatting(s.job.id) || [25, 60];
    const lvl = jobLevel(s.job.id);
    const pr = sidejobProfiel(s.job.id);
    return {
      id: s.job.id, name: s.job.name, blurb: s.job.blurb, x: s.x, y: s.y, level: lvl, title: levelTitle(lvl),
      pay: [lo, Math.max(lo + 5, hi)], dist: dist(s.x, s.y, p.x, p.y), active: !!ctx && ctx.job === s.job,
      blocked: ctx && ctx.job === s.job ? '' : (why || gateReason(s.job)), familie: pr.familie, familieNaam: pr.familieNaam, sfeer: pr.sfeer, uitleg: pr.uitleg,
    };
  }).sort((a, b) => a.dist - b.dist);
}

// --- init -------------------------------------------------------------------

// Two jobs on one spot: only the first could be started, the nearest wins (speeltestlus: eight regional jobs whose
// region was not loaded yet all stood on one road point in the city, and the city jobs share their centre). The next
// one steps aside to another road point at least 10 m from every job already placed.
const SPREAD = [[0, 0]];
for (const r of [30, 60, 90, 120]) for (let k = 0; k < 8; k++) SPREAD.push([Math.round(Math.cos(k * Math.PI / 4) * r), Math.round(Math.sin(k * Math.PI / 4) * r)]);
function spreadSpot(map, x, y, taken) {
  const free = (q) => !taken.some((t) => dist(t.x, t.y, q.x, q.y) < 10);
  // first another road point (the drivable roads near a pedestrian centre are few), then simply open ground
  for (const [dx, dy] of SPREAD) {
    const rp = map.nearestRoadPoint ? map.nearestRoadPoint(x + dx, y + dy, 60, true) : null;
    if (rp && free(rp)) return { x: rp.x, y: rp.y };
  }
  for (const [dx, dy] of SPREAD) {
    const q = { x: x + dx, y: y + dy };
    if (free(q) && !isInWater(map, q.x, q.y)) return q;
  }
  return { x, y };
}

// A job whose region had no road at init stands in the city; once the region's tiles are in, it moves home.
let reanchorIn = 5;
function reanchor(w, dt) {
  if (ctx || (reanchorIn -= dt) > 0) return;
  reanchorIn = 5;
  for (const s of spots) {
    if (!s.fallback) continue;
    let at = null;
    try { at = s.job.anchor(w.map); } catch (e) { continue; }
    if (!at || at.fallback) continue;
    const open = isInWater(w.map, at.x, at.y) ? w.map.findOpenSpawn(at.x, at.y, 60) : { x: at.x, y: at.y };
    if (!open) continue;
    const free = spreadSpot(w.map, open.x, open.y, spots.filter((o) => o !== s));
    const [x, y] = w.map.escapeBuilding(free.x, free.y, 0.5);
    s.x = x; s.y = y; s.fallback = false; s.regio = null;
    if (s.mesh) s.mesh.position.set(x, 0, y);
  }
}

export function initSideJobs(w) {
  world = w;
  const scene = getScene();
  spots = [];
  for (const job of SIDE_JOBS) {
    let at = null;
    try { at = job.anchor(w.map); } catch (e) { console.error(e); }
    if (!at) continue;
    const open = isInWater(w.map, at.x, at.y) ? w.map.findOpenSpawn(at.x, at.y, 60) : { x: at.x, y: at.y };
    if (!open) continue;
    const free = spreadSpot(w.map, open.x, open.y, spots);
    const [x, y] = w.map.escapeBuilding(free.x, free.y, 0.5);
    const spot = { job, x, y, mesh: null, fallback: !!at.fallback, regio: at.fallback ? at.regio || null : null };
    if (scene) { spot.mesh = buildBadge3D(job, x, y); scene.add(spot.mesh); }
    spots.push(spot);
  }
  if (scene) buildBeacon(scene);
  w.sideJob = pub;
  w.sideJobActions = {
    // op de host: zijn eigen dienst; op een gast: zijn eigen baan (die op de wereld van de host draait, #492)
    active: () => !!ctx || !!eigenGastBaan(w),
    name: () => (ctx ? ctx.job.name : (eigenGastBaan(w) ? eigenGastBaan(w).label : '')),
    vehicle: () => (ctx ? ctx.vehicle : null),
    stop: () => { const G = eigenGastBaan(w); if (G) return !!(w.coopBijbaanStop && w.coopBijbaanStop()); return quitSideJob(); },
    // samen spelen (#452, coopbijbaan.js): een gast vraagt een baan te starten, helpt in de baan, en ziet bij welk startpunt hij staat
    startVoor: (id, slot, halte) => startOpVerzoek(id, slot, halte),
    helperActie: (slot, x, y, owner = 0, snelheid = 0) => helperActie(slot, x, y, owner, snelheid),
    spotBij: (x, y) => spotBij(x, y),
    // per speler (#492): heeft deze plek een eigen dienst, welk doel hoort erbij, en stoppen
    activeVoor: (slot) => !!contexts.van(slot),
    pubVoor: (slot) => pubVoor(slot),
    stopVoor: (slot) => quitSideJob(slot),
    stopGasten: (reason) => stopGasten(reason),
    gastActief,
    boekGastRonde: (id, geld, stand) => boekGastRonde(id, geld, stand),
  };
  w.onRespawn.push((ww, { busted }) => {
    if (ctx) endShift('dead', busted ? 'Opgepakt: de dienst zit erop' : 'Je bent neergegaan: de dienst zit erop', ctx);
  });
  debugApi = { start: (id) => startJob(BY_ID.get(id)), ctx: () => ctx, contexts: () => contexts.lijst(), spots: () => spots, quit: () => quitSideJob(), progress: () => progress, last: () => lastEnd };
}

export function getSideJobSpotsForRender() {
  return spots;
}

// --- start ------------------------------------------------------------------

function blockReason(w, owner = 0) {
  if (contexts.van(owner)) return 'Je bent al aan het werk';
  const wanted = wantedVan(w, owner);
  if (wanted > 0) return 'Niet nu: eerst de politie kwijt';
  // De wereld van de host is één wereld: een lopende opdracht of race houdt ook de eigen baan van een
  // gast tegen (de baan zou meteen weer stoppen, #492). Alleen de eigen missie van de host telt hier.
  // playergate.js: één regel voor alles wat de speler overneemt (missie, uitdaging, minigame, vlucht, ...)
  if (owner === 0) { const r = gateWhy(w, 'bijbaan'); if (r) return r; }
  if (owner > 0 && (isMissionActive() || getActiveRace())) return 'Niet nu: er loopt een opdracht of race';
  if (w.time < cooldownVan(owner)) return 'Even op adem komen…';
  return null;
}

// Het gezocht-niveau van deze speler: de host in world.wanted, een gast in world.coopWanted (#434).
function wantedVan(w, owner = 0) {
  if (!owner) return Number(w.wanted) || 0;
  const q = w.coopWanted;
  return q && Number.isFinite(q[owner]) ? q[owner] : 0;
}

function nearestSpot(w) {
  const p = hoofdspeler(w);
  if (w.pigeonMode || p.inVehicle || p.swimming || p.water) return null;
  let best = null, bd = USE_RADIUS;
  for (const s of spots) {
    const d = dist(s.x, s.y, p.x, p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// Een bord binnen bereik terwijl je in een voertuig zit (#1481): de bijbaan start te voet, dus dan zeggen we dat, in plaats van stilte
// (de bot stond 8 minuten op een scooter bij het bord van de verhuizing en er gebeurde niets).
function spotFromVehicle(w) {
  const p = hoofdspeler(w);
  if (w.pigeonMode || !p.inVehicle) return null;
  let best = null, bd = USE_RADIUS + 6; // een auto of busje komt niet dichter bij een bord op de stoep
  for (const s of spots) {
    const d = dist(s.x, s.y, p.x, p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

function makeCtx(job, spot, owner = 0, cw = null) {
  const w = cw || world;
  const c = {
    owner, world: w, job, spot,
    level: jobLevel(job.id),
    streak: 0, earned: 0, round: 0,
    timeLeft: null, vehicle: null, vehicleWord: job.vehicleWord || 'je voertuig',
    data: {}, peds: [], meshes: [], vehicles: [], pub: null,
    nextRoundAt: 0, awayFor: 0, carrying: null, ended: false, flawless: true,
    shiftLen: shiftLengthFor(job, sidejobProfiel(job.id).familie), shiftTime: 0, // G42: de dienstklok (shiftlength.js)
    msg: (text, s = 3) => w.addMessage(text, s),
    complete: (res) => completeRound(c, res),
    fail: (reason) => endShift('fail', reason, c),
    skip: (text, soort) => skipRound(c, text, soort),
    quit: (reason) => endShift('quit', reason, c),
    pay: (base) => payFor(c, base),
    addMesh: (m) => { const sc = getScene(); if (sc) sc.add(m); c.meshes.push(m); return m; },
    removeMesh: (m) => { if (m && m.parent) m.parent.remove(m); const i = c.meshes.indexOf(m); if (i >= 0) c.meshes.splice(i, 1); },
    track: (ped) => { c.peds.push(ped); return ped; },
    carry: (mesh, info) => startCarry(c, mesh, info),
    drop: () => stopCarry(c),
  };
  return c;
}

// Samen spelen (#452): een gast die bij een startpunt E drukt vraagt de host de baan te starten. Zelfde regels als bij de host zelf;
// de baan draait op de wereld van de host, maar met de eigen wereldstaat van de gast (#492): eigen voertuig, doel, ronde en loon.
// De gast doet mee via coopbijbaan.js (Meedoen? J of N, volledige beloning per ronde); de andere spelers kunnen gewoon hun eigen baan doen.
let verzoekVan = null;
function startOpVerzoek(id, slot, halte = null) {
  const job = BY_ID.get(id);
  if (!job || !world) return { ok: false, reden: 'Die bijbaan kennen we niet.' };
  if (!(slot >= 1)) return { ok: false, reden: 'Alleen een gast kan een eigen baan starten.' };
  const why = blockReason(world, slot) || nightGate(job.id, hourOfWorld(world));
  if (why) return { ok: false, reden: why };
  verzoekVan = slot;
  let ok = false;
  // een busdienst vanaf een halte (een gast kiest hem bij de paal): de host zoekt de optie zelf bij de plek van die gast en neemt geen lijn op gezag van het bericht
  let takeover = null;
  if (halte && id === 'lijn') {
    const l = lichaamVan(world, slot);
    const h = l && dichtsteHalte(getBusLines(), l.x, l.y, 9);
    const o = h && halteOpties(h).find((q) => q.line.id === halte.lijn && q.dir === halte.dir);
    if (!o) return { ok: false, reden: 'Daar vertrekt deze lijn niet.' };
    takeover = { halte: { line: o.line, dir: o.dir, index: o.index, eerst: o.eerst } };
  }
  try { ok = startJob(job, takeover, slot, gastWereld(world, slot)); } finally { verzoekVan = null; }
  return { ok, reden: ok ? '' : `${job.name} kan nu niet beginnen` };
}
// Een hulpactie van een gast in een lopende baan (een krant gooien vanaf zijn plek); de baan beslist of dat kan.
// De baan van de gast is zijn eigen context (#492); zonder owner is het de dienst van de host.
function helperActie(slot, x, y, owner = 0, snelheid = 0) {
  const c = contextVan(owner);
  if (!c || c.ended || !c.job.helperActie) return false;
  try { return !!c.job.helperActie(c, { slot, x, y, snelheid: Number.isFinite(snelheid) ? Math.abs(snelheid) : 0 }); } catch (e) { crash(e, c); return false; }
}
// Het startpunt waar iemand staat (voor een gast die E drukt), of null.
function spotBij(x, y) {
  let best = null, bd = USE_RADIUS;
  for (const s of spots) {
    const d = dist(s.x, s.y, x, y);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? { id: best.job.id, name: best.job.name } : null;
}

// De gepubliceerde stand van de dienst van een speler: de host in world.sideJob, een gast in world.coopSideJobs (coopbijbaan.js).
function pubVoor(owner = 0) {
  if (!owner) return pub;
  const c = contextVan(owner);
  return c ? c.pub : null;
}

function startJob(job, takeover = null, owner = 0, cw = null) {
  if (!job || contexts.van(owner)) return false;
  const w = cw || world;
  const p = hoofdspeler(w);
  // een dienst vanaf een halte begint bij de speler, niet bij de vaste plek van de baan (ovmissie.js)
  const spot = (takeover && takeover.halte ? null : spots.find((s) => s.job === job)) || { job, x: p.x, y: p.y };
  const oud = owner ? leftoverGast.get(owner) : leftover;
  if (oud && !(takeover && oud === takeover.vehicle)) removeVehicle(world, oud);
  if (owner) leftoverGast.delete(owner); else leftover = null;
  const c = makeCtx(job, spot, owner, cw);
  c.takeover = takeover; // de dienst van een rijdende bus overnemen (#396): { vehicle, line, dir }
  let ok;
  try { ok = job.start(c); } catch (e) { console.error(e); ok = 'Er ging iets mis bij het klaarzetten'; }
  if (ok !== true) {
    cleanup(c);
    w.addMessage(typeof ok === 'string' ? ok : `${job.name} kan nu niet beginnen`, 3);
    return false;
  }
  contexts.zet(c);
  if (owner === 0) ctx = c;
  if (owner === 0) { try { const wk = werkkledingAan(p.character, job.id); if (wk) w.addMessage(`${wk} aan voor deze dienst`, 2.6); } catch (e) { console.error(e); } } // golf4-g2: je trekt de kleren van het vak aan
  c.opVerzoek = verzoekVan != null || owner > 0; // een gast vroeg erom: de host staat misschien ver weg, dus geen afbreken om de afstand voor iemand in het voertuig zit (#452)
  if (owner === 0) rec(job.id).shifts++;
  // AAA bijbanen: een regelkaart (doel, regel, afloop) bij de eerste twee diensten van een baan; lokaal beeld, niets over het net
  c.aaaKaart = null;
  if (owner === 0 && (!takeover || takeover.halte) && kaartNodig(job.id, rec(job.id).shifts)) { try { c.aaaKaart = startKaart({ kaart: bijbaanKaart(job.id) }, 'bijbaan:' + job.id); } catch (e) { c.aaaKaart = null; } }
  if (owner === 0) waarschuwVoorStart(world, 'bijbaan', job.id); // samen spelen: een melding als deze bijbaan nog niet samen werkt; de start gaat door
  if (world.coopBijbaanStart) { try { world.coopBijbaanStart(job.id, job.name, verzoekVan, owner); } catch (e) { console.error(e); } } // uitnodiging voor de andere spelers (#452)
  const lvl = c.level;
  // #631: de eerste dienst leest als de sfeer van het vak, niet als een missie.
  const sfeer = sfeerVan(vakVanBaan(job.id));
  const sfeerKop = sfeer && sfeer.naam ? ` · ${sfeer.naam}` : '';
  const kicker = `Bijbaantje${sfeerKop} · niveau ${lvl}: ${levelTitle(lvl)}`;
  const intro = owner === 0 && !takeover && verzoekVan == null && !job.noIntro && !seen.has(job.id) && playMissionIntro(world, { kicker, title: job.name, objective: c.vehicle || null, ...introLines(job) });
  if (intro) seen.add(job.id);
  else {
    w.addMessage(`${job.name}${sfeerKop}: ${job.tagline || job.blurb}`, 3.5);
    if (owner === 0) {
      if (Math.random() < 0.65) sayJobLine(job, 'greet');
      else sayDuoJobLine(hoofdspeler(world).character, 'start');
    }
  }
  // AAA bijbanen: een herkenbaar begin (de handelingen van het vak, met toetsplaatje bij de eerste diensten); alleen beeld bij deze speler
  if (owner === 0) { const open = openingVan(job.id, rec(job.id).shifts); if (open) world.addMessage(open, 4.5, { kind: 'bijbaan' }); }
  try { job.round(c); } catch (e) { crash(e, c); return false; }
  publish();
  return true;
}

// Voor de tests (scripts/sidejobcontext_test.mjs): de echte start en de echte ronde-afhandeling, met een
// nepbaan in plaats van een baanmodule (die haalt three van een CDN). De wereld komt van updateSideJobs.
export function startSideJobVoorTest(job, owner = 0) {
  if (!job || !world) return false;
  if (!owner) return startJob(job);
  const eerder = verzoekVan;
  verzoekVan = owner; // dezelfde weg als een verzoek van een gast (startOpVerzoek)
  try { return startJob(job, null, owner, gastWereld(world, owner)); } finally { verzoekVan = eerder; }
}
export function rondSideJobVoorTest(owner, res = {}) {
  const c = contextVan(owner);
  if (!c) return false;
  completeRound(c, res);
  return true;
}

// The boss's intro, timed to the recordings when every line has one.
function introLines(job) {
  const voiced = job.intro.map((text) => ({ text, v: jobVoiceFor(job.boss, text) }));
  if (!voiced.every((l) => l.v)) return { lines: job.intro.map((text) => ({ speaker: job.boss, text })) };
  let at = 0.5;
  const lines = voiced.map(({ text, v }) => {
    const l = { speaker: job.boss, text, at, dur: v.dur + 0.3, voice: v.src };
    at += v.dur + 0.3;
    return l;
  });
  return { lines, duration: at + 0.5 };
}

// --- rounds -----------------------------------------------------------------

// Het loon voor de ronde voor de loopbaan (#381): wat de bijbaan zelf betaalt, en dat keer de factor van het vak.
// eigen = false: the base for the fellow players, without the reputation of this player (each player's reputation is his own, #429).
function basisFor(c, base, eigen = true) {
  const f = loonFactoren(c);
  return Math.max(1, Math.round(base * SIDEJOB_PAY_MULT * f.niveau * f.reeks * f.extra * (eigen ? f.reputatie : 1)));
}
// The factors of basisFor, apart, for the build-up on the receipt (loonOpbouw in sidejobbeats.js).
function loonFactoren(c) {
  let reputatie = 1;
  try { reputatie = jobFactorNow(); } catch (e) { reputatie = 1; }
  return { niveau: 1 + SIDEJOB_LEVEL_BONUS * (c.level - 1), reeks: 1 + 0.06 * Math.min(c.streak, 10), extra: jobBonusHook.get() * beleidBijbaanfactor() * nightBonus(c.job.id), reputatie }; // nightBonus: nachttoeslag voor een nachtklus (G42)
}
function payFor(c, base) {
  return Math.max(1, begrensLoon(base * SIDEJOB_PAY_MULT, loopbaanLoon(vakVanBaan(c.job.id), basisFor(c, base)))); // #1648: één plafond op de stapel van bonussen (loonstapel.js)
}

function completeRound(c, res = {}) {
  if (c.ended) return;
  const owner = c.owner || 0;
  const host = owner === 0;
  const base = Math.max(0, res.base || 0);
  const pay = payFor(c, base);
  // kwaliteitsronde 0.70 (#1460): the build-up of the pay for the receipt, with the streak as it was for this round (before c.streak++)
  const fac = loonFactoren(c), zonderVak = basisFor(c, base);
  const opbouw = loonOpbouw({ klus: base * SIDEJOB_PAY_MULT, niveau: fac.niveau, reeks: fac.reeks, vak: zonderVak > 0 ? pay / zonderVak : 1, extra: fac.extra, reputatie: fac.reputatie });
  // game feel 22-11: a round finished well within the time pays a tempo bonus; it counts as tip, so every participant gets it like the tip
  const tempo = c.job.tempo === false ? null : tempoBonus(pay, c.timeLeft, c.timeBudget); // job.tempo false: a timetable job, being early is no virtue
  if (tempo) c.soepel = (c.soepel || 0) + 1; // #1622: de Soepel-teller van deze dienst
  c.timeBudget = 0;
  const tip = Math.max(0, Math.round(res.tip || 0)) + (tempo ? tempo.bonus : 0);
  const aantal = world.coopBijbaanAantal ? world.coopBijbaanAantal(owner) : 1; // 1+1=3 (#492)
  const total = metGroepsbonus(pay + tip, aantal);
  const vak = vakVanBaan(c.job.id);
  const xp = 8 + (res.flawless === false ? 0 : 2) + Math.max(0, Math.round(res.xp || 0)); // res.xp: extra loopbaanpunten (bus, #444)
  // samen spelen (#452): wie N zei op Meedoen? krijgt geen loon en geen loopbaanpunten. De host die zelf
  // de baan niet deed maar wel de wereld draait, krijgt ook niets. `hostMee` zegt voor elke baan of de host
  // meedoet: bij zijn eigen baan is dat altijd zo, bij de baan van een gast alleen na zijn J (#492). Deed
  // hij mee, dan krijgt hij hier zijn loon en loopbaanpunten, ook als de baan van een gast is; de gasten
  // krijgen het hunne via de beloning hieronder (één keer per ronde, per speler).
  const hostMee = world.coopBijbaanHostMee ? world.coopBijbaanHostMee(owner) !== false : true;
  if (hostMee) { noteMoney('Bijbaantjes'); world.money += total; }
  // samen spelen: een baan met samen-regels (coopbijbaan.js) betaalt elke meespeler het volle bedrag (#452); een andere baan deelt zoals eerst (#365).
  // De gast verdient volgens zijn eigen niveau (#381): hij krijgt de basis en past zijn eigen loonfactor toe. De groepsbonus zit in de basis.
  const deelBasis = metGroepsbonus(basisFor(c, base, false) + tip, aantal);
  // res.coopSlots (bus en lijn): wie echt aan boord zat; een regel met betaaltZelf betaalt alleen die meespelers (S4b, #1481)
  // #1609: de reeks en het dienstrecord van deze dienst gaan mee, zodat elke meespeler ze in zijn eigen voortgang boekt (zoals de host hieronder)
  const stand = { reeks: res.reeks === false ? reeksNaTegenslag(c.streak + 1, 'lui') : c.streak + 1, dienst: c.earned + total };
  const gedeeld = world.coopBijbaanBeloning ? world.coopBijbaanBeloning(c.job.id, deelBasis, vak, xp, c.round, owner, Array.isArray(res.coopSlots) ? res.coopSlots : null, stand) : false;
  if (!gedeeld && host && world.coopDeel) world.coopDeel(total, Array.isArray(res.coopSlots) ? { ...loopbaanDeel(vak, deelBasis, xp), slots: res.coopSlots } : loopbaanDeel(vak, deelBasis, xp));
  if (hostMee) loopbaanTel(world, vak, { n: 1, xp, uniek: c.job.id });
  if (host && hostMee) { try { recordJobDone(world); } catch (e) { devWarn('g38', e); /* de naam is bonus: het loon staat al */ } }
  boekMeeRonde(owner, hostMee, c.job.id, total, stand);
  c.earned += total;
  c.streak++;
  c.round++;
  if (res.reeks === false) c.streak = reeksNaTegenslag(c.streak, 'lui'); // a round that does not count for the run (the newspaper stack in the container): the run starts over
  if (res.flawless === false) c.flawless = false;
  if (host) {
    const r = rec(c.job.id);
    const before = jobLevel(c.job.id);
    // #668: de eerste ronde van een baan telt dubbel voor het niveau; de ruwe rondeteller blijft eerlijk.
    const gewogen = Number.isFinite(r.levelRondes) ? r.levelRondes : r.rounds;
    r.levelRondes = gewogen + rondeWaarde(gewogen);
    r.rounds++;
    r.earned += total;
    if (c.job.id === 'taxi' && hostMee) taxiMijlpaal(r, world);
    if (c.streak > r.bestStreak) r.bestStreak = c.streak;
    recordStat(world, 'sjRounds');
    recordStat(world, 'sjEarned', total);
    recordUnique(world, 'sjJobs', c.job.id);
    setStatMax(world, `sj_${c.job.id}_streak`, c.streak);
    setStatMax(world, `sj_${c.job.id}_shift`, c.earned);
    const after = jobLevel(c.job.id);
    c.levelUp = after > before ? after : 0;
  }
  // the receipt: what the round itself is worth and what is on top (level, streak, vak), then the tip, the group and the total
  const bits = [opbouw];
  if (tip - (tempo ? tempo.bonus : 0) > 0) bits.push(`fooi ${euro(tip - (tempo ? tempo.bonus : 0))}`);
  if (tempo) bits.push(tempoTekst(tempo));
  if (aantal > 1) bits.push(`groep x${groepsbonus(aantal).toFixed(1).replace('.', ',')}`);
  bits.push(`totaal ${euro(total)}`);
  bits.push(`volgende ${reeksTekst(c.streak)}`); // volgende reeks 4 (+24%): de bonus die de volgende klus krijgt
  // #685: 1+1=3 één keer uitleggen, bij de eerste gedeelde beloning
  if (aantal > 1 && !c.world.groepsbonusUitleg) { c.world.groepsbonusUitleg = true; bits.push(GROEPSBONUS_UITLEG); }
  c.world.addMessage(`${res.text ? res.text + ' ' : ''}${bits.join(' · ')}`, 3.6);
  // AAA bijbanen: een klant met een eigen praatje en een mijlpaal in de reeks; lokaal beeld bij de speler van deze dienst
  // alleen bij de eigen dienst van dit apparaat: voor de baan van een gast hoort het praatje niet op het scherm van wie het spel opende (review 21-11)
  if (host) try { const st = currentStep(), pr = draaiPraatje(st && st.goal && st.goal.draai, c.job.id, c.round - 1) || klantPraatje(c.job.id, c.round - 1, c.beatSeed == null ? (c.beatSeed = Math.random()) : c.beatSeed); if (pr) c.world.addMessage(pr, 4.2, { kind: 'bijbaan' }); const rm = reeksMelding(c.streak); if (rm) c.world.addMessage(rm, 4, { kind: 'bijbaan' }); } catch (e) { /* een praatje mag de dienst nooit raken */ }
  if (host) { try { stingen.push(world, 'stap'); } catch (e) { /* een sting mag de dienst nooit raken */ } } // AAA bijbanen: een betaalde ronde klinkt
  if (host) {
    if (c.levelUp) sayJobLine(c.job, 'level');
    else sayJobLine(c.job, 'done', 0.5);
    if (c.levelUp) {
      c.level = c.levelUp;
      c.world.addMessage(`${c.job.name}: niveau ${c.level}, ${levelTitle(c.level)}! Beter betaald, pittiger werk.`, 4.5);
      if (c.level >= 5) unlockAchievement(world, 'sj_legende');
    }
    if (c.streak % 5 === 0 && world.phoneNotifications && c.job.sikkom) {
      const say = SMS_SAY['job_' + c.job.id];
      world.phoneNotifications.push({ text: 'KIEKDOAR: ' + c.job.sikkom(c), duration: 4, say: say && say.lines[0] });
    }
  }
  c.timeLeft = null;
  // a job that is played once (job.once: the ride to Tjalke, #411) ends its shift after the pay, not with a next round
  if (c.job.once) { endShift('quit', c.job.onceText || 'Klaar, in één keer', c); return; }
  c.nextRoundAt = world.time + NEXT_ROUND_DELAY;
  c.betweenRounds = true;
}

// A round without pay; the next round comes as usual. Walking away loses the streak. soort 'pech'
// (the game had no round for you, or the round is paid another way) keeps it (sidejobfeel.js).
function skipRound(c, text, soort) {
  if (c.ended) return;
  c.streak = reeksNaTegenslag(c.streak, soort);
  if (soort !== 'pech') c.flawless = false;
  c.timeBudget = 0;
  if (text) c.world.addMessage(text, 4);
  c.timeLeft = null;
  c.nextRoundAt = world.time + NEXT_ROUND_DELAY;
  c.betweenRounds = true;
}

registerGateStop('bijbaan', () => quitSideJob()); // playergate.js: tweede E bij een halte stopt de lopende dienst
export function quitSideJob(owner = 0) {
  const c = contextVan(owner);
  if (!c) return false;
  endShift('quit', 'Je hebt de dienst er zelf op zitten', c);
  return true;
}

// De eigen diensten van de gasten stoppen (de host sluit de groep of er begint een wedstrijd, #492).
// Eerst stapt de gast uit zijn baanvoertuig, dan pas ruimen we het op: removeVehicle laat een auto met
// een bestuurder staan (sidejobkit.js).
function stopGasten(reason = 'de groep is gestopt') {
  let n = 0;
  for (const c of contexts.lijst()) {
    if (!((c.owner | 0) > 0) || c.ended) continue;
    try { bestuurLos(world, c.owner); } catch (e) { console.error(e); }
    endShift('quit', reason, c);
    n++;
  }
  // de afkoeling van deze sessie hoort bij de sessie, niet bij het volgende spel
  for (const k of [...cooldowns.keys()]) if (k > 0) cooldowns.delete(k);
  return n > 0;
}

function endShift(kind, reason = '', c2 = null) {
  const c = c2 || ctx;
  if (!c || c.ended) return;
  const owner = c.owner || 0;
  lastEnd = { kind, reason, job: c.job.id, streak: c.streak, earned: c.earned, owner };
  c.ended = true;
  contexts.wis(c);
  if (owner === 0) ctx = null;
  if (world.coopBijbaanEind) { try { world.coopBijbaanEind(kind, owner); } catch (e) { console.error(e); } } // de anderen horen dat de baan voorbij is (#452), per speler (#492)
  const job = c.job;
  const pretty = reason ? reason[0].toUpperCase() + reason.slice(1) : '';
  if (owner === 0) {
    try { if (werkkledingUit(hoofdspeler(world).character)) world.addMessage('Je eigen kleren weer aan', 2.4); } catch (e) { console.error(e); } // golf4-g2
    const best = rec(job.id).bestStreak;
    if (kind !== 'dead') {
      const title = kind === 'fail' ? 'BIJBAAN MISLUKT' : kind === 'wanted' ? 'DIENST GESTAAKT' : kind === 'done' ? 'DIENST ZIT EROP' : 'DIENST VOORBIJ';
      const stats = [['Bijbanen', String(c.round)], ['Verdiend', euro(c.earned)], ['Beste reeks', String(best)]];
      const slot = eindregel(job.id, { kind, streak: c.streak, rondes: c.round }); // AAA bijbanen: een slotregel die bij de lijn past
      showBanner({ kind: kind === 'quit' || kind === 'done' ? 'pass' : 'fail', title, reason: `${job.name}: ${pretty}${slot ? `. ${slot}` : ''}`, reward: 0, stats, dienst: true }); // een lichte kaart, niet "Missie mislukt" (bigmoment.js)
    } else if (reason) {
      world.addMessage(reason, 3);
    }
    const rapport = rapportRegel({ rondes: c.round, soepel: c.soepel, aanrijdingen: c.accidents, kind }); // #1622: een cijfer voor je dienst
    if (rapport && kind !== 'dead') world.addMessage(rapport, 5);
    if (c.streak > 0 && c.streak === best && best >= 3) world.addMessage(`Nieuw record bij ${job.name}: ${best} bijbanen op rij!`, 4);
    if (kind === 'fail' || kind === 'wanted') sayJobLine(job, 'fail');
    else if ((kind === 'quit' || kind === 'done') && c.streak > 0) sayDuoJobLine(hoofdspeler(world).character, 'end');
  } else {
    // de eigen dienst van een gast: het einde gaat als melding naar hem, zonder bord of stem van de host (#492)
    const title = kind === 'fail' ? 'Bijbaan mislukt' : kind === 'wanted' ? 'Dienst gestaakt' : kind === 'done' ? 'Dienst zit erop' : 'Dienst voorbij';
    c.world.addMessage(`${title}: ${job.name}${pretty ? `. ${pretty}` : ''}`, 4);
  }
  try { job.stop(c); } catch (e) { console.error(e); }
  cleanup(c);
  zetCooldown(owner, world.time + RESTART_COOLDOWN);
  publish();
}

function cleanup(c) {
  const vorigeLeftover = leftover; // de leenauto van de host van een vorige dienst blijft van de host (#492)
  stopCarry(c);
  for (const m of c.meshes) if (m.parent) m.parent.remove(m);
  c.meshes.length = 0;
  for (const p of c.peds) if (p.jobPed) removePed(world, p);
  c.peds.length = 0;
  for (const v of c.vehicles) {
    if (v === c.vehicle) continue;
    releaseVehicle(world, v);
    removeVehicle(world, v);
  }
  if (c.vehicle) {
    // Een eigen truck van de speler (#492, sidejob_vracht.js) gaat niet weg: hij
    // blijft van hem, ook na de dienst. Alleen de leen-truck van de baan ruim je op.
    if (!c.ownVehicle) { releaseVehicle(world, c.vehicle); leftover = c.vehicle; }
    if (!c.ownVehicle && c.owner) { leftoverGast.set(c.owner, c.vehicle); leftover = vorigeLeftover; } // de leenauto van een gast hoort bij zijn eigen dienst, niet bij die van de host (#492)
    c.vehicle = null;
  }
}

function crash(e, c = null) {
  console.error(e);
  const t = c || ctx;
  if (t) endShift('fail', 'de baas belt: er ging iets mis', t);
}

// --- per frame --------------------------------------------------------------

export function updateSideJobs(dt, w) {
  world = w;
  if (window.__debug && !window.__debug.sidejobs) window.__debug.sidejobs = debugApi;
  animateBadges(w);
  reanchor(w, dt);
  const lijst = contexts.lijst();
  if (!lijst.length) { publish(); updateBeacon(w); return; }
  // Elke speler zijn eigen dienst (#492): de host en elke gast met een baan. De een stopt de ander niet.
  for (const c of lijst) {
    try { updateContext(dt, w, c); } catch (e) { crash(e, c); }
  }
  publish();
  updateBeacon(w);
}

function updateContext(dt, w, c) {
  if (c.ended) return;
  const host = (c.owner | 0) === 0;
  if (host && w.pigeonMode) { endShift('quit', 'Een duif kan geen dienst draaien', c); return; }
  const wanted = wantedVan(w, c.owner);
  if (wanted > 0 && !c.job.allowWanted && !(host && forgiveAccident(c, w))) {
    endShift('wanted', host ? 'met de politie achter je aan stuurt de baas je naar huis' : 'met de politie achter je aan stopt je dienst', c);
    return;
  }
  // De wereld van de host is één wereld: een opdracht die begint, stopt ook de eigen baan van een gast,
  // met een melding (#492). Zo lopen er nooit twee dingen door elkaar in dezelfde wereld.
  if (isMissionActive()) { endShift('quit', 'er kwam een missie tussen', c); return; }
  if (host && w.pendingRespawn) return;
  try {
    if (!checkVehicle(dt, c)) return;
    if (c.timeLeft != null) {
      if (!(c.timeBudget >= c.timeLeft)) c.timeBudget = c.timeLeft; // the longest timer of this round: the measure for the tempo bonus
      c.timeLeft -= klokDt(dt, klokFactorVan(w, c.owner)); // Meer tijd: de klok van de speler zelf loopt trager
      if (c.timeLeft <= 0) {
        c.timeLeft = 0;
        endShift('fail', c.job.timeout ? c.job.timeout(c) : 'tijd op', c);
        return;
      }
    }
    if (c.aaaKaart && !isCinematicActive()) toonRegelkaart(w, c.aaaKaart, dt); // na het intro, nooit eroverheen
    // G42 (#1460): de dienstklok loopt niet tijdens een scène; is de tijd op, dan eindigt de dienst na de lopende klus (verdiend blijft verdiend)
    if (c.shiftLen && !isCinematicActive()) c.shiftTime += dt;
    if (shiftState(c.shiftTime, c.shiftLen, c.betweenRounds).end) { endShift('done', `de dienst zit erop: ${c.round} ${c.round === 1 ? 'klus' : 'klussen'} gedaan`, c); return; }
    if (c.betweenRounds) {
      if (w.time >= c.nextRoundAt) { c.betweenRounds = false; c.job.round(c); }
    } else {
      c.job.update(dt, c);
    }
    if (c.ended) return;
    updateCarry(c);
  } catch (e) { crash(e, c); return; }
}

// Pedestrians step out in front of you: a traffic accident never ends a
// shift. The boss smooths it over with the police, but the streak and the
// flawless bonus are gone and each accident costs a bit more. Stars earned
// any other way (shooting, stealing) still send you home.
const ACCIDENT_FINE = SIDEJOB_ACCIDENT_FINE;
const ACCIDENT_LINES = [
  'KIEKDOAR: Stadjer aan het werk rijdt voetganger van de sokken, voetganger bestelt daarna gewoon een patatje',
  'KIEKDOAR: "Hij kwam uit het niets," zegt voetganger die midden op straat naar zijn telefoon stond te staren',
  'KIEKDOAR: Stadjer ontdekt dat de rijbaan geen stoep is, getuigen spreken van een leerzaam moment',
];
function forgiveAccident(c, w) {
  if (w.time - (w.lastPedHitAt ?? -Infinity) > 3 || w.wanted > 2) return false;
  c.accidents = (c.accidents || 0) + 1;
  const reeksVoor = c.streak;
  c.streak = reeksNaTegenslag(c.streak, 'aanrijding'); // a pedestrian stepped in front of you: half the streak is left
  c.flawless = false;
  const fine = Math.min(ACCIDENT_FINE * c.accidents, Math.max(0, w.money));
  noteMoney('Boetes');
  w.money -= fine;
  w.wanted = 0;
  w.addMessage(`Aanrijding! De baas sust het met de politie${reeksVoor > 0 ? `, maar ${aanrijdingReeksTekst(reeksVoor, c.streak)}` : ''}${fine ? ` en het kost je €${fine}` : ''}.`, 4);
  if (w.phoneNotifications) w.phoneNotifications.push({ text: ACCIDENT_LINES[(c.accidents - 1) % ACCIDENT_LINES.length], duration: 4, direct: true }); // G41: de baas reageert meteen
  return true;
}

function checkVehicle(dt, c) {
  const v = c.vehicle;
  const need = c.job.needsVehicle ? c.job.needsVehicle(c) : !!v;
  if (!need || !v) { c.awayFor = 0; return true; }
  const p = hoofdspeler(c.world);
  const inV = p.inVehicle || p.inVeh || null; // elke gast is een figuur en zit in inVeh (#502); de speler van dit apparaat in inVehicle
  if (!world.vehicles.includes(v) || v.sunk) { endShift('fail', `${c.vehicleWord} is foetsie`, c); return false; }
  if (v.wrecked || v.disabled) { endShift('fail', `${c.vehicleWord} is afgeschreven`, c); return false; }
  if (inV === v) { c.awayFor = 0; c.boarded = true; return true; }
  if (c.opVerzoek && !c.boarded) return true; // een gast startte de baan: de host loopt eerst naar het voertuig (#452)
  if (c.boarded) c.awayFor += dt;
  const d = dist(p.x, p.y, v.x, v.y);
  if (d > ABANDON_DIST || c.awayFor > ABANDON_TIME) {
    endShift('fail', `je liet ${c.vehicleWord} gewoon staan`, c);
    return false;
  }
  if ((d > 45 || inV) && world.time - hintAt > 6) {
    hintAt = world.time;
    c.world.addMessage(`Terug naar ${c.vehicleWord}!`, 2.5);
  }
  return true;
}

// --- carrying (fietsen, dozen) -------------------------------------------------

function startCarry(c, mesh, info = {}) {
  stopCarry(c);
  const sc = getScene();
  if (sc && mesh) sc.add(mesh);
  c.carrying = { mesh, ...info };
  hoofdspeler(c.world).carrying = info.slow ?? 0.72;
  updateCarry(c);
}

function stopCarry(c) {
  const k = c.carrying;
  if (!k) return null;
  if (k.mesh && k.mesh.parent) k.mesh.parent.remove(k.mesh);
  c.carrying = null;
  const p = c.world && hoofdspeler(c.world);
  if (p) p.carrying = 0;
  return k;
}

function updateCarry(c) {
  const k = c.carrying;
  if (!k || !k.mesh) return;
  const p = hoofdspeler(c.world);
  if (p.inVehicle || p.water) { c.job.onCarryLost ? c.job.onCarryLost(c) : stopCarry(c); return; }
  const a = p.angle;
  const fwd = k.forward ?? 0.45;
  k.mesh.position.set(p.x + Math.cos(a) * fwd, (k.height ?? 0.55) + (p.z || 0), p.y + Math.sin(a) * fwd);
  k.mesh.rotation.set(0, -a + (k.yaw ?? 0), 0);
}

// --- interaction ----------------------------------------------------------------

// Runs before the shop/horeca/player E handlers.
export function trySideJobInteract(w) {
  const input = w.input;
  if (!input || isShopOpen() || isCinematicActive() || w.pigeonMode) return false;
  if (!(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const consume = () => { input.consume('e'); input.consume('f'); return true; };
  if (ctx) {
    let used = false;
    try { used = ctx.job.interact ? ctx.job.interact(ctx) : false; } catch (e) { crash(e); return consume(); }
    if (used) return consume();
    if (ctx && ctx.carrying && !hoofdspeler(w).inVehicle) {
      w.addMessage(ctx.carrying.hint || 'Handen vol: eerst neerzetten', 2.2);
      return consume();
    }
    return false;
  }
  const s = nearestSpot(w);
  if (!s) return false;
  // Een bijbaanplek zonder prompt (tijdens een missie, sideJobPrompt) pakt ook de toets niet, en een bijbaan die nu niet kan starten
  // pakt het instappen niet af van een voertuig binnen bereik. Anders faalde instappen met E of Y naast een auto bij een bijbaanplek
  // (de Grote Markt in M01) met "Niet nu: maak eerst je missie af" (kwaliteitsronde 0.70, S11: 10 van 15 keer).
  const why = bijbaanPromptToegestaan(w.mission) ? blockReason(w) || gateReason(s.job) : null;
  const keus = bijbaanPaktE({ toegestaan: bijbaanPromptToegestaan(w.mission), why, voertuig: !!why && voertuigBinnenBereik(w) });
  if (keus === 'laat') return false;
  if (keus === 'weiger') { w.addMessage(why, 2.5); return consume(); }
  startJob(s.job);
  return consume();
}

// Wat E bij een bijbaanplek doet (puur, scripts/instap_bijbaan_test.mjs): 'laat' (de toets gaat door naar instappen en de rest),
// 'weiger' (de reden in beeld, toets op) of 'start'. toegestaan: is er een bijbaanprompt (missiestart.js); why: waarom de baan nu
// niet kan; voertuig: staat er een voertuig binnen de instapzone.
export function bijbaanPaktE({ toegestaan = true, why = null, voertuig = false } = {}) {
  if (!toegestaan) return 'laat';
  if (why) return voertuig ? 'laat' : 'weiger';
  return 'start';
}

// Staat er een voertuig binnen de instapzone van de speler (dezelfde regel als player.js interact)?
function voertuigBinnenBereik(w) {
  const p = hoofdspeler(w);
  if (!p || p.inVehicle || !w.vehicles) return false;
  return !!findEnterableVehicle(p.x, p.y, p.sameLevel ? p.sameLevel(w.vehicles) : w.vehicles);
}

// Waarom je de dienst van deze bus nu niet kunt overnemen (tekst), of null als het kan (#396).
export function busShiftBlock(w) { return blockReason(w) || lineGate(); }
function lineGate() { const j = BY_ID.get('lijn'); return j ? gateReason(j) : null; }

// De dienst van een lijnbus overnemen: de bijbaan Streekbus op de lijn, richting en volgende halte van deze bus.
export function startBusShift(w, vehicle, line, dir) {
  world = w;
  const why = blockReason(w) || lineGate();
  if (why) { w.addMessage(why, 2.5); return false; }
  return startJob(BY_ID.get('lijn'), { vehicle, line, dir });
}

// Een busdienst starten bij een halte (bushalte.js, ovmissie.js halteOpties): de bus staat bij de halte klaar en de
// rit begint daar in de gekozen richting. Dezelfde bijbaan als de dienst overnemen, dus loon, tevredenheid en regels
// zijn hetzelfde.
export function startBusDienstBijHalte(w, optie) {
  world = w;
  const why = blockReason(w) || lineGate();
  if (why) { w.addMessage(why, 2.5); return false; }
  return startJob(BY_ID.get('lijn'), { halte: { line: optie.line, dir: optie.dir, index: optie.index, eerst: optie.eerst } });
}

export function sideJobPrompt(w) {
  if (ctx) {
    let pr = null;
    try { pr = ctx.job.prompt ? ctx.job.prompt(ctx) : null; } catch (e) { pr = null; }
    const k = ctx.carrying;
    if (!pr && k && !hoofdspeler(w).inVehicle) {
      const p = hoofdspeler(w);
      pr = { id: 'sj-carry', x: p.x, y: p.y, h: 2.3, key: 'E', label: 'Handen vol', sub: k.hint || 'Eerst neerzetten', dim: true };
    }
    return pr;
  }
  // missiestart.js: tijdens een actieve missie geen bijbaanprompt in de wereld (het bord stond midden op de stuntplek van M01)
  if (!bijbaanPromptToegestaan(w.mission)) return null;
  const s = nearestSpot(w);
  if (!s) {
    const sv = spotFromVehicle(w);
    return sv ? { id: 'sj-' + sv.job.id, x: sv.x, y: sv.y, h: 2.75, key: 'E', label: `${sv.job.kicker || 'Bijbaantje'}: ${sv.job.name}`, sub: 'Stap eerst uit en druk dan {E} bij het bord', ring: true, dim: true } : null;
  }
  const why = blockReason(w) || gateReason(s.job);
  if (why && voertuigBinnenBereik(w)) return null; // dan wint het instappen (trySideJobInteract)
  const lvl = jobLevel(s.job.id);
  const best = rec(s.job.id).bestStreak;
  const sub = why || `${s.job.blurb} · niveau ${lvl}${best ? ` · record ${best}` : ''}`;
  return { id: 'sj-' + s.job.id, x: s.x, y: s.y, h: 2.75, key: 'E', label: `${s.job.kicker || 'Bijbaantje'}: ${s.job.name}`, sub, ring: true, dim: !!why };
}

export function sideJobSecondary(w) {
  const out = [];
  if (w.pigeonMode) return out;
  if (ctx) {
    if (ctx.job.secondary) { try { out.push(...ctx.job.secondary(ctx)); } catch (e) { /* ignore */ } }
    return out;
  }
  if (hoofdspeler(w).inVehicle) return out;
  if (!bijbaanPromptToegestaan(w.mission)) return out; // missiestart.js: geen bijbaanbord tijdens een missie (de naam met het icoon)
  const { x, y } = hoofdspeler(w);
  for (const s of spots) {
    if (Math.abs(s.x - x) > 20 || Math.abs(s.y - y) > 20) continue;
    out.push({ id: 'sj2-' + s.job.id, x: s.x, y: s.y, h: 2.2, label: s.job.name, sub: `${s.job.kicker || 'Bijbaantje'} · loop erheen en druk {E}`, kind: 'place' });
  }
  return out;
}


// --- published state ------------------------------------------------------------

function publish() {
  vulStand(pub, ctx);
  // een gast ziet zijn eigen baan (#492): de stand gaat naar coopbijbaan.js, niet naar de HUD van de host
  const gasten = world.coopSideJobs || (world.coopSideJobs = {});
  for (const c of contexts.lijst()) {
    if (!c.owner) continue;
    if (!c.pub) { c.pub = { active: false, id: null, label: '', color: JOB_TARGET_COLOR, marker: null, dots: [], progress: '', timeLeft: null, goal: null, bus: null }; c.world.sideJob = c.pub; }
    vulStand(c.pub, c);
    gasten[c.owner] = c.pub;
  }
  for (const k of Object.keys(gasten)) if (!contextVan(+k)) delete gasten[k];
}

function vulStand(p, c) {
  p.active = !!c;
  if (!c) {
    p.id = null; p.label = ''; p.marker = null; p.dots = []; p.progress = ''; p.timeLeft = null; p.goal = null; p.regels = null; p.bus = null; p.help = false; p.shiftLeft = null;
    return;
  }
  let v = {};
  try { v = c.job.view(c) || {}; } catch (e) { v = {}; }
  p.id = c.job.id;
  p.label = c.job.name;
  p.color = c.job.color;
  // #631/#667: sfeer en familie mee met de publicatie, zodat de HUD-kaart en het doel dezelfde bron lezen.
  const pr = sidejobProfiel(c.job.id);
  p.sfeer = pr.sfeer;
  p.sfeerVak = pr.vak;
  p.familie = pr.familie;
  p.familieNaam = pr.familieNaam;
  p.marker = v.marker && Number.isFinite(v.marker.x) ? v.marker : null;
  p.dots = v.dots || [];
  p.progress = v.progress || '';
  p.timeLeft = c.timeLeft;
  p.goal = v.goal || null;
  p.regels = v.regels || null; // #989: regelwidgets van de klus (jobregels.js)
  p.bus = v.bus || null;
  p.help = !!v.help;
  // G42: hoe lang de dienst nog duurt, achter de voortgang ("dienst nog 3:20", daarna "laatste klus")
  const st = shiftState(c.shiftTime, c.shiftLen, false);
  p.shiftLeft = st.left;
  const staart = shiftTail(st);
  if (staart) p.progress = p.progress ? `${p.progress} · ${staart}` : staart;
  if (c.betweenRounds) {
    p.marker = null;
    p.dots = [];
    p.progress = `Bijbaan ${c.round} klaar · reeks ${c.streak}${staart ? ` · ${staart}` : ''}`;
    p.goal = { label: 'Even wachten', desc: 'De volgende bijbaan komt eraan' };
    return;
  }
  // on foot, away from both the job vehicle and the objective: point at the ride first
  const veh = c.vehicle, pl = hoofdspeler(c.world);
  const inV = pl.inVehicle || pl.inVeh || null;
  if (c.job.boardFirst && veh && inV !== veh && world.vehicles.includes(veh) && !veh.wrecked) {
    const far = !p.marker || dist(pl.x, pl.y, p.marker.x, p.marker.y) > 25;
    if (far && dist(pl.x, pl.y, veh.x, veh.y) > 2) {
      p.marker = { x: veh.x, y: veh.y };
      const next = p.goal ? p.goal.label : '';
      p.goal = { label: c.job.boardText || `Stap in ${c.vehicleWord}`, desc: next ? `Daarna: ${next[0].toLowerCase()}${next.slice(1)}` : '' };
    }
  }
}

// --- 3D: start badges and the objective beacon ------------------------------------

const padGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.04, 6);
// De kleur van een baan voor canvas en 3D: job.color is een CSS-accent (color-mix met var), dat een canvas en THREE.Color niet lezen.
// Daardoor was het startvlak een witte zeshoek op straat (hertest 24-11, Vismarkt). Een gewone hex of rgb blijft zoals hij is.
export function vasteKleur(job) {
  const c = job && job.color;
  if (typeof c === 'string' && /^(#[0-9a-f]{3,8}|rgba?\()/i.test(c.trim())) return c;
  return accentVast(job && job.id) || '#3fc97a';
}
const badgeMats = new Map();

function badgeTexture(job) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  hexPath(g, S / 2 - 6);
  const kleur = vasteKleur(job);
  g.fillStyle = kleur; g.fill();
  g.lineWidth = 7; g.strokeStyle = '#f2ede0'; g.stroke();
  drawJobGlyph(g, job.glyph, 34, kleur);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildBadge3D(job, x, y) {
  let m = badgeMats.get(job.id);
  if (!m) {
    m = {
      sprite: new THREE.SpriteMaterial({ map: badgeTexture(job), transparent: true, depthWrite: false, fog: true }),
      pad: new THREE.MeshLambertMaterial({ color: new THREE.Color(vasteKleur(job)), transparent: true, opacity: 0.85 }),
    };
    badgeMats.set(job.id, m);
  }
  const group = new THREE.Group();
  group.position.set(x, 0, y);
  const pad = new THREE.Mesh(padGeo, m.pad);
  pad.position.y = 0.03;
  group.add(pad);
  const badge = new THREE.Sprite(m.sprite);
  badge.scale.set(0.56, 0.56, 1);
  badge.position.y = 2.3;
  group.add(badge);
  group.userData.badge = badge;
  group.userData.phase = Math.random() * Math.PI * 2;
  return group;
}

// Tijdens een cutscene (world.cinematicHideNav) geen bijbaanbadge en -pad in beeld (scene3d.js addNavBadgeHider).
let badgesHidden = false;
addNavBadgeHider((hide) => {
  badgesHidden = hide;
  if (hide) for (const s of spots) if (s.mesh) s.mesh.visible = false;
});

function animateBadges(w) {
  const t = performance.now() / 650;
  const p = hoofdspeler(w);
  for (const s of spots) {
    if (!s.mesh) continue;
    const near = Math.abs(s.x - p.x) < 120 && Math.abs(s.y - p.y) < 120;
    s.mesh.visible = near && !(ctx && ctx.job === s.job) && !badgesHidden;
    if (near) s.mesh.userData.badge.position.y = 2.3 + Math.sin(t + s.mesh.userData.phase) * 0.06;
  }
}

let beacon = null;
const dotMeshes = [];
const beaconMats = {
  beam: new THREE.MeshBasicMaterial({ color: JOB_TARGET_COLOR, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }),
  ring: new THREE.MeshBasicMaterial({ color: JOB_TARGET_COLOR, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }),
  ground: new THREE.MeshBasicMaterial({ color: JOB_TARGET_COLOR, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  dot: new THREE.MeshBasicMaterial({ color: JOB_TARGET_COLOR, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
};
const dotGeo = new THREE.SphereGeometry(0.32, 10, 8);

function buildBeacon(scene) {
  beacon = buildWorldMarker3D('job');
  beacon.visible = false;
  scene.add(beacon);
}

function updateBeacon(w) {
  if (!beacon) return;
  const navVisible = document.body.classList.contains('game-started') && !w.pigeonMode && !w.cinematicHideNav;
  const m = pub.active ? pub.marker : null;
  beacon.visible = !!m && navVisible;
  if (m) {
    beacon.position.set(m.x, markerBaseY(w.map, m.x, m.y), m.y);
    const t = w.time;
    updateWorldMarker3D(beacon, t);
  }
  const dots = pub.active ? pub.dots : [];
  const scene = beacon.parent;
  while (dotMeshes.length < Math.min(dots.length, 24) && scene) {
    const d = new THREE.Mesh(dotGeo, beaconMats.dot);
    scene.add(d);
    dotMeshes.push(d);
  }
  for (let i = 0; i < dotMeshes.length; i++) {
    const d = dotMeshes[i], p = dots[i];
    d.visible = !!p && navVisible;
    if (p) d.position.set(p.x, markerBaseY(w.map, p.x, p.y) + (p.h ?? 2.2) + Math.sin(w.time * 3 + i) * 0.12, p.y);
  }
}

// --- map icons ------------------------------------------------------------------

function hexPath(g, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath();
}

// Cream pictogram per job in a unit box (-1..1).
export function drawJobGlyph(g, glyph, r, bg) {
  g.save();
  g.scale(r, r);
  if (phosphorInBox(g, PH_JOB[glyph], 1.9)) { g.restore(); return; } // Phosphor (mapglyphs.js), één iconenstijl op de kaart; de eigen tekening hieronder is de terugval
  g.fillStyle = '#f2ede0';
  g.strokeStyle = '#f2ede0';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 0.14;
  g.beginPath();
  switch (glyph) {
    case 'bezorger':
      g.rect(-0.62, -0.34, 1.24, 0.9);
      g.fill();
      g.fillStyle = bg;
      g.fillRect(-0.62, -0.08, 1.24, 0.12);
      g.beginPath(); g.moveTo(-0.3, -0.34); g.quadraticCurveTo(0, -0.8, 0.3, -0.34); g.stroke();
      break;
    case 'taxi':
      g.moveTo(-0.84, 0.36); g.lineTo(-0.84, 0.04); g.lineTo(-0.5, -0.04); g.lineTo(-0.3, -0.36); g.lineTo(0.3, -0.36);
      g.lineTo(0.52, -0.04); g.lineTo(0.84, 0.04); g.lineTo(0.84, 0.36); g.closePath();
      g.fill();
      g.fillRect(-0.2, -0.62, 0.4, 0.2);
      g.fillStyle = bg;
      for (const wx of [-0.46, 0.46]) { g.beginPath(); g.arc(wx, 0.38, 0.17, 0, Math.PI * 2); g.fill(); }
      break;
    case 'bus':
      g.roundRect(-0.6, -0.72, 1.2, 1.26, 0.18);
      g.fill();
      g.fillStyle = bg;
      g.fillRect(-0.46, -0.52, 0.92, 0.46);
      g.beginPath(); g.arc(-0.3, 0.26, 0.1, 0, Math.PI * 2); g.arc(0.3, 0.26, 0.1, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f2ede0';
      g.fillRect(-0.5, 0.54, 0.24, 0.2); g.fillRect(0.26, 0.54, 0.24, 0.2);
      break;
    case 'rondvaart':
      g.moveTo(-0.86, -0.06); g.lineTo(0.86, -0.06); g.lineTo(0.6, 0.3); g.lineTo(-0.66, 0.3); g.closePath();
      g.fill();
      g.fillRect(-0.4, -0.42, 0.7, 0.3);
      g.lineWidth = 0.1;
      g.beginPath();
      g.moveTo(-0.86, 0.56); g.quadraticCurveTo(-0.64, 0.42, -0.43, 0.56); g.quadraticCurveTo(-0.21, 0.7, 0, 0.56);
      g.quadraticCurveTo(0.21, 0.42, 0.43, 0.56); g.quadraticCurveTo(0.64, 0.7, 0.86, 0.56);
      g.stroke();
      break;
    case 'fietsdepot':
      g.lineWidth = 0.12;
      g.arc(-0.46, 0.3, 0.3, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0.46, 0.3, 0.3, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-0.46, 0.3); g.lineTo(-0.1, -0.2); g.lineTo(0.28, -0.2); g.lineTo(0.46, 0.3);
      g.moveTo(-0.46, 0.3); g.lineTo(0.04, 0.3); g.lineTo(0.28, -0.2); g.stroke();
      g.beginPath(); g.moveTo(0.1, -0.78); g.lineTo(0.62, -0.78); g.lineTo(0.62, -0.42); g.lineTo(0.1, -0.42); g.lineTo(-0.04, -0.6); g.closePath(); g.fill();
      break;
    case 'vracht':
      g.rect(-0.9, -0.4, 1.1, 0.8);
      g.rect(0.28, -0.1, 0.62, 0.5);
      g.fill();
      g.beginPath(); g.arc(-0.5, 0.5, 0.17, 0, Math.PI * 2); g.arc(0.55, 0.5, 0.17, 0, Math.PI * 2); g.fill();
      break;
    case 'verhuizing':
      g.moveTo(-0.66, -0.3); g.lineTo(0.66, -0.3); g.lineTo(0.66, 0.66); g.lineTo(-0.66, 0.66); g.closePath();
      g.fill();
      g.beginPath(); g.moveTo(-0.66, -0.3); g.lineTo(-0.9, -0.62); g.lineTo(-0.3, -0.62); g.lineTo(-0.1, -0.3);
      g.moveTo(0.66, -0.3); g.lineTo(0.9, -0.62); g.lineTo(0.3, -0.62); g.lineTo(0.1, -0.3); g.fill();
      g.fillStyle = bg;
      g.fillRect(-0.08, -0.3, 0.16, 0.96);
      break;
    case 'boa':
      g.roundRect(-0.5, -0.66, 1.0, 1.32, 0.12);
      g.fill();
      g.fillStyle = bg;
      for (const y of [-0.34, -0.06, 0.22]) g.fillRect(-0.3, y, 0.6, 0.1);
      break;
    case 'rechtbank':
      g.moveTo(-0.8, -0.2); g.lineTo(0, -0.7); g.lineTo(0.8, -0.2); g.closePath();
      g.fill();
      for (const x of [-0.55, -0.18, 0.18, 0.55]) g.fillRect(x - 0.07, -0.12, 0.14, 0.6);
      g.fillRect(-0.8, 0.54, 1.6, 0.14);
      break;
    case 'cabaret':
      g.arc(0, -0.08, 0.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = bg;
      g.beginPath(); g.arc(-0.22, -0.2, 0.09, 0, Math.PI * 2); g.arc(0.22, -0.2, 0.09, 0, Math.PI * 2); g.fill();
      g.lineWidth = 0.1; g.strokeStyle = bg;
      g.beginPath(); g.arc(0, 0.04, 0.3, 0.2, Math.PI - 0.2); g.stroke();
      break;
    case 'museumbus':
      g.roundRect(-0.7, -0.5, 1.4, 1.0, 0.3);
      g.fill();
      g.fillStyle = bg;
      for (const x of [-0.46, -0.1, 0.26]) g.fillRect(x, -0.3, 0.26, 0.3);
      g.beginPath(); g.arc(-0.4, 0.5, 0.17, 0, Math.PI * 2); g.arc(0.4, 0.5, 0.17, 0, Math.PI * 2); g.fill();
      break;
    case 'suikerbieten':
      g.moveTo(0, 0.7); g.quadraticCurveTo(-0.8, 0.2, -0.4, -0.3); g.quadraticCurveTo(0, -0.6, 0.4, -0.3); g.quadraticCurveTo(0.8, 0.2, 0, 0.7);
      g.fill();
      g.beginPath(); g.moveTo(-0.15, -0.4); g.lineTo(-0.3, -0.85); g.moveTo(0.05, -0.42); g.lineTo(0.1, -0.9); g.moveTo(0.25, -0.38); g.lineTo(0.5, -0.8); g.stroke();
      break;
    case 'herstelploeg':
      g.moveTo(-0.7, -0.1); g.lineTo(0, -0.7); g.lineTo(0.7, -0.1); g.lineTo(0.5, -0.1); g.lineTo(0.5, 0.6); g.lineTo(-0.5, 0.6); g.lineTo(-0.5, -0.1); g.closePath();
      g.fill();
      g.fillStyle = bg;
      g.fillRect(-0.12, 0.1, 0.24, 0.5);
      break;
    case 'oogtv':
      g.roundRect(-0.8, -0.35, 1.1, 0.8, 0.1);
      g.fill();
      g.beginPath(); g.moveTo(0.4, -0.05); g.lineTo(0.85, -0.35); g.lineTo(0.85, 0.45); g.lineTo(0.4, 0.15); g.closePath(); g.fill();
      g.fillStyle = bg;
      g.beginPath(); g.arc(-0.25, 0.05, 0.2, 0, Math.PI * 2); g.fill();
      break;
    case 'schouwburg':
      g.arc(0, 0, 0.62, 0, Math.PI);
      g.fill();
      g.fillRect(-0.62, 0.0, 1.24, 0.12);
      break;
    case 'bernardrit':
      g.roundRect(-0.5, -0.1, 1.0, 0.55, 0.1);
      g.fill();
      g.beginPath(); g.arc(-0.3, 0.55, 0.15, 0, Math.PI * 2); g.arc(0.3, 0.55, 0.15, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(0, -0.1); g.lineTo(0, -0.7); g.stroke();
      break;
    case 'vandermeden':
      g.arc(0, 0, 0.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = bg;
      g.fillRect(-0.4, -0.08, 0.8, 0.16);
      break;
    case 'telefoonrave':
      g.rect(-0.7, -0.2, 0.5, 0.4);
      g.fill();
      g.beginPath(); g.moveTo(-0.2, -0.2); g.lineTo(0.2, -0.55); g.lineTo(0.2, 0.55); g.lineTo(-0.2, 0.2); g.closePath(); g.fill();
      g.beginPath(); g.arc(0.2, 0, 0.38, -0.9, 0.9); g.stroke();
      g.beginPath(); g.arc(0.2, 0, 0.65, -0.9, 0.9); g.stroke();
      break;
    case 'loket':   // a stamp: handle, neck, base
      g.roundRect(-0.28, -0.74, 0.56, 0.4, 0.14);
      g.fill();
      g.fillRect(-0.12, -0.36, 0.24, 0.36);
      g.fillRect(-0.7, 0.0, 1.4, 0.3);
      g.fillRect(-0.7, 0.44, 1.4, 0.12);
      break;
    case 'studiestaat':   // two coins
      g.arc(-0.22, 0.12, 0.42, 0, Math.PI * 2);
      g.fill();
      g.beginPath(); g.arc(0.3, -0.24, 0.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = bg;
      g.fillRect(0.2, -0.4, 0.2, 0.32);
      break;
    case 'vigilantia':   // a glass raised
      g.moveTo(-0.5, -0.64); g.lineTo(0.5, -0.64); g.lineTo(0.16, 0.14); g.lineTo(-0.16, 0.14); g.closePath();
      g.fill();
      g.fillRect(-0.06, 0.12, 0.12, 0.46);
      g.fillRect(-0.4, 0.56, 0.8, 0.12);
      break;
    case 'promotie':   // a mortarboard with its tassel
      g.moveTo(0, -0.62); g.lineTo(0.9, -0.16); g.lineTo(0, 0.3); g.lineTo(-0.9, -0.16); g.closePath();
      g.fill();
      g.beginPath(); g.moveTo(-0.5, 0.06); g.lineTo(-0.5, 0.5); g.quadraticCurveTo(0, 0.82, 0.5, 0.5); g.lineTo(0.5, 0.06); g.lineTo(0, 0.3); g.closePath(); g.fill();
      g.lineWidth = 0.1;
      g.beginPath(); g.moveTo(0.8, -0.12); g.lineTo(0.8, 0.4); g.stroke();
      break;
    case 'kamerkoning':   // a crown
      g.moveTo(-0.72, 0.5); g.lineTo(-0.72, -0.34); g.lineTo(-0.36, 0.04); g.lineTo(0, -0.5); g.lineTo(0.36, 0.04); g.lineTo(0.72, -0.34); g.lineTo(0.72, 0.5);
      g.closePath();
      g.fill();
      break;
    case 'wolkenhal':   // a cloud
      g.arc(-0.34, 0.12, 0.36, 0, Math.PI * 2);
      g.fill();
      g.beginPath(); g.arc(0.02, -0.18, 0.44, 0, Math.PI * 2); g.arc(0.4, 0.14, 0.34, 0, Math.PI * 2); g.fill();
      g.fillRect(-0.34, 0.12, 0.74, 0.36);
      break;
    case 'helix':   // a spiral
      g.lineWidth = 0.16;
      for (let a = 0.2; a < 9; a += 0.2) { const r = 0.07 * a; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.stroke();
      break;
    case 'niemeyer':   // a robot head
      g.roundRect(-0.56, -0.4, 1.12, 0.92, 0.16);
      g.fill();
      g.fillRect(-0.05, -0.72, 0.1, 0.32);
      g.fillStyle = bg;
      g.beginPath(); g.arc(-0.22, -0.06, 0.12, 0, Math.PI * 2); g.arc(0.22, -0.06, 0.12, 0, Math.PI * 2); g.fill();
      g.fillRect(-0.28, 0.2, 0.56, 0.1);
      break;
    case 'energielabel':   // a house with a label bar
      g.moveTo(-0.8, -0.04); g.lineTo(0, -0.74); g.lineTo(0.8, -0.04); g.closePath();
      g.fill();
      g.fillRect(-0.58, -0.04, 1.16, 0.7);
      g.fillStyle = bg;
      for (const [i, w] of [[0, 0.3], [1, 0.46], [2, 0.62], [3, 0.78]]) g.fillRect(-0.46, 0.04 + i * 0.15, w, 0.09);
      break;
    case 'tjalke':   // a traffic cone with a white band
      g.moveTo(0, -0.78); g.lineTo(0.5, 0.5); g.lineTo(-0.5, 0.5); g.closePath();
      g.fill();
      g.fillRect(-0.74, 0.5, 1.48, 0.2);
      g.fillStyle = bg;
      g.fillRect(-0.3, -0.1, 0.6, 0.16);
      break;
    case 'bernard':   // an umbrella
      g.moveTo(-0.84, 0.0); g.quadraticCurveTo(0, -1.0, 0.84, 0.0); g.quadraticCurveTo(0.42, -0.14, 0, 0.0); g.quadraticCurveTo(-0.42, -0.14, -0.84, 0.0);
      g.fill();
      g.lineWidth = 0.12;
      g.beginPath(); g.moveTo(0, 0.0); g.lineTo(0, 0.6); g.quadraticCurveTo(0, 0.82, 0.22, 0.82); g.stroke();
      break;
    case 'krant':   // a rolled-up newspaper with a band
      g.roundRect(-0.78, -0.3, 1.56, 0.6, 0.3);
      g.fill();
      g.fillStyle = bg;
      g.fillRect(-0.12, -0.3, 0.24, 0.6);
      g.fillStyle = '#f2ede0';
      g.fillRect(-0.62, -0.08, 0.34, 0.06); g.fillRect(0.28, 0.06, 0.34, 0.06);
      break;
    case 'snackbar':   // a paper cone of chips with three chips sticking out
      g.moveTo(-0.5, -0.1); g.lineTo(0.5, -0.1); g.lineTo(0.28, 0.78); g.lineTo(-0.28, 0.78); g.closePath();
      g.fill();
      g.lineWidth = 0.16;
      g.beginPath(); g.moveTo(-0.3, -0.14); g.lineTo(-0.42, -0.7); g.moveTo(0, -0.14); g.lineTo(0.02, -0.82); g.moveTo(0.3, -0.14); g.lineTo(0.44, -0.66); g.stroke();
      g.fillStyle = bg;
      g.fillRect(-0.3, 0.2, 0.6, 0.14);
      break;
    default:
      g.arc(0, 0, 0.5, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// 'sj-<id>' start badge, 'sj-target' current objective, 'sj-dot' secondary target.
export function drawSideJobMapIcon(ctx2, kind, s, opts = {}) {
  const t = opts.t ?? performance.now() / 1000;
  if (kind === 'sj-target') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    ctx2.beginPath();
    ctx2.arc(0, 0, (5.4 + pulse * 1.4) * s, 0, Math.PI * 2);
    ctx2.lineWidth = 3.4 * s; ctx2.strokeStyle = 'rgba(0,0,0,0.6)'; ctx2.stroke();
    ctx2.lineWidth = 2 * s; ctx2.strokeStyle = JOB_TARGET_COLOR; ctx2.stroke();
    ctx2.beginPath();
    ctx2.arc(0, 0, 2.6 * s, 0, Math.PI * 2);
    ctx2.fillStyle = JOB_TARGET_COLOR; ctx2.fill();
    ctx2.lineWidth = 0.8 * s; ctx2.strokeStyle = '#0c140e'; ctx2.stroke();
    return;
  }
  if (kind === 'sj-dot') {
    ctx2.beginPath();
    ctx2.arc(0, 0, 2.5 * s, 0, Math.PI * 2);
    ctx2.fillStyle = 'rgba(255, 154, 60, 0.75)'; ctx2.fill();
    ctx2.lineWidth = 0.8 * s; ctx2.strokeStyle = '#0c140e'; ctx2.stroke();
    return;
  }
  const job = BY_ID.get(kind.slice(3)) || SIDE_JOBS[0];
  hexPath(ctx2, 5 * s);
  ctx2.fillStyle = vasteKleur(job);
  ctx2.fill();
  ctx2.lineWidth = 1.2 * s;
  ctx2.strokeStyle = '#0c140e';
  ctx2.stroke();
  drawJobGlyph(ctx2, job.glyph, 3.3 * s, vasteKleur(job));
}

// --- save -------------------------------------------------------------------------

export function getSideJobSave() {
  const jobs = {};
  for (const [id, r] of Object.entries(progress)) if (BY_ID.has(id)) jobs[id] = { ...r };
  return { v: 1, jobs, seen: [...seen] };
}

export function applySideJobSave(w, d) {
  for (const c of contexts.lijst()) {
    c.ended = true;
    try { c.job.stop(c); } catch (e) { /* ignore */ }
    cleanup(c);
  }
  contexts.leeg();
  ctx = null;
  // #1605: het leenvoertuig van de vorige dienst (host en gasten) stond na laden nog in de wereld, zonder baan
  for (const v of [leftover, ...leftoverGast.values()]) if (v && w) removeVehicle(w, v);
  leftover = null;
  leftoverGast.clear();
  cooldowns.clear(); // de afkoeling hoort bij de vorige stand, niet bij de geladen save (#492)
  publish();
  progress = {};
  seen = new Set();
  if (!d || typeof d !== 'object' || d.v !== 1) return;
  const n = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  for (const [id, r] of Object.entries(d.jobs || {})) {
    if (!BY_ID.has(id) || !r || typeof r !== 'object') continue;
    progress[id] = { rounds: n(r.rounds), earned: n(r.earned), bestStreak: n(r.bestStreak), shifts: n(r.shifts), levelRondes: n(Number.isFinite(r.levelRondes) ? r.levelRondes : r.rounds) };
    if (id === 'taxi') progress[id].mijl = betaaldAantal({ rounds: progress[id].rounds, mijl: r.mijl }); // #1622: een oude save telt de behaalde mijlpalen als betaald
  }
  if (Array.isArray(d.seen)) for (const id of d.seen) if (BY_ID.has(id)) seen.add(id);
}

