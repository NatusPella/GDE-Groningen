// De plattegronden van de drie verhaalthuizen die nog geen binnenkant hadden (#1185, #1162, homebase.js): Oma Trijntjes huis aan de Noorderhaven
// (logeerkamer en keuken, 'kamer-oma'), Lammerts havenkantoor in de Eemshaven ('kantoor-haven') en Tinus' schuur bij Zuidhorn ('schuur-tinus').
// Zelfde vorm en regels als homeplans.js (x langs de voorkant, z naar achteren, de voordeur in de achterwand z = d, de voorkant open voor de
// camera) en dezelfde meubels uit het register; geen nieuwe assets. Puur: geen THREE, geen wereld, geen opslag (scripts/homeplans_test.mjs).
// Samen spelen: de binnenkant is van de speler zelf (zijn eigen thuisstand, #429); een medespeler ziet alleen de buitenkant. Niets hier geeft
// geld of voortgang. De ingang buiten is een vast punt bij de plek van het verhaal (homeplans.js PLAN_ENTRANCES); de echte voordeur in een
// gebouw blijft een keuze van de eigenaar (zoals bij de hoeve). Nog niet in beeld bekeken.
const Q = Math.PI / 2;
export const OMA_INTERIOR = 'kamer-oma';
export const HAVEN_INTERIOR = 'kantoor-haven';
export const SCHUUR_INTERIOR = 'schuur-tinus';
const OUTER = (W, D) => [[0, 0, 0, D], [W, 0, W, D], [0, D, 1.2, D], [2.2, D, W, D]]; // de voordeur in de achterwand: gat x 1,2 tot 2,2

export function makeOmaPlan() {
  const W = 8, D = 7;
  return {
    name: 'Oma Trijntjes huis', interior: OMA_INTERIOR, w: W, d: D, wallH: 2.5,
    rooms: [
      { name: 'woonkamer', x0: 0, x1: 5, z0: 0, z1: 4.5, floor: 'carpet' },
      { name: 'keuken', x0: 5, x1: W, z0: 0, z1: 4.5, floor: 'tiles' },
      { name: 'gang', x0: 0, x1: 3, z0: 4.5, z1: D, floor: 'tiles' },
      { name: 'logeerkamer', x0: 3, x1: W, z0: 4.5, z1: D, floor: 'laminate' },
    ],
    walls: [...OUTER(W, D), [0, 4.5, 1.0, 4.5], [2.2, 4.5, 3.0, 4.5], [3.0, 4.5, W, 4.5], [3.0, 4.5, 3.0, 5.2], [3.0, 6.5, 3.0, D], [5.0, 0, 5.0, 1.8], [5.0, 3.0, 5.0, 4.5]],
    doors: [
      { a: 'gang', b: 'woonkamer', gat: [1.0, 4.5, 2.2, 4.5] },
      { a: 'gang', b: 'logeerkamer', gat: [3.0, 5.2, 3.0, 6.5] },
      { a: 'woonkamer', b: 'keuken', gat: [5.0, 1.8, 5.0, 3.0] },
    ],
    front: { x0: 1.2, x1: 2.2, h: 2.1 },
    spots: { door: { x: 1.7, z: D - 0.05 }, bed: { x: 6.7, z: 5.9 }, table: { x: 6.4, z: 3.5 }, radio: { x: 7.5, z: 0.9 } },
    solids: [[0.05, 1.23, 0.67, 2.77], [0.05, 3.35, 0.35, 4.25], [1.05, 0.1, 2.95, 1.0], [1.55, 1.55, 2.45, 2.45], [7.2, 0.6, 7.9, 2.9], [5.7, 3.07, 7.1, 3.93], [6.4, 4.8, 7.4, 6.95], [5.4, 6.4, 6.0, 6.95], [3.5, 6.3, 4.9, 6.95]],
    use: { bed: { x: 5.0, z: 5.8 }, radio: { x: 6.7, z: 1.3 }, door: { x: 1.7, z: D - 0.8 } },
    entry: [1.7, D - 0.9],
    spawn: [[3.0, 2.0], [3.5, 1.0], [3.5, 3.4], [4.4, 2.2]],
    dressing: [
      { id: 'zitbank', u: 2.0, h: 0, v: 0.55, rot: -Q }, { id: 'vloerkleed', u: 2.0, h: 0.021, v: 2.0, rot: 0, fit: { b: 2.4, h: 0.012, d: 1.8 }, op: 'vloer' },
      { id: 'salontafel', u: 2.0, h: 0, v: 2.0, rot: 0, fit: { b: 0.9, h: 0.45, d: 0.9 } },
      { id: 'ladekast', u: 0.36, h: 0, v: 2.0, rot: 0 }, { id: 'tv', prop: true, u: 0.36, h: 0.74, v: 2.0, rot: 0, op: 'ladekast' },
      { id: 'boekenkast', prop: true, u: 0.2, h: 0, v: 3.8, rot: 0 },
      { id: 'kamerplant', u: 4.5, h: 0, v: 0.5, rot: 0 }, { id: 'vloerlamp', u: 4.5, h: 0, v: 3.9, rot: 0 },
      { id: 'poster', prop: true, u: 0.075, h: 1.3, v: 1.0, rot: 0, op: 'wand' }, { id: 'lijst', prop: true, u: 0.075, h: 1.3, v: 3.0, rot: 0, op: 'wand' },
      { id: 'keukenkast', u: 7.5, h: 0, v: 0.9, rot: Math.PI }, { id: 'buisradio', prop: true, u: 7.5, h: 1.06, v: 0.9, rot: Math.PI, op: 'keukenkast' },
      { id: 'fornuis', u: 7.5, h: 0, v: 1.7, rot: Math.PI }, { id: 'koelkast', u: 7.5, h: 0, v: 2.5, rot: Math.PI },
      { id: 'keukentafel', u: 6.4, h: 0, v: 3.5, rot: 0, fit: { b: 1.3, h: 0.75, d: 0.85 } },
      { id: 'keukenstoel', u: 5.7, h: 0, v: 3.5, rot: 0 }, { id: 'keukenstoel', u: 7.1, h: 0, v: 3.5, rot: Math.PI },
      { id: 'bed', u: 6.9, h: 0, v: 5.89, rot: Q, scale: [0.9, 1, 0.84] }, { id: 'nachtkastje', u: 5.7, h: 0, v: 6.68, rot: Q }, { id: 'tafellamp', u: 5.7, h: 0.53, v: 6.68, rot: 0, op: 'nachtkastje' },
      { id: 'kledingkast', u: 4.2, h: 0, v: 6.62, rot: Q, scale: [1, 1, 1.35] }, { id: 'kamerplant', u: 3.6, h: 0, v: 5.0, rot: 0 },
      { id: 'lijst', prop: true, u: 0.075, h: 1.4, v: 5.7, rot: 0, op: 'wand' },
    ],
    growth: {},
    lights: [[2.5, 2.3, 2.3, 7], [6.5, 2.3, 2.4, 5], [5.5, 2.3, 5.8, 5]],
  };
}

export function makeHavenPlan() {
  const W = 9, D = 7;
  return {
    name: 'Lammerts havenkantoor', interior: HAVEN_INTERIOR, w: W, d: D, wallH: 2.6,
    rooms: [
      { name: 'kantoor', x0: 0, x1: 6, z0: 0, z1: 4.5, floor: 'carpet' },
      { name: 'slaapruimte', x0: 6, x1: W, z0: 0, z1: 4.5, floor: 'laminate' },
      { name: 'gang', x0: 0, x1: 3, z0: 4.5, z1: D, floor: 'tiles' },
      { name: 'kantine', x0: 3, x1: W, z0: 4.5, z1: D, floor: 'tiles' },
    ],
    walls: [...OUTER(W, D), [0, 4.5, 1.0, 4.5], [2.2, 4.5, 3.0, 4.5], [3.0, 4.5, W, 4.5], [3.0, 4.5, 3.0, 5.5], [3.0, 6.5, 3.0, D], [6.0, 0, 6.0, 1.4], [6.0, 2.6, 6.0, 4.5]],
    doors: [
      { a: 'gang', b: 'kantoor', gat: [1.0, 4.5, 2.2, 4.5] },
      { a: 'gang', b: 'kantine', gat: [3.0, 5.5, 3.0, 6.5] },
      { a: 'kantoor', b: 'slaapruimte', gat: [6.0, 1.4, 6.0, 2.6] },
    ],
    front: { x0: 1.2, x1: 2.2, h: 2.1 },
    spots: { door: { x: 1.7, z: D - 0.05 }, desk: { x: 1.6, z: 1.0 }, bed: { x: 7.65, z: 2.0 }, radio: { x: 5.0, z: 0.9 } },
    solids: [[0.05, 0.2, 0.75, 1.8], [0.05, 2.2, 0.75, 3.8], [5.3, 0.15, 5.9, 0.75], [5.6, 3.0, 5.9, 4.0], [6.35, 2.3, 7.35, 4.45], [7.95, 2.3, 8.95, 4.45], [7.39, 3.9, 7.91, 4.43], [8.3, 0.45, 8.9, 1.55], [5.2, 5.4, 6.8, 6.4], [8.15, 5.1, 8.85, 6.55], [7.0, 6.2, 7.8, 6.95]],
    use: { desk: { x: 1.6, z: 1.7 }, bed: { x: 7.65, z: 2.0 }, door: { x: 1.7, z: D - 0.8 } },
    entry: [1.7, D - 0.9],
    spawn: [[3.0, 2.0], [3.5, 3.2], [4.0, 1.0], [4.8, 2.4]],
    dressing: [
      { id: 'bureau', u: 0.45, h: 0, v: 1.0, rot: 0 }, { id: 'laptop', prop: true, u: 0.49, h: 0.78, v: 1.2, rot: 0, op: 'bureau' }, { id: 'keukenstoel', u: 1.15, h: 0, v: 1.0, rot: Math.PI },
      { id: 'bureau', u: 0.45, h: 0, v: 3.0, rot: 0 }, { id: 'tafellamp', u: 0.32, h: 0.78, v: 3.5, rot: 0, op: 'bureau' }, { id: 'keukenstoel', u: 1.15, h: 0, v: 3.0, rot: Math.PI },
      { id: 'boekenkast', prop: true, u: 5.75, h: 0, v: 3.5, rot: Math.PI },
      { id: 'nachtkastje', u: 5.6, h: 0, v: 0.45, rot: Math.PI }, { id: 'buisradio', prop: true, u: 5.6, h: 0.52, v: 0.45, rot: Math.PI, op: 'nachtkastje' },
      { id: 'poster', prop: true, u: 0.075, h: 1.3, v: 2.0, rot: 0, op: 'wand' },
      { id: 'bed', u: 6.85, h: 0, v: 3.37, rot: Q, scale: [0.9, 1, 0.84] }, { id: 'bed', u: 8.45, h: 0, v: 3.37, rot: Q, scale: [0.9, 1, 0.84] },
      { id: 'nachtkastje', u: 7.65, h: 0, v: 4.17, rot: Q }, { id: 'tafellamp', u: 7.65, h: 0.53, v: 4.17, rot: 0, op: 'nachtkastje' },
      { id: 'kledingkast', u: 8.6, h: 0, v: 1.0, rot: Math.PI }, { id: 'kamerplant', u: 6.5, h: 0, v: 0.5, rot: 0 },
      { id: 'keukentafel', u: 6.0, h: 0, v: 5.9, rot: 0, fit: { b: 1.5, h: 0.75, d: 0.9 } }, { id: 'keukenstoel', u: 5.1, h: 0, v: 5.9, rot: 0 }, { id: 'keukenstoel', u: 6.9, h: 0, v: 5.9, rot: Math.PI },
      { id: 'keukenkast', u: 8.5, h: 0, v: 5.4, rot: Math.PI }, { id: 'fornuis', u: 8.5, h: 0, v: 6.2, rot: Math.PI }, { id: 'koelkast', u: 7.4, h: 0, v: 6.58, rot: Q },
      { id: 'lijst', prop: true, u: 5.0, h: 1.4, v: 6.925, rot: Q, op: 'wand' },
    ],
    growth: {},
    lights: [[3.0, 2.4, 2.3, 7], [7.5, 2.4, 2.2, 5], [6.0, 2.4, 5.8, 6]],
  };
}

export function makeSchuurPlan() {
  const W = 8, D = 6;
  return {
    name: "Tinus' schuur", interior: SCHUUR_INTERIOR, w: W, d: D, wallH: 2.6,
    rooms: [
      { name: 'werkplaats', x0: 0, x1: 5, z0: 0, z1: D, floor: 'tiles' },
      { name: 'slaaphoek', x0: 5, x1: W, z0: 0, z1: D, floor: 'laminate' },
    ],
    walls: [...OUTER(W, D), [5.0, 0, 5.0, 2.0], [5.0, 3.2, 5.0, D]],
    doors: [{ a: 'werkplaats', b: 'slaaphoek', gat: [5.0, 2.0, 5.0, 3.2] }],
    front: { x0: 1.2, x1: 2.2, h: 2.1 },
    spots: { door: { x: 1.7, z: D - 0.05 }, bed: { x: 5.6, z: 4.5 }, bench: { x: 3.0, z: 2.9 } },
    solids: [[0.05, 1.23, 0.67, 2.77], [0.05, 4.25, 0.35, 5.15], [0.2, 3.3, 0.8, 3.9], [2.1, 1.6, 3.9, 2.4], [6.0, 3.8, 7.0, 5.95], [7.14, 5.4, 7.66, 5.95], [7.3, 0.65, 7.9, 1.75], [7.27, 2.77, 7.73, 3.23]],
    use: { bed: { x: 5.6, z: 4.5 }, bench: { x: 3.0, z: 3.2 }, door: { x: 1.7, z: D - 0.8 } },
    entry: [1.7, D - 0.9],
    spawn: [[3.0, 4.0], [4.0, 3.5], [3.4, 4.8], [1.7, 3.2]],
    dressing: [
      { id: 'ladekast', u: 0.36, h: 0, v: 2.0, rot: 0 }, { id: 'buisradio', prop: true, u: 0.36, h: 0.74, v: 2.0, rot: 0, op: 'ladekast' },
      { id: 'boekenkast', prop: true, u: 0.2, h: 0, v: 4.7, rot: 0 }, { id: 'verhuisdozen', prop: true, u: 0.5, h: 0, v: 3.6, rot: 0 },
      { id: 'keukentafel', u: 3.0, h: 0, v: 2.0, rot: 0, fit: { b: 1.8, h: 0.9, d: 0.8 } },
      { id: 'keukenstoel', u: 2.5, h: 0, v: 2.75, rot: Q }, { id: 'keukenstoel', u: 3.5, h: 0, v: 2.75, rot: Q },
      { id: 'lijst', prop: true, u: 0.075, h: 1.4, v: 3.3, rot: 0, op: 'wand' },
      { id: 'bed', u: 6.5, h: 0, v: 4.87, rot: Q, scale: [0.9, 1, 0.84] }, { id: 'nachtkastje', u: 7.4, h: 0, v: 5.67, rot: Q }, { id: 'tafellamp', u: 7.4, h: 0.53, v: 5.67, rot: 0, op: 'nachtkastje' },
      { id: 'kledingkast', u: 7.6, h: 0, v: 1.2, rot: Math.PI }, { id: 'vloerlamp', u: 7.5, h: 0, v: 3.0, rot: 0 }, { id: 'kamerplant', u: 5.5, h: 0, v: 0.5, rot: 0 },
    ],
    growth: {},
    lights: [[3.0, 2.4, 2.8, 7], [6.5, 2.4, 2.8, 5]],
  };
}
