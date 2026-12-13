// Shared helpers for the activities (activities.js): no imports of the
// activities themselves, so carbid.js, kermis.js and geheimen.js can use
// them without an import cycle.
import { gateWhy } from './playergate.js';

// Samen spelen (#1568): de activiteiten die een gast in zijn eigen voertuig laten spelen (diensten, driftzone, waterski) melden zich hier aan.
// coopnet.js kent ze via de haken van activities.js (zetDienstHaken): { verzoek(w, slot, b) host, bericht(w, b) gast, e(w, slot) host (optioneel) }.
export const DIENST_API = new Map();

// Why a minigame can't start now, or null.
export function activityBlock(w) {
  if (w.wanted > 0) return 'Niet nu: eerst de politie kwijt';
  return gateWhy(w, 'minigame'); // playergate.js
}

// #955: the vehicle a service (flight, boat) lets the player step into from the ground: a free one, and never a mission's own
// (Roelfien's plane in M15 stands on a field too; the service's E answered 'Niet nu: maak eerst je missie af' and ate the E
// that boards the mission's plane, so the first stage of M15 could not be finished).
export function dienstVoertuigVrij(v) {
  return !!v && !v.driver && !v.wrecked && !v.sinking && !v.missionCar;
}

// A round map icon in the house style: disc in the accent colour, then the glyph.
export function iconDisc(ctx, s, color) {
  ctx.beginPath();
  ctx.arc(0, 0, 4.6 * s, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.2 * s;
  ctx.strokeStyle = '#0c140e';
  ctx.stroke();
}
