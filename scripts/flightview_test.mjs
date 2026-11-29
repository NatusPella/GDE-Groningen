// Hoog vliegen (29-11, flightview.js): mist, bereik en tegelstroom boven 50 tot 800 m.
//   node scripts/flightview_test.mjs [--full] [--table]
// Deel A (puur): per zichtafstandtrap de mist (near/far) tegenover de afstand tot de grond bij 30 tot 90 graden kijkhoek; de grond
//   recht onder en schuin moet zichtbaar zijn (mistfactor onder de drempel), op Ultra loopt far tot minstens 3 x de hoogte (plafond 6 km).
// Deel B (simulatie met de echte TileStore.prefetch en de echte streambudget-/lodstable-regels): vijf minuten vliegen met bochten en
//   een rondje terug; we tellen de gaten (momenten waarop onder de camera of in de zichtstraal geen verre-laagtegel staat) en de
//   laad-/ontlaadcycli per tegel (flikker). "oud" is het gedrag van voor 29-11 (vaste straal 1500 m, snelheid tot 80 m/s, lead 250 m,
//   bereik = zichtafstand), "nieuw" het gedrag met flightview.js.
import './node3d.mjs';
import { flightBlend, flightReach, flightFog, flightCameraFar, stepReach, flightPrefetchRadius, flightFarBudget } from '../game/js/flightview.js';
import { fogRange, VIEW_DISTANCES, detailDistanceFor } from '../game/js/viewdist.js';
import { TileStore } from '../game/js/tilestore.js';
import { tileKey, tileIndexOf, tileOriginX, tileOriginY, tileIndexX, tileIndexY, TILE_M } from '../game/js/gdt.js';
import './node3d.mjs';
const { lodRanges } = await import('../game/js/farlod.js');
import { advanceStreamAhead, createStreamAhead } from '../game/js/streambudget.js';
import { farBuildDist } from '../game/js/lodstable.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const FULL = process.argv.includes('--full'), TABLE = process.argv.includes('--table');
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fogFactor = (fog, d) => ss(fog.near, fog.far, d); // THREE.Fog: smoothstep(near, far, diepte)

// ------------------------------------------------------------------ A: de mist
const TIERS = [['kort', 'Laag'], ['normaal', 'Middel'], ['ver', 'Hoog'], ['heelver', 'Ultra']];
const HEIGHTS = [50, 100, 150, 200, 300, 450, 600, 800];
const rows = [];
for (const [setting, label] of TIERS) {
  const view = VIEW_DISTANCES[setting], draw = detailDistanceFor(setting === 'kort' ? 'laag' : 'hoog', view);
  const base = fogRange(view, draw);
  let prevFar = 0;
  for (const h of HEIGHTS) {
    const reach = flightReach(view, h), fog = flightFog(base, view, h, reach);
    ok(Number.isFinite(fog.near) && Number.isFinite(fog.far) && fog.near < fog.far, `${label} ${h} m: near < far`, JSON.stringify(fog));
    ok(fog.far >= base.far - 1e-6 && fog.near >= base.near - 1e-6, `${label} ${h} m: de mist wordt nooit dichter dan op de grond`);
    ok(fog.far >= prevFar - 1e-6, `${label}: far groeit mee met de hoogte (${h} m)`, `${fog.far} < ${prevFar}`);
    prevFar = fog.far;
    // de grond recht onder (90 graden) en schuin (60, 45, 30 graden) bij de gewone mist (oud) en de nieuwe
    const slant = (deg) => h / Math.sin(deg * Math.PI / 180);
    const nu = {}, oud = {};
    for (const deg of [90, 60, 45, 30]) { nu[deg] = fogFactor(fog, slant(deg)); oud[deg] = fogFactor(base, slant(deg)); }
    rows.push({ label, h, oud90: oud[90], nu90: nu[90], oud45: oud[45], nu45: nu[45], oud30: oud[30], nu30: nu[30], far: Math.round(fog.far), reach: Math.round(reach) });
    // de grond recht onder moet zichtbaar zijn voor wie er iets van wil zien (Laag mag minder)
    if (setting !== 'kort') ok(nu[90] <= 0.55, `${label} ${h} m: de grond recht onder is niet weg in de mist`, nu[90].toFixed(2));
    if (setting === 'heelver') {
      ok(fog.far >= Math.min(6000, 3 * h) - 1e-6, `Ultra ${h} m: far >= 3 x hoogte (tot 6 km)`, String(fog.far));
      ok(nu[90] <= 0.15 && nu[45] <= 0.45, `Ultra ${h} m: recht onder en onder 45 graden is de wereld te zien`, `${nu[90].toFixed(2)} / ${nu[45].toFixed(2)}`);
      ok(nu[30] < oud[30] || oud[30] < 0.05, `Ultra ${h} m: schuin kijken is niet dichter dan voor 29-11`);
    }
  }
  // op de grond verandert er niets (blend 0)
  const g = flightFog(base, view, 5);
  ok(g.far === base.far && g.near === base.near, `${label}: op de grond blijft de mist zoals hij was`);
  ok(flightBlend(0) === 0 && flightBlend(500) === 1, `${label}: blend loopt van 0 naar 1`);
  // near/far-verhouding voor de dieptebuffer: far-plane is eindig en groeit met de mist
  for (const h of [100, 400, 800]) {
    const reach = flightReach(view, h), fog = flightFog(base, view, h, reach), cf = flightCameraFar(Math.max(draw * 1.4, view * 1.4), view, h, reach, fog.far);
    ok(cf >= fog.far, `${label} ${h} m: de far-plane dekt de mist`, `${cf} < ${fog.far}`);
    ok(cf / 0.5 < 40000, `${label} ${h} m: far/near blijft binnen wat de 24-bits dieptebuffer aankan`, String(cf));
  }
}
// bereik: Laag niets, Ultra het meest, gehele reeks begrensd
ok(flightReach(150, 600) === 0, 'Laag: geen extra bereik (mag minder)');
ok(flightReach(900, 600) > flightReach(600, 600) && flightReach(600, 600) > flightReach(350, 600), 'het bereik groeit met de stand');
ok(flightReach(900, 5000) <= 700, 'het bereik is begrensd (geheugen)');
{ // hysterese: snel groeien, langzaam krimpen
  let r = 0; for (let i = 0; i < 60; i++) r = stepReach(r, 450, 1 / 30);
  const up = r; let d = r; for (let i = 0; i < 30; i++) d = stepReach(d, 0, 1 / 30);
  ok(up >= 300, 'het bereik groeit in twee seconden naar bijna het doel', String(up));
  ok(d > up - 15, 'het bereik krimpt langzaam (geen vallen in een bocht)', `${up} -> ${d}`);
}
ok(flightPrefetchRadius(900, 450) > 1500 && flightPrefetchRadius(900, 0) === 1500 + 0 || flightPrefetchRadius(900, 0) >= 1500, 'de tegelstraal dekt de verre laag');
ok(flightPrefetchRadius(900, 450) >= lodRanges(900 + 450).start + 500, 'de tegelstraal ligt voorbij de bouwafstand van de verre laag');
if (TABLE) { console.log('trap     h   oud90 nu90 | oud45 nu45 | oud30 nu30 | far   bereik'); for (const r of rows) console.log(`${r.label.padEnd(6)} ${String(r.h).padStart(4)}  ${r.oud90.toFixed(2)} ${r.nu90.toFixed(2)} | ${r.oud45.toFixed(2)} ${r.nu45.toFixed(2)} | ${r.oud30.toFixed(2)} ${r.nu30.toFixed(2)} | ${String(r.far).padStart(5)} ${r.reach}`); }

// ------------------------------------------------------------------ B: de vlucht
const CELL = 320, FAR_BUILD_MS_DEFAULT = 25, FAR_BUDGET_MS = 2.5, COOL_S = 3, FPS = 30, LOAD_MS = 400, RAW = 35000;
function makeIndex(half) {
  const tiles = {};
  const [i0, j0] = tileIndexOf(0, 0);
  for (let i = i0 - half; i <= i0 + half; i++) for (let j = j0 - half; j <= j0 + half; j++) tiles[tileKey(i, j)] = { i, j, pack: 'a', off: 0, len: 10, raw: RAW };
  return { packs: { a: { file: 'a.gdp', size: 10 } }, tiles };
}
const rectDist = (c, px, py) => Math.hypot(Math.max(c.x0 - px, 0, px - c.x1), Math.max(c.y0 - py, 0, py - c.y1));

// route: rechtdoor met bochten van 90 en 180 graden, steeds op een andere koers, zodat dezelfde tegels terugkomen
function routeHeading(t, seed) { return seed + Math.floor(t / 25) % 7 * 1.9 + Math.sin(t / 9) * 0.35; }

async function flight({ mode, setting, h, speed, seconds = 300 }) {
  const view = VIEW_DISTANCES[setting], draw = detailDistanceFor('hoog', view);
  const index = makeIndex(14);
  let simMs = 0;
  const pending = [];
  const source = { read: () => new Promise((resolve) => pending.push({ due: simMs + LOAD_MS, resolve })), readAll: async () => new Uint8Array() };
  const store = new TileStore({ source, index, decode: async () => ({ ok: true }), now: () => simMs });
  const loads = new Map(); // tegel -> aantal keren geladen
  store.on('tile', (_t, key) => loads.set(key, (loads.get(key) || 0) + 1));
  const farLoads = new Map();
  const cells = new Map(); // verre-lagetegel: { built, job, cool }
  const ahead = createStreamAhead();
  let x = 0, y = 0, reach = 0, frames = 0, gapFrames = 0, holeSum = 0, holeFrames = 0, farBuilds = 0, maxMissing = 0;
  const dt = 1 / FPS, ranges = (v) => lodRanges(v);
  const speedCap = mode === 'oud' ? 80 : 130, leadCap = mode === 'oud' ? 250 : 400;
  let px = 0, py = 0, pvx = 0, pvy = 0;
  // inlopen: de speler start op de grond en klimt in 5 s naar h, zodat de eerste tegels er zijn zoals in het spel
  for (let f = 0; f < seconds * FPS; f++) {
    const t = f / FPS;
    simMs = t * 1000;
    const hh = h * Math.min(1, t / 5);
    const hd = routeHeading(t, 0.4), vx = Math.cos(hd) * speed, vy = Math.sin(hd) * speed;
    x += vx * dt; y += vy * dt;
    const rawVx = (x - px) / dt, rawVy = (y - py) / dt; px = x; py = y; pvx = rawVx; pvy = rawVy;
    const sp = Math.hypot(rawVx, rawVy), k = sp > speedCap ? speedCap / sp : 1;
    advanceStreamAhead(ahead, x, y, dt, { maxSpeed: speedCap, maxLead: leadCap });
    const target = mode === 'oud' ? 0 : flightReach(view, hh);
    reach = stepReach(reach, target, dt);
    const opts = { vx: rawVx * k, vy: rawVy * k };
    if (mode === 'nieuw' && reach > 1) Object.assign(opts, { radius: flightPrefetchRadius(view, reach), ahead: 14 });
    store.prefetch(x, y, opts);
    // de laadtijd: wat verlopen is komt binnen
    for (let i = pending.length - 1; i >= 0; i--) if (pending[i].due <= simMs) { pending[i].resolve(new Uint8Array(10)); pending.splice(i, 1); }
    await new Promise((r) => setImmediate(r));
    // --- de verre laag (farlod.js update): dezelfde afstanden, bouwtijd per cel als model
    const viewNow = view + reach, { start, drop } = ranges(viewNow);
    const lead = ahead.lead > 0 ? { x: ahead.x + ahead.dirX * ahead.lead, y: ahead.y + ahead.dirY * ahead.lead } : null;
    const reachCells = Math.ceil((drop + CELL) / CELL);
    const ci0 = Math.floor(x / CELL) - reachCells, cj0 = Math.floor(y / CELL) - reachCells;
    const queue = [];
    for (let ci = ci0; ci <= ci0 + 2 * reachCells; ci++) for (let cj = cj0; cj <= cj0 + 2 * reachCells; cj++) {
      const key = ci + ',' + cj;
      let c = cells.get(key);
      const cx0 = ci * CELL, cy0 = cj * CELL;
      const probe = { x0: cx0, y0: cy0, x1: cx0 + CELL, y1: cy0 + CELL };
      const d = rectDist(probe, x, y);
      const dA = lead ? farBuildDist(d, rectDist(probe, lead.x, lead.y)) : d;
      const [ti, tj] = tileIndexOf(cx0 + CELL / 2, cy0 + CELL / 2), tileReady = store.ready(tileKey(ti, tj));
      if (c && c.built && !tileReady) { cells.delete(key); c = null; } // dropStreamTile: de cel gaat met zijn tegel weg
      if (dA < start) {
        if (tileReady && !c) { c = { built: false, job: FAR_BUILD_MS, dist: dA, cool: 0, x0: cx0, y0: cy0 }; cells.set(key, c); }
        if (c) { c.dist = dA; c.cool = 0; if (!c.built) queue.push(c); }
      } else if (dA > drop && c) {
        if (!c.built) cells.delete(key);
        else { c.cool = (c.cool || 0) + dt; if (c.cool >= COOL_S) cells.delete(key); }
      }
    }
    queue.sort((a, b) => a.dist - b.dist);
    let budget = mode === 'oud' ? FAR_BUDGET_MS : flightFarBudget(hh, Math.hypot(rawVx, rawVy));
    for (const c of queue) {
      if (budget <= 0) break;
      const use = Math.min(budget, c.job); c.job -= use; budget -= use;
      if (c.job <= 0) { c.built = true; farBuilds++; const key = c.x0 + ',' + c.y0; farLoads.set(key, (farLoads.get(key) || 0) + 1); }
    }
    if (t < 20) continue; // de eerste seconden zijn het opstarten
    // --- gaten: wat de speler MOET zien (zichtstraal) en wat er recht onder de camera staat
    const need = view + reach * 0.8; // wat de mist laat zien: het bereik loopt mee, de rand is dan al grotendeels weggemist
    let missing = 0, total = 0, under = false;
    const r2 = Math.ceil(need / CELL) + 1;
    for (let ci = Math.floor(x / CELL) - r2; ci <= Math.floor(x / CELL) + r2; ci++) for (let cj = Math.floor(y / CELL) - r2; cj <= Math.floor(y / CELL) + r2; cj++) {
      const probe = { x0: ci * CELL, y0: cj * CELL, x1: ci * CELL + CELL, y1: cj * CELL + CELL };
      const d = rectDist(probe, x, y);
      if (d > need) continue;
      const [ti, tj] = tileIndexOf(probe.x0 + CELL / 2, probe.y0 + CELL / 2);
      if (!index.tiles[tileKey(ti, tj)]) continue;
      total++;
      const c = cells.get(ci + ',' + cj);
      const here = !!(c && c.built);
      if (!here) { missing++; if (d < 200 + hh * 0.5) under = true; }
    }
    frames++; holeSum += total ? missing / total : 0; if (missing) holeFrames++; if (under) gapFrames++; maxMissing = Math.max(maxMissing, missing);
  }
  let maxTileCycles = 0, maxFarCycles = 0;
  for (const v of loads.values()) maxTileCycles = Math.max(maxTileCycles, v);
  for (const v of farLoads.values()) maxFarCycles = Math.max(maxFarCycles, v);
  const min = seconds / 60;
  return { gap: gapFrames / frames, hole: holeSum / frames, holeFrames: holeFrames / frames, farBuilds, cyclesPerMin: Math.max(0, maxTileCycles - 1) / min, farCyclesPerMin: Math.max(0, maxFarCycles - 1) / min, maxMissing, tilesLoaded: loads.size, evictions: store.stats.evictions };
}

const combos = FULL
  ? ['heelver', 'ver'].flatMap((s) => [100, 300, 600].flatMap((h) => [0, 30, 60, 120].map((v) => [s, h, v])))
  : [['heelver', 100, 60], ['heelver', 300, 120], ['heelver', 600, 90], ['ver', 300, 60]];
let FAR_BUILD_MS = FAR_BUILD_MS_DEFAULT;
const out = [];
for (const zwaar of [false, true]) for (const [setting, h, speed] of combos) {
  FAR_BUILD_MS = zwaar ? 50 : FAR_BUILD_MS_DEFAULT; // zwaar: een dichte stadstegel kost het dubbele om te bouwen
  const secs = FULL ? 300 : 120;
  const oud = await flight({ mode: 'oud', setting, h, speed, seconds: secs });
  const nieuw = await flight({ mode: 'nieuw', setting, h, speed, seconds: secs });
  out.push({ setting, h, speed, oud, nieuw });
  const f = (r) => `gat ${(r.gap * 100).toFixed(1)}% leeg ${(r.hole * 100).toFixed(1)}% cyclus/min ${r.cyclesPerMin.toFixed(1)}/${r.farCyclesPerMin.toFixed(1)} tegels ${r.tilesLoaded}`;
  if (TABLE || FULL) console.log(`${zwaar ? "zwaar " : "      "}${setting.padEnd(7)} h=${String(h).padStart(3)} v=${String(speed).padStart(3)} | oud ${f(oud)} | nieuw ${f(nieuw)}`);
  // het gedrag dat we beloven: nooit een gat onder de camera, minder leeg in het zicht, geen flikker
  ok(nieuw.gap <= 0.02, `${setting} h=${h} v=${speed}: geen gat onder de camera`, `${(nieuw.gap * 100).toFixed(1)}%`);
  ok(nieuw.hole <= Math.max(0.05, oud.hole) && (!zwaar || nieuw.hole <= 0.05), `${setting} h=${h} v=${speed}: niet meer leeg in het zicht dan voor 29-11`, `${(nieuw.hole * 100).toFixed(1)} vs ${(oud.hole * 100).toFixed(1)}`);
  ok(nieuw.cyclesPerMin <= 1.0001, `${setting} h=${h} v=${speed}: hoogstens 1 laadcyclus per tegel per minuut`, nieuw.cyclesPerMin.toFixed(2));
  ok(nieuw.farCyclesPerMin <= 3, `${setting} h=${h} v=${speed}: de verre laag bouwt een tegel hoogstens 3 keer per minuut opnieuw`, nieuw.farCyclesPerMin.toFixed(2));
  ok(nieuw.tilesLoaded * RAW < 28e6, `${setting} h=${h} v=${speed}: het tegelgeheugen blijft onder het budget`, String(nieuw.tilesLoaded));
}

console.log(fails ? `${fails} van ${n} controles MISLUKT` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
