// Mensen die rondlopen in de binnenkant van een thuisplan (#1162, #1185): Oma Trijntje in haar huis, Lammert in zijn havenkantoor, Tinus in zijn
// schuur. Puur (geen THREE, geen DOM, geen opslag): een loopraster uit het plan (wanden en meubelvlakken, zoals clampToPlan ze ziet), een
// bereikbaarheid vanaf de ingang, en bewoners die met interiorwander.js over dat raster lopen, wachten en een volgende plek kiezen. Ze komen nooit
// in een wand of meubel en niet bij de deur of de plekken waar de speler verschijnt (die blijven vrij). Dezelfde bewoners en hetzelfde rooster
// zijn er voor elke speler (seed uit het plan); de bewoners geven geen voortgang of geld. Samen spelen: de binnenkant is van de speler zelf, dus
// ook de bewoners zijn lokaal; een medespeler ziet ze niet.
// scripts/homeplanfolk_test.mjs
import { makeWanderer, stepWanderer } from './interiorwander.js';
import { mulberry32 } from './rng.js';

export const FOLK_CELL = 0.25;
export const FOLK_R = 0.3; // de loopstraal van een bewoner, zoals PLAYER_R in interiorlayout.js
const WALL_T = 0.07; // halve dikte van een wand

// wie er woont: de rol voor het uiterlijk (interiornpc.js ROLES), de kamer waar hij begint en hoe lang hij blijft staan
export const FOLK = Object.freeze({
  'kamer-oma': [{ id: 'oma', naam: 'Oma Trijntje', role: 'oma', kamer: 'woonkamer', wacht: [3, 8] }],
  'kantoor-haven': [{ id: 'lammert', naam: 'Lammert', role: 'medewerker', kamer: 'kantoor', wacht: [2, 6] }],
  'schuur-tinus': [{ id: 'tinus', naam: 'Tinus', role: 'boer', kamer: 'werkplaats', wacht: [3, 9] }],
});
export const folkFor = (interior) => FOLK[interior] || [];

// het loopraster van een plan: vrije cellen (buiten wanden en meubelvlakken, met de straal van een bewoner) en de cellen die vanaf de ingang bereikbaar zijn
export function planWalkGrid(plan) {
  const nu = Math.ceil(plan.w / FOLK_CELL), nv = Math.ceil(plan.d / FOLK_CELL);
  const free = new Uint8Array(nu * nv);
  const dist2 = (u, v, x0, z0, x1, z1) => { const du = Math.max(x0 - u, 0, u - x1), dv = Math.max(z0 - v, 0, v - z1); return du * du + dv * dv; };
  for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) {
    const u = (i + 0.5) * FOLK_CELL, v = (k + 0.5) * FOLK_CELL;
    if (u < FOLK_R + 0.1 || u > plan.w - FOLK_R - 0.1 || v < FOLK_R + 0.2 || v > plan.d - FOLK_R - 0.1) continue;
    let ok = 1;
    for (const [x1, z1, x2, z2] of plan.walls) if (dist2(u, v, Math.min(x1, x2) - WALL_T, Math.min(z1, z2) - WALL_T, Math.max(x1, x2) + WALL_T, Math.max(z1, z2) + WALL_T) < FOLK_R * FOLK_R) { ok = 0; break; }
    if (ok) for (const [x0, z0, x1, z1] of plan.solids) if (dist2(u, v, x0, z0, x1, z1) < FOLK_R * FOLK_R) { ok = 0; break; }
    free[k * nu + i] = ok;
  }
  const grid = { free, nu, nv, H: { u0: 0, u1: plan.w, v0: 0, v1: plan.d } };
  // bereikbaar vanaf de ingang (4 buren)
  const seen = new Uint8Array(nu * nv);
  let i0 = Math.floor(plan.entry[0] / FOLK_CELL), k0 = Math.floor(plan.entry[1] / FOLK_CELL);
  if (!free[k0 * nu + i0]) { // de dichtstbijzijnde vrije cel
    let best = null;
    for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) if (free[k * nu + i]) { const d = (i - i0) ** 2 + (k - k0) ** 2; if (!best || d < best.d) best = { d, i, k }; }
    if (best) { i0 = best.i; k0 = best.k; }
  }
  if (free[k0 * nu + i0]) {
    const q = [[i0, k0]]; seen[k0 * nu + i0] = 1;
    for (let h = 0; h < q.length; h++) {
      const [i, k] = q[h];
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = k + dk;
        if (a < 0 || b < 0 || a >= nu || b >= nv || seen[b * nu + a] || !free[b * nu + a]) continue;
        seen[b * nu + a] = 1; q.push([a, b]);
      }
    }
  }
  return { grid, reach: { seen } };
}

// de beginplek van een bewoner: een bereikbare vrije cel in zijn kamer, ver van de ingang en de verschijnplekken (minstens 1,5 m)
export function startSpot(plan, grid, reach, kamer) {
  const room = plan.rooms.find((r) => r.name === kamer) || plan.rooms[0];
  const keep = [plan.entry, ...plan.spawn];
  let best = null;
  for (let k = 0; k < grid.nv; k++) for (let i = 0; i < grid.nu; i++) {
    if (!grid.free[k * grid.nu + i] || !reach.seen[k * grid.nu + i]) continue;
    const u = (i + 0.5) * FOLK_CELL, v = (k + 0.5) * FOLK_CELL;
    if (u <= room.x0 + 0.5 || u >= room.x1 - 0.5 || v <= room.z0 + 0.5 || v >= room.z1 - 0.5) continue;
    const far = Math.min(...keep.map(([x, z]) => Math.hypot(x - u, z - v)));
    if (far < 1.5) continue;
    // liefst dicht bij het midden van de kamer
    const mid = Math.hypot(u - (room.x0 + room.x1) / 2, v - (room.z0 + room.z1) / 2);
    if (!best || mid < best.mid) best = { u, v, mid };
  }
  return best ? [best.u, best.v] : null;
}

// de bewoners van een plan als lopers: { ...folk, w: wanderer } (leeg als er niemand woont of geen plek is)
export function makeFolk(plan, seed = 1) {
  const list = folkFor(plan.interior);
  if (!list.length) return [];
  const { grid, reach } = planWalkGrid(plan);
  const out = [];
  list.forEach((f, n) => {
    const at = startSpot(plan, grid, reach, f.kamer);
    if (!at) return;
    const rnd = mulberry32((seed ^ (n * 7919 + 17)) >>> 0);
    const w = makeWanderer(grid, reach, rnd, at[0], at[1]);
    w.wait = f.wacht[0] + rnd() * (f.wacht[1] - f.wacht[0]);
    out.push({ ...f, w });
  });
  return out;
}
// een stap: de bewoner loopt, wacht en kiest een nieuwe plek (altijd over het vrije raster); geeft de plek en de kijkrichting
export function stepFolk(folk, dt) {
  for (const f of folk) {
    stepWanderer(f.w, dt);
    f.u = f.w.u; f.v = f.w.v; f.moving = f.w.moving;
    f.yaw = -Math.atan2(f.w.hv, f.w.hu); // rotation.y van de figuur (het model kijkt langs +x)
  }
  return folk;
}
