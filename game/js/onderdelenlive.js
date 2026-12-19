// #837: onderdelen vinden en één unieke auto laten bouwen. De vondsten staan in de
// bestaande prestatieset (geen nieuwe opslagsleutel); de auto is een bestaand model uit
// de shopvoorraad met een eigen kleur en naam.
import { hoofdspeler } from './players.js';
import { recordUnique, hasUnique, isUnlocked, addToSaveSet, getSaveSet } from './achievements.js';
import { Vehicle } from './vehicle.js';
import { VEHICLE_STOCK } from './shopdata.js';
import { ONDERDELEN_TOTAAL, ONDERDEEL_R, PRESTATIE_SET, ONDERDEEL_AUTO, onderdelen, onderdeelId, stand, autoNaam, heeftAlle } from './onderdelen.js';

let worldRef = null;
let gebouwd = false;

export function initOnderdelen(world) { worldRef = world; return true; }

const gezien = (id) => hasUnique(PRESTATIE_SET, id);
export function onderdelenAlbum() {
  return stand(gezien);
}

export function getOnderdeelSpotsForRender() {
  return onderdelen().filter((p) => !gezien(p.id)).map((p) => ({ ...p, kind: 'onderdeel' }));
}

// Prompt en E-koppeling zoals de wrakduik: een onderdeel is een ding dat je opraapt.
export function onderdeelPrompt(world) {
  if (!world || world.coopRole === 'client') return null;
  const p = hoofdspeler(world);
  if (!p || p.inVehicle || p.swimming || p.climb) return null;
  const id = onderdeelId(p.x, p.y, ONDERDEEL_R);
  if (!id || gezien(id)) return null;
  const part = onderdelen().find((q) => q.id === id);
  return { id: 'onderdeel-' + id, x: part.x, y: part.y, h: 1.2, key: 'E', label: `Onderdeel oprapen: ${part.naam}`, sub: 'Voor de Knutselwagen in de garage', ring: true };
}

export function tryOnderdeelInteract(world) {
  if (!world || world.coopRole === 'client') return false;
  const inp = world.input;
  if (!inp || !inp.wasPressed || !(inp.wasPressed('e') || inp.wasPressed('f'))) return false;
  const p = hoofdspeler(world);
  if (!p || p.inVehicle) return false; // in een voertuig is E uitstappen (gastinteractie.js HOST_ROUTES); een onderdeel pak je te voet
  const id = onderdeelId(p.x, p.y, ONDERDEEL_R);
  if (!id || gezien(id)) return false;
  inp.consume?.('e');
  inp.consume?.('f');
  const part = onderdelen().find((q) => q.id === id);
  if (!recordUnique(world, PRESTATIE_SET, id)) return false;
  const now = stand(gezien);
  world.addMessage(`${part.naam} gevonden · ${now.gevonden}/${now.totaal} onderdelen`, 3.2, { kind: 'prestatie' });
  if (now.compleet) world.addMessage('Alle onderdelen! Ga naar de garage om je auto te laten bouwen.', 4, { kind: 'tip' });
  return true;
}

// De garage roept dit aan zodra de speler alle onderdelen heeft. Zonder garagehaak
// zet de auto een bestaand model (Knutselwagen op basis van ONDERDEEL_AUTO.basis, nu de Mug) bij de speler.
function maakAuto(world) {
  const spec = VEHICLE_STOCK[ONDERDEEL_AUTO.basis] || VEHICLE_STOCK.mug;
  if (!spec) return null;
  const p = hoofdspeler(world);
  const model = { ...spec.model, color: ONDERDEEL_AUTO.kleur, name: 'knutselwagen' };
  // Geen import van ownedvehicles (dat zou een importcyclus met garages geven): de auto
  // komt naast de speler op een open plek, of anders direct naast hem.
  const spot = (world.map && world.map.findOpenSpawn && world.map.findOpenSpawn(p.x, p.y, 40)) || { x: p.x + 3, y: p.y };
  const v = new Vehicle(spot.x, spot.y, p.angle || 0, model);
  v.name = autoNaam();
  v.playerOwned = true;
  v.missionCar = false;
  v.knutselwagen = true;
  v.color = ONDERDEEL_AUTO.kleur;
  world.vehicles.push(v);
  return v;
}

export function bouwAuto(world) {
  if (!world) return { ok: false, reden: 'Geen wereld.' };
  if (!heeftAlle(gezien)) return { ok: false, reden: 'Je mist nog onderdelen.' };
  if (gebouwd) return { ok: false, reden: 'Je auto staat er al.' };
  if (world.coopRole === 'client') {
    // Samen spelen (besluit eigenaar 13-12): een gast bouwt zijn eigen auto; hij komt in zijn eigen collectie en in de wereld van de ander via de bezorging
    gebouwd = true;
    addToSaveSet(world, 'knutselwagen', 'gebouwd');
    import('./shops.js').then((S) => S.addOwnedStock(ONDERDEEL_AUTO.basis in VEHICLE_STOCK ? ONDERDEEL_AUTO.basis : 'mug', ONDERDEEL_AUTO.kleur)).catch(() => {});
    world.addMessage(`Je ${autoNaam()} staat in je garage. Laat hem bezorgen via je telefoon!`, 4, { kind: 'prestatie' });
    return { ok: true, auto: null, record: null };
  }
  const v = maakAuto(world);
  if (!v) return { ok: false, reden: 'Dit model is niet beschikbaar.' };
  gebouwd = true;
  addToSaveSet(world, 'knutselwagen', 'gebouwd');
  world.addMessage(`Je ${autoNaam()} staat klaar. Een echte Eigen Maaksel!`, 4, { kind: 'prestatie' });
  return { ok: true, auto: v, record: v };
}

// Herstel de gebouwde auto na het laden van een save (per-save vlag).
export function updateOnderdelen(world) {
  if (!world) return;
  const inSave = getSaveSet('knutselwagen').has('gebouwd');
  const stand = inSave ? 'ja' : 'nee';
  if (world.__knutselwagenChecked === stand) return;
  world.__knutselwagenChecked = stand;
  gebouwd = inSave;
  // Een slotwissel kan de per-save set vervangen: haal de oude auto weg of zet de
  // auto van deze save terug.
  if (!inSave) { world.vehicles = world.vehicles.filter((v) => !v.knutselwagen); return; }
  if (world.coopRole === 'client') return; // een gast heeft hem in zijn collectie (bouwAuto), niet als wereldvoertuig
  if (!world.vehicles.some((v) => v.knutselwagen || v.name === autoNaam())) maakAuto(world);
}

export const onderdelenGebouwd = () => gebouwd;
