// Het cabine-HUD van een gast die zelf een trein bestuurt (#1584): de host rekent de trein en de dienst en stuurt de
// afbeelding (treinrijders.js stuurHud, bericht 'treinhud'); hier tekent de gast hem op zijn eigen scherm met dezelfde
// kaart als de machinist (treincabine.js createCabHud). Eigen UI-staat per speler: niets komt over het scherm van de host.
import { createCabHud } from './treincabine.js';
import { key } from './minigamekit.js';
import { MEDAL_NAMES } from './machinistrules.js';

const HULP = `${key('W')}${key('S')} hendel &middot; ${key('K')} waak &middot; ${key('O')} deuren &middot; ${key('G')} dienst &middot; ${key('BACKSPACE')} stoppen &middot; ${key('E')} uitstappen`;
const HULP_UITSLAG = `${key('G')} nieuwe dienst &middot; ${key('Backspace')} sluiten`;

let hud = null, getoond = false;

// Elke frame van de gastlus: toon het HUD zolang de host er een stuurt, verberg het daarna.
export function gastCabineTik(world) {
  const v = world && world.coopTreinHudView;
  if (!v) {
    if (hud && getoond) { hud.hide(); getoond = false; }
    return false;
  }
  if (!hud) hud = createCabHud();
  if (!hud) return false;
  if (!getoond) { hud.show(); getoond = true; }
  const { uitslag, ...kaart } = v;
  hud.set(kaart, HULP);
  if (uitslag && uitslag.r) hud.result({ ...uitslag.r, medalName: MEDAL_NAMES[uitslag.r.medal] }, uitslag.pay || 0, uitslag.abandoned, HULP_UITSLAG);
  else hud.result(null);
  return true;
}
