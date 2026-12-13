// Eigen voertuigen laten inslapen (#1043, punt 47 van #985): een afgeleverd of achtergelaten eigen voertuig dat ver van alle spelers
// staat en een tijd niet is aangeraakt, gaat uit world.vehicles (geen fysica, geen verkeers-AI, geen botsparen, geen mesh), net als
// een geparkeerde auto (parkedcars.js). Het blijft gewoon het voertuig van zijn garage-item (o.v): positie, schade, kleur en onderdelen
// blijven op het object, de save en de kaartmarker lezen het daar nog steeds, en het komt terug zodra een speler dichtbij komt of een
// actie (afleveren, naar een plek zetten, een baan) het nodig heeft. Daarvoor hield shops.js (upkeep) elk eigen voertuig altijd in de wereld.
//
// Alleen auto's, fietsen en e-steps: een boot (water, golven) en een heli (rotor) houden hun eigen regels, en de Escapade (het hoofdvoertuig
// van het verhaal) wordt overal in de wereld gezocht en slaapt dus nooit. Samen spelen: elke speler telt als aanwezig (de eigen speler,
// de losse groepen en het camerapunt van een filmpje): zolang iemand binnen WEK_R is, blijft het voertuig wakker, zodat een gast het ziet
// en kan instappen. Geen netwerkbericht en niets in een save.
// Geen imports: een test kan de regels naspelen zonder de wereld.

export const SLAAP_R = 320;     // m: verder dan dit van elke speler en het voertuig mag inslapen
export const WEK_R = 260;       // m: dichterbij dan dit van een speler en het voertuig wordt wakker (kleiner dan SLAAP_R: geen flikkeren)
export const SLAAP_NA_S = 20;   // s dat het voertuig stil en onbezet moet zijn
export const SLAAP_SOORTEN = new Set(['car', 'bike', 'scooter']);
const BLOKKEER = ['isHeroCar', 'missionCar', 'storyCar', 'scripted', 'isFoodtruck', 'racer', 'raceCar', 'cineTemp', 'perfTemp', 'hijacked', 'sideJob', 'jobLoan', 'homeStored', 'wrecked', 'sinking', 'disabled', 'burning'];

const slaapSets = new WeakMap(); // wereld -> Set van slapende voertuigen
const set = (world) => { let s = slaapSets.get(world); if (!s) { s = new Set(); slaapSets.set(world, s); } return s; };

export const isEigenSlaap = (world, v) => !!(world && v && slaapSets.has(world) && slaapSets.get(world).has(v));
export const slapendAantal = (world) => (world && slaapSets.has(world) ? slaapSets.get(world).size : 0);
// Staat dit voertuig "in de wereld": wakker in world.vehicles, of slapend (dan wekt een actie het). Voor statusbepalingen (kaart, garage).
export const inWereld = (world, v) => !!(v && world && ((world.vehicles && world.vehicles.includes(v)) || isEigenSlaap(world, v)));
// Het voertuig verdwijnt of wordt vervangen: uit de slaapset, zonder het terug te zetten.
export function vergeetSlaap(world, v) { if (world && v && slaapSets.has(world)) slaapSets.get(world).delete(v); }
// Een actie (afleveren, neerzetten) heeft het voertuig nodig: wakker, en terug in world.vehicles.
export function wekEigen(world, v) {
  if (!world || !v) return false;
  const had = isEigenSlaap(world, v);
  vergeetSlaap(world, v);
  if (had) { v._stilSinds = null; if (!world.vehicles.includes(v)) world.vehicles.push(v); }
  return had;
}

// Waarom mag dit voertuig nu niet inslapen? null = het mag.
export function slaapBlokkade(v, soort) {
  if (!v) return 'weg';
  if (!SLAAP_SOORTEN.has(soort)) return 'soort';
  if (v.driver || v.passenger) return 'bezet';
  for (const k of BLOKKEER) if (v[k]) return k;
  if (Math.abs(v.speed || 0) > 0.3 || Math.abs(v.driftX || 0) > 0.05 || Math.abs(v.driftY || 0) > 0.05 || Math.abs(v.yawVel || 0) > 0.05) return 'beweegt';
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return 'positie';
  return null;
}

const dichtstbij = (foci, x, y) => { let d = Infinity; for (const f of foci) if (f && Number.isFinite(f.x) && Number.isFinite(f.y)) d = Math.min(d, Math.hypot(f.x - x, f.y - y)); return d; };

// Eén ronde (elke 0,25 s vanuit shops.js upkeep). entries: de eigen voertuigen { v, lost, spec }; foci: elke speler plus het camerapunt.
// Geeft { slaapt, wakker } terug: hoeveel er deze ronde in- of uitgingen. Zonder foci (laden, een lege wereld) verandert er niets.
export function tikEigenSlaap(world, entries, foci) {
  const uit = { slaapt: 0, wakker: 0 };
  if (!world || !world.vehicles || !foci || !foci.length) return uit;
  const nu = Number.isFinite(world.time) ? world.time : 0;
  const slapers = set(world);
  for (const o of entries || []) {
    const v = o && o.v;
    if (!v || o.lost) continue;
    const d = dichtstbij(foci, v.x, v.y);
    if (slapers.has(v)) {
      if (d < WEK_R) { wekEigen(world, v); uit.wakker++; }
      continue;
    }
    if (!world.vehicles.includes(v)) continue; // gestald (thuis), niet van ons
    if (slaapBlokkade(v, o.spec && o.spec.kind) || d <= SLAAP_R) { v._stilSinds = null; continue; }
    if (v._stilSinds == null) { v._stilSinds = nu; continue; }
    if (nu - v._stilSinds < SLAAP_NA_S) continue;
    const i = world.vehicles.indexOf(v);
    if (i < 0) continue;
    world.vehicles.splice(i, 1);
    slapers.add(v);
    o.x = v.x; o.y = v.y; o.angle = v.angle;
    uit.slaapt++;
  }
  return uit;
}
