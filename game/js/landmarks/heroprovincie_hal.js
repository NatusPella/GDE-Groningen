import { HC, G_PLAIN, G_METAL, G_GLASS, G_LIT, IC, ccw, polyArea, insetPoly, edgeFrames, prism, pipe, strut, hoop, shaftLadder, platedShell, warnLights, railing, hvacUnit, windowBand, sheetRibs, wallLadder } from './heroprovincie_kit.js';
import { stackAt } from './heroprovincie_rond.js';
import { hash2 } from '../rng.js';

// Hero-landmarks provincie: the building families on a true outline (docs/LANDMARKS-HERO-PROVINCIE.md): power and boiler halls, gas
// units, data centres, factory halls, process towers, pumping stations, the fish auction, the visitor centre, hangars.
// All of them stand on the data's outline (P.poly, the model's frame, simplified to a few dozen points), so the footprint is the
// real one and not its bounding rectangle. Closed solids only (herokit.js), generators that yield between parts.

const TAU = Math.PI * 2;
// the room the roof furniture needs under the model height: a hall is built to H - 0.25 - gear and the units stand on its slab
const gear = (H) => Math.max(1.0, Math.min(2.6, H * 0.1));
// the most the roof furniture may rise over the slab (the model height stays within 5%)
const roofMax = (H) => gear(H) + H * 0.03;
// the first (x, z, w, d) of a list of candidate rectangles that lies inside the outline, else null
const fitRect = (poly, list) => list.find(([x, z, w, d]) => rectIn(poly, x, z, w, d)) || null;
export const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const perimeter = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; };
const bounds = (poly) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0, x1, z0, z1 }; };
// a rectangle (x, z, w, d) lies inside the outline (all four corners)
const rectIn = (poly, x, z, w, d) => inPoly(poly, x - w / 2, z - d / 2) && inPoly(poly, x + w / 2, z - d / 2) && inPoly(poly, x + w / 2, z + d / 2) && inPoly(poly, x - w / 2, z + d / 2);

// The walls of a hall: the prism on the outline, sheet ribs and window bands per edge, a plinth band, roller doors, downpipes, a parapet
// and the roof slab. o: { y0, h, clad, rib, ribStep, ribBudget, bands: [[y, h]], doors, parapet, cap, roofColor, plinth }
export function* hallShell(B, poly, o) {
  const y0 = o.y0 ?? 0, h = o.h, top = y0 + h;
  prism(B, poly, y0, top, o.clad ?? IC.cladGrey, o.group ?? G_PLAIN, 0.05);
  const edges = edgeFrames(poly);
  const per = perimeter(poly);
  const step = B.hero && o.ribs !== false ? Math.max(o.ribStep ?? 0.35, (per * 12) / Math.max(500, o.ribBudget ?? 9000)) : 0;
  yield;
  let ei = 0;
  for (const e of edges) {
    const { F, len } = e;
    if (B.hero && step > 0 && len > 3) { const cols = o.frameBay ? frameColumns(len, o.frameBay * (B.hero ? 1 : 2)) : []; sheetRibs(B, F, 0.9, len - 0.9, y0 + 0.9, top - 0.2, step, o.rib ?? IC.cladWhite, 0.07, 0.12, (a, b) => cols.some(([c0, c1]) => a < c1 && b > c0)); }
    if (len > 3) B.fbox(F, 0.2, len - 0.2, y0, y0 + 0.9, 0, 0.08, IC.concreteDark, G_PLAIN, 0.04); // plinth
    if (B.hero && len > 4) for (const [by, bh] of o.bands || []) windowBand(B, F, 1.0, len - 1.0, y0 + by, bh, 1.4, o.bandPitch ?? 3.0);
    if (!B.hero && len > 4) for (const [by, bh] of o.bands || []) B.fbox(F, 1.0, len - 1.0, y0 + by, y0 + by + bh, -0.05, 0.03, IC.glass, G_GLASS);
    if (B.hero && len > 8 && (o.doors ?? 0) > 0) {
      const nd = Math.min(o.doors, Math.floor(len / 14));
      for (let k = 0; k < nd; k++) { const a = (len / (nd + 1)) * (k + 1); B.fbox(F, a - 2.2, a + 2.2, y0, y0 + 4.6, -0.1, 0.12, IC.steelDark, G_METAL); for (let s = 0; s < 8; s++) B.fbox(F, a - 2.1, a + 2.1, y0 + 0.3 + s * 0.55, y0 + 0.4 + s * 0.55, 0.12, 0.16, IC.steelLight, G_METAL); B.fbox(F, a - 2.6, a + 2.6, y0 + 4.6, y0 + 4.9, 0, 0.3, IC.steel, G_METAL); }
    }
    if (B.hero && len > 10) for (let a = 5; a < len - 3; a += 9) strut(B, [F.o[0] + F.u[0] * a + F.n[0] * 0.14, y0 + 0.3, F.o[2] + F.u[2] * a + F.n[2] * 0.14], [F.o[0] + F.u[0] * a + F.n[0] * 0.14, top - 0.4, F.o[2] + F.u[2] * a + F.n[2] * 0.14], 0.13, IC.zinc, G_METAL); // downpipes
    if (o.parapet !== false && len > 2) B.fbox(F, 0.2, len - 0.2, top + 0.25, top + 0.25 + (o.parapet ?? 0.8), -0.35, 0, o.cap ?? IC.steelLight, G_PLAIN, 0.03);
    if (++ei % 2 === 0) yield;
  }
  prism(B, poly, top, top + 0.25, o.roofColor ?? IC.roofGrey, G_PLAIN, 0.04); // the roof slab on the true outline
  yield;
  return { top: top + 0.25, edges };
}

// Rooftop furniture on a flat roof: units, skylights, pipe runs; count and placement by hash of the position (deterministic)
export function* roofFurniture(B, poly, y, { units: unitsWanted = 20, skylights = 0, seed = 1, pipes = true, spacing = 7, maxH = 2.0 } = {}) {
  const uh = Math.min(1.6, maxH - 0.2), sh = Math.min(0.7, maxH - 0.15);
  const units = B.hero ? unitsWanted : Math.ceil(unitsWanted * 0.25);
  const bd = bounds(poly), ins = insetPoly(poly, 2.5);
  let placed = 0;
  const cols = Math.max(2, Math.floor((bd.x1 - bd.x0) / spacing)), rows = Math.max(2, Math.floor((bd.z1 - bd.z0) / spacing));
  const cells = [], rects = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = bd.x0 + ((i + 0.5) * (bd.x1 - bd.x0)) / cols, z = bd.z0 + ((j + 0.5) * (bd.z1 - bd.z0)) / rows;
    if (rectIn(ins, x, z, 5, 4)) cells.push([x, z, hash2(x * 0.37 + seed, z * 0.53 - seed)]);
  }
  cells.sort((a, b) => a[2] - b[2]);
  for (const [x, z, hsh] of cells) {
    if (placed >= units) break;
    const kind = hsh * 7 % 1;
    if (skylights && placed < skylights) { B.blk(x, y, z, 4.4, sh, 2.2, 0, IC.glass, G_GLASS); B.blk(x, y + sh, z, 4.6, 0.12, 2.4, 0, IC.steelLight, G_METAL); }
    else if (kind < 0.5) hvacUnit(B, x, y, z, 3.4, uh, 2.4, 0, IC.cladGrey);
    else if (kind < 0.8) { B.frus(x, y, z, 1.1, 1.1, uh * 0.9, B.sides(14), IC.steelLight, G_METAL); B.frus(x, y + uh * 0.9, z, 1.25, 0.5, Math.min(0.4, uh * 0.2), B.sides(14), IC.steel, G_METAL); }
    else { const bh = Math.min(1.2, uh * 0.75); B.blk(x, y, z, 2.0, bh, 1.6, 0.2, IC.cladWhite, G_PLAIN); for (let k = 0; k < 4; k++) strut(B, [x - 0.8 + k * 0.5, y + bh, z - 0.7], [x - 0.8 + k * 0.5, y + bh, z + 0.7], 0.05, IC.steelDark); }
    rects.push([x, z]);
    placed++;
    if (placed % 10 === 0) yield;
  }
  if (pipes && B.hero) for (let k = 0; k < 4 && k < cells.length - 1; k++) { const a = cells[k], b = cells[k + 1]; { const o = k * 0.5; strut(B, [a[0], y + 0.25 + k * 0.1, a[1] + o], [b[0] + o, y + 0.25 + k * 0.1, a[1] + o], 0.16, IC.steel, G_METAL); strut(B, [b[0] + o, y + 0.25 + k * 0.1, a[1] + o + 0.2], [b[0] + o, y + 0.25 + k * 0.1, b[1] + o], 0.16, IC.steel, G_METAL); } }
  yield;
  return rects;
}

// where the steel-frame columns of an edge stand ([a0, a1] intervals along u): the sheet ribs keep clear of them (no coplanar sides)
export function frameColumns(len, bay) { const n = Math.max(1, Math.round(len / bay)), pitch = len / n, out = []; if (len < bay) return out; for (let i = 0; i <= n; i++) { const a = Math.min(len - 0.45, Math.max(0.45, i * pitch)); out.push([a - 0.3, a + 0.3]); } return out; }

// A steel frame on a facade: columns every `bay` with diagonals in some bays and girts every `lift` (boiler houses and process towers)
export function* steelFrame(B, poly, y0, y1, { bay: bay0 = 8, lift: lift0 = 10, depth = 0.55, color = IC.steelDark, diag = 3, seed = 0 } = {}) {
  const edges = edgeFrames(poly);
  let bay = bay0, lift = lift0;
  if (!B.hero) { bay *= 2; lift *= 2; }
  for (const e of edges) {
    const { F, len } = e;
    if (len < bay) continue;
    const n = Math.max(1, Math.round(len / bay)), pitch = len / n;
    for (let i = 0; i <= n; i++) { const a = Math.min(len - 0.45, Math.max(0.45, i * pitch)); B.fbox(F, a - 0.3, a + 0.3, y0, y1, 0, depth, color, G_METAL, 0.03); }
    for (let y = y0 + lift; y < y1 - 0.5; y += lift) B.fbox(F, 0.3, len - 0.3, y - 0.3, y + 0.3, 0, depth * 0.8, color, G_METAL, 0.03);
    if (B.hero) for (let i = 0; i < n; i++) for (let y = y0; y + lift <= y1 + 0.01; y += lift) if (hash2(i * 3.1 + seed, y * 0.7 + e.len) < diag / 10) {
      const a0 = i * pitch + 0.3, a1 = (i + 1) * pitch - 0.3;
      const p = (a, yy) => [F.o[0] + F.u[0] * a + F.n[0] * depth * 0.4, yy, F.o[2] + F.u[2] * a + F.n[2] * depth * 0.4];
      strut(B, p(a0, y + 0.3), p(a1, y + lift - 0.3), 0.22, color, G_METAL);
    }
    yield;
  }
}

// ---- power hall (turbine hall / boiler house): a high hall with a steel frame, ducts, a boiler tower at one end, a control room -------------
export function* buildPowerhall(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly);
  const hallH = Math.min(H - gear(H) - 0.25 - 1.5, Math.max(H * 0.82, H - 14));
  const roof = yield* hallShell(B, poly, { frameBay: 9, h: hallH, clad: IC.cladWhite, rib: IC.cladGrey, ribBudget: 16000, bands: [[hallH * 0.35, 1.6], [hallH * 0.7, 1.6]], doors: 3, parapet: 1.0 });
  yield* steelFrame(B, poly, 0, hallH, { bay: 9, lift: Math.max(6, hallH / 5), seed: 1 });
  yield* roofFurniture(B, poly, roof.top, { units: 26, seed: 3, spacing: 12 });
  // a stepped boiler tower rising from the roof up to the model height; it moves along the hall until it fits the outline
  const ins = insetPoly(poly, 6), L = bd.x1 - bd.x0, W = bd.z1 - bd.z0, cz = (bd.z0 + bd.z1) / 2;
  const cand = [];
  for (const f of [0.22, 0.78, 0.5, 0.35, 0.65, 0.12, 0.88]) for (const sc of [1, 0.7, 0.45]) cand.push([bd.x0 + L * f, cz, L * 0.16 * sc, W * 0.28 * sc]);
  const r = fitRect(ins, cand);
  const th = H - roof.top - 1.0;
  if (r && th > 2) {
    const [bx, bz, bw, bdp] = r;
    B.blk(bx, roof.top, bz, bw, th, bdp, 0, IC.cladGrey, G_PLAIN, 0.04);
    for (let i = 0; i < Math.floor(th / 6); i++) B.blk(bx, roof.top + 2 + i * 6, bz, bw + 0.8, 0.5, bdp + 0.8, 0, IC.steel, G_METAL);
    B.blk(bx, H - 1.0, bz, bw + 1.0, 1.0, bdp + 1.0, 0, IC.roofGrey, G_PLAIN);
    warnLights(B, bx, H - 1.4, bz, bw / 2 + 0.6, 2);
  } else B.blk((bd.x0 + bd.x1) / 2, roof.top, cz, 1.2, H - roof.top, 1.2, 0, IC.steelDark, G_METAL);
  yield;
  // pipe racks along the long side
  const e = edgeFrames(poly).sort((a, b) => b.len - a.len)[0], F = e.F;
  for (let k = 0; k < 5; k++) { const y = 3 + k * 2.2; B.fbox(F, 4, e.len - 4, y, y + 0.9, 0.2, 1.6, IC.steel, G_METAL, 0.03); }
  for (let a = 6; a < e.len - 6; a += 6) B.fbox(F, a, a + 0.5, 0, 3, 0.2, 1.6, IC.steelDark, G_METAL);
  yield;
}
export function* farPowerhall(B, P) { const b = bounds(P.poly); B.blk((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2, (b.x1 - b.x0) * 0.96, P.h * 0.8, (b.z1 - b.z0) * 0.96, 0, IC.cladWhite, G_PLAIN); B.blk((b.x0 + b.x1) / 2, P.h * 0.8, (b.z0 + b.z1) / 2, (b.x1 - b.x0) * 0.2, P.h * 0.2, (b.z1 - b.z0) * 0.3, 0, IC.cladGrey, G_PLAIN); yield; }

// ---- boiler house: a boiler hall on the outline with a steel frame and a tall stack on it, up to the model height ----------------------
export function* buildBoilerhouse(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly), L = bd.x1 - bd.x0, W = bd.z1 - bd.z0, cz = (bd.z0 + bd.z1) / 2;
  const hallH = Math.min(H * 0.57, 120);
  const roof = yield* hallShell(B, poly, { frameBay: 16, h: hallH - 0.25, clad: IC.cladGrey, rib: IC.cladWhite, ribBudget: 800, bands: [[hallH * 0.3, 1.8], [hallH * 0.6, 1.8]], bandPitch: 12, doors: 2, parapet: 1.2 });
  yield* steelFrame(B, poly, 0, hallH - 0.25, { bay: 16, lift: hallH / 6, depth: 0.7, seed: 2 });
  yield* roofFurniture(B, poly, roof.top, { units: 12, seed: 4, spacing: 18 });
  const ins = insetPoly(poly, 10);
  // flue-gas treatment blocks along the front and the stack at the end of the hall that fits
  const sr = Math.min(W * 0.06, 8), cand = [];
  for (const f of [0.82, 0.18, 0.7, 0.3, 0.5]) cand.push([bd.x0 + L * f, cz, sr * 2.8, sr * 2.8]);
  const r = fitRect(ins, cand);
  if (r) yield* stackAt(B, r[0], r[1], sr, H);
  else B.blk(0, roof.top, cz, 3, H - roof.top, 3, 0, IC.steelDark, G_METAL);
  yield;
}
export const farBoilerhouse = farPowerhall;

// ---- datacentre: a long flat-roofed hall, two-tone panels, louvre walls, rows of chillers on the roof, a glass entrance, a generator yard ----
export function* buildDatacenter(B, P) {
  const poly = P.poly, H = P.h;
  const roof = yield* hallShell(B, poly, { h: H - 0.25 - gear(H), clad: IC.cladGrey, rib: IC.cladWhite, ribStep: 2.4, ribBudget: 8000, bands: [], doors: 2, parapet: 0.8, cap: IC.cladWhite });
  // louvre fields on every long wall
  for (const e of edgeFrames(poly)) {
    if (e.len < 18) continue;
    const { F, len } = e;
    const n = Math.floor((len - 4) / 3.2);
    for (let i = 0; i < n; i++) { const a = 2 + i * 3.2; B.fbox(F, a, a + 2.8, 5, H - 6, -0.1, 0.12, IC.steelDark, G_METAL); if (B.hero) for (let s = 0; s < 6; s++) B.fbox(F, a + 0.1, a + 2.7, 5.4 + s * ((H - 12) / 6), 5.5 + s * ((H - 12) / 6), 0.12, 0.3, IC.cladWhite, G_METAL); }
    yield;
  }
  const used = yield* roofFurniture(B, poly, roof.top, { units: B.hero ? 90 : 14, seed: 7, spacing: 6.5, pipes: true, maxH: roofMax(H) });
  // chiller fans: tall rows of round fan units on the roof edge side
  const bd = bounds(poly), ins = insetPoly(poly, 3);
  let fans = 0;
  for (let x = bd.x0 + 6; x < bd.x1 - 6 && fans < (B.hero ? 120 : 10); x += 4.2) for (let z = bd.z0 + 6; z < bd.z1 - 6 && fans < (B.hero ? 120 : 10); z += 9) if (rectIn(ins, x, z, 3, 3) && hash2(x * 0.9, z * 0.9) < 0.55 && !used.some(([ux, uz]) => Math.abs(ux - x) < 4.2 && Math.abs(uz - z) < 3.6)) {
    { const fh = Math.min(1.4, roofMax(H) - 0.3); B.blk(x, roof.top, z, 3.2, fh, 3.2, 0, IC.cladWhite, G_PLAIN, 0.03); B.frus(x, roof.top + fh, z, 1.35, 1.35, 0.14, B.sides(18), IC.black, G_METAL); }
    if (B.hero) for (let k = 0; k < 3; k++) strut(B, [x - 1.2, roof.top + Math.min(1.4, roofMax(H) - 0.3) + 0.2, z - 0.6 + k * 0.6], [x + 1.2, roof.top + Math.min(1.4, roofMax(H) - 0.3) + 0.2, z - 0.6 + k * 0.6], 0.05, IC.steelLight);
    fans++;
    if (fans % 12 === 0) yield;
  }
  yield;
}
export const farDatacenter = farPowerhall;

// ---- generic factory hall: a tall hall, a lean-to, pipe bridges, small stacks, loading doors ---------------------------------------------
export function* buildHall(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly), LK = P.look || {};
  const roof = yield* hallShell(B, poly, { frameBay: 12, h: H - 0.25 - gear(H), clad: LK.clad ?? IC.cladSand, rib: LK.rib ?? IC.cladWhite, ribBudget: 17000, bands: [[H * 0.55, 1.4]], doors: 3, parapet: 1.0, cap: IC.steelLight });
  yield* steelFrame(B, poly, 0, H - 0.25 - gear(H), { bay: 12, lift: Math.max(7, H / 4), depth: 0.4, seed: 5, diag: 2 });
  yield* roofFurniture(B, poly, roof.top, { units: 22, skylights: 6, seed: 9, spacing: 9, maxH: roofMax(H) });
  // pipe bridge along the outside of the longest wall and two small stacks on the roof
  const e = edgeFrames(poly).sort((a, b) => b.len - a.len)[0], F = e.F;
  const sc = Math.min(1, (H - 1) / 7); // the pipe bridge keeps under the hall's height
  for (let k = 0; k < 3; k++) B.fbox(F, 3, e.len - 3, (4 + k * 1.1) * sc, (4.5 + k * 1.1) * sc, 0.25, 1.05, IC.steel, G_METAL);
  for (let a = 6; a < e.len - 5; a += 8) B.fbox(F, a, a + 0.4, 0, 7.5 * sc, 0.25, 1.15, IC.steelDark, G_METAL);
  const ins = insetPoly(poly, 5);
  const sx = (bd.x0 + bd.x1) / 2 + (bd.x1 - bd.x0) * 0.2, sz = (bd.z0 + bd.z1) / 2;
  if (inPoly(ins, sx, sz)) { B.frus(sx, roof.top, sz, 1.0, 0.8, Math.min(1.8, roofMax(H) - 0.1), B.sides(16), IC.steel, G_METAL); }
  yield;
}
export const farHall = farPowerhall;

// ---- process tower hall: a hall with a steel tower structure on top (floors, vessels, columns, ladders, a flare-free stack) ----------------------
export function* buildTower(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly);
  const hallH = H * 0.5;
  const roof = yield* hallShell(B, poly, { h: hallH, clad: IC.cladBlue, rib: IC.cladGrey, ribBudget: 8500, bands: [[hallH * 0.5, 1.6]], doors: 2, parapet: 0.8 });
  const ins = insetPoly(poly, 3);
  // the tower: a steel grid on the hall, three process floors with vessels
  const cx0 = (bd.x0 + bd.x1) / 2, cz0 = (bd.z0 + bd.z1) / 2, L0 = bd.x1 - bd.x0, W0 = bd.z1 - bd.z0;
  const cand = [];
  for (const sc of [1, 0.75, 0.55, 0.4]) for (const f of [0.12, -0.12, 0.28, -0.28, 0, 0.4, -0.4]) cand.push([cx0 + L0 * f, cz0, Math.min(L0 * 0.38, 26) * sc, Math.min(W0 * 0.6, 20) * sc]);
  const fit = fitRect(ins, cand);
  const y1 = roof.top, y2 = H - 0.4;
  if (fit) {
    const [tx, tz, tw, td] = fit;
    const cols = 4, rows = 3;
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) B.blk(tx - tw / 2 + (tw * i) / cols, y1, tz - td / 2 + (td * j) / rows, 0.7, y2 - y1, 0.7, 0, IC.red, G_METAL);
    const floors = Math.max(3, Math.round((y2 - y1) / 7));
    for (let f = 1; f <= floors; f++) {
      const y = y1 + ((y2 - y1) * f) / floors - 0.3;
      B.blk(tx, y, tz, tw + 0.6, 0.3, td + 0.6, 0, IC.galv, G_METAL);
      for (let i = 0; i <= cols; i++) strut(B, [tx - tw / 2 + (tw * i) / cols, y, tz - td / 2], [tx - tw / 2 + (tw * i) / cols, y, tz + td / 2], 0.25, IC.steelDark);
      railing(B, { o: [tx - tw / 2 - 0.3, y, tz - td / 2 - 0.3], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, -1], len: tw + 0.6 }, 0, tw + 0.6, 0.3, 0, { h: 1.1, post: 2 });
      if (f < floors) { // diagonals in the end bays
        for (const side of [-1, 1]) strut(B, [tx + side * tw / 2, y + 0.3, tz - td / 2], [tx + side * tw / 2, y + (y2 - y1) / floors - 0.6, tz + td / 2], 0.2, IC.red, G_METAL);
      }
      yield;
    }
    // vessels and a distillation column on the roof deck
    B.frus(tx - tw * 0.25, y1, tz, 2.2, 2.2, y2 - y1 - 6, B.sides(24), IC.steel, G_METAL);
    B.frus(tx - tw * 0.25, y2 - 6, tz, 2.2, 0.4, 2.2, B.sides(24), IC.steelLight, G_METAL);
    B.frus(tx + tw * 0.2, y1, tz + td * 0.15, 1.5, 1.5, (y2 - y1) * 0.55, B.sides(18), IC.steelLight, G_METAL);
    shaftLadder(B, tx - tw * 0.25, tz, 2.2, 1.0, y1, y2 - 6, { pitch: 0.3, hoopPitch: 1.0 });
    B.blk(tx, y2, tz, tw + 0.8, 0.4, td + 0.8, 0, IC.roofGrey, G_PLAIN);
    warnLights(B, tx, y2 + 0.4 - 0.34 + 0.34, tz, tw / 2, 2);
    for (let k = 0; k < 6; k++) pipe(B, [tx - tw / 2 - 1, y1 + 3 + k * 1.3, tz - td / 2 + 1], [tx + tw / 2 + 1, y1 + 3 + k * 1.3, tz - td / 2 + 1], 0.22, B.sides(12), IC.steelLight, G_METAL);
  }
  else B.blk(cx0, y1, cz0, 1.2, H - y1, 1.2, 0, IC.steelDark, G_METAL);
  yield* roofFurniture(B, poly, y1, { units: 10, seed: 11, spacing: 10 });
  yield;
}
export const farTower = farPowerhall;

// ---- gas unit (turbine hall + heat-recovery boiler + stack): a hall, a long boiler box, a stack at one end -------------------------------
export function* buildCcgt(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly), cx = (bd.x0 + bd.x1) / 2, cz = (bd.z0 + bd.z1) / 2;
  const hallH = Math.min(H * 0.62, 26);
  const roof = yield* hallShell(B, poly, { h: hallH - 0.25 - 0.8, clad: IC.cladWhite, rib: IC.cladGrey, ribBudget: 9000, bands: [[hallH * 0.5, 1.6]], doors: 2, parapet: 0.8 });
  const L = bd.x1 - bd.x0, W = bd.z1 - bd.z0;
  const ins = insetPoly(poly, 4);
  // the heat-recovery boiler: a tall steel box with floors, ducts and the stack beside it (the model height is the stack)
  const bx = bd.x0 + L * 0.62, bw = L * 0.22, bz = cz, bdp = W * 0.4, bh = Math.min(H * 0.8, H - 2);
  if (rectIn(ins, bx, bz, bw, bdp)) {
    B.blk(bx, 0, bz, bw, bh, bdp, 0, IC.cladGrey, G_PLAIN, 0.04);
    for (let y = 4; y < bh; y += 4.5) { B.blk(bx, y, bz, bw + 0.9, 0.4, bdp + 0.9, 0, IC.galv, G_METAL); }
    for (let i = 0; i <= 4; i++) B.blk(bx - bw / 2 + (bw * i) / 4, 0, bz + bdp / 2 + 0.3, 0.5, bh, 0.5, 0, IC.red, G_METAL);
    B.blk(bx, bh, bz, bw + 1, 0.8, bdp + 1, 0, IC.roofGrey, G_PLAIN);
    yield;
  }
  const sx = bd.x0 + L * 0.88, sr = Math.min(W * 0.12, 3.4);
  if (inPoly(ins, sx, cz)) {
    pipe(B, [bx + bw / 2, 8, cz], [sx, 8, cz], 1.5, B.sides(18), IC.steel, G_METAL);
    platedShell(B, sx, cz, sr, sr * 0.8, 0, H - 1.0, B.sides(32), B.hero ? 3 : 8, IC.steelLight, { seam: IC.steelDark, g: G_METAL });
    B.frus(sx, H - 1.0, cz, sr * 0.86, sr * 0.86, 1.0, B.sides(32), IC.steelDark, G_METAL);
    for (let y = 6; y < H - 2; y += 5) hoop(B, sx, y, cz, sr + 0.65, B.hero ? 24 : 10, 0.05, IC.steelDark, G_METAL);
    shaftLadder(B, sx, cz, sr, 1.0, 0.5, H - 1, { pitch: 0.3, hoopPitch: 1.0 });
    warnLights(B, sx, H - 1.4, cz, sr * 0.8, 3);
    yield;
  }
  yield* roofFurniture(B, poly, roof.top, { units: 14, seed: 13, spacing: 9 });
  // transformer yard along the long side: three transformers with radiators and bushings
  const e = edgeFrames(poly).sort((a, b) => b.len - a.len)[0], F = e.F;
  for (let k = 0; k < 3; k++) { const a = e.len * (0.2 + k * 0.28); B.fbox(F, a - 3, a + 3, 0, 4.4, 0.4, 4.6, IC.cladGreen ?? 0x7b8b7a, G_PLAIN, 0.03); for (let r = 0; r < 6 && B.hero; r++) B.fbox(F, a - 2.7 + r * 0.9, a - 2.1 + r * 0.9, 0.5, 3.6, 4.6, 4.9, IC.steelLight, G_METAL); }
  yield;
}
export const farCcgt = farPowerhall;

// ---- pumping station (gemaal): a brick pump hall with a gable roof, tall windows, a discharge pipe over the dike, a crane beam -----------
export function* buildGemaal(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly), LK = P.look || {};
  const roofH = LK.pitch ? Math.min((bd.z1 - bd.z0) * LK.pitch, H * 0.5) : H * 0.38 - 0.9;
  const wallH = LK.pitch ? H - roofH - 0.9 : H * 0.62;
  prism(B, poly, 0, wallH, LK.brick ?? IC.brick, 1, 0.07);
  const edges = edgeFrames(poly);
  yield;
  for (const e of edges) {
    const { F, len } = e;
    if (len < 2.5) continue;
    B.fbox(F, 0, len, 0, 0.7, 0, 0.08, IC.concreteDark, G_PLAIN);
    const n = Math.max(1, Math.floor((len - 1) / 3.4));
    for (let i = 0; i < n; i++) {
      const a = (len / n) * (i + 0.5) - 0.55;
      B.fbox(F, a, a + 1.1, 1.6, wallH - 1.2, -0.25, 0.05, IC.glass, i % 3 ? G_GLASS : G_LIT);
      if (B.hero) { B.fbox(F, a - 0.15, a + 1.25, wallH - 1.2, wallH - 1.05, 0, 0.14, IC.stone ?? 0xd9ccae, G_PLAIN); B.fbox(F, a - 0.15, a + 1.25, 1.45, 1.6, 0, 0.14, IC.stone ?? 0xd9ccae, G_PLAIN); B.fbox(F, a + 0.5, a + 0.6, 1.6, wallH - 1.2, 0.05, 0.1, IC.frame ?? 0xe6dfcf, G_PLAIN); }
    }
    B.fbox(F, 0, len, wallH - 0.3, wallH, 0, 0.3, IC.concreteLight, G_PLAIN);
    if (B.hero) for (let c = 0.3; c < wallH - 0.5; c += 0.16) {
      if (c < 1.4 || c > wallH - 1.2) { B.fbox(F, 0.05, len - 0.05, c, c + 0.04, 0, 0.04, IC.brickDark, 1); continue; }
      for (let i = 0; i <= n; i++) { const a0 = i === 0 ? 0.05 : (len / n) * (i - 0.5) + 0.55 + 0.2, a1 = i === n ? len - 0.05 : (len / n) * (i + 0.5) - 0.55 - 0.2; if (a1 - a0 > 0.1) B.fbox(F, a0, a1, c, c + 0.04, 0, 0.04, IC.brickDark, 1); }
    }
    yield;
  }
  // gable roof over the bounding box of the outline (ridge along the long axis), tile ribs
  const x0 = bd.x0, x1 = bd.x1, z0 = bd.z0, z1 = bd.z1;
  B.gable(x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, wallH, H - wallH - 0.9, LK.roofColor ?? IC.tile, { over: 0.25, ribStep: 0.4 });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  B.frus(cx + (x1 - x0) * 0.3, H - 1.2, cz, 0.45, 0.45, 1.1, B.sides(10), IC.steel, G_METAL);
  if (LK.house) { // a chimney on the ridge and a door with a canopy on the long side
    B.blk(cx + (x1 - x0) * 0.25, H - 1.6, cz, 0.7, 1.6, 0.7, 0, IC.brickDark, 1);
    // shutters beside every window, a door with a canopy on the longest wall, a ridge board and gutters
    const eds = edgeFrames(poly).sort((a, b) => b.len - a.len);
    eds.forEach(({ F, len }, ei) => {
      if (len < 2.5) return;
      const n = Math.max(1, Math.floor((len - 1) / 3.4));
      if (B.hero) for (let i = 0; i < n; i++) { const a = (len / n) * (i + 0.5) - 0.55; for (const sx of [a - 0.5, a + 1.15]) B.fbox(F, sx, sx + 0.4, 1.6, wallH - 1.2, 0, 0.1, 0x3f6b4a, G_PLAIN, 0.05); B.fbox(F, a - 0.55, a + 1.65, wallH - 0.7, wallH - 0.55, 0, 0.12, IC.steelLight, G_PLAIN); }
      if (ei === 0 && B.hero) { const a = len / 2; B.fbox(F, a - 0.55, a + 0.55, 0, 2.1, -0.05, 0.08, IC.door ?? 0x3a2a20, G_PLAIN); B.fbox(F, a - 0.9, a + 0.9, 2.2, 2.35, 0, 0.9, IC.steelDark, G_METAL); for (const sx of [a - 0.85, a + 0.75]) B.fbox(F, sx, sx + 0.1, 0, 2.2, 0.8, 0.9, IC.steelDark, G_METAL); }
    });
    if (B.hero) B.blk(cx, H - 0.6, cz, x1 - x0 + 0.3, 0.14, 0.3, 0, IC.tile, 4);
    yield; return;
  }
  // discharge pipes leaving on the dike side, a screen and a crane beam
  for (let k = 0; k < 2; k++) pipe(B, [cx - (x1 - x0) * 0.2 + k * 3.4, 1.4, (z1 - z0) / 2], [cx - (x1 - x0) * 0.2 + k * 3.4, 3.4, (z1 - z0) / 2 + 1.7], 0.55, B.sides(16), IC.steel, G_METAL);
  B.blk(cx, wallH - 1.0, cz, (x1 - x0) * 0.8, 0.5, 0.5, 0, IC.red, G_METAL);
  yield;
}
export const farGemaal = (B, P) => farPowerhall(B, P);

// A row of barrel vaults (shell roofs) over the box x0..x1, z0..z1 from y: each `bay` m long, a circular segment of height `rise`
export function* barrelRoof(B, bd, y, rise, bay, color, alt) {
  const hw = (bd.z1 - bd.z0) / 2, cz = (bd.z0 + bd.z1) / 2, R = (hw * hw + rise * rise) / (2 * rise), seg = B.hero ? 14 : 6;
  const prof = [];
  for (let i = 0; i <= seg; i++) { const a = -hw + (2 * hw * i) / seg; prof.push([cz + a, y + Math.sqrt(Math.max(0, R * R - a * a)) - (R - rise)]); }
  prof[0][1] = y; prof[seg][1] = y;
  prof.push([cz + hw, y - 0.3], [cz - hw, y - 0.3]); // a closed section: the arc and a base under it
  const F = { o: [bd.x1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] };
  const n = Math.max(1, Math.round((bd.x1 - bd.x0) / bay));
  for (let i = 0; i < n; i++) {
    const xa = bd.x1 - ((bd.x1 - bd.x0) * i) / n, xb = bd.x1 - ((bd.x1 - bd.x0) * (i + 1)) / n;
    B.ext(prof, F, ((bd.x1 - bd.x0) * i) / n, ((bd.x1 - bd.x0) * (i + 1)) / n, i % 2 ? alt : color, G_PLAIN, 0.04);
    if (B.hero) for (let k = 1; k < seg; k++) strut(B, [xa - 0.15, prof[k][1] + 0.05, prof[k][0]], [xb + 0.15, prof[k][1] + 0.05, prof[k][0]], 0.07, IC.steelLight, G_METAL);
    if (i % 5 === 4) yield;
  }
}

// ---- fish auction: a very long low hall, a deep canopy with posts on the quay side, crates, a conveyor, a lit sign board ---------------
export function* buildVisafslag(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly), LK = P.look || {};
  const roof = yield* hallShell(B, poly, { group: 1, h: H - 0.25 - 2.4, clad: LK.wall ?? IC.brick, ribs: false, bands: [[2.6, 1.3]], doors: 6, parapet: 0.35, cap: IC.cladWhite });
  // a row of cream shell roofs over the hall (the real hall has a scalloped roof line), roller doors and a steel stair outside
  yield* barrelRoof(B, bd, roof.top, 2.4, 4.4, LK.roof ?? IC.cladWhite, 0xdcd5be);
  yield;
  // crates in stacks along the quay side, a conveyor with rollers
  const e = edgeFrames(poly).sort((a, b) => b.len - a.len)[0], F = e.F;
  const nCr = Math.floor((e.len - 6) / 1.5);
  for (let i = 0; i < nCr; i++) { const a = 3 + i * 1.5, hh = 0.4 + (hash2(i * 1.9, e.len) < 0.5 ? 0.4 : 0.8); B.fbox(F, a, a + 1.2, 0, hh, 0.6, 1.4, [0x3a78b8, 0xd8a24a, 0xc23f3f, 0xe6e4dc][i % 4], G_PLAIN); if (B.hero) { B.fbox(F, a + 0.05, a + 1.15, hh, hh + 0.08, 0.65, 1.35, IC.steelLight, G_METAL); } if (i % 40 === 39) yield; }
  B.fbox(F, 3, e.len - 3, 2.9, 3.2, 0.1, 3.6, IC.steelLight, G_METAL);
  for (let a = 4; a < e.len - 4; a += 5) B.fbox(F, a, a + 0.35, 0, 3.0, 3.0, 3.35, IC.steelDark, G_METAL);
  if (B.hero) { const fr = F, sx = e.len * 0.18; for (let k = 0; k < 14; k++) B.fbox(fr, sx + k * 0.3, sx + k * 0.3 + 0.28, 0, 0.18 + k * 0.2, 0.15, 1.3, IC.steelDark, G_METAL); }
  yield;
}
export const farVisafslag = farPowerhall;

// ---- visitor centre: a low central building on the outline, a ring roof, a glass front, a timber deck, a lookout stair and mast ----------
export function* buildExpo(B, P) {
  const poly = P.poly, H = P.h, bd = bounds(poly);
  const wallH = H * 0.62;
  const roof = yield* hallShell(B, poly, { h: wallH - 0.25, clad: IC.cladSand, rib: 0x8a6a48, ribStep: 0.7, ribBudget: 9000, bands: [[1.2, 3.0]], doors: 1, parapet: 0.9, cap: 0x8a6a48 });
  const ins = insetPoly(poly, 3);
  // a timber deck round the building: boards along each edge on the outside, rails
  for (const e of edgeFrames(poly)) { const { F, len } = e; if (!B.hero) B.fbox(F, 0, len, 0.7, 0.9, 0.3, 1.6, 0x8a6a48, G_PLAIN); else { for (let a = 0; a < len - 0.2; a += 0.28) B.fbox(F, a, a + 0.24, 0.7, 0.9, 0.3, 1.6, 0x8a6a48, G_PLAIN, 0.06); for (let a = 1; a < len - 0.5; a += 2.5) B.fbox(F, a, a + 0.2, 0.0, 0.7, 1.3, 1.5, 0x6b4a32, G_PLAIN); yield; } if (B.hero) railing(B, F, 0.5, len - 0.5, 0.9, 1.55, { h: 1.0, post: 2, color: 0x8a6a48 }); }
  yield;
  // central lookout: a round stair tower and a platform on the roof, a mast with a light up to the model height
  const cx = (bd.x0 + bd.x1) / 2, cz = (bd.z0 + bd.z1) / 2;
  const tH = H * 0.9 - roof.top;
  B.frus(cx, roof.top, cz, 3.2, 3.2, tH, B.sides(20), IC.cladWhite, G_PLAIN);
  if (B.hero) for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; B.blk(cx + Math.cos(a) * 3.25, roof.top + 0.3, cz + Math.sin(a) * 3.25, 0.1, tH - 0.6, 0.35, a, IC.cladSand, G_PLAIN); }
  spiralLookout(B, cx, cz, 3.2, roof.top, roof.top + tH);
  B.frus(cx, roof.top + tH, cz, 3.9, 3.9, 0.35, B.sides(20), IC.roofGrey, G_PLAIN);
  B.frus(cx, roof.top + tH + 0.35, cz, 0.12, 0.12, H - (roof.top + tH + 0.35) - 0.34, 6, IC.steelDark, G_METAL);
  B.blk(cx, H - 0.34, cz, 0.3, 0.34, 0.3, 0, IC.red, G_LIT);
  yield* roofFurniture(B, ins, roof.top, { units: 8, seed: 19, spacing: 8 });
}
// a stair winding up the outside of the lookout (the same idea as the tank stair, built here to keep the module small)
function spiralLookout(B, cx, cz, R, y0, y1) {
  const steps = Math.round((y1 - y0) / 0.22);
  for (let i = 0; i < steps; i++) { const t = i / steps, a = 0.4 + t * 2.2 * Math.PI, y = y0 + t * (y1 - y0), rr = R + 0.9; B.blk(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr, 0.5, 0.06, 1.0, a + Math.PI / 2, IC.galv, G_METAL); if (B.hero && i % 3 === 0) strut(B, [cx + Math.cos(a) * (rr + 0.55), y, cz + Math.sin(a) * (rr + 0.55)], [cx + Math.cos(a) * (rr + 0.55), y + 1.0, cz + Math.sin(a) * (rr + 0.55)], 0.05, IC.steelDark); }
}
export const farExpo = farPowerhall;

// ---- hangar: an arched hall in corrugated sheet: arch ribs, sheet bands, a sliding door front, a small office ----------------------------
export function* buildHangar(B, P) {
  const L = P.len, W = P.wid, H = P.h;
  const rise = H - 0.1, hw = W / 2;
  // the arch profile in the (z, y) plane, a polygon of the circular segment; extruded along x
  const prof = [];
  const R = (hw * hw + rise * rise) / (2 * rise);
  const seg = B.hero ? 20 : 8;
  for (let i = 0; i <= seg; i++) { const a = -hw + (2 * hw * i) / seg; prof.push([a, Math.sqrt(Math.max(0, R * R - a * a)) - (R - rise)]); }
  // frame with u = z, v = y, extruded along n = u x v: choose u = (0,0,1), v = (0,1,0): n = (-1, 0, 0)
  const F = { o: [L / 2, 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] };
  const bays = B.hero ? Math.max(8, Math.round(L / 0.6)) : 1;
  for (let i = 0; i < bays; i++) { const x0 = (L * i) / bays, x1 = (L * (i + 1)) / bays; B.ext(prof, F, x0, x1, i % 2 ? IC.cladSand : IC.cladWhite, G_PLAIN, 0.06); if (i % 12 === 11) yield; }
  yield;
  if (B.hero) { // arch ribs outside the sheet and standing-seam strips along it
    for (let i = 0; i <= bays; i += 1) { const x = L / 2 - (L * i) / bays; for (let k = 1; k < seg - 1; k++) strut(B, [x, prof[k][1] + 0.1, prof[k][0]], [x, prof[k + 1][1] + 0.1, prof[k + 1][0]], 0.14, IC.steelDark, G_METAL); }
    for (let k = 1; k < seg; k++) strut(B, [-L / 2 + 0.2, prof[k][1] + 0.12, prof[k][0]], [L / 2 - 0.2, prof[k][1] + 0.12, prof[k][0]], 0.06, IC.steelLight, G_METAL);
  }
  // the door front: two door leaves on rails, an office lean-to at the back corner, a windsock pole
  B.blk(L / 2 + 0.12, 0, 0, 0.2, Math.min(H * 0.8, 6.2), W * 0.7, 0, IC.cladBlue, G_PLAIN);
  if (B.hero) for (let i = 0; i < 10; i++) B.blk(L / 2 + 0.28, 0.4 + i * 0.58, 0, 0.05, 0.1, W * 0.68, 0, IC.steelLight, G_METAL);
  B.blk(-L / 2 + 1.5, 0, hw - 1.4, 2.8, 2.6, 2.4, 0, IC.cladWhite, G_PLAIN);
  yield;
}
export const farHangar = (B, P) => farPowerhall(B, { ...P, poly: [[-P.len / 2, -P.wid / 2], [P.len / 2, -P.wid / 2], [P.len / 2, P.wid / 2], [-P.len / 2, P.wid / 2]] });
export const buildHuis = buildGemaal;
export const farHuis = farGemaal;
