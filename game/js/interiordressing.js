// The set dressing of an interior (#1150, owner 19-12: "levendig en low-poly maar wel gedetailleerd"): the small things that make a room
// lived in, on and around the furniture of the layout. Plates, glasses and a vase on a table, papers, a mug and a lamp on a desk, cushions
// and a throw on a sofa, a folded blanket on a bed, pans and a kettle on a kitchen, a till on a counter, glasses and bottles on a bar,
// shoes by the front door, coats, a remote by the tv, photos and a vase on a low cabinet, pots on the window sills, a rug in a room
// that has none, boxes and a toolbox in a garage. Data per item type, varied from the seed, the density per era of the building and per
// detail setting (Instellingen: Interieurdetail laag, middel, hoog).
//
// Pure and deterministic (no three, no map): a layout in, a list of boxes in the frame of the hall out. interiorbuild3d.js draws them in
// the same merged geometry as the furniture (no extra mesh, no extra draw call, no extra material: ADR 0078); a glowing lamp shade goes
// in the lamp group, a glass in the glass group, everything else gets the baked warm light of the room. Nothing is solid (the walk and
// the audit of interioraudit.js stay the same), nothing goes over the net (Samen spelen: every client dresses the same room from the seed;
// a player with a lower detail setting simply sees fewer small things).
import { mulberry32 } from './rng.js';
import { rectOf, FACE } from './interiorlayout.js';

export const DETAIL_LEVELS = ['laag', 'middel', 'hoog'];
// per level: the share of the rules that fire and the most boxes per floor (a box is 10 triangles at most)
export const DETAIL = { laag: { p: 0.3, max: 40 }, middel: { p: 0.65, max: 130 }, hoog: { p: 1, max: 260 } };
// older buildings are a little fuller (tijdperk 0 = before 1900 .. 5 = after 2010)
const ERA_FILL = [1.15, 1.1, 1.0, 0.95, 0.9, 0.85];
export const G = { SOLID: 0, LAMP: 1, GLASS: 2 };

const WHITE = 0xf2efe8, CERAMIC = [0xf2efe8, 0xd8e2ea, 0xe8d6b8, 0xc85a3a, 0x3a5a8a], BOOK = [0x8a2a2a, 0x2a3a66, 0x4a6a3a, 0xcbb894, 0xc8943c];
const CLOTH = [0x8a2a2a, 0x4a6a3a, 0xcbb894, 0x2a3a66, 0xc8943c, 0x9a5a4a, 0x3a6a6a, 0xd8b8c8];
const FLOWER = [0xd84a4a, 0xf0c040, 0xf2efe8, 0xb84ad8, 0xf08a3a], LEAF = 0x4f8f4a, STEEL = 0x9aa0a6, DARK = 0x2c2f33, GLASSC = 0xbfe0f0, BOTTLE = [0x3a7a4a, 0x7a4a2a, 0xd8c890, 0x2a4a6a];

// item-local (a across the front, c toward the front, y up) -> a box in the hall frame, as interiorbuild3d.js maps an item
function placer(it, out, budget) {
  const f = it.face & 3;
  const map = (a, c) => (f === FACE.DOOR ? [it.u + a, it.v - c] : f === FACE.E ? [it.u + c, it.v + a] : f === FACE.BACK ? [it.u - a, it.v + c] : [it.u - c, it.v - a]);
  return (a0, a1, c0, c1, y0, y1, color, grp = G.SOLID, tag = 'klein') => {
    if (out.length >= budget.max) return;
    const [u0, v0] = map(a0, c0), [u1, v1] = map(a1, c1);
    out.push({ u0: Math.min(u0, u1), u1: Math.max(u0, u1), v0: Math.min(v0, v1), v1: Math.max(v0, v1), y0, y1, color, grp, tag });
  };
}
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

// The rules per item type: (b, it, rnd, ctx) with b(a0, a1, c0, c1, y0, y1, color, group, tag) in item-local axes.
const RULES = {
  table(b, it, rnd, ctx) {
    const h = it.h || 0.75, a = it.w / 2 - 0.12, c = it.d / 2 - 0.12;
    if (ctx.kind === 'woning' || ctx.kind === 'horeca' || ctx.sub === 'personeel') {
      const n = it.w >= 1.1 ? 4 : 2, col = pick(rnd, CERAMIC);
      for (let k = 0; k < n && rnd() < ctx.p + 0.2; k++) {
        const pa = n === 4 ? (k % 2 ? a : -a) * 0.6 : 0, pc = (k < 2 ? -c : c) * (n === 4 ? 1 : 1);
        b(pa - 0.11, pa + 0.11, pc - 0.11, pc + 0.11, h, h + 0.015, col, G.SOLID, 'bord');
        if (rnd() < ctx.p) b(pa + 0.13, pa + 0.18, pc - 0.03, pc + 0.02, h, h + 0.12, GLASSC, G.GLASS, 'glas');
      }
    }
    if (rnd() < ctx.p) { b(-0.05, 0.05, -0.05, 0.05, h, h + 0.18, pick(rnd, CERAMIC), G.SOLID, 'vaas'); b(-0.08, 0.08, -0.08, 0.08, h + 0.18, h + 0.3, pick(rnd, FLOWER), G.SOLID, 'bloemen'); }
    else if (rnd() < ctx.p + 0.2) { b(-0.3, -0.02, -0.1, 0.12, h, h + 0.012, WHITE, G.SOLID, 'papier'); b(0.12, 0.2, -0.04, 0.04, h, h + 0.1, pick(rnd, CERAMIC), G.SOLID, 'mok'); }
    if (ctx.kind === 'horeca' && rnd() < ctx.p) b(-0.02, 0.02, 0.08, 0.12, h, h + 0.1, 0xf4efe2, G.LAMP, 'kaars');
  },
  // price cards along the front of the shelves of a shop, a basket on top
  shelf(b, it, rnd, ctx) {
    if (ctx.kind !== 'winkel') return;
    const a = it.w / 2, c = it.d / 2, h = it.h || 1.6, levels = Math.max(2, Math.min(5, Math.round(h / 0.4)));
    for (let i = 0; i < levels; i++) if (rnd() < ctx.p * 0.8) { const y = 0.15 + i * ((h - 0.2) / levels), x = -a + 0.15 + rnd() * Math.max(0, it.w - 0.4); b(x, x + 0.1, c, c + 0.01, y - 0.02, y + 0.04, pick(rnd, [0xf0c040, 0xd84a4a, WHITE]), G.SOLID, 'prijskaartje'); }
    if (h < 2.2 && rnd() < ctx.p * 0.5) b(-0.2, 0.2, -0.15, 0.15, h, h + 0.15, 0xc8a070, G.SOLID, 'mand');
  },
  gondola(b, it, rnd, ctx) { const h = (it.h || 1.4) * 0.6; for (const s of [-1, 1]) if (rnd() < ctx.p) b(-0.06, 0.06, s * (it.d / 2), s * (it.d / 2 + 0.01), h - 0.12, h - 0.04, pick(rnd, [0xf0c040, 0xd84a4a]), G.SOLID, 'prijskaartje'); },
  rack(b, it, rnd, ctx) { const h = it.h || 2; for (let k = 0; k < 3; k++) if (rnd() < ctx.p * 0.6) { const x = -it.w / 2 + 0.3 + k * 0.5; if (x + 0.2 < it.w / 2) b(x - 0.2, x + 0.2, -0.15, 0.15, h - 0.06, h + 0.18, 0xa88a5a, G.SOLID, 'doos'); } },
  // hymn books on the pews, flowers and candles on the altar
  pew(b, it, rnd, ctx) { const a = it.w / 2; for (let k = 0; k < 3; k++) if (rnd() < ctx.p * 0.6) { const x = -a + 0.4 + rnd() * Math.max(0, it.w - 0.8); b(x - 0.07, x + 0.07, -0.05, 0.05, 0.46, 0.5, pick(rnd, [0x2a3a66, 0x8a2a2a, DARK]), G.SOLID, 'boekje'); } },
  altar(b, it, rnd, ctx) {
    for (const s of [-1, 1]) { b(s * 0.5 - 0.03, s * 0.5 + 0.03, -0.03, 0.03, 1.06, 1.3, 0xf4efe2, G.SOLID, 'kaars'); b(s * 0.5 - 0.02, s * 0.5 + 0.02, -0.02, 0.02, 1.3, 1.36, 0xffd36a, G.LAMP, 'kaars'); }
    if (rnd() < ctx.p + 0.2) { b(-0.75, -0.6, -0.07, 0.07, 1.06, 1.3, 0xc9a04a, G.SOLID, 'vaas'); b(-0.8, -0.55, -0.12, 0.12, 1.3, 1.48, pick(rnd, FLOWER), G.SOLID, 'bloemen'); }
  },
  desk(b, it, rnd, ctx) {
    const h = it.h || 0.75, a = it.w / 2;
    if (rnd() < ctx.p + 0.2) b(a - 0.45, a - 0.15, -0.05, 0.16, h, h + 0.012, WHITE, G.SOLID, 'papier');
    if (rnd() < ctx.p) b(-a + 0.12, -a + 0.2, 0.05, 0.13, h, h + 0.1, pick(rnd, CERAMIC), G.SOLID, 'mok');
    if (rnd() < ctx.p) { b(-a + 0.25, -a + 0.28, -0.15, -0.12, h, h + 0.35, DARK, G.SOLID, 'bureaulamp'); b(-a + 0.2, -a + 0.34, -0.17, -0.05, h + 0.32, h + 0.4, 0xffe6b0, G.LAMP, 'bureaulamp'); }
  },
  sofa(b, it, rnd, ctx) {
    const a = it.w / 2, c = it.d / 2;
    for (const s of [-1, 1]) if (rnd() < ctx.p + 0.3) b(s * (a - 0.42), s * (a - 0.15), -c + 0.2, -c + 0.34, 0.4, 0.72, pick(rnd, CLOTH), G.SOLID, 'kussen');
    if (rnd() < ctx.p * 0.7) b(-0.2, 0.5, -c + 0.22, c - 0.05, 0.4, 0.43, pick(rnd, CLOTH), G.SOLID, 'plaid');
  },
  bed(b, it, rnd, ctx) {
    const a = it.w / 2, c = it.d / 2;
    if (rnd() < ctx.p + 0.3) b(-a + 0.05, a - 0.05, c - 0.55, c - 0.1, 0.5, 0.56, pick(rnd, CLOTH), G.SOLID, 'deken');
    if (it.w > 1.2 && rnd() < ctx.p) b(0.05, a - 0.1, -c + 0.12, -c + 0.4, 0.5, 0.63, WHITE, G.SOLID, 'kussen');
  },
  kitchen(b, it, rnd, ctx) {
    const h = it.h || 0.9;
    const r = rnd();
    if (r < ctx.p * 0.45) { b(-0.25, -0.05, -0.1, 0.1, h, h + 0.12, STEEL, G.SOLID, 'pan'); b(0.08, 0.26, -0.08, 0.1, h, h + 0.08, DARK, G.SOLID, 'pan'); }
    else if (r < ctx.p * 0.8) { b(-0.1, 0.06, -0.12, 0.04, h, h + 0.2, pick(rnd, [WHITE, STEEL, 0xc85a3a]), G.SOLID, 'waterkoker'); b(0.1, 0.38, -0.1, 0.08, h, h + 0.02, 0xc8a070, G.SOLID, 'snijplank'); }
    else if (r < ctx.p) { b(-0.13, 0.13, -0.13, 0.1, h, h + 0.05, pick(rnd, CERAMIC), G.SOLID, 'fruitschaal'); b(-0.08, 0.08, -0.08, 0.05, h + 0.05, h + 0.1, 0xe8a030, G.SOLID, 'fruit'); }
  },
  counter(b, it, rnd, ctx) {
    const h = it.h || 1, a = it.w / 2;
    if (ctx.kind === 'winkel' || ctx.kind === 'horeca' || ctx.kind === 'bibliotheek' || ctx.kind === 'garage') {
      b(a - 0.55, a - 0.2, -0.15, 0.15, h, h + 0.1, DARK, G.SOLID, 'kassa');
      b(a - 0.5, a - 0.25, -0.1, -0.08, h + 0.1, h + 0.3, 0x7ab8f0, G.LAMP, 'kassa');
    }
    for (let k = 0; k < 3; k++) if (rnd() < ctx.p * 0.6) { const x = -a + 0.25 + k * 0.35; b(x - 0.08, x + 0.08, -0.12, 0.08, h, h + 0.06 + rnd() * 0.18, pick(rnd, ctx.kind === 'publiek' ? [WHITE, 0xcbb894] : CLOTH), G.SOLID, 'waar'); }
  },
  bar(b, it, rnd, ctx) {
    const h = it.h || 1.1, a = it.w / 2;
    const n = Math.round(it.w / 0.5);
    for (let k = 0; k < n; k++) if (rnd() < ctx.p * 0.7) { const x = -a + 0.25 + k * 0.5; b(x - 0.03, x + 0.03, 0.15, 0.21, h, h + 0.14, GLASSC, G.GLASS, 'glas'); }
    for (let k = 0; k < 4; k++) if (rnd() < ctx.p) { const x = -a + 0.3 + k * 0.12; b(x - 0.035, x + 0.035, -0.25, -0.18, h, h + 0.3, pick(rnd, BOTTLE), G.SOLID, 'fles'); }
    if (rnd() < ctx.p) b(a - 0.3, a - 0.1, -0.1, 0.1, h, h + 0.1, 0xf4efe2, G.LAMP, 'barlampje');
  },
  cabinet(b, it, rnd, ctx) {
    const h = it.h || 0.5;
    if (h > 1.2 || it.tag) return;
    if (rnd() < ctx.p) b(-0.25, -0.1, -0.03, 0.02, h, h + 0.18, 0x6a4a2e, G.SOLID, 'fotolijst');
    if (rnd() < ctx.p) { b(0.08, 0.18, -0.05, 0.05, h, h + 0.2, pick(rnd, CERAMIC), G.SOLID, 'vaas'); b(0.05, 0.21, -0.08, 0.08, h + 0.2, h + 0.32, LEAF, G.SOLID, 'plant'); }
  },
  tv(b, it, rnd, ctx) { if (rnd() < ctx.p) b(-0.35, -0.2, 0.08, 0.13, 0.42, 0.44, DARK, G.SOLID, 'afstandsbediening'); },
  wardrobe(b, it, rnd, ctx) { if (rnd() < ctx.p * 0.6) b(-0.3, 0.2, -0.1, 0.2, it.h || 2.1, (it.h || 2.1) + 0.25, 0xa88a5a, G.SOLID, 'doos'); },
  bench(b, it, rnd, ctx) {
    if ((ctx.kind === 'publiek' || ctx.kind === 'station') && rnd() < ctx.p * 0.7) b(-0.3, 0, -0.1, 0.15, 0.45, 0.47, WHITE, G.SOLID, 'krant');
    if (ctx.kind === 'station' && rnd() < ctx.p * 0.5) b(0.2, 0.28, -0.05, 0.03, 0.45, 0.56, 0xf2efe8, G.SOLID, 'koffiebeker');
  },
  workbench(b, it, rnd, ctx) {
    const h = it.h || 0.9;
    if (rnd() < ctx.p) b(-0.4, -0.05, -0.12, 0.08, h, h + 0.15, 0xc8402a, G.SOLID, 'gereedschapskist');
    if (rnd() < ctx.p) b(0.1, 0.4, -0.05, 0.1, h, h + 0.03, STEEL, G.SOLID, 'sleutels');
  },
};

// The rules of the room: shoes by the front door of a home, pots on the window sills, a rug in a room without one, boxes in a garage
function roomRules(L, ctx, rnd, out, budget) {
  const H = L.hall, solids = [...L.walls, ...L.items.filter((it) => it.solid).map(rectOf)];
  // something on the floor only where nothing stands (a sill pot and a rug lie on or under everything)
  const free = (u0, u1, v0, v1) => u0 >= H.u0 && u1 <= H.u1 && v0 >= H.v0 && v1 <= H.v1 && !solids.some((q) => q.u0 < u1 && q.u1 > u0 && q.v0 < v1 && q.v1 > v0);
  const push = (u0, u1, v0, v1, y0, y1, color, grp = G.SOLID, tag = 'klein', floor = false) => { if (out.length < budget.max && (!floor || free(u0, u1, v0, v1))) out.push({ u0, u1, v0, v1, y0, y1, color, grp, tag }); };
  if (ctx.kind === 'woning' && L.door && L.door.w > 0 && rnd() < ctx.p + 0.3) {
    // shoes beside the door, against the facade (outside the clear zone: a hand's width high, against the wall)
    const s = rnd() < 0.5 ? -1 : 1, u = s * (L.door.w / 2 + 0.95);
    if (u - 0.3 > H.u0 && u + 0.3 < H.u1) for (let k = 0; k < 2; k++) { const x = u - 0.2 + k * 0.22; push(x - 0.05, x + 0.05, H.v0 + 0.05, H.v0 + 0.33, 0, 0.1, pick(rnd, [DARK, 0x6a4a2e, 0xc85a3a, WHITE]), G.SOLID, 'schoenen', true); }
  }
  if ((ctx.kind === 'woning' || ctx.kind === 'horeca' || ctx.kind === 'kantoor') && ctx.wins) for (const w of ctx.wins) {
    if (w.shop || w.sill < 0.6 || rnd() > ctx.p * 0.8) continue;
    const u = (w.u0 + w.u1) / 2 + (rnd() - 0.5) * Math.max(0, w.u1 - w.u0 - 0.4);
    push(u - 0.07, u + 0.07, H.v0 + 0.01, H.v0 + 0.08, w.sill, w.sill + 0.12, 0xa8693a, G.SOLID, 'vensterplant');
    push(u - 0.09, u + 0.09, H.v0 + 0.0, H.v0 + 0.1, w.sill + 0.12, w.sill + 0.26, rnd() < 0.5 ? LEAF : pick(rnd, FLOWER), G.SOLID, 'vensterplant');
  }
  const rugs = L.items.filter((it) => it.type === 'rug').map(rectOf);
  for (const r of L.rooms || []) {
    if (!/wonen|slapen|werken|lezen/.test(r.role || '') || rugs.some((q) => q.u0 < r.u1 && q.u1 > r.u0 && q.v0 < r.v1 && q.v1 > r.v0) || rnd() > ctx.p) continue;
    const cu = (r.u0 + r.u1) / 2, cv = (r.v0 + r.v1) / 2, hw = Math.min(1.1, (r.u1 - r.u0) / 2 - 0.6), hd = Math.min(0.8, (r.v1 - r.v0) / 2 - 0.6);
    if (hw > 0.4 && hd > 0.3) push(cu - hw, cu + hw, cv - hd, cv + hd, 0.021, 0.03, pick(rnd, CLOTH), G.SOLID, 'kleed');
  }
  if (ctx.kind === 'garage' && rnd() < ctx.p) {
    const u = H.u1 - 0.45;
    for (let k = 0; k < 3; k++) if (rnd() < ctx.p) { const v = H.v1 - 0.5 - k * 0.55; push(u - 0.25, u + 0.25, v - 0.22, v + 0.22, 0, 0.3 + rnd() * 0.2, 0xa88a5a, G.SOLID, 'doos', true); }
  }
}

// The dressing of one floor. ctx: { kind, sub, seed, era (0..5), detail ('laag'|'middel'|'hoog'), wins (facadeWindows), max (boxes) }
// -> [{ u0, u1, v0, v1, y0, y1, color, grp, tag }]
export function dressLayout(L, ctx = {}) {
  const level = DETAIL[ctx.detail] || DETAIL.middel;
  const p = Math.min(1, level.p * (ERA_FILL[ctx.era | 0] ?? 1));
  const rnd = mulberry32(((ctx.seed ?? L.seed ?? 0) ^ 0x5bd1e995) >>> 0);
  const out = [], budget = { max: Math.min(level.max, ctx.max ?? Infinity) };
  const c = { ...ctx, p, kind: ctx.kind || L.kind, sub: ctx.sub ?? L.sub };
  for (const it of L.items) {
    const rule = RULES[it.type];
    if (!rule || !it.solid && it.type !== 'rug') continue;
    rule(placer(it, out, budget), it, rnd, c);
    if (out.length >= budget.max) break;
  }
  roomRules(L, c, rnd, out, budget);
  return out;
}

// how many boxes of each tag (the dressing test and docs/INTERIEUR-PERFORMANCE.md)
export function dressingCounts(list) {
  const out = {};
  for (const d of list) out[d.tag] = (out[d.tag] || 0) + 1;
  return out;
}
