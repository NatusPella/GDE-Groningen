// 29-11 (instappen): de uitvoerkant van boardfocus.js. Staat de speler vlak naast een voertuig of kijkt hij
// ernaar, dan voert E het instappen meteen uit voordat winkel, straatleven of oppakken de toets pakken.
// Dezelfde regel als de hint in prompts.js, zodat hint en actie nooit uit elkaar lopen.
import { findEnterableVehicle, distToVehicleBody, lookAngles, facingOffBody, ENTER_REACH } from './vehicle.js';
import { vehicleCanTakeFocus, vehicleWinsFocus } from './boardfocus.js';
import { findRideableProp } from './rideprops.js';
import { lobbyDoorFirst } from './home.js';

export function tryVehicleFocus(world, player) {
  const input = world.input;
  if (!input || !(input.wasPressed('e') || input.wasPressed('f'))) return false;
  if (!player || player.inVehicle || player.water || player.swimming || player.crack || player.ragdoll || player.zit) return false;
  if (world.missionPrompt || world.pendingRespawn) return false;
  if (lobbyDoorFirst(world)) return false; // #1431: bij de voordeur gaat de deur voor, ook vlak naast een voertuig
  const look = lookAngles(player, world);
  const v = findEnterableVehicle(player.x, player.y, player.sameLevel(world.vehicles), ENTER_REACH, look);
  if (!v || !vehicleCanTakeFocus(v)) return false;
  const d = distToVehicleBody(v, player.x, player.y);
  const a = Math.min(Math.PI, ...look.map((k) => facingOffBody(v, player.x, player.y, k))); // kijkt hij (lopend of met de camera) naar de romp
  if (!vehicleWinsFocus(d, a)) return false;
  const pr = findRideableProp(player.x, player.y);
  if (pr && pr.dist < d) return false;
  if (!player.deurVrij(v, world)) return false;
  input.consume('e');
  input.consume('f');
  player.enterVehicle(v, world);
  return true;
}
