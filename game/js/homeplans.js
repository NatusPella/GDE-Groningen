// De plattegronden van de twee thuisstanden die een eigen binnenkant krijgen (#1372, bijbel 28-11 deel 3 par. 2.2): de hoeve (het tweede
// huis na A1) en het museum (het slot, F5). Tot nu toe bestonden ze alleen als voorwerpen in de flat (homegrowth.js GROWTH_PLACEMENT);
// hier zijn het echte ruimtes met eigen kamers, wanden, deuropeningen en meubels, in dezelfde vorm als flatplan.js (x langs de voorkant,
// z naar achteren, de voordeur in de achterwand z = d). Puur: geen THREE, geen wereld, geen opslag (scripts/homeplans_test.mjs).
// De 3D-kant is buildHomePlan3D in home3d.js; die plaatst de meubels uit het register van props en interieur (geen nieuwe assets).
// `interior` is de naam uit homebase.js: de hoeve en het museum zijn 'hoeve-woonkeuken' en 'museum-zaal'; de flat blijft makeFlatPlan.
// Samen spelen: de binnenkant is van de speler zelf (zijn eigen thuisstand, #429); een medespeler ziet alleen de buitenkant en loopt er
// niet in. Niets in een plan geeft geld of voortgang, en de flat blijft altijd bezoekbaar (homegrowth.js `eersteHuisBezoekbaar`).
import { homeGrowth } from './homegrowth.js';

const Q = Math.PI / 2;
export const HOEVE_INTERIOR = 'hoeve-woonkeuken';
export const MUSEUM_INTERIOR = 'museum-zaal';

// Elke deur: de twee kamers die hij verbindt en het gat in de wand [x0, z0, x1, z1] (minstens 0,9 m breed, minstens 2,0 m hoog).
// Fresh copies every time (zoals makeFlatPlan): de verbruikers mogen ze veranderen.
export function makeHoevePlan() {
  const W = 12, D = 9;
  return {
    name: 'De hoeve', interior: HOEVE_INTERIOR, w: W, d: D, wallH: 2.5,
    rooms: [
      { name: 'woonkeuken', x0: 0, x1: 7, z0: 0, z1: 5, floor: 'tiles' },
      { name: 'voorkamer', x0: 7, x1: W, z0: 0, z1: 5, floor: 'laminate' },
      { name: 'gang', x0: 0, x1: 3.2, z0: 5, z1: D, floor: 'tiles' },
      { name: 'slaapkamer', x0: 3.2, x1: 8, z0: 5, z1: D, floor: 'laminate' },
      { name: 'bijkeuken', x0: 8, x1: W, z0: 5, z1: D, floor: 'tiles' },
    ],
    // buitenwanden (de voorkant z = 0 is open voor de camera, zoals de glasgevel van de flat), de voordeur in de gang (gat x 1,2 tot 2,2)
    walls: [
      [0, 0, 0, D], [W, 0, W, D], [0, D, 1.2, D], [2.2, D, W, D],
      [0, 5, 1.0, 5], [2.2, 5, 3.2, 5],                  // gang | woonkeuken
      [3.2, 5, 3.2, 6.3], [3.2, 7.5, 3.2, D],            // gang | slaapkamer
      [3.2, 5, 5.0, 5], [6.2, 5, 7.0, 5],                // slaapkamer | woonkeuken
      [7.0, 0, 7.0, 1.8], [7.0, 3.0, 7.0, 5],            // woonkeuken | voorkamer
      [7.0, 5, 8.0, 5], [8.0, 5, 8.0, D],                // slaapkamer | voorkamer en bijkeuken
      [8.0, 5, 9.4, 5], [10.4, 5, W, 5],                 // voorkamer | bijkeuken
    ],
    doors: [
      { a: 'gang', b: 'woonkeuken', gat: [1.0, 5, 2.2, 5] },
      { a: 'gang', b: 'slaapkamer', gat: [3.2, 6.3, 3.2, 7.5] },
      { a: 'slaapkamer', b: 'woonkeuken', gat: [5.0, 5, 6.2, 5] },
      { a: 'woonkeuken', b: 'voorkamer', gat: [7.0, 1.8, 7.0, 3.0] },
      { a: 'voorkamer', b: 'bijkeuken', gat: [9.4, 5, 10.4, 5] },
    ],
    front: { x0: 1.2, x1: 2.2, h: 2.1 },   // de voordeur in de achterwand (z = d), naar de erf
    spots: { door: { x: 1.7, z: D - 0.05 }, bed: { x: 6.6, z: 8.0 }, table: { x: 3.4, z: 2.7 }, stove: { x: 0.7, z: 0.6 } },
    // meubels als vaste dozen om omheen te lopen [x0, z0, x1, z1]
    solids: [[0.1, 0.1, 2.9, 1.0], [2.5, 2.1, 4.3, 3.4], [5.0, 0.1, 6.9, 0.8], [8.0, 0.1, 10.6, 1.1], [8.4, 3.4, 10.4, 4.6], [5.4, 7.2, 7.8, 8.9], [3.4, 7.9, 4.6, 8.9], [8.1, 5.1, 11.9, 5.8], [10.4, 7.6, 11.9, 8.9]],
    use: { bed: { x: 6.6, z: 7.0 }, stove: { x: 0.7, z: 1.4 }, door: { x: 1.7, z: D - 0.8 } },
    entry: [1.7, D - 0.9],
    spawn: [[5.2, 2.7], [5.2, 3.6], [4.8, 1.5], [9.2, 2.6]],
    // meubels uit het register van props en interieur (dezelfde ids en vorm als akte1sets.js FLAT_DRESSING)
    dressing: [
      { id: 'keukenkast', u: 0.9, h: 0, v: 0.55, rot: -Q }, { id: 'fornuis', u: 1.9, h: 0, v: 0.55, rot: -Q }, { id: 'koelkast', u: 2.75, h: 0, v: 0.6, rot: Math.PI },
      { id: 'keukentafel', u: 3.4, h: 0, v: 2.75, rot: 0, fit: { b: 1.6, h: 0.75, d: 0.95 } },
      { id: 'keukenstoel', u: 2.7, h: 0, v: 2.75, rot: 0 }, { id: 'keukenstoel', u: 4.1, h: 0, v: 2.75, rot: Math.PI },
      { id: 'kamerplant', u: 6.5, h: 0, v: 0.5, rot: 0 },
      { id: 'zitbank', u: 9.3, h: 0, v: 0.7, rot: -Q }, { id: 'vloerkleed', u: 9.4, h: 0.021, v: 2.5, rot: 0, fit: { b: 3.0, h: 0.012, d: 2.2 }, op: 'vloer' },
      { id: 'salontafel', u: 9.4, h: 0, v: 3.9, rot: 0, fit: { b: 0.8, h: 0.45, d: 0.8 } },
      { id: 'bed', u: 6.6, h: 0, v: 7.88, rot: Q, scale: [0.9, 1, 0.84] }, { id: 'nachtkastje', u: 5.5, h: 0, v: 8.65, rot: Q },
      { id: 'kledingkast', u: 4.4, h: 0, v: 8.45, rot: Q, scale: [1, 1, 1.35] },
      { id: 'wasmachine', u: 9.0, h: 0, v: 5.55, rot: -Q }, { id: 'keukenkast', u: 11.2, h: 0, v: 8.4, rot: Math.PI },
    ],
    // de voorwerpen van de groei die hier een eigen plek hebben (homegrowth.js GROWTH_ITEMS): de sleutel en de foto van de eerste oogst
    growth: {
      'bord-hoeve': [{ id: 'lijst', prop: true, u: 0.075, h: 1.4, v: 7.2, rot: 0, op: 'wand' }],
      'foto-oogst': [{ id: 'lijst', prop: true, u: 4.4, h: 0.42, v: 4.88, rot: Q, op: 'wand' }],
    },
    lights: [[3.4, 2.3, 2.6, 7], [9.4, 2.3, 2.5, 6], [5.6, 2.3, 7.0, 6]],
  };
}

export function makeMuseumPlan() {
  const W = 14, D = 10;
  return {
    name: 'Het museum', interior: MUSEUM_INTERIOR, w: W, d: D, wallH: 3.2,
    rooms: [
      { name: 'zaal een', x0: 0, x1: 7, z0: 0, z1: 6, floor: 'laminate' },
      { name: 'zaal twee', x0: 7, x1: W, z0: 0, z1: 6, floor: 'laminate' },
      { name: 'hal', x0: 0, x1: 9, z0: 6, z1: D, floor: 'tiles' },
      { name: 'kantoor', x0: 9, x1: W, z0: 6, z1: D, floor: 'carpet' },
    ],
    walls: [
      [0, 0, 0, D], [W, 0, W, D], [0, D, 1.2, D], [2.2, D, W, D],
      [0, 6, 2.5, 6], [4.0, 6, 7.0, 6],                  // hal | zaal een (gat x 2,5 tot 4,0)
      [7.0, 6, 7.4, 6], [8.8, 6, 11.0, 6],               // hal | zaal twee (gat x 7,4 tot 8,8)
      [12.2, 6, W, 6],                                   // kantoor | zaal twee (gat x 11,0 tot 12,2)
      [7.0, 0, 7.0, 2.0], [7.0, 3.6, 7.0, 6],            // zaal een | zaal twee (gat z 2,0 tot 3,6)
      [9.0, 6, 9.0, 7.5], [9.0, 8.7, 9.0, D],            // hal | kantoor (gat z 7,5 tot 8,7)
    ],
    doors: [
      { a: 'hal', b: 'zaal een', gat: [2.5, 6, 4.0, 6] },
      { a: 'hal', b: 'zaal twee', gat: [7.4, 6, 8.8, 6] },
      { a: 'zaal een', b: 'zaal twee', gat: [7.0, 2.0, 7.0, 3.6] },
      { a: 'zaal twee', b: 'kantoor', gat: [11.0, 6, 12.2, 6] },
      { a: 'hal', b: 'kantoor', gat: [9.0, 7.5, 9.0, 8.7] },
    ],
    front: { x0: 1.2, x1: 2.2, h: 2.1 },
    spots: { door: { x: 1.7, z: D - 0.05 }, desk: { x: 11.4, z: 8.4 }, bench: { x: 5.0, z: 3.0 } },
    solids: [[2.8, 2.2, 4.4, 3.8], [9.2, 2.2, 11.6, 3.8], [11.0, 7.6, 13.4, 9.0], [1.0, 7.6, 3.4, 8.8], [10.0, 6.1, 10.6, 6.7]],
    use: { desk: { x: 11.4, z: 7.2 }, door: { x: 1.7, z: D - 0.8 } },
    entry: [1.7, D - 0.9],
    spawn: [[5.0, 8.0], [4.0, 8.0], [6.0, 7.2], [3.6, 4.8]],
    dressing: [
      { id: 'zitbank', u: 3.6, h: 0, v: 3.0, rot: 0 }, { id: 'zitbank', u: 10.4, h: 0, v: 3.0, rot: 0 },
      { id: 'kamerplant', u: 0.5, h: 0, v: 5.4, rot: 0 }, { id: 'kamerplant', u: 13.4, h: 0, v: 5.4, rot: 0 },
      { id: 'bureau', u: 12.2, h: 0, v: 8.4, rot: Math.PI }, { id: 'keukenstoel', u: 12.2, h: 0, v: 7.6, rot: 0 },
      { id: 'boekenkast', prop: true, u: 13.75, h: 0, v: 7.2, rot: Math.PI },
      { id: 'poster', prop: true, u: 0.075, h: 1.3, v: 1.4, rot: 0, op: 'wand' }, { id: 'poster', prop: true, u: 0.075, h: 1.3, v: 4.3, rot: 0, op: 'wand' },
    ],
    // het museum van de zomer (homegrowth.js: de muur vol foto's en voorwerpen, twee stoelen voor de stille avond)
    growth: {
      'muur-verzameling': [
        { id: 'lijst', prop: true, u: 3.0, h: 1.4, v: 0.075, rot: Q, op: 'wand' }, { id: 'lijst', prop: true, u: 4.2, h: 1.1, v: 0.075, rot: Q, op: 'wand' },
        { id: 'lijst', prop: true, u: 11.0, h: 1.4, v: 0.075, rot: Q, op: 'wand' }, { id: 'poster', prop: true, u: 12.3, h: 1.3, v: 0.075, rot: Q, op: 'wand' },
        { id: 'lijst', prop: true, u: 13.925, h: 1.4, v: 2.6, rot: Math.PI, op: 'wand' },
      ],
      'stille-plek': [{ id: 'keukenstoel', u: 7.4, h: 0, v: 8.1, rot: Q }, { id: 'keukenstoel', u: 7.4, h: 0, v: 8.7, rot: Q }],
    },
    lights: [[3.5, 2.9, 3.0, 8], [10.5, 2.9, 3.0, 8], [4.5, 2.9, 8.0, 7], [11.5, 2.9, 8.0, 5]],
  };
}

export const HOME_PLANS = Object.freeze({ [HOEVE_INTERIOR]: makeHoevePlan, [MUSEUM_INTERIOR]: makeMuseumPlan });
// Het plan van een interieurnaam uit homebase.js, of null voor de flat en de varianten zonder eigen plan.
export function planForInterior(interior) { const f = HOME_PLANS[interior]; return f ? f() : null; }

// Welke thuisstand mag deze binnenkant betreden? De hoeve is open zodra het tweede huis er is, het museum bij het slot; de flat blijft
// altijd bezoekbaar. snap: de verhaalmomentopname ({ done, completed }, zie homegrowth.js).
export function interiorOpen(interior, snap) {
  const g = homeGrowth(snap);
  if (interior === HOEVE_INTERIOR) return g.tweedeHuis;
  if (interior === MUSEUM_INTERIOR) return g.stand === 'museum';
  return true;
}

// De meubels en voorwerpen in beeld voor dit plan bij deze momentopname: het vaste meubilair plus de voorwerpen van de groei die er al zijn
// en hier een eigen plek hebben. Zelfde vorm als growthDressing (homegrowth.js): { items, weg, verf }.
export function planDressing(plan, snap) {
  const g = homeGrowth(snap);
  const items = [...plan.dressing];
  for (const v of g.voorwerpen) for (const e of plan.growth[v.id] || []) items.push(e);
  return { items, weg: new Set(), verf: null };
}
