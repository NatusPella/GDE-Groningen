// De speler eet of drinkt zichtbaar na een hapje of drankje (horeca.js, snackautomaat): een bovenlijflaag met een voorwerp uit propgrips.js.
// Puur en zonder three: horeca.js zet de actie, scene3d.js leest haar uit en geeft haar aan modularUpper. Het voorwerp en de bovenlijfactie gaan
// via animstate.js (coopUpper) mee naar medespelers: elke speler ziet het bij de ander, niemand hoeft er iets voor te doen (#1756).
import { ITEMS } from './propgrips.js';

export const ETEN_DUUR = 5;   // s dat de actie loopt (twee tot drie slokken of happen)

// kind: 'eat' of 'drink'; item: een naam uit ITEMS[kind] of null (dan kiest het zaad van de figuur).
export function startSpelerEten(player, time, kind = 'eat', item = null) {
  if (!player || (kind !== 'eat' && kind !== 'drink') || !Number.isFinite(time)) return false;
  player.etenAct = kind;
  player.etenItem = item && ITEMS[kind].includes(item) ? item : null;
  player.etenTot = time + ETEN_DUUR;
  return true;
}

// De actie van dit moment, of null (afgelopen, niets gestart, of de speler doet iets anders met zijn handen).
export function spelerEtenUpper(player, time) {
  if (!player || !player.etenAct || !(player.etenTot > time)) return null;
  if (player.inVehicle || player.carrying || player.ragdoll || player.sofaSeat != null) return null;
  return { act: player.etenAct, item: player.etenItem || null };
}
