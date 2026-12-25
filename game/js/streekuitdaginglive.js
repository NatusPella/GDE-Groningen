// #835: de Hogelandrit. Je start met een voertuig bij Warffum en rijdt via Usquert naar
// Uithuizen; de klok loopt en de volgende etappe staat als waypoint.
// G42 (kwaliteitsronde 0.70): de klok staat nu in beeld (de gedeelde strook, simhud.js), de rit opent met de startkaart,
// eindigt met een uitslagbanner (tijd, medaille, prijzengeld, volgende trede), Backspace stopt en na een kwartier stopt hij
// vanzelf. De regels voor strook en uitslag zijn puur (streekuitdaging.js).
// Samen spelen (#1568): een gast rijdt zijn eigen rit via de gastheer (zie onderaan, DIENST_API). Het
// prijzengeld gaat via loopbaanVerdien en wordt niet gedeeld met wie niet meerijdt (deel: false).
import { hoofdspeler } from './players.js';
import { ALLEEN_EIGEN_SPEL } from './coopgast.js';
import { setUserWaypoint, clearUserWaypoint } from './routing.js';
import { registreerGastReset } from './gastreset.js';
import { recordChallengeResult, getChallengeRecord } from './achievements.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { vakVanUitdaging } from './loopbaan.js';
import { STREEKUITDAGING, startpunt, startBij, doelBij, checkpoints, medailleVoor, hogelandHudModel, hogelandResult, isOverTime, clock, TIME_LIMIT_S } from './streekuitdaging.js';
import { showBanner } from './cinematics.js';
import { spookOpslag, spookStart, spookStap, spookKlaar } from './spookrit.js'; // #1686: het spook van je beste Hogelandrit
import { showGhostCar } from './ghostmesh.js';
import { simHudTik } from './simhud.js';
import { stopPressed } from './minigamekit.js';
import { toonStartkaart } from './startkaart.js';
import { HOGELAND_PRIZE } from './economy.js';
import { tuneCheck } from './tuningpurpose.js'; // G38: de Hogelandrit vraagt een getunede auto
import { DIENST_API } from './activitykit.js';
import { verplaatsStil } from './cheats.js'; // herkansing: de auto terug naar Warffum
import { ritHerkansing, herkansWacht, herstartStap, herstartNieuw } from './herkansing.js';
import { lichaamVan } from './coopbestuur.js'; // Samen spelen (#1568): de rit van een gast in zijn eigen auto

let run = null;

export const getStreekuitdagingSpotsForRender = () => [{ ...STREEKUITDAGING.start, kind: 'streekuitdaging', naam: STREEKUITDAGING.naam }];

export function tryStreekuitdaging(world) {
  if (!world || run) return false;
  const inp = world.input;
  if (!inp || !inp.wasPressed || !inp.wasPressed('e')) return false;
  const p = hoofdspeler(world);
  if (!p || !p.inVehicle || !startBij(p.x, p.y)) return false;
  // De gastwaarschuwing pas bij een echte E-druk op de startplek, niet elke frame.
  if (world.coopRole === 'client') { inp.consume?.('e'); world.addMessage?.(ALLEEN_EIGEN_SPEL, 3); return false; }
  const tune = tuneCheck('hogelandrit', p.inVehicle);
  if (!tune.ok) { inp.consume?.('e'); world.addMessage(tune.text, 5, { kind: 'tip' }); return false; }
  inp.consume?.('e');
  beginRit(world);
  return true;
}

function beginRit(world) {
  run = { t: 0, index: 0, spook: spookStart(spookOpslag(), 'hogelandrit') };
  setUserWaypoint(checkpoints()[0].x, checkpoints()[0].y, checkpoints()[0].naam);
  const rec = getChallengeRecord(STREEKUITDAGING.id);
  toonStartkaart(world, 'hogelandrit', { record: rec && rec.best != null ? clock(rec.best) : null });
}

// Herkansing met één toets (Enter op de uitslagkaart): staat de auto niet bij de start, dan gaat hij terug naar Warffum en begint de rit zodra
// de plek er is (hoogstens HERKANS_WACHT_MAX seconden). Lokaal: alleen voor wie zelf reed; een gast start met E bij de start (via de gastheer).
let herstartWacht = null;
let herstartHold = herstartNieuw();   // #1629: Delete vasthouden tijdens de rit zet je terug naar de start (zelfde regels als de ringrace)
function herstart(world) {
  const p = hoofdspeler(world), v = p && p.inVehicle;
  const tune = v ? tuneCheck('hogelandrit', v) : { ok: true, text: '' };
  const b = ritHerkansing({ lopend: !!run || !!herstartWacht, gast: world.coopRole === 'client', inVoertuig: !!v, bijStart: !!p && startBij(p.x, p.y), tuneOk: tune.ok, tuneTekst: tune.text });
  if (!b.ok) { if (b.tekst) world.addMessage(b.tekst, 4, { kind: 'tip' }); return; }
  if (b.actie === 'start') { beginRit(world); return; }
  const s = startpunt();
  if (verplaatsStil(world, s.x, s.y)) herstartWacht = { t: 0 };
}


function stopRit(world, tekst) {
  run = null;
  showGhostCar(null);
  simHudTik(0, null);
  clearUserWaypoint();
  world.addMessage(tekst, 3);
}

export function updateStreekuitdaging(world, dt) {
  if (herstartWacht && world) {
    const q = hoofdspeler(world);
    const w = herkansWacht(herstartWacht, dt, { opStart: !!q && !!q.inVehicle && startBij(q.x, q.y) });
    herstartWacht.t = w.t;
    if (w.stand === 'start') { herstartWacht = null; beginRit(world); }
    else if (w.stand === 'verlopen') { herstartWacht = null; world.addMessage('De nieuwe poging kon niet starten: rij naar de start en druk {E}.', 4, { kind: 'tip' }); }
    return;
  }
  if (!run || !world) return;
  const p = hoofdspeler(world);
  if (world.input && stopPressed(world.input)) { stopRit(world, 'Hogelandrit gestopt'); return; }
  const hh = herstartStap(herstartHold, { ingedrukt: !!(world.input && world.input.isDown && world.input.isDown('delete')), dt, lopend: true, gast: world.coopRole === 'client' }); herstartHold = hh.s;
  if (hh.actie) { run = null; showGhostCar(null); simHudTik(0, null); clearUserWaypoint(); herstart(world); return; }   // dezelfde rit opnieuw: geen record, geen kosten
  if (!p || !p.inVehicle) { stopRit(world, 'Hogelandrit gestopt: je stapte uit.'); return; }
  run.t += Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const sp = spookStap(run.spook, run.t, p.x, p.y, (p.inVehicle || p).angle);
  showGhostCar(sp ? { x: sp.x, y: sp.y, z: (p.inVehicle || p).z, a: sp.a } : null);
  if (isOverTime(run.t)) { stopRit(world, `Hogelandrit gestopt: na ${clock(run.t)} is er geen medaille meer te halen.`); return; }
  if (!doelBij(p.x, p.y, run.index)) { simHudTik(0, hogelandHudModel(run)); return; }
  run.index++;
  if (run.index >= checkpoints().length) {
    const t = run.t;
    const spookNieuw = spookKlaar(spookOpslag(), run.spook, t);
    run = null;
    showGhostCar(null);
    simHudTik(0, null);
    clearUserWaypoint();
    const medal = medailleVoor(t);
    const oud = getChallengeRecord(STREEKUITDAGING.id);
    const prev = oud && oud.best != null ? oud.best : null;
    recordChallengeResult(world, STREEKUITDAGING.id, { value: Math.round(t), medal, lower: true });
    // S1 (#1475): alleen een medaille betaalt (€100/150/200); een rit zonder medaille, hoe traag ook, betaalde altijd €200
    const geld = loopbaanVerdien(world, vakVanUitdaging(STREEKUITDAGING.id), HOGELAND_PRIZE[medal] || 0, { n: 1, uniek: STREEKUITDAGING.id, deel: false }); // telt ook zonder medaille in de loopbaan, met €0
    showBanner({ ...hogelandResult(Math.round(t), medal, geld, { prev }), onOpnieuw: () => herstart(world) });
    if (spookNieuw) world.addMessage('Je beste rit is bewaard: het spook rijdt hem de volgende keer mee', 4);
    return;
  }
  setUserWaypoint(checkpoints()[run.index].x, checkpoints()[run.index].y, checkpoints()[run.index].naam);
  simHudTik(0, hogelandHudModel(run));
}

// Prompt voor de E-keten: met een voertuig bij Warffum.
export function streekuitdagingPrompt(world) {
  if (!world || run || world.coopRole === 'client') return null;
  const p = hoofdspeler(world);
  if (!p || !p.inVehicle || !startBij(p.x, p.y)) return null;
  const tune = tuneCheck('hogelandrit', p.inVehicle);
  return { id: 'hogelandrit', x: STREEKUITDAGING.start.x, y: STREEKUITDAGING.start.y, h: 1.6, key: 'E', label: 'Start de Hogelandrit', sub: `${STREEKUITDAGING.start.naam} · via Usquert naar Uithuizen${tune.ok ? '' : ' · alleen met een getunede auto'}`, ring: true };
}

// ---- Samen spelen (#1568): elke speler rijdt zijn eigen Hogelandrit -------------------------------------------------------------------
// Een gast rijdt in een auto die bij wie het spel opende draait (coopbestuur.js). E bij de start in zijn auto start zijn rit (als bij de speler zelf);
// de gastheer houdt per speler de klok en de etappes bij en meldt de gast start, stand, doel en uitslag. Record, prijzengeld en loopbaan boekt de
// gast zelf in zijn eigen save. Een gast stopt met Backspace of door uit te stappen.
const gastRitten = new Map(); // gastheer: slot -> { t, index, zend, v }
let gastRit = null;           // gast: { t, index } zolang de gastheer zijn rit bijhoudt
const naarGast = (w, slot, body) => { if (w.coopDienstNaar) w.coopDienstNaar(slot, { id: 'hogelandrit', ...body }); };

function gastStart(w, slot) {
  const l = lichaamVan(w, slot), v = l && l.inVeh;
  if (!v || gastRitten.has(slot) || !startBij(v.x, v.y)) return false;
  const tune = tuneCheck('hogelandrit', v);
  if (!tune.ok) { naarGast(w, slot, { a: 'nee', tekst: tune.text }); return true; }
  gastRitten.set(slot, { t: 0, index: 0, zend: 0, v });
  naarGast(w, slot, { a: 'start' });
  return true;
}
function gastStop(w, slot, tekst) {
  if (!gastRitten.delete(slot)) return;
  naarGast(w, slot, { a: 'stop', tekst });
}
function gastHostTick(dt, w) {
  for (const [slot, r] of [...gastRitten]) {
    const l = lichaamVan(w, slot), v = l && l.inVeh;
    if (!v || v !== r.v) { gastStop(w, slot, 'Hogelandrit gestopt: je stapte uit.'); continue; }
    r.t += Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (isOverTime(r.t)) { gastStop(w, slot, `Hogelandrit gestopt: na ${clock(r.t)} is er geen medaille meer te halen.`); continue; }
    if (doelBij(v.x, v.y, r.index)) {
      r.index++;
      if (r.index >= checkpoints().length) { gastRitten.delete(slot); naarGast(w, slot, { a: 'eind', t: Math.round(r.t), medal: medailleVoor(r.t) }); continue; }
      r.zend = 0;
    }
    r.zend -= dt;
    if (r.zend <= 0) { r.zend = 0.25; naarGast(w, slot, { a: 'hud', t: r.t, index: r.index }); }
  }
}
function gastBericht(w, b) {
  if (!b) return false;
  if (b.a === 'nee') { w.addMessage(String(b.tekst || '').slice(0, 160), 5, { kind: 'tip' }); return true; }
  if (b.a === 'start') {
    gastRit = { t: 0, index: 0 };
    setUserWaypoint(checkpoints()[0].x, checkpoints()[0].y, checkpoints()[0].naam);
    const rec = getChallengeRecord(STREEKUITDAGING.id);
    toonStartkaart(w, 'hogelandrit', { record: rec && rec.best != null ? clock(rec.best) : null });
    return true;
  }
  if (!gastRit) return false;
  if (b.a === 'hud') {
    const nieuw = Math.max(0, Math.min(checkpoints().length - 1, Math.round(Number(b.index) || 0)));
    gastRit.t = Number(b.t) || 0;
    if (nieuw !== gastRit.index) { gastRit.index = nieuw; setUserWaypoint(checkpoints()[nieuw].x, checkpoints()[nieuw].y, checkpoints()[nieuw].naam); }
    simHudTik(0, hogelandHudModel(gastRit));
    return true;
  }
  if (b.a === 'stop') { gastRit = null; simHudTik(0, null); clearUserWaypoint(); w.addMessage(String(b.tekst || 'Hogelandrit gestopt').slice(0, 160), 3); return true; }
  if (b.a === 'eind') {
    gastRit = null; simHudTik(0, null); clearUserWaypoint();
    const t = Math.max(0, Math.min(TIME_LIMIT_S, Math.round(Number(b.t) || 0)));
    const medal = medailleVoor(t);
    const oud = getChallengeRecord(STREEKUITDAGING.id);
    recordChallengeResult(w, STREEKUITDAGING.id, { value: t, medal, lower: true });
    const geld = loopbaanVerdien(w, vakVanUitdaging(STREEKUITDAGING.id), HOGELAND_PRIZE[medal] || 0, { n: 1, uniek: STREEKUITDAGING.id, deel: false });
    showBanner({ ...hogelandResult(t, medal, geld, { prev: oud && oud.best != null ? oud.best : null }) });
    return true;
  }
  return false;
}
// Zonder host (audit B1): de rit van de gast stopt en zijn HUD en waypoint verdwijnen.
registreerGastReset('hogelandrit', () => { if (!gastRit) return; gastRit = null; simHudTik(0, null); clearUserWaypoint(); });
DIENST_API.set('hogelandrit', {
  verzoek(w, slot, b) { if (b && b.a === 'stop') { gastStop(w, slot, 'Hogelandrit gestopt'); return true; } return false; },
  bericht: gastBericht,
  e: (w, slot) => gastStart(w, slot),
  hostTick: gastHostTick,
  gastTick(w, dt) {
    if (!gastRit) return;
    gastRit.t += dt;
    if (w.input && stopPressed(w.input) && w.coopDienstVraag) { w.coopDienstVraag({ id: 'hogelandrit', a: 'stop' }); gastRit = null; simHudTik(0, null); clearUserWaypoint(); return; }
    if (!w.coopInVoertuig) { gastRit = null; simHudTik(0, null); clearUserWaypoint(); }
  },
});
