// Zitten op stoelen, banken en bankjes (#1400): de koppeling met het spel. De regels staan in sitspots.js, E en de tik in sitactions.js (beide
// puur en getest); hier de dingen die three.js en de kaart nodig hebben: de botsing bij het opstaan, de klok die T versnelt, de bankjes van de
// kaart en de interieurs als aanbieders van zitplekken, en de twee uitjes voor de E-keten van main.js.
//
// E dichtbij een vrije zitplek: 'Gaan zitten'. Je wordt op de plek gezet en gedraaid, zit in de zit-houding (scene3d.js: sofaSeat), de camera
// zakt een tikje en komt dichterbij (scene3d.js: player.zit). Opstaan met E of een bewegingstoets of sprong. In rust herstel je langzaam
// gezondheid. T laat de tijd verstrijken, alleen alleen (in Samen spelen is tijd van iedereen). Geen gevolgen of straf.
// Samen spelen: elke speler zit lokaal op zijn eigen plek en ziet een ander in zijn zit-houding (veld `sit` in het snapshot); een gast
// vraagt het aan de gastheer (event 'zit', coopnet.js), die de bezetting bijhoudt zonder er een hostrecht van te maken.
import { hoofdspeler } from './players.js';
import { resolveWalker } from './collision.js';
import { isInWater } from './util.js';
import { isPropBroken } from './breakables.js';
import { furnitureBenchesNear } from './streetfurniture3d.js';
import { liveInteriorList } from './interiors.js';
import { interiorSeatProvider } from './interiorseats.js';
import { updateDayNight } from './daynight.js';
import { isPadActive } from './gamepad.js';
import { registerSeatProvider, benchSeats, setMissionCalm } from './sitspots.js';
import { activeStage } from './missions.js';
import { streekAt } from './regioleven.js';
import { bankjesRegel } from './bankjesboek.js';
import { setSitEnv, tryStandUp, trySit, updateSit } from './sitactions.js';

const WALK_OPTS = { byPlayer: true, noWalls: true };

// Is deze plek vrij om op te staan (droog land, niet in een muur of kast)? Voor het lichaam b.
function freeFor(w, b) {
  return (x, y) => {
    const map = w.map;
    if (!map) return true;
    if (isInWater(map, x, y)) return false;
    try { const r = resolveWalker(x, y, 0.35, map, 0, 0, WALK_OPTS, (b && b.gz) || 0, 0); return !r || Math.hypot(r[0] - x, r[1] - y) < 0.05; } catch (e) { return true; }
  };
}

// een missiestap waarin je alleen ergens heen loopt (geen tijdslimiet, geen klok, geen bewaking): daarbij mag je even gaan zitten
setMissionCalm((w) => {
  const st = activeStage();
  return !!st && st.kind === 'goto' && !st.limit && !st.watch && !st.post && !st.distract && !st.fireworks && !(w.mission && w.mission.timeLeft != null);
});
setSitEnv({ freeFor, warp: (w, dt) => updateDayNight(dt, w), padActive: () => isPadActive(), boek: (seat) => { let st = null; try { st = streekAt(seat.x, seat.y); } catch (e) { st = null; } return bankjesRegel(st && st.id, seat.id); } }); // #1641: het bankjesboek
// de bankjes van de kaart: pas op het moment van kijken, uit de al gebouwde tegels (geen kopie, geen draw call)
registerSeatProvider((x, y, r) => furnitureBenchesNear(x, y, r + 1).flatMap((m) => benchSeats(m.x, m.y, (m.a || 0) + Math.PI / 2, m.key || '', m.key ? () => isPropBroken(m.key) : null)));
registerSeatProvider(interiorSeatProvider(liveInteriorList));

// De gastheer laat een gast opstaan met dezelfde botsing (coopnet.js stapZit en het event 'zit').
function initSit(w) { w.zitVrij = (x, y, b) => freeFor(w, b || hoofdspeler(w))(x, y); }

export const SIT_KIND_STAND = { id: 'zitten-op', init: initSit, slot: 'pre', interact: tryStandUp, tickPhase: 'world', tick: updateSit };
export const SIT_KIND = { id: 'zitten', slot: 'uitje', interact: trySit };
