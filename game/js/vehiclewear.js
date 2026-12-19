// Slijtage en variatie per voertuig (#1421): vuil, roestplekken en een plakker, deterministisch uit het voertuig-id.
// Pure regels zonder three.js; het beeld staat in vehiclelook3d.js (applyVehicleWear).
//
// Samen spelen: het id is voor host en gast gelijk, dus iedereen ziet dezelfde vuile, roestige of beplakte auto zonder
// dat er iets over het net gaat. Het is puur beeld; de eigen auto van de speler en getunede auto's blijven schoon.

import { seedOf } from './vehiclelook.js';

export const WEAR_STICKERS = ['grunn', 'wiebel', 'kwark', 'ster'];
const DIRT_STEPS = [0, 0.25, 0.5, 0.75]; // een paar stappen: de materialen en de cache blijven klein

export function wearRng(seed) {
  let a = (Number(seed) * 2654435761 + 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Komt dit voertuig in aanmerking? Geen wrak, geen politie of ambulance, geen eigen of getunede auto, geen held, geen voorbeeld in de garage of winkel (pristine).
export function wearEligible(v) {
  if (!v || !v.model || v.wrecked || v.isPolice || v.isAmbulance || v.isHeroCar || v.playerOwned || v.pristine || v.look) return false;
  if (v.isBike || v.isScooter || v.isBoat || v.isHeli || v.isPlane || v._mount) return false;
  const n = v.model.name;
  return n !== 'foodtruck' && n !== 'taxi' && n !== 'cashvan' && n !== 'police';
}

// { dirt, rust, sticker }: dirt 0 tot 0,75 (in stappen), rust 0 tot 3 plekken, sticker een id of null.
export function wearFor(v) {
  const none = { dirt: 0, rust: 0, sticker: null };
  if (!wearEligible(v)) return none;
  const r = wearRng(seedOf('wear', v.id ?? 0, v.model.name));
  // een roestbak of tokkie-auto is vaker vies, en een oude auto uit de vlootverdeling (bouwjaar, #1460) ook: vanaf 12 jaar een beetje, vanaf 18 jaar volledig
  const jaren = Number.isFinite(v.model.bouwjaar) ? 2026 - v.model.bouwjaar : 0;
  const oud = v.model.rusty || v.model.tokkie ? 1 : jaren >= 18 ? 1 : jaren >= 12 ? 0.5 : 0;
  const dirt = DIRT_STEPS[Math.min(3, Math.floor(r() * (r() < 0.3 + oud * 0.3 ? 4 : 2)))];
  const rust = r() < 0.1 + oud * 0.35 ? 1 + Math.floor(r() * 3) : 0;
  const sticker = r() < 0.14 + oud * 0.1 ? WEAR_STICKERS[Math.floor(r() * WEAR_STICKERS.length)] : null;
  if (v.isBus) return { dirt: Math.min(dirt, 0.5), rust: 0, sticker: null }; // een bus: alleen wat vuil, elke bus een beetje anders (#1422)
  return { dirt, rust, sticker };
}

// De lak van een vuile auto: dichter bij stoffig bruingrijs, matter. Geeft { mix, rough }.
export const DIRT_COLOR = [0.5, 0.44, 0.34];
export const dirtMix = (dirt) => ({ mix: dirt * 0.7, rough: dirt * 0.35 });
