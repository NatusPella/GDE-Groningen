// De plattegronden van de twee thuisstanden die een eigen binnenkant krijgen (#1372, bijbel 28-11 deel 3 par. 2.2): de hoeve (het tweede
// huis na A1) en het museum (het slot, F5). Tot nu toe bestonden ze alleen als voorwerpen in de flat (homegrowth.js GROWTH_PLACEMENT);
// hier zijn het echte ruimtes met eigen kamers, wanden, deuropeningen en meubels, in dezelfde vorm als flatplan.js (x langs de voorkant,
// z naar achteren, de voordeur in de achterwand z = d). Puur: geen THREE, geen wereld, geen opslag (scripts/homeplans_test.mjs).
// De 3D-kant is buildHomePlan3D in home3d.js; die plaatst de meubels uit het register van props en interieur (geen nieuwe assets).
// `interior` is de naam uit homebase.js: de hoeve en het museum zijn 'hoeve-woonkeuken' en 'museum-zaal'; de flat blijft makeFlatPlan.
// Samen spelen: de binnenkant is van de speler zelf (zijn eigen thuisstand, #429); een medespeler ziet alleen de buitenkant en loopt er
// niet in. Niets in een plan geeft geld of voortgang, en de flat blijft altijd bezoekbaar (homegrowth.js `eersteHuisBezoekbaar`).
import { homeGrowth } from './homegrowth.js';
import { closestPointOnSegment } from './util.js';
import { STEPS, stepDone } from './storyarc.js';
import { OMA_INTERIOR, HAVEN_INTERIOR, SCHUUR_INTERIOR, makeOmaPlan, makeHavenPlan, makeSchuurPlan } from './homeplans_verhaal.js';
export { OMA_INTERIOR, HAVEN_INTERIOR, SCHUUR_INTERIOR, makeOmaPlan, makeHavenPlan, makeSchuurPlan };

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
      [8.0, 5, 9.2, 5], [10.4, 5, W, 5],                 // voorkamer | bijkeuken (gat x 9,2 tot 10,4: breed genoeg om er met de botsing van het spel door te lopen)
    ],
    doors: [
      { a: 'gang', b: 'woonkeuken', gat: [1.0, 5, 2.2, 5] },
      { a: 'gang', b: 'slaapkamer', gat: [3.2, 6.3, 3.2, 7.5] },
      { a: 'slaapkamer', b: 'woonkeuken', gat: [5.0, 5, 6.2, 5] },
      { a: 'woonkeuken', b: 'voorkamer', gat: [7.0, 1.8, 7.0, 3.0] },
      { a: 'voorkamer', b: 'bijkeuken', gat: [9.2, 5, 10.4, 5] },
    ],
    front: { x0: 1.2, x1: 2.2, h: 2.1 },   // de voordeur in de achterwand (z = d), naar de erf
    spots: { door: { x: 1.7, z: D - 0.05 }, bed: { x: 6.6, z: 8.0 }, table: { x: 3.4, z: 2.7 }, stove: { x: 0.7, z: 0.6 } },
    // meubels als vaste dozen om omheen te lopen [x0, z0, x1, z1]
    solids: [[0.1, 0.1, 2.9, 1.0], [2.5, 2.1, 4.3, 3.4], [5.0, 0.1, 6.9, 0.8], [8.0, 0.1, 10.6, 1.1], [8.5, 3.4, 9.4, 4.4], [5.4, 7.2, 7.8, 8.9], [3.4, 7.9, 4.6, 8.9], [8.1, 5.1, 9.3, 5.8], [10.4, 7.6, 11.9, 8.9]],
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
      { id: 'salontafel', u: 9.0, h: 0, v: 3.9, rot: 0, fit: { b: 0.8, h: 0.45, d: 0.8 } },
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
    solids: [[2.8, 2.2, 4.4, 3.8], [9.2, 2.2, 11.6, 3.8], [11.0, 7.6, 13.4, 9.0], [1.0, 7.4, 3.4, 8.4], [10.0, 6.1, 10.6, 6.7]],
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

export const HOME_PLANS = Object.freeze({ [HOEVE_INTERIOR]: makeHoevePlan, [MUSEUM_INTERIOR]: makeMuseumPlan, [OMA_INTERIOR]: makeOmaPlan, [HAVEN_INTERIOR]: makeHavenPlan, [SCHUUR_INTERIOR]: makeSchuurPlan });
// Het plan van een interieurnaam uit homebase.js, of null voor de flat en de varianten zonder eigen plan.
export function planForInterior(interior) { const f = HOME_PLANS[interior]; return f ? f() : null; }

// Welke thuisstand mag deze binnenkant betreden? De hoeve is open zodra het tweede huis er is, het museum bij het slot; de flat blijft
// altijd bezoekbaar. snap: de verhaalmomentopname ({ done, completed }, zie homegrowth.js).
// De verhaalthuizen (homebase.js fromStep): open zodra het verhaal er woont en daarna altijd (een huis dat je kende blijft bezoekbaar).
export const STORY_HOME_FROM = Object.freeze({ [OMA_INTERIOR]: 'M07', [HAVEN_INTERIOR]: 'M13', [SCHUUR_INTERIOR]: 'M17' });
function storyReached(snap, id) {
  const k = STEPS.findIndex((s) => s.id === id);
  if (k < 0) return false;
  const done = new Set(snap && Array.isArray(snap.done) ? snap.done : []);
  const passed = new Set(snap && Array.isArray(snap.completed) ? snap.completed : []);
  for (let i = k; i < STEPS.length; i++) if (stepDone(i, (x) => done.has(x), (x) => passed.has(x))) return true;
  return false;
}
export function interiorOpen(interior, snap) {
  if (STORY_HOME_FROM[interior]) return storyReached(snap, STORY_HOME_FROM[interior]);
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

// ---- de ingang in de wereld en het lopen binnen (#1372; de levende kant is homeplanlive.js) ----
// Waar je naar binnen gaat. De hoeve: het erf van Hoeve Zeldenrust (percelen.js SCHENK_ERVEN, lat en lon); het museum: de plek van het Groninger Museum
// (landmark). De echte voordeur in het gebouw is een keuze van de eigenaar (thuis = hoeve of niet, en waar het museum staat): tot dan staat de ingang als
// "voordeur" op het eerste vrije punt bij het erf of de landmark (entryPoint). Zonder die keuze verandert er niets aan thuis, slapen of opslaan.
export const PLAN_ENTRANCES = Object.freeze({
  [HOEVE_INTERIOR]: Object.freeze({ naam: 'Hoeve Zeldenrust', label: 'Naar binnen', sub: 'De hoeve van Oom Hindrik', wgs: [53.4135, 6.5905] }),
  [MUSEUM_INTERIOR]: Object.freeze({ naam: 'Het museum', label: 'Naar binnen', sub: 'Het museum met jullie verzameling', landmark: 'Groninger Museum' }),
  // de verhaalthuizen (#1185): vaste punten bij de plek van het verhaal; de echte voordeur in een gebouw is een keuze van de eigenaar
  [OMA_INTERIOR]: Object.freeze({ naam: 'Oma Trijntjes huis', label: 'Naar binnen', sub: 'Bij Oma aan de Noorderhaven', wgs: [53.2210, 6.5655] }),
  [HAVEN_INTERIOR]: Object.freeze({ naam: 'Het havenkantoor', label: 'Naar binnen', sub: 'Lammerts kantoor in de Eemshaven', wgs: [53.4395, 6.835] }),
  [SCHUUR_INTERIOR]: Object.freeze({ naam: "Tinus' schuur", label: 'Naar binnen', sub: 'De schuur bij Zuidhorn', wgs: [53.2455, 6.3980] }),
});
export const PLAN_STAGE_LIFT = 55;       // m boven de grond: de binnenkant hangt in de lucht boven de ingang, zoals de flat (geen botsing met het erf eronder)
export const PLAN_DOOR_R = 1.5;          // m van de deurplek (plan.use.door) waar E je naar buiten brengt
export const PLAN_ENTRY_R = 2.6;         // m van de voordeur buiten waar E je naar binnen brengt

// Het eerste vrije punt rond (cx, cy): niet in water, niet in of vlak bij een gebouw, op groeiende afstand van `van` tot `tot` m, rondom in 16 richtingen.
// free(x, y) -> boolean levert de wereld; puur en vast (geen toeval), dus dezelfde plek voor elke speler.
export function entryPoint(cx, cy, free, { van = 4, tot = 70, stap = 3 } = {}) {
  for (let r = van; r <= tot; r += stap) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, x = Math.round((cx + Math.cos(a) * r) * 10) / 10, y = Math.round((cy + Math.sin(a) * r) * 10) / 10;
      if (free(x, y)) return { x, y, angle: Math.atan2(cy - y, cx - x) };
    }
  }
  return null;
}

// De plaats van een plan in de lucht boven de ingang: de oorsprong (0, 0) van het plan ligt zo dat de voordeur (x 1,2 tot 2,2 in de achterwand) op de ingang uitkomt.
export function planStage(plan, door, groundY = 0) {
  const f = plan.front, dx = f ? (f.x0 + f.x1) / 2 : 1.7;
  return { ox: door.x - dx, oy: door.y - plan.d, floorY: groundY + PLAN_STAGE_LIFT, angle: 0 };
}
export const planToLocal = (st, x, y) => ({ lx: x - st.ox, lz: y - st.oy });
export const planToWorld = (st, lx, lz) => [st.ox + lx, st.oy + lz];

// Binnen blijven: de speler (straal r) blijft binnen de buitenmuren, schuift langs wanden en meubels (dezelfde regel als home.js clampToFlat). De voorkant
// z = 0 is open voor de camera, dus daar stopt de vloer. Geeft { lx, lz }; het gat van een deuropening is gewoon leeg in plan.walls.
export function clampToPlan(plan, lx, lz, r = 0.32) {
  const box = () => { lx = Math.max(r + 0.1, Math.min(plan.w - r - 0.1, lx)); lz = Math.max(r + 0.2, Math.min(plan.d - r - 0.1, lz)); };
  box();
  for (let pass = 0; pass < 2; pass++) {
    for (const [x1, z1, x2, z2] of plan.walls) {
      const c = closestPointOnSegment(lx, lz, x1, z1, x2, z2);
      if (c.dist2 >= (r + 0.07) ** 2) continue;
      const d = Math.sqrt(c.dist2) || 1e-4, k = (r + 0.07 - d) / d;
      lx += (lx - c.x) * k; lz += (lz - c.y) * k;
    }
    for (const [x0, z0, x1, z1] of plan.solids) {
      const cx = Math.max(x0, Math.min(x1, lx)), cz = Math.max(z0, Math.min(z1, lz)), dx = lx - cx, dz = lz - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-4) {
        const o = [[lx - x0, -1, 0], [x1 - lx, 1, 0], [lz - z0, 0, -1], [z1 - lz, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        lx += o[1] * (o[0] + r); lz += o[2] * (o[0] + r);
      } else { lx += dx / d * (r - d); lz += dz / d * (r - d); }
    }
    box();
  }
  return { lx, lz };
}
// Staat de speler bij de voordeur van binnen (E: naar buiten)?
export const planDoorUse = (plan, lx, lz) => !!plan.use && !!plan.use.door && Math.hypot(lx - plan.use.door.x, lz - plan.use.door.z) <= PLAN_DOOR_R;
// Welk plan hoort bij een voordeur buiten waar de speler nu staat? entries: { [interior]: { x, y } } (de plekken in de wereld). { interior, naam, label, sub, x, y } of null.
export function entranceNear(entries, x, y, snap) {
  for (const [interior, e] of Object.entries(entries || {})) {
    if (!e || !PLAN_ENTRANCES[interior] || !interiorOpen(interior, snap)) continue;
    if (Math.hypot(e.x - x, e.y - y) <= PLAN_ENTRY_R) return { interior, ...PLAN_ENTRANCES[interior], x: e.x, y: e.y };
  }
  return null;
}
