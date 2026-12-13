// De haken van G38 (voortgang: reputatie, beloningen van verzamelen) die met de wereld meelopen: één keer aanhaken per wereld, daarna
// elke twee seconden kijken (geen eigen klok of timer). Draait voor iedereen, ook voor een gast (hud_panel.js): reputatie en beloningen
// zijn per speler (#429) en lokaal; er gaat niets over het net.
//   - reputatie (reputationlive.js): een nieuwe speldag laat een slechte naam herstellen, een gehaalde missie tilt hem, opgepakt worden kost.
//   - beloningen (collectrewardslive.js): na het laden stil tellen (de kast krijgt terug wat al verdiend was), daarna een kaartje per nieuwe.
import { noteReputationDay, recordMissionDone, recordBusted } from './reputationlive.js';
import { devWarn } from './devwarn.js';
import { pasGepaktToe } from './gepaktinzet.js';
import { isMissionActive } from './missionquery.js';
import { syncCollectRewards, resetCollectRewards } from './collectrewardslive.js';
import { today } from './calendarday.js';
import { nieuweStappenklok, tikStappenklok } from './stappenklok.js'; // #1613

const POLL_S = 2;
let wired = null, t = 0, missions = null, loads = null;

function wire(w) {
  wired = w;
  missions = null;
  loads = null;
  if (Array.isArray(w.onRespawn)) w.onRespawn.push((world, info) => { try { if (info && info.busted) { recordBusted(world); const m = pasGepaktToe(world, { inMissie: isMissionActive() }); if (m) world.addMessage(m, 5); } } catch (e) { devWarn('g38', e); /* opgepakt staat al */ } });
}

export function updateProgression(dt, w) {
  if (!w) return;
  if (wired !== w) wire(w);
  // #1613: lokale stappenklok, alleen in het geheugen (world.stappenklok), niets bewaard of verstuurd
  if (!w.stappenklok) w.stappenklok = nieuweStappenklok();
  tikStappenklok(w.stappenklok, dt, w.mission && w.mission.phase === 'active' ? String(w.mission.code || '') : '', !!w.paused);
  t -= dt || 0;
  if (t > 0) return;
  t = POLL_S;
  // een geladen save of een nieuw spel: de beloningen stil opnieuw tellen, de missieteller opnieuw beginnen
  const lc = w.loadCount || 0;
  if (loads !== lc) { loads = lc; missions = null; resetCollectRewards(); }
  const done = (w.stats && w.stats.missionsDone) | 0;
  if (missions !== null && done > missions) recordMissionDone(w);
  missions = done;
  const day = today(w);
  if (Number.isInteger(day)) noteReputationDay(day, w);
  syncCollectRewards(w);
}
