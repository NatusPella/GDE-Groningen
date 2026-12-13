// De haken van inbraakuitkijk.js naar het spel (#1401): H bij een woning waar een medespeler inbreekt = de bewoner afleiden (Shift+H: de inbreker
// waarschuwen). Host en gast doen het gelijk: de host seint via uitkijkVerwerk (coopnet.js), een gast via het event 'uitkijk'; wie inbreekt krijgt
// het effect in zijn eigen spel (inbraak.js inbraakUitkijkOntvang). Zonder sessie is er geen medespeler en dus ook geen uitkijk.
import { hoofdspeler } from './players.js';
import { inbraakMap } from './multiplayerinbraak.js';
import { inbraakUitkijkOntvang } from './inbraak.js';
import { uitkijkVerwerk } from './coopnet.js';
import { UITKIJK_TOETS, UITKIJK_TEKST } from './inbraakuitkijk.js';
import { devWarn } from './devwarn.js';

// Het effect van een seintje bij wie inbreekt: de volgende tik van de woning past het toe (inbraak.js).
export function bindUitkijk(world) {
  if (!world.coopUitkijkOntvang) world.coopUitkijkOntvang = (seed, a) => inbraakUitkijkOntvang(seed, a, Number(world.time) || 0);
}

// H te voet: afleiden, met Shift waarschuwen. true = de toets is gebruikt.
export function tryUitkijk(world) {
  bindUitkijk(world);
  const input = world.input;
  if (!input || !input.wasPressed || !input.wasPressed(UITKIJK_TOETS)) return false;
  const pl = hoofdspeler(world);
  const n = world.coopNet;
  if (!pl || pl.inVehicle || world.coopInVoertuig || pl.swimming || world.paused || !n || !n.role) return false; // alleen in een sessie, te voet
  if (!inbraakMap(world).size) { input.consume(UITKIJK_TOETS); if (world.addMessage) world.addMessage(UITKIJK_TEKST.geenInbraak, 2.4, { kind: 'tip' }); return true; }
  input.consume(UITKIJK_TOETS);
  const a = input.isDown && input.isDown('shift') ? 'waar' : 'af';
  try {
    if (n.role === 'host') uitkijkVerwerk(world, 0, { a });
    else if (typeof world.coopUitkijkStuur === 'function') world.coopUitkijkStuur(a);
  } catch (e) { devWarn('inbraakuitkijk', e); /* het net mag het seintje niet breken */ }
  return true;
}
