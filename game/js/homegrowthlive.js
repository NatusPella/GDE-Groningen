// Thuis groeit mee (#1372), de levende kant: de stand uit homegrowth.js voor de verhaalmomentopname van deze speler. home.js bouwt de
// flat ermee op (buildFlat3D). De bron van de momentopname wordt door story.js aangemeld (zo importeert home.js de missieketen niet:
// dat gaf een importcirkel). Zonder bron is de stand de kale flat. Per speler en lokaal: elke speler ziet zijn eigen thuisstand.
import { homeGrowth } from './homegrowth.js';

let bron = null;
export function registerGrowthSource(fn) { bron = typeof fn === 'function' ? fn : null; }
export function growthNow() {
  let snap = null;
  try { snap = bron ? bron() : null; } catch (e) { snap = null; }
  return homeGrowth(snap);
}
