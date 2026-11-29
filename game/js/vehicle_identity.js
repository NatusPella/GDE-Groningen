// Voertuigidentiteit: één bron per verhaalvoertuig (eigenaar 29-11: "voertuigen tussen de cutscene en de echte wereld zijn soms
// verschillend qua kleur"). Een identiteit is "dat voertuig" in het verhaal (Berends bakkie, de held-auto, Jelles trekker-limo, de
// tankwagen van Us Mem Vet, de snackwagen, de streekbus): scène (cutscenemodels.js PROP_SOURCES), missie (missions*.js), verkeer en
// speciale scènes (intromontage.js, trailer.js, missionstory.js) halen model en kleur hier, nooit uit een eigen letterlijke waarde.
// Wat willekeurig is (verkeer, geparkeerde auto's, een generieke bestelbus) heeft geen identiteit en blijft willekeurig.
// Pure data, Node-safe, zonder THREE (vehicle.js, trafficfleet.js en de tests importeren dit). Voor wie het voertuig van de speler is
// (de held-auto) volgt de scène de echte staat: sceneModel(id, { heroColor }) en sceneLook (zie cutscenehost.js).
// Samen spelen: alleen een model; elke speler ziet dezelfde identiteit in zijn eigen scène. Geen protocolwijziging: de voertuigstaat
// (kleur, look) is al wat de gast ontvangt.
import { BEREND_BAKKIE } from './berend_bakkie.js';

const freeze = (o) => Object.freeze(o);

export const IDENTITIES = freeze({
  // Berends bakkie (M01, #1437): de kleur staat vast, een verkeersbestelbus krijgt een willekeurige
  berend_bakkie: freeze({ naam: 'Berends bakkie', prop: 'bakkie', model: BEREND_BAKKIE }),
  // De Held-auto van Tammo: het voertuig van de speler (kleur en tuning: speler: true). model = de fabrieksstaat (HERO_CAR_MODEL in vehicle.js
  // moet hiermee overeenkomen, scripts/vehicle_identity_test.mjs); de scène toont de kleur en het uiterlijk van de speler.
  held_auto: freeze({ naam: 'Held-auto van Tammo', prop: 'auto', speler: true, model: freeze({ name: 'escort', len: 4.0, wid: 1.65, maxSpeed: 50, accel: 8, brake: 25, turnRate: 3.4, color: '#a11f1f' }) }),
  // Jelles trekker-limo (missies, achtervolgingen, de intro, de trailer): één zwart
  jelle_limo: freeze({ naam: 'Trekker-limo van Jelle', prop: 'limo', model: freeze({ name: 'trekkerlimo', len: 5.6, wid: 2.0, maxSpeed: 40, accel: 7, brake: 14, turnRate: 2.1, color: '#1b1c1f' }) }),
  // De tankwagen van Us Mem Vet (M07, de opening, de trailer, de cutscenes)
  vettruck: freeze({ naam: 'Tankwagen Us Mem Vet', prop: 'tankwagen', model: freeze({ name: 'truck', tank: true, livery: 'usmemvet', len: 8.5, wid: 2.5, maxSpeed: 24, accel: 4.5, brake: 14, turnRate: 1.5, color: '#1d4f9c' }) }),
  // De snackwagen van Fjord Frituur (pg_foodtruck.js, postgame.js, snackvans3d.js en de scènes)
  snackwagen: freeze({ naam: 'Snackwagen', prop: 'snackwagen', model: freeze({ name: 'foodtruck', len: 5.4, wid: 2.1, maxSpeed: 34, accel: 6.5, brake: 14, turnRate: 2, color: '#2f6fb0' }) }),
  // De laatste streekbus van Dries (H7): de midibus van de wereld (trafficfleet.js MIDIBUS_MODEL; identiek, bewaakt door de test)
  streekbus: freeze({ naam: 'Streekbus van Dries', prop: 'streekbus', model: freeze({ name: 'midibus', len: 8.4, wid: 2.3, maxSpeed: 20, accel: 5, brake: 12, turnRate: 1.3, color: '#132a44' }) }),
});

// Welke prop-soort (cutscenemodels.js) is welke identiteit; een soort zonder identiteit (bestelbus, trekker, politie, fiets) is generiek.
export const PROP_IDENTITY = freeze(Object.fromEntries(Object.entries(IDENTITIES).map(([id, e]) => [e.prop, id])));
export const identityOfProp = (kind) => PROP_IDENTITY[kind] || null;

// Alleen deze velden mag een missie voor eigen spelbalans overschrijven; model, maat en kleur blijven van de identiteit.
const STAT_KEYS = ['maxSpeed', 'accel', 'brake', 'turnRate'];

// Het model van een identiteit voor de wereld (missie, achtervolging, spawn); stats = prestatievelden die een missie mag bijstellen
export function identityModel(id, stats = null) {
  const e = IDENTITIES[id];
  if (!e) throw new Error('onbekende voertuigidentiteit ' + id);
  const m = { ...e.model };
  if (stats) for (const k of STAT_KEYS) if (Number.isFinite(stats[k])) m[k] = stats[k];
  return m;
}

// Het model in een scène: dezelfde identiteit; voor het voertuig van de speler de echte kleur (state.heroColor uit shops.js getHeroLook,
// of de lak van het levende voertuig). Een ongeldige kleur valt terug op de fabriekslak.
const isColor = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) || (Number.isFinite(c) && c >= 0 && c <= 0xffffff);
export function sceneModel(id, { heroColor = null } = {}) {
  const e = IDENTITIES[id];
  if (!e) return null;
  const m = { ...e.model };
  if (e.speler && isColor(heroColor)) m.color = heroColor;
  return m;
}

// De kleur als getal (0xrrggbb), voor wie '#a11f1f' en 0xa11f1f moet vergelijken
export const colorNum = (c) => (typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c);
