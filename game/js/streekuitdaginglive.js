// #835: de Hogelandrit. Je start met een voertuig bij Warffum en rijdt via Usquert naar
// Uithuizen; de klok loopt en de volgende etappe staat als waypoint. Geen nieuw scherm:
// de bestaande HUD, waypoint en medaille-uitslag doen het werk.
import { hoofdspeler } from './players.js';
import { ALLEEN_EIGEN_SPEL } from './coopgast.js';
import { setUserWaypoint } from './routing.js';
import { recordChallengeResult } from './achievements.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { vakVanUitdaging } from './loopbaan.js';
import { STREEKUITDAGING, startBij, doelBij, checkpoints, medailleVoor } from './streekuitdaging.js';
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
  world.addMessage(`Hogelandrit: via Usquert naar Uithuizen. De klok loopt!`, 3.2, { kind: 'tip' });
  return true;
}

export function updateStreekuitdaging(world, dt) {
  if (!run || !world) return;
  const p = hoofdspeler(world);
  if (!p || !p.inVehicle) { run = null; world.addMessage('Hogelandrit gestopt: je stapte uit.', 3); return; }
  run.t += dt;
  const c = checkpoints()[run.index];
  if (!doelBij(p.x, p.y, run.index)) return;
  run.index++;
  if (run.index >= checkpoints().length) {
    const medal = medailleVoor(run.t);
    recordChallengeResult(world, STREEKUITDAGING.id, { value: Math.round(run.t), medal, lower: true });
    // S1 (#1475): alleen een medaille betaalt (€100/150/200); een rit zonder medaille, hoe traag ook, betaalde altijd €200
    const geld = loopbaanVerdien(world, vakVanUitdaging(STREEKUITDAGING.id), HOGELAND_PRIZE[medal] || 0, { n: 1, uniek: STREEKUITDAGING.id });
    world.addMessage(`Hogelandrit klaar in ${Math.round(run.t)} s · ${medal ? ['', 'brons', 'zilver', 'goud'][medal] + ` · +€${geld}` : 'geen medaille, geen prijzengeld'}`, 5, { kind: 'prestatie' });
    run = null;
    return;
  }
  setUserWaypoint(checkpoints()[run.index].x, checkpoints()[run.index].y, checkpoints()[run.index].naam);
  world.addMessage(`Volgende: ${checkpoints()[run.index].naam}`, 2.4);
}

// Prompt voor de E-keten: met een voertuig bij Warffum.
export function streekuitdagingPrompt(world) {
  if (!world || run || world.coopRole === 'client') return null;
  const p = hoofdspeler(world);
  if (!p || !p.inVehicle || !startBij(p.x, p.y)) return null;
  const tune = tuneCheck('hogelandrit', p.inVehicle);
  return { id: 'hogelandrit', x: STREEKUITDAGING.start.x, y: STREEKUITDAGING.start.y, h: 1.6, key: 'E', label: 'Start de Hogelandrit', sub: `${STREEKUITDAGING.start.naam} · via Usquert naar Uithuizen${tune.ok ? '' : ' · alleen met een getunede auto'}`, ring: true };
}
