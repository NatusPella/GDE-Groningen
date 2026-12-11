// #835: de Hogelandrit. Je start met een voertuig bij Warffum en rijdt via Usquert naar
// Uithuizen; de klok loopt en de volgende etappe staat als waypoint.
// G42 (kwaliteitsronde 0.70): de klok staat nu in beeld (de gedeelde strook, simhud.js), de rit opent met de startkaart,
// eindigt met een uitslagbanner (tijd, medaille, prijzengeld, volgende trede), Backspace stopt en na een kwartier stopt hij
// vanzelf. De regels voor strook en uitslag zijn puur (streekuitdaging.js).
// Samen spelen: alleen in het eigen spel van wie het opende; een gast krijgt ALLEEN_EIGEN_SPEL (coopstatus NEE). Het
// prijzengeld gaat via loopbaanVerdien en wordt niet gedeeld met wie niet meerijdt (deel: false).
import { hoofdspeler } from './players.js';
import { ALLEEN_EIGEN_SPEL } from './coopgast.js';
import { setUserWaypoint, clearUserWaypoint } from './routing.js';
import { recordChallengeResult, getChallengeRecord } from './achievements.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { vakVanUitdaging } from './loopbaan.js';
import { STREEKUITDAGING, startBij, doelBij, checkpoints, medailleVoor, hogelandHudModel, hogelandResult, isOverTime, clock } from './streekuitdaging.js';
import { showBanner } from './cinematics.js';
import { simHudTik } from './simhud.js';
import { stopPressed } from './minigamekit.js';
import { toonStartkaart } from './startkaart.js';
import { HOGELAND_PRIZE } from './economy.js';
import { tuneCheck } from './tuningpurpose.js'; // G38: de Hogelandrit vraagt een getunede auto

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
  run = { t: 0, index: 0 };
  inp.consume?.('e');
  setUserWaypoint(checkpoints()[0].x, checkpoints()[0].y, checkpoints()[0].naam);
  const rec = getChallengeRecord(STREEKUITDAGING.id);
  toonStartkaart(world, 'hogelandrit', { record: rec && rec.best != null ? clock(rec.best) : null });
  return true;
}


function stopRit(world, tekst) {
  run = null;
  simHudTik(0, null);
  clearUserWaypoint();
  world.addMessage(tekst, 3);
}

export function updateStreekuitdaging(world, dt) {
  if (!run || !world) return;
  const p = hoofdspeler(world);
  if (world.input && stopPressed(world.input)) { stopRit(world, 'Hogelandrit gestopt'); return; }
  if (!p || !p.inVehicle) { stopRit(world, 'Hogelandrit gestopt: je stapte uit.'); return; }
  run.t += Number.isFinite(dt) ? Math.max(0, dt) : 0;
  if (isOverTime(run.t)) { stopRit(world, `Hogelandrit gestopt: na ${clock(run.t)} is er geen medaille meer te halen.`); return; }
  if (!doelBij(p.x, p.y, run.index)) { simHudTik(0, hogelandHudModel(run)); return; }
  run.index++;
  if (run.index >= checkpoints().length) {
    const t = run.t;
    run = null;
    simHudTik(0, null);
    clearUserWaypoint();
    const medal = medailleVoor(t);
    const oud = getChallengeRecord(STREEKUITDAGING.id);
    const prev = oud && oud.best != null ? oud.best : null;
    recordChallengeResult(world, STREEKUITDAGING.id, { value: Math.round(t), medal, lower: true });
    // S1 (#1475): alleen een medaille betaalt (€100/150/200); een rit zonder medaille, hoe traag ook, betaalde altijd €200
    const geld = loopbaanVerdien(world, vakVanUitdaging(STREEKUITDAGING.id), HOGELAND_PRIZE[medal] || 0, { n: 1, uniek: STREEKUITDAGING.id, deel: false }); // telt ook zonder medaille in de loopbaan, met €0
    showBanner({ ...hogelandResult(Math.round(t), medal, geld, { prev }) });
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
