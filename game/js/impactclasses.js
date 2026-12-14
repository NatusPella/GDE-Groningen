// De ene tabel van botsklassen (#1460, docs: audit wereldstijl en fysiek, 6.2): elke propsoort heeft één klasse, en de klasse zegt hoe
// hij zich gedraagt als je hem raakt. breakables.js (PROP_DEFAULTS) en streetclutter.js (CLUTTER_PROPS) lezen hun waarden uit deze
// tabel; zo kan een soort niet in twee tabellen met een andere klasse staan.
//   0 decor  plat of lager dan 15 cm: geen botser (komt in de tabel niet voor, want het is geen prop)
//   R remt   zacht en laag (haag tot 1,2 m, riet, struik): geen botser, wel een rem op het voertuig (zie hedgeSoft)
//   L licht  tot 25 kg: vliegt weg vanaf elke snelheid (breakSpeed tot 1), nooit een rem
//   M middel vanaf 25 kg: vast onder de drempel (2 tot 10 m/s), erboven knikt, valt of schuift hij; zware dingen met een eindige drempel horen hier ook
//   Z zwaar  vast (breakSpeed Infinity of 99): stopt, geen schade onder de muurdrempel
// Samen spelen: de tabel is voor iedere speler gelijk (data, geen hostkeuze); wat breekt rekent het spel van de host voor elk voertuig,
// ook dat van een gast, en de gast breekt de sleutel lokaal (breakables.js brokenKeysNear).
// Puur: geen THREE, geen DOM.

export const IMPACT_CLASSES = Object.freeze({
  '0': Object.freeze({ label: 'decor', blocks: false, brake: 0 }),
  R: Object.freeze({ label: 'remt', blocks: false, brake: 0.6 }),
  L: Object.freeze({ label: 'licht', blocks: false, brake: 0.02, maxMass: 25, maxBreakSpeed: 1 }),
  M: Object.freeze({ label: 'middel', blocks: true, brake: 0.15, minMass: 25, maxBreakSpeed: 98 }),
  Z: Object.freeze({ label: 'zwaar', blocks: true, brake: 1, minBreakSpeed: 99 }),
});

// bron: 'prop' = breakables.js PROP_DEFAULTS, 'clutter' = streetclutter.js CLUTTER_PROPS. De waarden zijn die van voor de tabel
// (gelijk gedrag); wijzigingen horen in een eigen stap met een eigen test.
const E = (klasse, bron, d) => Object.freeze({ klasse, bron, ...d });
export const KIND_CLASS = Object.freeze({
  bench: E('M', 'prop', { r: 0.32, half: 0.7, h: 0.9, mass: 60, material: 'wood', breakSpeed: 2.5, breakCost: 0.8 }),
  bin: E('L', 'prop', { r: 0.3, h: 0.9, mass: 10, material: 'metal', breakSpeed: 0.3, breakCost: 0.1, burst: 'litter' }),
  chair: E('L', 'prop', { r: 0.26, h: 0.9, mass: 5, material: 'plastic', breakSpeed: 0.2, breakCost: 0 }),
  table: E('L', 'prop', { r: 0.38, h: 0.8, mass: 14, material: 'metal', breakSpeed: 0.4, breakCost: 0.2 }),
  parasol: E('L', 'prop', { r: 0.3, h: 2.4, mass: 12, material: 'plastic', breakSpeed: 0.6, breakCost: 0.2 }),
  bike: E('L', 'prop', { r: 0.26, half: 0.42, h: 1.05, mass: 18, material: 'metal', breakSpeed: 0.3, breakCost: 0.1 }),
  rail: E('M', 'prop', { r: 0.14, half: 1, h: 0.45, mass: 35, material: 'metal', breakSpeed: 3, breakCost: 0.6 }),
  stall: E('M', 'prop', { r: 0.95, half: 0.55, h: 2.3, mass: 110, material: 'wood', breakSpeed: 3, breakCost: 1.5, burst: 'produce' }),
  bord: E('M', 'prop', { r: 0.1, h: 2.2, mass: 30, material: 'metal', breakSpeed: 3.6, breakCost: 0.3, topple: true }),
  lamp: E('M', 'prop', { r: 0.17, h: 5.6, mass: 320, material: 'metal', breakSpeed: 5.5, breakCost: 3, topple: true, burst: 'glass' }),
  trafficlight: E('M', 'prop', { r: 0.16, h: 3.7, mass: 260, material: 'metal', breakSpeed: 5, breakCost: 2.5, topple: true, burst: 'signal' }),
  flitspaal: E('M', 'prop', { r: 0.3, h: 3.5, mass: 420, material: 'metal', breakSpeed: 6.5, breakCost: 3.5, topple: true, burst: 'sparks', wanted: true }),
  tree: E('M', 'prop', { r: 0.28, h: 6, mass: 600, material: 'foliage', breakSpeed: 10, breakCost: 4, topple: true, burst: 'leaves' }),
  vangrail: E('M', 'prop', { r: 0.14, half: 1, h: 0.8, mass: 90, material: 'metal', breakSpeed: 4.5, breakCost: 1.2, glance: 0.25, minBreakKg: 500 }),
  // een heg boven 1,2 m (edgeclasses.js, stuk van 3 m): breekt als een hek; tot 1,2 m is hij klasse R (hedgeBrake), geen botser
  heg: E('M', 'prop', { r: 0.4, h: 1.4, mass: 80, material: 'foliage', breakSpeed: 4, breakCost: 1.2, burst: 'leaves', glance: 0.25, minBreakKg: 400 }),
  // straatdetail uit de kaartdata (streetdetail.js, wijken en dorpen): voorheen getekend zonder botser, nu dezelfde klassen als de stadse varianten
  lattenhek: E('L', 'prop', { r: 0.06, half: 1, h: 1, mass: 20, material: 'wood', breakSpeed: 0.5, breakCost: 0 }),
  schutting: E('M', 'prop', { r: 0.08, half: 1, h: 1.8, mass: 60, material: 'wood', breakSpeed: 4, breakCost: 0.6, glance: 0.25, minBreakKg: 400 }),
  bermpaal: E('L', 'prop', { r: 0.06, h: 1, mass: 6, material: 'plastic', breakSpeed: 0.6, breakCost: 0, topple: true }),
  brievenbus: E('L', 'prop', { r: 0.1, h: 1.2, mass: 8, material: 'metal', breakSpeed: 0.5, breakCost: 0, topple: true }),
  pallets: E('M', 'prop', { r: 0.5, half: 0.6, h: 0.6, mass: 80, material: 'wood', breakSpeed: 3, breakCost: 0.2, slide: true }),
  // props van de evenementen (evenementen3d.js): stoelen, parasols en kramen bestaan al; dranghekken en kisten zijn licht
  dranghek: E('L', 'prop', { r: 0.1, half: 1.5, h: 0.9, mass: 22, material: 'metal', breakSpeed: 0.4, breakCost: 0 }),
  kist: E('L', 'prop', { r: 0.5, h: 0.7, mass: 15, material: 'wood', breakSpeed: 0.3, breakCost: 0 }),
  hek: E('M', 'prop', { r: 0.08, half: 1, h: 1.1, mass: 40, material: 'metal', breakSpeed: 3.4, breakCost: 0.6, glance: 0.25, minBreakKg: 400 }),
  // de etalageruit van een winkelpui (etalage.js): een kogel of een voertuig vanaf 5 m/s breekt hem, glas spat, na 180 s is hij heel
  ruit: E('M', 'prop', { r: 0.15, half: 0.9, h: 2.2, mass: 60, material: 'metal', breakSpeed: 5, breakCost: 1.5, burst: 'glass', minBreakKg: 300 }),

  scooter: E('M', 'clutter', { r: 0.3, half: 0.5, h: 1.15, mass: 95, material: 'metal', breakSpeed: 1.5, breakCost: 0.4 }),
  kliko: E('L', 'clutter', { r: 0.36, h: 1.1, mass: 25, material: 'plastic', breakSpeed: 0.3, breakCost: 0.1, burst: 'litter' }),
  container: E('M', 'clutter', { r: 0.38, h: 1.3, mass: 450, material: 'metal', breakSpeed: 4, breakCost: 1.2, slide: true, burst: 'litter' }),
  bollard: E('M', 'clutter', { r: 0.1, h: 1, mass: 45, material: 'metal', breakSpeed: 3.5, breakCost: 0.5 }),
  planter: E('M', 'clutter', { r: 0.42, half: 0.5, h: 0.8, mass: 700, material: 'wood', breakSpeed: 7, breakCost: 1.8, slide: true }),
  zuil: E('M', 'clutter', { r: 0.66, h: 3.1, mass: 480, material: 'metal', breakSpeed: 7, breakCost: 1.5, topple: true, burst: 'posters', shotHp: 6 }),
  abri: E('M', 'clutter', { r: 0.62, half: 1.25, h: 2.5, mass: 450, material: 'metal', breakSpeed: 7, breakCost: 2, burst: 'glass' }),
  elecbox: E('M', 'clutter', { r: 0.3, half: 0.3, h: 1.3, mass: 200, material: 'metal', breakSpeed: 6, breakCost: 1.5, burst: 'sparks' }),
  signpost: E('M', 'clutter', { r: 0.08, h: 2.8, mass: 30, material: 'metal', breakSpeed: 2, breakCost: 0.3, topple: true }),
  stoepbord: E('L', 'clutter', { r: 0.3, h: 1, mass: 8, material: 'wood', breakSpeed: 0.2, breakCost: 0 }),
  kiosk: E('Z', 'clutter', { r: 1.15, half: 0.25, h: 2.7, mass: 2500, material: 'wood', breakSpeed: 99, breakCost: 0 }),
  nietje: E('M', 'clutter', { r: 0.08, half: 0.35, h: 0.75, mass: 25, material: 'metal', breakSpeed: 3, breakCost: 0.4 }),
  bridgerail: E('M', 'clutter', { r: 0.12, half: 1, h: 1.05, mass: 70, material: 'metal', breakSpeed: 3.4, breakCost: 0.8, glance: 0.25, minBreakKg: 500 }),
});

// Klasse R: een lage heg (tot 1,2 m) is geen botser maar een rem. Wie erin rijdt verliest bij binnenkomst 30% van zijn snelheid en wordt
// daarna tot stapvoets gebracht zolang hij erin zit; bladeren vliegen op, schade is er niet.
// Wat een lopende speler wegschopt: alles van klasse L (tot 25 kg), één grens voor beide plekken in breakables.js
// (voorheen 20 kg bij het wandelen over een prop en 20 kg in resolveWalkerProps: één getal, geen verrassing)
export const WALK_KICK_MASS = IMPACT_CLASSES.L.maxMass;
// Een parasol van 2,4 m weegt maar 12 kg, maar een voet schopt hem niet om: wat hoger is dan de knie en het middel (1,3 m) schuift een lopende
// speler alleen opzij (#1660, audit wereldstijl 26). Auto's en kogels breken hem wel (klasse L, breakSpeed 0,6).
export const WALK_KICK_MAX_H = 1.3;
export const walkKickable = (p) => !!p && p.mass <= WALK_KICK_MASS && (p.h || 1) <= WALK_KICK_MAX_H;

export const HEDGE_SOFT_H = 1.2;
export const HEDGE_BRAKE = Object.freeze({ entry: 0.7, top: 6, drag: 14, hold: 0.2 });
export const hedgeEntrySpeed = (speed) => speed * HEDGE_BRAKE.entry;
export function hedgeDragSpeed(speed, dt) {
  const sp = Math.abs(speed);
  if (sp <= HEDGE_BRAKE.top) return speed;
  return Math.sign(speed) * Math.max(HEDGE_BRAKE.top, sp - HEDGE_BRAKE.drag * dt);
}

// Grens per kwaliteitsniveau (settings.quality: laag, middel, hoog) voor wat een botsing laat rondvliegen: losse lichamen, deeltjes, en of die
// lichamen een schaduw werpen. Voorheen voor iedereen 40 lichamen en 260 deeltjes met schaduw, ook op een zwakke machine. Nog niet gemeten.
export const BODY_BUDGET = Object.freeze({
  laag: Object.freeze({ maxBodies: 12, partMax: 80, bodyShadow: false }),
  middel: Object.freeze({ maxBodies: 24, partMax: 160, bodyShadow: false }),
  hoog: Object.freeze({ maxBodies: 40, partMax: 260, bodyShadow: true }),
});
export const bodyBudget = (quality) => BODY_BUDGET[quality] || BODY_BUDGET.hoog;

const META = new Set(['klasse', 'bron']);
// de standaardwaarden van een soort (zonder klasse en bron), of undefined als de soort niet bestaat
export function propDefaults(kind) {
  const e = KIND_CLASS[kind];
  if (!e) return undefined;
  const out = {};
  for (const k of Object.keys(e)) if (!META.has(k)) out[k] = e[k];
  return out;
}
export const kindClass = (kind) => (KIND_CLASS[kind] ? KIND_CLASS[kind].klasse : null);
// alle standaardwaarden van één bron, in tabelvolgorde ('prop' voor het straatmeubilair van breakables.js, 'clutter' voor streetclutter.js);
// zonder bron alle soorten (makeProp kent zo ook het paaltje en het bushokje uit de kaartdata van streetfurniture.js)
export function defaultsOf(bron) {
  const out = {};
  for (const kind of Object.keys(KIND_CLASS)) if (!bron || KIND_CLASS[kind].bron === bron) out[kind] = propDefaults(kind);
  return out;
}

// De samenhangcontrole (scripts/impactclasses_test.mjs): elke soort heeft een bestaande klasse en de waarden die bij die klasse horen.
export function impactClassProblems(table = KIND_CLASS, classes = IMPACT_CLASSES) {
  const bad = [];
  for (const [kind, e] of Object.entries(table)) {
    const c = classes[e.klasse];
    if (!c) { bad.push(`${kind}: onbekende klasse ${e.klasse}`); continue; }
    if (e.klasse === '0' || e.klasse === 'R') { bad.push(`${kind}: klasse ${e.klasse} is geen botser en hoort niet in de proptabel`); continue; }
    if (!(e.r > 0) || !(e.h > 0) || !(e.mass > 0)) bad.push(`${kind}: straal, hoogte en massa moeten kloppen`);
    if (c.maxMass !== undefined && e.mass > c.maxMass) bad.push(`${kind}: ${e.mass} kg is te zwaar voor klasse ${e.klasse}`);
    if (c.minMass !== undefined && e.mass < c.minMass) bad.push(`${kind}: ${e.mass} kg is te licht voor klasse ${e.klasse}`);
    if (c.maxBreakSpeed !== undefined && e.breakSpeed > c.maxBreakSpeed) bad.push(`${kind}: breekt pas vanaf ${e.breakSpeed} m/s, klasse ${e.klasse} vliegt weg`);
    if (c.minBreakSpeed !== undefined && e.breakSpeed < c.minBreakSpeed) bad.push(`${kind}: klasse ${e.klasse} is vast`);
    if (e.breakSpeed < 0) bad.push(`${kind}: breakSpeed kleiner dan 0`);
  }
  return bad;
}
