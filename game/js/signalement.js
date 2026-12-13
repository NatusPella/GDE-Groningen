import { hoofdspeler } from './players.js';
import { effectiveWorn } from './clothing.js'; // golf4-g2: te voet kent de politie je bovenstuk
import { outfitSignature } from './disguise.js';
// Signalement (#43, steps 4 and 5): what the police are told about you. A
// witness' call (pedestrians.js) or a seen crime notes the vehicle you are in
// (which one, what colour) or, on foot, that you are on foot. When you are
// out of sight and in something else (another car, a new coat of paint, on
// foot), the units no longer know what to look for: the search gives up
// faster. Pure logic; police.js applies the factor.
export const MISMATCH_DECAY = 2.5;

// golf4-g2: het bovenstuk (jas en shirt) dat je aan had toen de politie je zag; te voet telt het mee in het signalement
function outfitOf(world) {
  try { const p = hoofdspeler(world); return outfitSignature(effectiveWorn(p && p.character)); } catch (e) { return ''; }
}

export function profileOf(world) {
  const v = world && hoofdspeler(world) && hoofdspeler(world).inVehicle;
  if (!v) return { vehicle: null, color: null, outfit: outfitOf(world) };
  return { vehicle: v.id ?? v.uid ?? v.name ?? (v.model && v.model.name) ?? 'voertuig', color: v.color || (v.model && v.model.color) || null, ref: v, outfit: outfitOf(world) };
}

// Does what you are in now still fit the description? No description: it fits.
export function fitsProfile(profile, world) {
  if (!profile) return true;
  const now = profileOf(world);
  if (profile.ref && now.ref && profile.ref !== now.ref) return false;
  if ((profile.vehicle === null) !== (now.vehicle === null)) return false;
  // golf4-g2: te voet (en zonder voertuig in het signalement) zoekt de politie iemand in deze jas en dit shirt
  if (profile.vehicle === null && typeof profile.outfit === 'string' && profile.outfit !== now.outfit) return false;
  return profile.color === now.color;
}

// Multiplier on the search's decay timer while out of sight.
// A loud, flashy tuned vehicle (v.tuning.opvallend, #196) stays in the
// police's mind: the same description cools down up to 40% slower.
export function decayFactor(profile, world) {
  if (!fitsProfile(profile, world)) return MISMATCH_DECAY;
  const v = world && hoofdspeler(world) && hoofdspeler(world).inVehicle;
  const flash = v && v.tuning && v.tuning.opvallend > 0 ? Math.min(1, v.tuning.opvallend) : 0;
  return 1 - 0.4 * flash;
}

// The one-off hint while you hide in something that no longer fits the
// description (HUD feedback, #43 step 7): says what the police are looking for.
export const MISMATCH_HINT = 'De politie zoekt je oude voertuig. Dit is een andere: blijf uit het zicht.';
export const ON_FOOT_HINT = 'De politie zoekt je voertuig. Te voet ben je moeilijker te vinden: blijf uit het zicht.';
export const OUTFIT_HINT = 'De politie zoekt iemand in andere kleren. Blijf uit het zicht, dan vergeten ze je sneller.'; // golf4-g2
export function hintFor(profile, world, hinted) {
  if (!profile || hinted) return null;
  if (fitsProfile(profile, world)) return null;
  const nu = profileOf(world);
  if (profile.vehicle === null && nu.vehicle === null) return OUTFIT_HINT;   // golf4-g2: je bent nog steeds te voet, maar anders gekleed
  return nu.vehicle === null ? ON_FOOT_HINT : MISMATCH_HINT;
}


// G40 (besluit eigenaar 11-12): van voertuig wisselen buiten het zicht verlaagt het niveau. Zoekt de politie je (uit het zicht) en zit
// je in een ander voertuig dan het signalement, dan gaat er één ster af; hetzelfde voertuig telt maar één keer en een volgende wissel
// telt pas na SWAP_COOLDOWN s, zodat auto's hoppen geen gratis uitweg is. Uitstappen alleen is geen wissel (te voet koelt het al sneller af).
export const SWAP_COOLDOWN = 60;
export const SWAP_TEXT = 'Ander voertuig, uit het zicht: een ster minder';
export function vehicleSwapDrops(profile, world, pol, now) {
  if (!profile || !pol || !pol.searching || !(world && world.wanted > 0) || profile.vehicle === null) return false;
  const cur = profileOf(world);
  if (!cur.ref || cur.ref === profile.ref || cur.ref === pol.swapRef) return false;
  if (!profile.ref && cur.vehicle === profile.vehicle) return false;
  return !(Number.isFinite(pol.swapAt) && now - pol.swapAt < SWAP_COOLDOWN);
}
