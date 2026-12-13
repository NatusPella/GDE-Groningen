// LT + Y (besluit 14, 13-12): snel van voertuig wisselen. De spelkant van padcombo.js: uit je voertuig stappen en in je dichtstbijzijnde andere eigen
// voertuig stappen, met de gewone uitstap- en instaphaken van de speler (player.js), dus met dezelfde geluiden, regels en gevolgen als E.
// Geeft true als de druk hiermee is afgehandeld (ook met een melding), false als Y gewoon Y moet blijven.
import { hoofdspeler } from './players.js';
import { playerBusy } from './busy.js';
import { canEnterVehicle } from './vehicle/enter.js';
import { volgendVoertuig, COMBO_TEKST } from './padcombo.js';
import { gastStuurVoertuig } from './multiplayermeerijcam.js'; // een gast achter het stuur (F3b)

export function wisselVoertuig(world, map) {
  if (!world) return false;
  if (world.coopRole === 'client') { // een gast stapt via de haken van de host: de host wisselt hem (coopbestuur.js bestuurWissel); zit hij niet achter het stuur, dan blijft Y gewoon Y
    const n = world.coopNet;
    if (!gastStuurVoertuig(world) || !n || !n.joined || !n.session) return false;
    return !!n.session.sendEvent({ k: 'wissel' });
  }
  const p = hoofdspeler(world);
  const v = p && p.inVehicle;
  if (!v || typeof p.exitVehicle !== 'function' || typeof p.enterVehicle !== 'function') return false;
  if (v.isHeli || v.isPlane || v.isBoat || v.isBalloon || v.missionCar || v.storyCar || v.scripted || v.raceCar || Number.isInteger(v.jobOwner)) return false;
  if (playerBusy(world, ['cinematic', 'mission', 'activeRace', 'missionPhase', 'race', 'sideJob', 'challenge', 'activity', 'activityGame']).busy) {
    if (world.addMessage) world.addMessage(COMBO_TEKST.nietHier, 2);
    return true;
  }
  const volgend = volgendVoertuig(world.vehicles, v, canEnterVehicle);
  if (!volgend) { if (world.addMessage) world.addMessage(COMBO_TEKST.geenVoertuig, 2); return true; }
  p.exitVehicle(map, world);
  p.enterVehicle(volgend, world);
  return true;
}
