import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { composeMatrix } from './pixelart3d.js';
import { hash2 as hash } from './rng.js';

// Province landmarks with more polygons (v077-x, "meer polygonen voor de wereld, zeker voor de landmarks"): the detail layer of
// the landmark kits of landmarkkit.js outside the city. The kits stay the base (outline, mass, roof, the three levels of detail
// FULL / MASS / SKY, budgets 16000 / 4000 / 900 triangles); this file adds, per type:
//   churches   four types (romaans, gotisch, klokkenstoel, saalkerk) picked per OSM church on footprint and build year
//   mills      four designs (stellingmolen, grondzeiler, wipmolen, windmotor): railings, ladders, tail poles, thatch bands, frames
//   borgen     quoins, cornices, shutters, dormers, chimneys and a design of its own for Menkemaborg, Fraeylemaborg, Nienoord, Verhildersum
//   farms      kop-hals-romp, stolp and langhuis: roof furniture, shutters, barn boards, hay doors, chimneys
//   new kits   fort (Bourtange: the sentry tower and powder magazine on a bastion; the walls are the world's), sluis (lock house, gates, bollards), pub (dorpshuis, kroeg),
//              gemaal (three brick pumping houses), sporthal (rink and pool hall), opvang (a seal rescue centre)
//   industry   styles: centrale (the Eemshaven power station silhouette, no company name), visafslag, scheepslift
//   stations   two types: streekstation (a small brick station with a canopy) and halte (a platform shelter)
// Pure data in (params from landmarkParams), geometry out (a GeoBuilder, local metres, long axis +x, y up, groups 0 body, 1 glow,
// 2 glass). Deterministic: only the item's own hash decides, so every player (Samen spelen) sees the same landmark. No real names
// or logos in the geometry; names are only used to pick a design. Draw cost per level is bounded by the budgets in
// PROV_BUDGET, enforced by scripts/provincekits_test.mjs.

const G_BODY = 0, G_GLOW = 1, G_GLASS = 2;
export const LOD_FULL = 0, LOD_MASS = 1, LOD_SKY = 2;
// per kit and level: a triangle budget for what this file adds (the kit budgets of landmark_kits_test.mjs stay the outer bound)
export const PROV_BUDGET = { church: [5200, 900, 160], mill: [3200, 700, 120], borg: [5200, 1200, 150], farm: [2600, 400, 60], fort: [1400, 300, 60],
  sluis: [2200, 500, 90], pub: [1500, 300, 60], gemaal: [1400, 300, 60], sporthal: [2600, 700, 140], opvang: [2000, 500, 90], industry: [4200, 1100, 200], hall: [1800, 500, 90] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const POOL_BLUE = 0x4f6f78, WATER_EDGE = 0x8a8470, GRASS = 0x5f7f3a, WOOD = 0x4a3e30, WOOD_LIGHT = 0x8a6a48, SLATE = 0x3e4449, TILE = 0x8f3f2c;
const WHITE = 0xe6e0d4, CREAM = 0xd8d0c0, STONE = 0xb8ad98, DARK = 0x1c2228, LEAD = 0x3a4855;
const BRICKS = { mop: 0xa5523a, red: 0xae5c42, yellow: 0xc4a066, tuf: 0x9e9888, white: 0xe6e0d4 };
const shade = (hex, f) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f)), g = Math.min(255, Math.round(((hex >> 8) & 255) * f)), b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
};
const yearOf = (t) => { const m = /(\d{4})/.exec((t && t.start_date) || ''); return m ? Number(m[1]) : null; };

// --- small builders -----------------------------------------------------------------------------------------------------------
const cyl = (B, rt, rb, h, seg, x, y, z, color, group = G_BODY, open = false, rx = 0, ry = 0, rz = 0) =>
  B.geo(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), composeMatrix(x, y, z, rx, ry, rz), color, group);
// a cone from exact triangles (three's ConeGeometry has a zero-area triangle per segment at the apex); open: no base; yaw turns it
function cone(B, r, h, seg, x, y, z, color, group = G_BODY, open = true, yaw = 0) {
  const top = [x, y + h / 2, z], bot = y - h / 2;
  const at = (i) => { const a = (i / seg) * Math.PI * 2 + yaw; return [x + Math.cos(a) * r, bot, z + Math.sin(a) * r]; };
  for (let i = 0; i < seg; i++) {
    const a = at(i), b = at(i + 1), m = ((i + 0.5) / seg) * Math.PI * 2 + yaw;
    B.triOut(a, b, top, [Math.cos(m), 0.5, Math.sin(m)], color, group);
    if (!open) B.triOut([x, bot, z], b, a, [0, -1, 0], color, group);
  }
}
// a gable roof over x0..x1 (ridge along x), eaves at he, half width hw (same shape as landmarkkit.js gableRoof)
function gable(B, x0, x1, hw, he, hr, color, wall, o = 0.4) {
  B.quadOut([x0 - o, he - 0.15, hw + o], [x1 + o, he - 0.15, hw + o], [x1 + o, hr, 0], [x0 - o, hr, 0], [0, 1, 1], color);
  B.quadOut([x0 - o, he - 0.15, -hw - o], [x0 - o, hr, 0], [x1 + o, hr, 0], [x1 + o, he - 0.15, -hw - o], [0, 1, -1], color);
  B.triOut([x0, he, -hw], [x0, he, hw], [x0, hr, 0], [-1, 0, 0], wall);
  B.triOut([x1, he, -hw], [x1, hr, 0], [x1, he, hw], [1, 0, 0], wall);
}
// a hipped roof (four slopes) over a box x0..x1 by z0..z1 from he up to hr
function hipped(B, x0, x1, z0, z1, he, hr, color, o = 0.35) {
  const cx0 = Math.min(x0 + (z1 - z0) / 2, (x0 + x1) / 2), cx1 = Math.max(x1 - (z1 - z0) / 2, (x0 + x1) / 2), zm = (z0 + z1) / 2;
  if (cx1 - cx0 < 0.01) { // a pyramid: four triangles
    const ap = [(x0 + x1) / 2, hr, zm];
    B.triOut([x0 - o, he, z1 + o], [x1 + o, he, z1 + o], ap, [0, 1, 1], color); B.triOut([x1 + o, he, z0 - o], [x0 - o, he, z0 - o], ap, [0, 1, -1], color);
    B.triOut([x0 - o, he, z0 - o], [x0 - o, he, z1 + o], ap, [-1, 1, 0], color); B.triOut([x1 + o, he, z1 + o], [x1 + o, he, z0 - o], ap, [1, 1, 0], color);
    return;
  }
  B.quadOut([x0 - o, he, z1 + o], [x1 + o, he, z1 + o], [cx1, hr, zm], [cx0, hr, zm], [0, 1, 1], color);
  B.quadOut([x0 - o, he, z0 - o], [cx0, hr, zm], [cx1, hr, zm], [x1 + o, he, z0 - o], [0, 1, -1], color);
  B.triOut([x0 - o, he, z0 - o], [x0 - o, he, z1 + o], [cx0, hr, zm], [-1, 1, 0], color);
  B.triOut([x1 + o, he, z0 - o], [cx1, hr, zm], [x1 + o, he, z1 + o], [1, 1, 0], color);
}
// a window in a wall facing +z or -z (nz = +1 / -1): frame, glass, mullion and cross bar
function win(B, x, y, z, nz, w, h, frame = WHITE, glass = LEAD, cross = true) {
  const d = 0.05 * nz;
  B.box(x, y, z + d, w + 0.24, h + 0.24, 0.07, frame);
  B.box(x, y, z + d * 1.7, w, h, 0.05, glass, G_GLASS);
  if (cross) { B.box(x, y, z + d * 2.2, 0.06, h, 0.04, frame); B.box(x, y + h * 0.18, z + d * 2.2, w, 0.06, 0.04, frame); }
}
// a barrel roof over x0..x1: chord width W (z), rise s above the wall top yw, 8 strips; closed with two end tympana
function barrel(B, x0, x1, W, yw, rise, color) {
  const R = (W * W / 4 + rise * rise) / (2 * rise), yc = yw + rise - R, a = Math.asin(Math.min(1, W / 2 / R)), n = 8;
  const pt = (x, i) => { const g = -a + (2 * a * i) / n; return [x, yc + R * Math.cos(g), R * Math.sin(g)]; };
  for (let i = 0; i < n; i++) {
    const g = -a + (2 * a * (i + 0.5)) / n;
    B.quadOut(pt(x0, i), pt(x1, i), pt(x1, i + 1), pt(x0, i + 1), [0, Math.cos(g), Math.sin(g)], color);
  }
  for (const [x, sg] of [[x0, -1], [x1, 1]]) for (let i = 1; i < n; i++) B.triOut(pt(x, 0), pt(x, i), pt(x, i + 1), [sg, 0, 0], color);
}
// a circle of n items around (cx, cz) at radius r: fn(x, z, angle)
const ring = (n, cx, cz, r, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; fn(cx + Math.cos(a) * r, cz + Math.sin(a) * r, a, i); } };
// a box between two points in the xz plane at height y (a wall, a rail, a rampart section)
function span(B, x0, z0, x1, z1, y0, y1, th, color, group = G_BODY) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  if (L < 0.01) return;
  B.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, L, y1 - y0, th, color, group, 0, -Math.atan2(z1 - z0, x1 - x0), 0);
}

// ============================================================================================================================
// PARAMS: what the kit params gain (called from landmarkParams)
// ============================================================================================================================
export const CHURCH_TYPES = ['romaans', 'gotisch', 'klokkenstoel', 'saalkerk'];
export const MILL_STYLES = ['stellingmolen', 'grondzeiler', 'wipmolen', 'windmotor'];
export const BORG_STYLES = ['menkema', 'fraeylema', 'nienoord', 'verhildersum', 'generiek'];
export const FARM_STYLES = ['kophalsromp', 'stolp', 'langhuis'];
export const HALT_TYPES = ['streekstation', 'halte'];
export const GEMAAL_TYPES = ['klinker', 'lang', 'toren'];
export const NEW_KINDS = new Set(['fort', 'sluis', 'pub', 'gemaal', 'sporthal', 'opvang']);

// which of the four church types: build year first, then footprint and what the kit rules decided
export function churchType(p, t, h) {
  const y = yearOf(t);
  if (p.ruin) return 'romaans';
  if (p.windows === 'slot') return 'saalkerk';
  if (p.windows === 'pointed' || p.buttress) return 'gotisch'; // (neo-gothic too)
  if (y && y >= 1800) return 'saalkerk';
  if (p.tower === 'ridge' && (y == null || y < 1800) && (h < 0.5 || (p.wierde && p.len < 20))) return 'klokkenstoel';
  if (y && y >= 1250 && y < 1800 && p.len >= 22) return 'gotisch';
  if ((y && y < 1250) || p.brick === 'tuf' || p.len < 20) return 'romaans';
  return h < 0.5 ? 'romaans' : 'gotisch';
}

const NAMED_BORG = [[/menkema/i, 'menkema'], [/fraeylema/i, 'fraeylema'], [/nienoord/i, 'nienoord'], [/verhildersum/i, 'verhildersum']];
export function borgStyle(name) { for (const [re, s] of NAMED_BORG) if (re.test(name || '')) return s; return 'generiek'; }

export function millStyle(p, name) {
  if (p.type === 'motor') return 'windmotor';
  if (/wip|wicherts|polder|spinnekop/i.test(name || '')) return 'wipmolen';
  return p.type === 'ground' ? 'grondzeiler' : 'stellingmolen';
}

// Adds the province detail params to a kit's params (in place, returns p). item: { k, n, x, y, t }.
export function provParams(item, p, h) {
  if (!p) return p;
  const t = item.t || {};
  if (p.kit === 'church') p.ctype = churchType(p, t, h);
  else if (p.kit === 'mill') {
    p.mstyle = millStyle(p, item.n);
    if (p.mstyle === 'wipmolen') { p.type = 'wip'; p.height = 9 + h * 2; }
  } else if (p.kit === 'borg') { p.bstyle = borgStyle(item.n); }
  else if (p.kit === 'farm') p.fstyle = FARM_STYLES.includes(p.type) ? p.type : 'kophalsromp';
  else if (p.kit === 'industry') p.istyle = industryStyle(item);
  else if (p.kit === 'hall' && item.k === 'station') p.stype = (p.len || 20) < 15 || (p.wid || 8) < 6 ? 'halte' : 'streekstation';
  p.prov = true;
  return p;
}

// Eemshaven power station silhouette and the Lauwersoog harbour buildings, by place and name (names only pick a design)
export function industryStyle(item) {
  const n = item.n || '';
  if (item.x > 16000 && item.y < -23000 && /centrale|energie|power|ketel/i.test(n + ' ' + ((item.t && item.t.power) || ''))) return 'centrale';
  if (item.x > 16000 && item.y < -23000 && /centrale/i.test(n)) return 'centrale';
  if (/afslag|visafslag|veiling/i.test(n)) return 'visafslag';
  if (/ship ?lift|scheepslift/i.test(n)) return 'scheepslift';
  return 'plain';
}

// Params for the new kinds. item: { k, n, x, y, o?, t }, box: the outline's box or null.
export function provKitParams(item, box, h) {
  const len = (a, b, v) => clamp(v, a, b);
  const base = { prov: true };
  switch (item.k) {
    case 'fort': return { ...base, kit: 'fort', len: 14, wid: 12 };
    case 'sluis': return { ...base, kit: 'sluis', len: 16, wid: 9, kolk: item.kolk || 20, w: item.w || 8, sea: !!item.sea };
    case 'pub': return { ...base, kit: 'pub', len: len(9, 30, box ? box.len : 14), wid: len(6, 16, box ? box.wid : 9), wall: h < 0.6 ? 'mop' : 'yellow', roof: h < 0.5 ? 'tile' : 'slate' };
    case 'gemaal': return { ...base, kit: 'gemaal', len: len(5, 18, box ? box.len : 9), wid: len(4, 12, box ? box.wid : 6), gtype: GEMAAL_TYPES[Math.floor(h * 2.999)] };
    case 'sporthal': return { ...base, kit: 'sporthal', len: len(24, 90, box ? box.len : 50), wid: len(16, 55, box ? box.wid : 30), pool: /zwem|bad/i.test(item.n || '') };
    case 'opvang': return { ...base, kit: 'opvang', len: len(14, 50, box ? box.len : 28), wid: len(8, 24, box ? box.wid : 14) };
    default: return null;
  }
}

// ============================================================================================================================
// GEOMETRY: detail on top of the kit builders. Same arguments as the kit builders (B body builder, S sails builder or null).
// ============================================================================================================================
export function provDetail(B, S, p, lod) {
  if (lod === LOD_SKY && p.kit !== 'church' && p.kit !== 'industry') return;
  switch (p.kit) {
    case 'church': return churchDetail(B, p, lod);
    case 'mill': return millDetail(B, S, p, lod);
    case 'borg': return borgDetail(B, p, lod);
    case 'farm': return farmDetail(B, p, lod);
    case 'industry': return industryDetail(B, p, lod);
    case 'hall': return haltDetail(B, p, lod);
    default:
  }
}
// the kits that exist only here
export function provKit(B, p, lod) {
  switch (p.kit) {
    case 'fort': return fort(B, p, lod);
    case 'sluis': return sluis(B, p, lod);
    case 'pub': return pub(B, p, lod);
    case 'gemaal': return gemaal(B, p, lod);
    case 'sporthal': return sporthal(B, p, lod);
    case 'opvang': return opvang(B, p, lod);
    default:
  }
}
export const isProvKit = (p) => NEW_KINDS.has(p.kit);
// a wipmolen replaces the kit's own mill body (the kit would draw a round ground sailer)
export const replacesMill = (p) => p.kit === 'mill' && p.mstyle === 'wipmolen';
export function wipMill(B, S, p, lod) {
  const H = p.height;
  wipFrame(B, p, lod);
  const len = Math.min(7, H * 0.7);
  B.box(0.9, H - 0.2, 0, 1.6, 1.2, 1.4, 0x3e4449);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    S.box(0, Math.cos(a) * len / 2, Math.sin(a) * len / 2, 0.2, len, 0.2, 0x6a5a44, 0, a, 0, 0);
    if (lod !== LOD_SKY) S.box(0, Math.cos(a) * len * 0.58 - Math.sin(a) * 0.7, Math.sin(a) * len * 0.58 + Math.cos(a) * 0.7, 0.05, len * 0.8, 1.2, 0xcfc8b8, 0, a, 0, 0);
  }
  if (lod === LOD_FULL) sailLattice(S, p, 8, 0.7);
  p.sailsAt = [1.8, H - 0.2, 0];
  p.top = H + len;
}

// --- churches ----------------------------------------------------------------------------------------------------------------
// The kit's church() builds nave, choir, tower and roof; the same few measures are needed to hang the type's detail on it.
function churchFrame(p) {
  if (p.rects) {
    // the plan as rectangles (churchplan.js, landmarkkit.js churchFromRects): the detail hangs on the nave, without the apse ends
    const nave = p.rects.find((r) => r.role === 'nave'), W = nave.z1 - nave.z0, hw = W / 2, nl = nave.x1 - nave.x0;
    const eave = clamp(W * 0.75, 5, 11) * (p.tower === 'free' ? 0.8 : 1), ridge = eave + Math.min(hw, nl / 2) * (p.windows === 'slot' ? 0.6 : 1.25);
    const rr = Math.min(hw * 0.92, W / 2), e = p.ends || {};
    const nx0 = nave.x0 + (e.lo && e.lo !== 'flat' ? rr : 0), nx1 = nave.x1 - (e.hi && e.hi !== 'flat' ? rr : 0);
    return { L: nl, W, hw, tw: 0, cw: 0, x0: nave.x0, x1: nave.x1, nx0, nx1, eave, ridge };
  }
  const L = p.len, W = p.wid, hw = W / 2;
  const tw = p.tower === 'saddle' || p.tower === 'spire' || p.tower === 'needle' ? clamp(W * 0.62, 4.5, 8.5) : 0;
  const cw = p.choir === 'flat' ? 0 : Math.min(hw * 0.85, L * 0.18);
  const eave = clamp(W * 0.75, 5, 11) * (p.tower === 'free' ? 0.8 : 1);
  const ridge = eave + hw * (p.windows === 'slot' ? 0.6 : 1.25);
  return { L, W, hw, tw, cw, x0: -L / 2, x1: L / 2, nx0: -L / 2 + tw, nx1: L / 2 - cw, eave, ridge };
}
function churchDetail(B, p, lod) {
  const f = churchFrame(p), wall = BRICKS[p.brick] || BRICKS.red, type = p.ctype || 'romaans';
  if (lod === LOD_SKY) { if (type === 'klokkenstoel') bellFrame(B, p, f, lod); return; }
  if (type === 'klokkenstoel') bellFrame(B, p, f, lod);
  if (lod !== LOD_FULL) return;
  const { hw, nx0, nx1, eave, ridge } = f;
  const span0 = nx1 - nx0;
  // het raster van de ramen van de kit (landmarkkit.js church): steunberen, lisenen en omlijstingen staan op dezelfde plek, anders
  // lopen er twee halve delen door elkaar en knippert het (#917). Bij een plattegrond uit rechthoeken telt het hele schip.
  const [w0, ws] = p.rects ? [f.x0, f.L] : [nx0, span0];
  const bays = Math.max(2, Math.floor((ws - 1.5) / 3.6));
  // bij een plattegrond uit rechthoeken staat er soms een dwarsbeuk of aanbouw tegen het schip: daar geen steunbeer, liseen of omlijsting,
  // die lag in dezelfde diepte als de muur van de aanbouw en knipperde (#917)
  const vrij = (x, s, half) => !(p.rects || []).some((r) => r.role !== 'nave' && x + half > r.x0 - 0.02 && x - half < r.x1 + 0.02 && (s > 0 ? r.z1 > hw + 0.05 : r.z0 < -hw - 0.05));
  if (type === 'romaans') {
    // lesenes (pilaster strips) between the bays, a round-arch frieze under the eaves, a stone base course, a cross on the west gable
    for (const s of [-1, 1]) {
      for (let i = 0; i <= bays; i++) {
        const x = w0 + (ws * i) / bays;
        if (vrij(x, s, 0.21)) B.box(x, eave / 2, s * (hw + 0.1), 0.42, eave, 0.2, shade(wall, 1.12));
      }
      for (let i = 0; i < bays * 3; i++) {
        const x = nx0 + (span0 * (i + 0.5)) / (bays * 3);
        B.geo(new THREE.CircleGeometry(0.34, 6, 0, Math.PI), composeMatrix(x, eave - 0.55, s * (hw + 0.1), 0, s > 0 ? 0 : Math.PI, 0), shade(wall, 0.72));
      }
      B.box((nx0 + nx1) / 2, 0.35, s * (hw + 0.18), span0 + 0.6, 0.7, 0.14, 0x8a8478);
      B.box((nx0 + nx1) / 2, eave - 0.12, s * (hw + 0.16), span0 + 0.5, 0.2, 0.28, 0xb4a890);
    }
    B.box(nx1 + 0.1, ridge + 0.9, 0, 0.12, 1.8, 0.12, 0x2a2d30);
    B.box(nx1 + 0.1, ridge + 1.3, 0, 0.12, 0.12, 0.8, 0x2a2d30);
  } else if (type === 'gotisch') {
    // two-step buttresses with pinnacles between the pointed windows, a hood mould over each window, a crest on the ridge
    for (const s of [-1, 1]) {
      for (let i = 0; i <= bays; i++) {
        const x = w0 + (ws * i) / bays;
        if (!vrij(x, s, 0.42)) continue;
        B.box(x, eave * 0.42, s * (hw + 0.4), 0.76, eave * 0.84, 0.8, shade(wall, 1.05));
        B.box(x, eave * 0.84 + 0.3, s * (hw + 0.3), 0.55, 0.6, 0.55, shade(wall, 1.1));
        cone(B, 0.42, 1.4, 4, x, eave * 0.84 + 1.3, s * (hw + 0.3), shade(wall, 0.85), G_BODY, false);
      }
      for (let i = 0; i < bays; i++) {
        const x = w0 + (ws * (i + 0.5)) / bays; // een waterlijst boven het raam van de kit
        if (vrij(x, s, 0.73)) B.box(x, eave * 0.9, s * (hw + 0.1), 1.45, 0.1, 0.1, STONE);
      }
    }
    B.box((nx0 + nx1) / 2, ridge + 0.1, 0, span0, 0.2, 0.3, 0x2a2d30);
    for (let i = 0; i < 6; i++) cone(B, 0.14, 0.5, 4, nx0 + (span0 * (i + 0.5)) / 6, ridge + 0.45, 0, 0xc9a227, G_BODY, false);
  } else if (type === 'saalkerk' && p.windows !== 'slot') {
    // a pedimented portico on the west gable, a ridge turret with a cap and cross, white window surrounds
    const px = nx0 - 0.1;
    // alleen voor een vrije westgevel: met een toren of aanbouw ervoor stak de portiek in dezelfde diepte door de muur heen (#917)
    if (!f.tw && !(p.rects || []).some((r) => r.role !== 'nave' && r.x0 < nx0 - 0.05)) {
      for (const s of [-1, 1]) for (const k of [0.45, 1.0]) B.box(px - 0.5, eave * 0.45, s * hw * k * 0.65, 0.5, eave * 0.9, 0.5, WHITE);
      B.box(px - 0.5, eave * 0.9 + 0.2, 0, 0.8, 0.4, hw * 1.5 + 0.04, WHITE);
      B.triOut([px - 0.9, eave * 0.9 + 0.4, hw * 0.75], [px - 0.9, eave * 0.9 + 0.4, -hw * 0.75], [px - 0.9, eave * 0.9 + hw * 0.5, 0], [-1, 0, 0], WHITE);
    }
    const tx = (nx0 + nx1) / 2;
    B.box(tx, ridge + 0.9, 0, 1.6, 2.2, 1.6, WHITE); // de voet steekt in de kap: de onderkant lag gelijk met de nokpannen (#917)
    cone(B, 1.5, 2.4, 8, tx, ridge + 3.2, 0, 0x2a2d30, G_BODY, false);
    B.box(tx, ridge + 5.0, 0, 0.1, 1.2, 0.1, 0xc9a227);
    B.box(tx, ridge + 5.1, 0, 0.1, 0.1, 0.5, 0xc9a227);
    for (const s of [-1, 1]) for (let i = 0; i < bays; i++) {
      const x = w0 + (ws * (i + 0.5)) / bays; // witte omlijsting achter het glas van de kit
      if (vrij(x, s, 0.85)) B.box(x, eave * 0.55, s * (hw + 0.02), 1.7, eave * 0.62, 0.05, WHITE);
    }
  }
  // common to every type: a stepped, arched south portal with a lit lamp, two downspouts, ridge tiles, graves on the churchyard
  const doorX = nx0 + span0 * 0.55;
  B.box(doorX, 1.45, hw + 0.12, 1.5, 2.9, 0.22, shade(wall, 0.6));
  B.box(doorX, 1.4, hw + 0.22, 1.1, 2.5, 0.08, 0x2f4a3a);
  B.geo(new THREE.CircleGeometry(0.55, 8, 0, Math.PI), composeMatrix(doorX, 2.65, hw + 0.28), 0x2f4a3a);
  B.box(doorX, 3.45, hw + 0.2, 1.9, 0.18, 0.36, STONE);
  for (let k = 0; k < 3; k++) B.box(doorX, 0.08 + k * 0.14, hw + 0.45 + (2 - k) * 0.22, 1.9 - k * 0.1, 0.16, 0.5, 0x8a8478);
  B.box(doorX + 1.1, 2.9, hw + 0.2, 0.18, 0.18, 0.18, 0xf2ead4, G_GLOW);
  for (const s2 of [-1, 1]) for (const px of [nx0 + 0.9, nx1 - 0.9]) cyl(B, 0.07, 0.07, eave - 0.3, 5, px, (eave - 0.3) / 2 + 0.15, s2 * (hw + 0.3), 0x4a4e52);
  const torentje = type === 'saalkerk' && p.windows !== 'slot'; // geen nokpannen door het dakruitertje heen
  if (type !== 'gotisch') for (let i2 = 0; i2 < Math.floor(span0 / 1.2); i2++) if (!torentje || Math.abs(nx0 + 0.6 + i2 * 1.2 - (nx0 + nx1) / 2) > 1.25) B.box(nx0 + 0.6 + i2 * 1.2, ridge + 0.07, 0, 0.9, 0.14, 0.34, shade(0x8f3f2c, 0.85));
  if (p.wierde) {
    const gr = Math.max(p.len, p.wid) * 0.62 + 3;
    for (let i2 = 0; i2 < 18; i2++) {
      const a = (i2 / 18) * Math.PI * 2 + hash(p.seed || 0.3, i2) * 0.3, r = gr * (0.82 + hash(i2, p.seed || 0.3) * 0.12);
      const gx = Math.cos(a) * r * 1.2, gz = Math.sin(a) * r * 0.9;
      if (Math.abs(gx) < f.L / 2 + 1.5 && Math.abs(gz) < hw + 1.5) continue;
      B.box(gx, 0.45, gz, 0.5, 0.9, 0.14, 0x8a8a84, G_BODY, 0, a, 0);
      B.box(gx, 0.95, gz, 0.52, 0.12, 0.16, 0x8a8a84, G_BODY, 0, a, 0);
    }
  }
}
// a free-standing timber bell tower (klokkenstoel) a few metres beyond the west gable: four posts with braces, a louvred belfry, a pyramid roof
function bellFrame(B, p, f, lod) {
  const cx = f.x0 - 7.5, hgt = 8.5, hwid = 2.2;
  if (lod === LOD_SKY) { B.box(cx, hgt / 2 + 1, 0, 3.2, hgt + 2, 3.2, WOOD); return; }
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) cyl(B, 0.18, 0.26, hgt, 6, cx + dx * hwid * 0.8, hgt / 2, dz * hwid * 0.8, WOOD);
  B.box(cx, 0.35, 0, hwid * 1.6 + 0.8, 0.7, hwid * 1.6 + 0.8, 0x6e6a60);
  B.box(cx, hgt + 0.1, 0, hwid * 2.2, 0.3, hwid * 2.2, WOOD_LIGHT);
  if (lod !== LOD_FULL) { cone(B, hwid * 1.6, 3.4, 4, cx, hgt + 2, 0, SLATE, G_BODY, false); return; }
  // braces in an X on each face, a louvred belfry box with a lit sound hole, the bell
  for (const s of [-1, 1]) {
    span(B, cx - hwid * 0.8, s * hwid * 0.8, cx + hwid * 0.8, s * hwid * 0.8, 1.5, 1.7, 0.16, WOOD_LIGHT);
    span(B, cx - hwid * 0.8, s * hwid * 0.8, cx + hwid * 0.8, s * hwid * 0.8, hgt * 0.55, hgt * 0.55 + 0.2, 0.16, WOOD_LIGHT);
    B.box(cx + s * hwid * 0.8, hgt * 0.4, 0, 0.14, hgt * 0.8, 0.14, WOOD_LIGHT, G_BODY, 0, 0, s * 0.45);
    B.box(cx, hgt * 0.4, s * hwid * 0.8, 0.14, hgt * 0.8, 0.14, WOOD_LIGHT, G_BODY, s * 0.45, 0, 0);
  }
  B.box(cx, hgt + 1.1, 0, hwid * 1.9, 1.8, hwid * 1.9, 0x3a2e24);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    B.box(cx, hgt + 0.55 + i * 0.4, s * (hwid * 0.95 + 0.04), hwid * 1.1, 0.07, 0.06, WOOD_LIGHT);
    B.box(cx + s * (hwid * 0.95 + 0.04), hgt + 0.55 + i * 0.4, 0, 0.06, 0.07, hwid * 1.1, WOOD_LIGHT);
  }
  B.box(cx, hgt + 1.1, hwid * 0.96, 0.9, 0.9, 0.04, 0xf2ead4, G_GLOW);
  cone(B, hwid * 1.7, 3.6, 4, cx, hgt + 3.7, 0, SLATE, G_BODY, false);
  B.box(cx, hgt + 6.0, 0, 0.1, 1.4, 0.1, 0xc9a227);
}

// --- mills -------------------------------------------------------------------------------------------------------------------
function millDetail(B, S, p, lod) {
  const H = p.height, st = p.mstyle || 'grondzeiler';
  if (lod === LOD_MASS) return;
  if (st === 'windmotor') {
    // rungs round the lattice, on its four faces (they ran through the middle and touched no leg); a leg leans 0.07 per metre
    for (let y = 1; y < H; y += 1.25) {
      const e = 0.9 + (y - H / 2) * 0.07;
      for (const s of [-1, 1]) { B.box(s * e, y, 0, 0.06, 0.06, 2 * e + 0.1, 0x6a6e70); B.box(0, y, s * e, 2 * e + 0.1, 0.06, 0.06, 0x6a6e70); }
    }
    B.box(0, 0.25, 0, 3.0, 0.5, 3.0, 0x7a7e80);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(dx * 1.4, 0.3, dz * 1.4, 0.5, 0.6, 0.5, 0x8c8a82);
    B.box(0, H + 0.65, 0, 0.5, 0.5, 0.5, 0x5a5e60); // the gearbox on the head
    B.box(-3.5, H + 0.3, 0, 0.1, 0.06, 2.4, 0x6a6e70); // the tail vane's boom
    return;
  }
  const stage = p.type === 'stelling' ? H * 0.32 : 0;
  const r0 = stage ? 4.2 : 4.6, r1 = 2.3, bh = H - stage;
  const rAt = (y) => r0 + (r1 - r0) * clamp((y - stage) / bh, 0, 1);
  const body = p.body === 'white' ? 0xe8e4da : p.body === 'black' ? 0x2c2824 : 0x6b5d45;
  // bands round the body: three octagonal rings that follow the taper, a base of brick
  for (const k of [0.18, 0.5, 0.8]) {
    const y = stage + bh * k;
    cyl(B, rAt(y) + 0.08, rAt(y) + 0.1, 0.22, 8, 0, y, 0, st === 'grondzeiler' && p.body === 'reed' ? 0x4a4030 : shade(body, 0.7));
  }
  if (st === 'grondzeiler') {
    // the earth bank round a ground sailer, with the door and steps cut into it, and the thatch courses
    cyl(B, 4.9, 8.6, 2.1, 8, 0, 1.05, 0, GRASS, G_BODY, false); // closed on top: the open ring between bank and body was a slit to the ground
    cyl(B, 5.1, 5.1, 0.12, 8, 0, 2.1, 0, 0x6e6a60);
    B.box(0, 1.0, 5.6, 1.4, 2.0, 2.0, 0x8a8470);
    for (let i = 0; i < 4; i++) B.box(0, 0.12 + i * 0.3, 6.2 + (3 - i) * 0.26, 1.3, 0.24, 0.5, 0x8a8478);
    for (let i = 1; i < 6; i++) { const y = stage + bh * (i / 6); if (p.body === 'reed') cyl(B, rAt(y) + 0.03, rAt(y) + 0.03, 0.06, 8, 0, y, 0, 0x4a4030); }
  } else {
    // stage railing: 16 posts and a rail, a ladder up the stage, a door with a lintel
    if (lod === LOD_FULL) {
      ring(16, 0, 0, 7.2, (x, z, a) => { B.box(x, stage + 1.1, z, 0.08, 0.08, 1.6, WOOD, G_BODY, 0, -a, 0); });
      ring(16, 0, 0, 7.2, (x, z) => B.box(x, stage + 0.55, z, 0.09, 1.1, 0.09, WOOD));
      B.box(0.2, stage * 0.5, 7.7, 0.35, stage * 1.1, 0.12, WOOD_LIGHT, G_BODY, 0.35, 0, 0);
      for (let i = 0; i < 9; i++) B.box(0.2, 0.3 + i * stage * 0.11, 7.6 - i * 0.12, 0.7, 0.07, 0.1, WOOD_LIGHT);
    }
    B.box(0, stage + 0.05, 7.0, 1.6, 0.4, 1.0, 0x6e6a60);
  }
  if (lod !== LOD_FULL) return;
  // frames round the windows, a window ring under the cap, the tail pole with a winch wheel reaching the ground
  for (const a of [0.6, 2.2, 3.9]) {
    const rr = rAt(stage + bh * 0.55) + 0.02;
    B.box(Math.cos(a) * rr, stage + bh * 0.55, Math.sin(a) * rr, 0.95, 1.15, 0.12, CREAM, G_BODY, 0, -a, 0);
  }
  B.box(-8.5, H * 0.45, 0, 0.3, H * 0.9, 0.3, WOOD, G_BODY, 0, 0, -0.62);
  B.box(-7.7, 1.0, 0, 0.3, 0.3, 2.0, WOOD);
  for (const z of [-0.85, 0.85]) B.box(-7.7, 0.45, z, 0.22, 0.9, 0.22, WOOD); // the winch bar's two posts
  cyl(B, 0.7, 0.7, 0.14, 10, -9.6, 1.55, 0, WOOD, G_BODY, false, Math.PI / 2, 0, 0);
  B.box(-3.2, H - 1.8, 0, 0.14, 0.5, 3.6, 0x2a2d30); // the cap's weather boards
  cone(B, 1.0, 1.2, 6, 0.3, H + 3.3, 0, 0x2a2d30, G_BODY, false); // a small cap on the roof ridge
  sailLattice(S, p, 12, 1.6);
}
// a wipmolen (small drainage mill): a four-legged trestle, a tapered boarded body above it, the sails on a short axle
function wipFrame(B, p, lod) {
  const H = p.height;
  if (lod !== LOD_FULL) {
    B.box(0, H * 0.29, 0, 3.4, H * 0.58, 3.4, 0x4a3e30);
    B.geo(new THREE.CylinderGeometry(1.1, 1.5, H * 0.34 + 0.1, 8), composeMatrix(0, H * 0.75 - 0.05, 0), 0x2c2824); // the body the cap rests on
    return;
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    B.geo(new THREE.CylinderGeometry(0.1, 0.18, H * 0.55, 5), composeMatrix(dx * 1.25, H * 0.275, dz * 1.25, dz * 0.12, 0, -dx * 0.12), WOOD);
  }
  // the braces run between the legs (they crossed in the middle, touching nothing); the legs lean out 0.12 per metre
  for (const y of [0.9, H * 0.3]) {
    const e = 1.25 + (y - H * 0.275) * 0.12;
    for (const s of [-1, 1]) { B.box(0, y, s * e, 2 * e + 0.2, 0.14, 0.14, WOOD_LIGHT); B.box(s * e, y, 0, 0.14, 0.14, 2 * e + 0.2, WOOD_LIGHT); }
  }
  B.box(0, H * 0.565 + 0.03, 0, 3.4, H * 0.03 + 0.16, 3.4, WOOD); // the deck rests on the leg tops
  B.geo(new THREE.CylinderGeometry(1.1, 1.5, H * 0.34, 8), composeMatrix(0, H * 0.58 + H * 0.17, 0), 0x2c2824);
  B.box(0, H - 1.1, 0, 1.8, 0.2, 1.8, 0x3e4449);
  B.box(-1.5, H * 0.45, 0, 0.14, H * 0.8, 0.14, WOOD, G_BODY, 0, 0, -0.5);
  B.box(0.5, H * 0.58 + 0.9, 1.1, 0.5, 0.5, 0.05, 0xf2ead4, G_GLOW);
}
// the laths on the stocks of a mill's sails: S is the sails builder (sails face +x, turn round the x axis)
function sailLattice(S, p, rungs, off) {
  if (!S) return;
  const H = p.height, len = p.type === 'stelling' ? Math.min(13, H * 0.66) : p.type === 'wip' ? Math.min(7, H * 0.7) : Math.min(11, H - 1.2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (let k = 1; k <= rungs; k++) {
      const u = (len * 0.18 + (len * 0.8 * k) / rungs) * 0.98;
      S.box(0, c * u - s * off * 0.96, s * u + c * off * 0.96, 0.05, 0.05, off * 1.7, 0x6a5a44, 0, a, 0, 0);
    }
    S.box(0, c * len * 0.58 - s * off * 1.8, s * len * 0.58 + c * off * 1.8, 0.07, len * 0.8, 0.08, 0x6a5a44, 0, a, 0, 0);
  }
}

// --- borgen ------------------------------------------------------------------------------------------------------------------
// Quoins, cornices, shutters, dormers and chimneys on a borg, plus a design per named borg. The kit's house is box L x W
// (x along the long axis, z across), eaves at floors * 3.6 + 0.8, a gable roof of rh = min(7, W * 0.55) on top.
function borgDetail(B, p, lod) {
  const L = p.len, W = p.wid, eave = p.floors * 3.6 + 0.8, rh = Math.min(7, W * 0.55), st = p.bstyle || 'generiek';
  const wall = BRICKS[p.brick] || BRICKS.red, trim = p.brick === 'white' ? CREAM : 0xc8c0ae;
  // (no moat here: the moats of the borgen are water in the tiles, a second water box would only cover them)
  if (lod !== LOD_FULL) {
    if (st === 'fraeylema' || st === 'menkema') for (const sx of [-1, 1]) cyl(B, 1.7, 1.9, eave + 2, 8, sx * (L / 2 - 0.4), (eave + 2) / 2, -W / 2 + 0.2, wall);
    return;
  }
  // quoins at the corners, a stone plinth, a cornice under the eaves
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = 0.4; y < eave; y += 0.8) B.box(sx * (L / 2), y, sz * (W / 2), 0.55, 0.38, 0.55, shade(wall, y % 1.6 < 0.8 ? 1.2 : 1.05));
  B.box(0, 0.3, W / 2 + 0.1, L + 0.2, 0.6, 0.2, 0x8a8478); B.box(0, 0.3, -W / 2 - 0.1, L + 0.2, 0.6, 0.2, 0x8a8478);
  B.box(0, eave - 0.2, W / 2 + 0.2, L + 0.4, 0.4, 0.4, trim); B.box(0, eave - 0.2, -W / 2 - 0.2, L + 0.4, 0.4, 0.4, trim);
  // shutters beside every window of the front and back, a cross bar in the glass, chimney stacks on the ridge
  const n = Math.max(3, Math.floor(L / 3));
  for (let f = 0; f < p.floors; f++) for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L * (i + 0.5)) / n, y = 1.6 + f * 3.6 + 0.9;
    for (const s of [-1, 1]) {
      B.box(x, y, s * (W / 2 + 0.12), 0.06, 1.8, 0.05, CREAM);
      B.box(x, y + 0.2, s * (W / 2 + 0.12), 1.1, 0.06, 0.05, CREAM);
      if (st !== 'nienoord') for (const sx of [-1, 1]) B.box(x + sx * 0.85, y, s * (W / 2 + 0.1), 0.42, 1.7, 0.05, st === 'menkema' ? 0x6b2a24 : 0x2f4a3a);
    }
  }
  // stone surrounds with a keystone over each ground-floor window, a stepped front stoop with a balustrade, two lamp posts at the door
  for (let i = 0; i < n; i++) for (const s2 of [-1, 1]) {
    const x = -L / 2 + (L * (i + 0.5)) / n;
    B.box(x, 0.65, s2 * (W / 2 + 0.1), 1.5, 0.14, 0.2, STONE); B.box(x, 2.75, s2 * (W / 2 + 0.1), 1.6, 0.2, 0.2, STONE); B.box(x, 2.95, s2 * (W / 2 + 0.12), 0.3, 0.3, 0.2, STONE);
  }
  for (let k = 0; k < 4; k++) B.box(0, 0.1 + k * 0.17, W / 2 + 0.6 + (3 - k) * 0.3, 3.0 + (3 - k) * 0.3, 0.2, 0.7, 0x8a8478);
  for (const s2 of [-1, 1]) { B.box(s2 * 1.7, 0.6, W / 2 + 1.1, 0.25, 1.2, 1.6, 0x8a8478); cyl(B, 0.06, 0.08, 3.4, 6, s2 * 2.6, 1.7, W / 2 + 2.4, 0x2a2d30); B.box(s2 * 2.6, 3.5, W / 2 + 2.4, 0.35, 0.3, 0.35, 0xf2ead4, G_GLOW); }
  for (const k of [-0.32, 0.32]) { B.box(k * L, eave + rh + 0.4, 0, 1.3, 2.2, 1.3, shade(wall, 0.9)); B.box(k * L, eave + rh + 1.6, 0, 1.6, 0.25, 1.6, STONE); for (const d of [-0.3, 0.3]) cyl(B, 0.14, 0.14, 0.5, 6, k * L + d, eave + rh + 1.95, 0, 0x8a4a33); }
  // dormers on the long roof sides: a box, a small gable, a window
  for (const sz of [-1, 1]) for (let i = 0; i < Math.max(2, Math.floor(L / 8)); i++) {
    const x = -L / 2 + (L * (i + 0.5)) / Math.max(2, Math.floor(L / 8)), zc = sz * (W / 2 - rh * 0.24 * (W / 2) / (W / 2) - 0.5), y = eave + rh * 0.34;
    B.box(x, y + 0.6, zc * 0.78, 1.5, 1.2, 1.2, wall);
    B.triOut([x - 0.85, y + 1.2, zc * 0.78 + sz * 0.6], [x + 0.85, y + 1.2, zc * 0.78 + sz * 0.6], [x, y + 2.0, zc * 0.78 + sz * 0.6], [0, 0.3, sz], SLATE);
    B.box(x, y + 0.65, zc * 0.78 + sz * 0.62, 0.7, 0.8, 0.05, LEAD, G_GLASS);
  }
  if (st === 'menkema') {
    // two round corner turrets with spired roofs at the back, a stepped gable over the front door
    for (const sx of [-1, 1]) { cyl(B, 2.0, 2.1, eave + 3.5, 10, sx * (L / 2), (eave + 3.5) / 2, -W / 2, wall); cone(B, 2.6, 5.5, 10, sx * (L / 2), eave + 3.5 + 2.75, -W / 2, SLATE, G_BODY, false); B.box(sx * (L / 2), eave + 6.6, -W / 2, 0.1, 1.6, 0.1, 0xc9a227); }
    for (let k = 0; k < 5; k++) B.box(0, eave + k * 0.7 + 0.3, W / 2 + 0.1, 5.2 - k * 0.95, 0.7, 0.4, wall);
  } else if (st === 'fraeylema') {
    // a belvedere on the roof: eight-sided lantern with a lit window row, a cupola, a balustrade round it
    cyl(B, 1.7, 1.9, 2.2, 8, 0, eave + rh + 1.1, 0, WHITE); cyl(B, 1.75, 1.75, 0.9, 8, 0, eave + rh + 1.2, 0, LEAD, G_GLASS); cone(B, 2.2, 2.2, 8, 0, eave + rh + 3.3, 0, 0x2a2d30, G_BODY, false);
    ring(12, 0, 0, 2.6, (x, z) => B.box(x, eave + rh + 0.55, z, 0.1, 1.0, 0.1, WHITE)); B.box(0, eave + rh + 0.3, 0, 5.4, 0.14, 5.4, WHITE);
  } else if (st === 'nienoord') {
    // a four-column portico with a pediment and two low wings with hipped roofs
    for (let k = 0; k < 4; k++) cyl(B, 0.4, 0.4, eave * 0.85, 10, -3 + k * 2, eave * 0.425, W / 2 + 2.6, WHITE);
    B.box(0, eave * 0.85 + 0.25, W / 2 + 2.6, 8.2, 0.5, 3.2, WHITE); B.triOut([-4.3, eave * 0.85 + 0.5, W / 2 + 4.1], [4.3, eave * 0.85 + 0.5, W / 2 + 4.1], [0, eave * 0.85 + 2.3, W / 2 + 4.1], [0, 0, 1], WHITE);
    B.box(0, 0.35, W / 2 + 2.6, 9.0, 0.7, 3.6, 0x8a8478); for (let k = 0; k < 3; k++) B.box(0, 0.1 + k * 0.17, W / 2 + 4.8 + (2 - k) * 0.3, 5.0, 0.2, 0.5, 0x8a8478);
    for (const sx of [-1, 1]) { const wx = sx * (L / 2 + 6); B.box(wx, 3.4, 0, 12, 6.8, W * 0.7, wall); hipped(B, wx - 6, wx + 6, -W * 0.35, W * 0.35, 6.8, 9.6, SLATE); for (let i = 0; i < 3; i++) { win(B, wx - 3.5 + i * 3.5, 3.3, W * 0.35, 1, 1.0, 1.9); win(B, wx - 3.5 + i * 3.5, 3.3, -W * 0.35, -1, 1.0, 1.9); } }
  } else if (st === 'verhildersum') {
    // a side tower with a lit lantern, and a row of three stepped dormer gables on the front
    B.box(L / 2 - 3, (eave + 4) / 2, W / 2 + 1.4, 4.2, eave + 4, 3.0, wall); hipped(B, L / 2 - 5.1, L / 2 - 0.9, W / 2 - 0.1, W / 2 + 2.9, eave + 4, eave + 8, SLATE); B.box(L / 2 - 3, eave + 5.2, W / 2 + 2.9, 0.9, 1.2, 0.05, 0xf2ead4, G_GLOW);
    for (const k of [-0.3, 0, 0.3]) for (let s = 0; s < 4; s++) B.box(k * L, eave + 0.5 + s * 0.55, W / 2 - 0.05, 3.0 - s * 0.7, 0.55, 0.3, wall);
  }
}

// --- farms -------------------------------------------------------------------------------------------------------------------
function farmDetail(B, p, lod) {
  if (lod !== LOD_FULL) return;
  const L = p.len, W = p.wid, he = 3.2, wall = { brick: 0xa5523a, white: 0xe6e0d4, yellow: 0xc4a066 }[p.wall] || 0xa5523a;
  const roof = { tile: 0xa04a34, pan: 0x3e4449, reed: 0x7a6a4a }[p.roof] || 0xa04a34;
  const st = p.fstyle || 'kophalsromp';
  const door = 0x2f4a3a, board = 0x5a4632;
  // barn boards (vertical battens) on the end gable of the barn, the big barn doors with a lit slot, hay doors under the ridge
  const barn = (x1, w, br) => {
    for (let i = -3; i <= 3; i++) B.box(x1 + 0.08, 2.2, (i * w) / 8, 0.05, 4.2, 0.1, board);
    B.box(x1 + 0.1, 2.0, 0, 0.1, 4.0, Math.min(5.2, w * 0.45), 0x3a2a22); B.box(x1 + 0.16, 2.0, 0, 0.04, 3.8, 0.12, 0x2a1e18);
    B.box(x1 + 0.1, br * 0.82, 0, 0.1, 1.2, 1.0, 0x2a1e18);
    for (let k = 0; k < 5; k++) B.box(x1 + 0.07, br * 0.55 + k * 0.5, 0, 0.06, 0.08, w * (0.28 - k * 0.04), 0x4a3a2c);
  };
  if (st === 'stolp') {
    const s = Math.min(L, W), he2 = he + 0.8, ph = s * 0.62;
    // stolp: shutters on all four sides, a gabled dormer on each slope, a weathervane and a thatch ridge
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const fx = nx * (s / 2 + 0.06), fz = nz * (s / 2 + 0.06);
      for (const k of [-0.28, 0.28]) {
        const ox = nz ? k * s : 0, oz = nx ? k * s : 0;
        B.box(fx + ox, 1.7, fz + oz, nz ? 1.15 : 0.08, 1.3, nx ? 1.15 : 0.08, WHITE);
        B.box(fx + ox + (nz ? 0.6 : 0), 1.7, fz + oz + (nx ? 0.6 : 0), nz ? 0.4 : 0.1, 1.4, nx ? 0.4 : 0.1, door);
        B.box(fx + ox - (nz ? 0.6 : 0), 1.7, fz + oz - (nx ? 0.6 : 0), nz ? 0.4 : 0.1, 1.4, nx ? 0.4 : 0.1, door);
      }
      B.box(nx * (s * 0.22), he2 + ph * 0.38, nz * (s * 0.22), nz ? 1.4 : 1.2, 1.1, nx ? 1.4 : 1.2, wall);
    }
    B.box(0, he2 + ph + 1.2, 0, 0.08, 1.3, 0.08, 0x2a2d30); B.box(0.25, he2 + ph + 1.6, 0, 0.5, 0.18, 0.04, 0xc9a227);
    B.box(0, he2 + 0.35, s / 2 + 0.1, 2.0, 2.6, 0.12, shade(wall, 0.8)); B.box(0, 1.15, s / 2 + 0.2, 1.1, 2.1, 0.08, door);
    cyl(B, 0.35, 0.4, 3.4, 6, s * 0.2, he2 + ph * 0.55, -s * 0.12, shade(wall, 0.85));
    return;
  }
  // house part: a chimney on the ridge with a cap, shutters on the windows, a front door with a hood and steps
  const hx0 = -L / 2, hx1 = st === 'langhuis' ? -L / 2 + L * 0.3 : -L / 2 + L * 0.2, hw = st === 'langhuis' ? W * 0.8 : W * 0.7;
  const hh = he + (st === 'langhuis' ? W * 0.35 : W * 0.3);
  B.box((hx0 + hx1) / 2 + 1, hh + 0.5, 0, 1.1, 2.6, 1.1, shade(wall, 0.85)); B.box((hx0 + hx1) / 2 + 1, hh + 1.9, 0, 1.4, 0.25, 1.4, STONE);
  for (const d of [-0.28, 0.28]) cyl(B, 0.13, 0.13, 0.5, 6, (hx0 + hx1) / 2 + 1 + d, hh + 2.25, 0, 0x8a4a33);
  const n = Math.max(2, Math.floor((hx1 - hx0) / 3));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const sx of [-1, 1]) B.box(hx0 + ((hx1 - hx0) * (i + 0.5)) / n + sx * 0.8, 1.7, s * (hw / 2 + 0.07), 0.4, 1.3, 0.05, door);
  B.box(hx0 + (hx1 - hx0) * 0.5, 1.15, hw / 2 + 0.07, 1.0, 2.1, 0.08, door); B.box(hx0 + (hx1 - hx0) * 0.5, 2.5, hw / 2 + 0.5, 1.8, 0.1, 1.0, 0x3e4449);
  for (let k = 0; k < 2; k++) B.box(hx0 + (hx1 - hx0) * 0.5, 0.08 + k * 0.14, hw / 2 + 0.35 + (1 - k) * 0.22, 1.5, 0.16, 0.5, 0x8a8478);
  // gable of the barn: boards, doors, hay hatch; a lean-to shed on the long side for kop-hals-romp
  barn(L / 2, W, p.barnH + W * 0.32);
  if (st === 'kophalsromp') { B.box(L * 0.12, 1.5, -W / 2 - 1.4, L * 0.28, 3.0, 2.8, board); B.quadOut([L * 0.12 - L * 0.14 - 0.2, 3.0, -W / 2 - 2.9], [L * 0.12 + L * 0.14 + 0.2, 3.0, -W / 2 - 2.9], [L * 0.12 + L * 0.14 + 0.2, p.barnH * 0.5, -W / 2 - 0.1], [L * 0.12 - L * 0.14 - 0.2, p.barnH * 0.5, -W / 2 - 0.1], [0, 1, -1], roof); }
  // a haystack and a water trough on the yard
  cyl(B, 0.0, 1.5, 2.6, 8, L / 2 + 5, 1.3, W / 2 + 3, 0xc8b060); B.box(-L / 2 - 2, 0.3, W / 2 + 1.5, 1.6, 0.4, 0.6, 0x7a7a72);
  void roof;
}

// --- industry styles (the Eemshaven silhouette, Lauwersoog) -------------------------------------------------------------------
function industryDetail(B, p, lod) {
  const st = p.istyle || 'plain';
  const L = p.len || 40, W = p.wid || 20;
  if (st === 'plain') return;
  if (st === 'centrale') {
    // a power station silhouette: a boiler house, a turbine hall, two tall stacks, a cooling intake, pipe racks; no company, no logo
    const bh = Math.min(70, 38 + L * 0.2);
    if (lod === LOD_SKY) { B.box(-L * 0.18, bh / 2, 0, L * 0.22, bh, W * 0.8, 0x9a9ea0); cyl(B, 3.5, 4.5, 110, 8, L * 0.14, 55, 0, 0xc8c8c4); return; }
    B.box(-L * 0.18, bh / 2, 0, L * 0.22, bh, W * 0.8, 0x9a9ea0);
    B.box(L * 0.1, 14, 0, L * 0.3, 28, W * 0.7, 0xb0b2b0);
    for (const s of [-1, 1]) cyl(B, 3.5, 4.5, 110, 8, L * 0.3, 55, s * W * 0.22, 0xc8c8c4);
    if (lod === LOD_FULL) {
      for (const s of [-1, 1]) { cyl(B, 3.6, 3.6, 4, 8, L * 0.3, 106, s * W * 0.22, 0xb02a24); cyl(B, 3.55, 3.55, 4, 8, L * 0.3, 92, s * W * 0.22, 0xb02a24); B.box(L * 0.3, 112, s * W * 0.22, 0.2, 0.2, 0.2, 0xf2d24a, G_GLOW); }
      for (let i = 0; i < 12; i++) { B.box(-L * 0.18 - L * 0.1 + i * 2.4 * 0, 3 + i * (bh - 6) / 12, W * 0.4 + 0.1, L * 0.22, 0.4, 0.2, 0x7a7e80); }
      for (let i = 0; i < 8; i++) B.box(-L * 0.05 + i * 6, 6.2, W * 0.52, 0.8, 12.4, 0.8, 0x8c8a82); // the posts under the pipe racks
      B.box(0, 8, W * 0.52, L * 0.8, 1.0, 1.0, 0x7a6a40); B.box(0, 12, W * 0.52, L * 0.8, 1.0, 1.0, 0x7a6a40); // pipe racks
      B.box(L * 0.1, 29, 0, L * 0.3, 0.8, W * 0.74, 0x6a6e70);
      for (let i = 0; i < 6; i++) B.box(-L * 0.18 + (i - 2.5) * 3.2, bh * 0.55, W * 0.4 + 0.05, 1.2, 4.6, 0.1, 0x1c2228, G_GLASS); // on the boiler house only
    }
    return;
  }
  if (st === 'visafslag') {
    if (lod !== LOD_FULL) return;
    // an auction hall: a canopy on posts along the quay side, a lit sign board without text, stacked crates, a light crane
    B.box(0, 5.4, W / 2 + 3, L + 2, 0.3, 6, 0x6a6e70);
    for (let i = 0; i <= 8; i++) B.box(-L / 2 + (L * i) / 8, 2.7, W / 2 + 5.6, 0.3, 5.4, 0.3, 0x4a4d50);
    B.box(0, 4.2, W / 2 + 0.2, L * 0.6, 1.2, 0.2, 0xf2ead4, G_GLOW);
    for (let i = 0; i < 12; i++) B.box(-L * 0.3 + i * 1.6, 0.25 + (i % 3) * 0.25, W / 2 + 3.2, 1.2, 0.5 + (i % 3) * 0.5, 0.9, [0x3a78b8, 0xd8a24a, 0xc23f3f][i % 3]); // crate stacks from the quay
    B.box(L / 2 + 1.5, 6, W / 2 + 4, 0.5, 12, 0.5, 0xd8a24a); B.box(L / 2 - 1.5, 12, W / 2 + 4, 6, 0.4, 0.4, 0xd8a24a);
    return;
  }
  if (st === 'scheepslift' && lod === LOD_FULL) {
    // a ship lift: two gantry towers and a cross girder over a slip
    for (const s of [-1, 1]) for (const e of [-1, 1]) B.box(s * L * 0.3, 7, e * W * 0.4, 0.8, 14, 0.8, 0xd8a24a);
    for (const e of [-1, 1]) B.box(0, 14, e * W * 0.4, L * 0.62, 0.9, 0.9, 0xd8a24a);
    B.box(0, 14, 0, 0.9, 0.9, W * 0.8, 0xd8a24a);
    for (let i = 0; i < 6; i++) B.box(-L * 0.3 + i * L * 0.12, 7, W * 0.4, 0.12, 14, 0.12, 0x4a4d50, G_BODY, 0, 0, 0.2);
  }
}

// --- stations: two types -----------------------------------------------------------------------------------------------------
function haltDetail(B, p, lod) {
  if (lod !== LOD_FULL || !p.stype) return;
  const L = p.len || 20, W = p.wid || 8;
  if (p.stype === 'streekstation') {
    // a canopy on cast posts along the platform side, a station clock (lit), a roof ridge with a small turret, a bench and a sign board without text
    B.box(0, 3.4, W / 2 + 2.2, L * 0.9, 0.2, 4.4, 0x3e4449);
    for (let i = 0; i <= 6; i++) B.box(-L * 0.45 + (L * 0.9 * i) / 6, 1.7, W / 2 + 3.9, 0.18, 3.4, 0.18, 0x2f4a3a);
    cyl(B, 0.5, 0.5, 0.1, 12, 0, 4.6, W / 2 + 0.2, 0xf2ead4, G_GLOW, false, Math.PI / 2, 0, 0);
    B.box(0, 6.0, 0, 1.2, 3.4, 1.2, 0x8a6a48); // the turret stands in the roof (it hung above the ridge) cone(B, 1.1, 1.4, 4, 0, 8.4, 0, 0x2a2d30, G_BODY, false);
    B.box(L * 0.2, 0.5, W / 2 + 3.2, 1.8, 0.1, 0.5, WOOD_LIGHT); B.box(L * 0.2, 0.25, W / 2 + 3.2, 1.6, 0.3, 0.4, 0x4a4d50);
    for (let i = 0; i < 3; i++) B.box(-L * 0.3 + i * 2.2, 1.7, W / 2 + 0.07, 1.0, 1.7, 0.07, 0x2f4a3a);
  } else if (lod === LOD_FULL) {
    // a halte: a glass-walled shelter with a curved roof, a timetable case, a lamp and a bin
    B.box(0, 1.1, 0, 3.6, 0.1, 1.4, 0x6a6e70);
    for (const s of [-1, 1]) B.box(s * 1.75, 1.2, 0, 0.1, 2.4, 1.4, 0x4a4d50);
    B.box(0, 1.2, -0.65, 3.4, 2.2, 0.05, 0x7fb0c0, G_GLASS);
    B.geo(new THREE.CylinderGeometry(1.0, 1.0, 3.9, 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), composeMatrix(0, 2.4, 0), 0x3e4449);
    cyl(B, 0.05, 0.05, 3.2, 5, 2.6, 1.6, 0.4, 0x2a2d30); B.box(2.6, 3.2, 0.4, 0.6, 0.1, 0.3, 0xf2ead4, G_GLOW);
  }
}

// ============================================================================================================================
// NEW KITS
// ============================================================================================================================
// Bourtange: the buildings of a bastion. The ramparts, the moat, the gates and the cannons are the world's own (heritagearea.js, rampart
// synth, monumentdecor.js); a kit stands on each bastion anchor and adds a wooden sentry tower (schutterstorentje), a powder magazine with
// a loose roof (it must not take the house with it), a palisade piece and a flag mast. Local frame: the bastion's tip points along +x.
function fort(B, p, lod) {
  const brick = 0xa5523a, WOODB = 0x5a4632;
  // the powder magazine: a low brick box, the roof lifted a hand above the walls on corner blocks (the loose roof)
  B.box(-3.0, 1.5, 2.6, 5.2, 3.0, 4.0, brick);
  if (lod === LOD_SKY) { B.box(3.2, 3.0, -2.4, 2.4, 6.0, 2.4, WOODB); return; }
  B.box(-3.0, 3.35, 2.6, 5.8, 0.18, 4.6, SLATE);
  gable(B, -5.6, -0.4, 2.3, 3.5, 5.2, SLATE, brick, 0.3);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(-3.0 + dx * 2.5, 3.1, 2.6 + dz * 1.9, 0.4, 0.35, 0.4, 0x8a8478);
  // the sentry tower: four posts, a boarded cabin with a lit slit, a pyramid roof with a finial, a ladder
  const tx = 3.2, tz = -2.4, ph = 3.4;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(B, 0.12, 0.16, ph, 6, tx + dx * 0.9, ph / 2, tz + dz * 0.9, WOODB);
  B.box(tx, ph + 0.08, tz, 2.4, 0.16, 2.4, WOOD_LIGHT);
  B.box(tx, ph + 1.0, tz, 2.0, 1.7, 2.0, WOODB);
  cone(B, 1.9, 1.5, 4, tx, ph + 2.55, tz, SLATE, G_BODY, false, Math.PI / 4);
  if (lod !== LOD_FULL) return;
  B.box(tx + 1.02, ph + 1.1, tz, 0.05, 0.5, 0.2, 0xf2d6a0, G_GLOW);
  B.box(tx, ph + 1.1, tz + 1.02, 0.7, 0.5, 0.05, DARK, G_GLASS);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(tx + dx * 0.9, 1.6, tz + dz * 0.9, 0.1, 0.1, 1.9, WOOD, G_BODY, 0, Math.atan2(dz, dx), 0);
  B.box(tx - 1.2, 1.7, tz + 1.0, 0.25, 3.5, 0.06, WOOD_LIGHT, G_BODY, 0.2, 0, 0);
  for (let i = 0; i < 8; i++) B.box(tx - 1.2 - i * 0.015, 0.25 + i * 0.42, tz + 1.0 + i * 0.07, 0.7, 0.06, 0.06, WOOD_LIGHT);
  B.box(tx, ph + 3.7, tz, 0.08, 0.7, 0.08, 0xc9a227);
  // a palisade piece along the bastion's face and a flag mast with a plain flag
  for (let i = 0; i < 10; i++) cyl(B, 0.07, 0.09, 1.7, 5, 6.2, 0.85, -4.5 + i * 0.9, WOOD);
  B.box(6.2, 1.6, 0, 0.08, 0.1, 9.2, WOOD_LIGHT);
  cyl(B, 0.05, 0.07, 7.5, 5, -0.2, 3.75, -3.4, 0x6e6a60); B.box(0.6, 7.0, -3.4, 1.6, 0.9, 0.03, 0xd8d0c0);
  // two cannon balls stacks and a gun carriage barrel on the bastion (the world's cannons stand on the rampart, these are the crew's)
  for (let r = 0; r < 3; r++) for (let q = 0; q < 3 - r; q++) B.geo(new THREE.IcosahedronGeometry(0.2, 0), composeMatrix(-1.4 + q * 0.4 + r * 0.2, 0.2 + r * 0.32, -2.0), 0x3a3c3e);
  for (const z of [-1, 1]) cyl(B, 0.28, 0.28, 0.55, 8, 1.2, 0.3, -1.5 + z * 0.5, WOODB);
}

// Lock buildings: the keeper's house with a hipped roof, a canopy, a lit window, bollards along the quay, a lamp post and a ladder.
// The chamber and the gates are the mechanism of sluizen.js; this only dresses the bank beside it (the kit stands at the lock's
// centre, +z is the bank side, the lock lies along x).
function sluis(B, p, lod) {
  const K = p.kolk, W = p.w, z0 = W / 2 + 4;
  B.box(0, 2.0, z0 + 2.75, 8, 4, 5.5, 0xa5523a);
  hipped(B, -4, 4, z0, z0 + 5.5, 4, 6.4, TILE);
  if (lod !== LOD_FULL) return;
  win(B, -2, 2.2, z0, -1, 1.1, 1.5); win(B, 2, 2.2, z0, -1, 1.1, 1.5, WHITE, LEAD);
  B.box(0, 1.2, z0 - 0.05, 1.0, 2.2, 0.1, 0x2f4a3a); B.box(0, 3.0, z0 - 0.45, 3.0, 0.15, 1.0, SLATE);
  B.box(3.0, 4.4, z0 + 2.75, 0.2, 0.8, 0.2, 0xf2ead4, G_GLOW);
  B.box(-2.6, 4.9, z0 + 4.5, 1.2, 1.8, 1.2, 0x8a4a33); B.box(-2.6, 5.9, z0 + 4.5, 1.5, 0.2, 1.5, STONE);
  for (let i = 0; i < 6; i++) cyl(B, 0.14, 0.2, 0.7, 6, -K / 2 + (K * (i + 0.5)) / 6, 0.35, W / 2 + 1.2, 0x2a2d30);
  cyl(B, 0.08, 0.1, 4.5, 6, K / 2 + 1.5, 2.25, W / 2 + 1.8, 0x2a2d30); B.box(K / 2 + 1.5, 4.6, W / 2 + 1.8, 0.5, 0.25, 0.5, 0xf2ead4, G_GLOW);
  for (let i = 0; i < 6; i++) B.box(-K / 2 - 0.4, 0.2 + i * 0.4, W / 2 + 0.6, 0.1, 0.08, 0.7, 0x4a4d50);
  for (const s of [-1, 1]) B.box(-K / 2 - 0.4, 1.2, W / 2 + 0.6 + s * 0.37, 0.1, 2.4, 0.06, 0x4a4d50); // the ladder's stiles
  B.box(0, 0.15, W / 2 + 2.4, K * 0.8, 0.3, 0.9, 0x8a8478);
}

// A village pub / community hall: a gabled brick house with a bar side, a lit sign board (no text) on a bracket, a terrace with
// parasols and benches, a chimney, a porch.
function pub(B, p, lod) {
  const L = p.len, W = p.wid, he = 3.4, hr = he + Math.min(4.5, W * 0.45), wall = BRICKS[p.wall] || BRICKS.mop, roof = p.roof === 'tile' ? TILE : SLATE;
  B.box(0, he / 2, 0, L, he, W, wall);
  gable(B, -L / 2, L / 2, W / 2, he, hr, roof, wall);
  if (lod === LOD_SKY) return;
  if (lod === LOD_MASS) return;
  const n = Math.max(2, Math.floor(L / 3));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -L / 2 + (L * (i + 0.5)) / n; if (s > 0 && i === Math.floor(n / 2)) continue; win(B, x, 1.9, s * W / 2, s, 1.2, 1.4, WHITE, 0x7f8a92, true); B.box(x, 1.9, s * (W / 2 + 0.2), 1.3, 0.6, 0.05, 0xf2d6a0, G_GLOW); }
  B.box(0, 1.2, W / 2 + 0.06, 1.2, 2.3, 0.1, 0x2f4a3a); B.box(0, 3.0, W / 2 + 0.7, 2.6, 0.12, 1.4, SLATE);
  for (const s of [-1, 1]) B.box(s * 1.2, 1.4, W / 2 + 1.3, 0.12, 2.8, 0.12, 0x4a3e30);
  B.box(L / 2 - 1.2, he + 1.4, 0, 1.0, 2.6, 1.0, shade(wall, 0.85)); B.box(L / 2 - 1.2, he + 2.8, 0, 1.3, 0.2, 1.3, STONE);
  B.box(-L / 2 + 1.0, 3.2, W / 2 + 0.6, 0.06, 0.06, 1.2, 0x2a2d30); B.box(-L / 2 + 1.0, 2.7, W / 2 + 1.2, 0.08, 0.9, 1.3, 0xf2ead4, G_GLOW); // the sign (no text)
  for (let i = 0; i < 3; i++) {
    const x = -L * 0.25 + i * 2.6;
    cyl(B, 0.05, 0.05, 2.3, 5, x, 1.15, W / 2 + 3.4, 0x6e6a60); cone(B, 1.4, 0.5, 8, x, 2.45, W / 2 + 3.4, [0xd8a24a, 0xc23f3f, 0x3a78b8][i], G_BODY, false);
    B.box(x - 0.6, 0.22, W / 2 + 3.4, 0.5, 0.44, 1.0, WOOD_LIGHT); B.box(x + 0.6, 0.22, W / 2 + 3.4, 0.5, 0.44, 1.0, WOOD_LIGHT); // benches on the ground
  }
}

// A drainage pumping house, three designs: klinker (a squat brick house with a hipped roof and a tall arch window), lang (a long
// shed with a lantern roof and a sluice outlet), toren (a house with a small square tower and a flat roof).
function gemaal(B, p, lod) {
  const L = p.len, W = p.wid, wall = 0xa5523a;
  const he = p.gtype === 'toren' ? 4.2 : 3.6;
  B.box(0, he / 2, 0, L, he, W, wall);
  B.box(0, 0.3, 0, L + 0.3, 0.6, W + 0.3, 0x6e6a60);
  if (p.gtype === 'klinker') hipped(B, -L / 2, L / 2, -W / 2, W / 2, he, he + Math.min(3, W * 0.5), SLATE);
  else if (p.gtype === 'lang') { gable(B, -L / 2, L / 2, W / 2, he, he + W * 0.32, SLATE, wall); B.box(0, he + W * 0.32 + 0.6, 0, L * 0.5, 1.0, W * 0.2, 0x4a4d50); }
  else { B.box(0, he + 0.15, 0, L + 0.3, 0.3, W + 0.3, 0x6e6a60); B.box(-L / 2 + 1.6, he + 2.2, 0, 3.2, 4.4, 3.2, wall); hipped(B, -L / 2, -L / 2 + 3.2, -1.6, 1.6, he + 4.4, he + 6.6, SLATE, 0.3); }
  if (lod !== LOD_FULL) return;
  // tall arched windows, an iron door, the outlet pipes on the water side, a lit lamp over the door
  const nw = Math.max(1, Math.floor(L / 3.2));
  for (let i = 0; i < nw; i++) { const x = -L / 2 + (L * (i + 0.5)) / nw; for (const s of [-1, 1]) { B.box(x, 1.9, s * (W / 2 + 0.05), 0.9, 2.2, 0.08, LEAD, G_GLASS); B.box(x, 3.1, s * (W / 2 + 0.05), 1.1, 0.14, 0.1, STONE); B.box(x, 0.78, s * (W / 2 + 0.07), 1.2, 0.14, 0.1, STONE); } }
  B.box(L / 2 + 0.05, 1.2, 0, 0.1, 2.3, 1.1, 0x4a4d50); B.box(L / 2 + 0.3, 3.0, 0, 0.3, 0.3, 0.3, 0xf2ead4, G_GLOW); B.box(L / 2 + 0.1, 3.0, 0, 0.2, 0.08, 0.08, 0x2a2d30);
  for (const s of [-1, 1]) cyl(B, 0.42, 0.42, 3.2, 8, 0, 1.0, s * (W / 2 + 1.7), 0x4a6a70, G_BODY, false, Math.PI / 2, 0, 0);
  B.box(0, 0.2, -(W / 2 + 3.4), 3.0, 0.4, 1.4, 0x6e6a60);
}

// A rink and swimming hall: a long low hall with a curved roof, a glazed entrance, a tall flue, a lit sign board (no text), a
// small parking edge; with `pool` a glazed pool wing with a slide tube.
function sporthal(B, p, lod) {
  const L = p.len, W = p.wid, h = 8.5;
  B.box(0, h / 2, 0, L, h, W, 0xb8b8b0);
  barrel(B, -L / 2 - 0.3, L / 2 + 0.3, W + 0.6, h, Math.min(5, W * 0.14), 0x7a8a96);
  if (lod === LOD_SKY) { cyl(B, 0.8, 1.1, 24, 6, L * 0.4, 12, -W * 0.3, 0xb8b8b0); return; }
  cyl(B, 0.8, 1.1, 24, 6, L * 0.4, 12, -W * 0.3, 0xb8b8b0);
  if (p.pool) B.box(-L * 0.55, 3.2, 0, L * 0.3, 6.4, W * 0.7, 0xc8d4d8);
  if (lod !== LOD_FULL) return;
  for (let i = 0; i < Math.floor(L / 3); i++) for (const s of [-1, 1]) B.box(-L / 2 + 2 + i * 3, h - 1.6, s * (W / 2 + 0.05), 2.2, 1.2, 0.08, 0x9fc0cc, G_GLASS);
  B.box(0, 2.0, W / 2 + 0.1, 8, 3.8, 0.2, 0x8fb4c2, G_GLASS); B.box(0, 4.2, W / 2 + 1.4, 9, 0.3, 3.0, 0x3a4a56);
  for (const s of [-1, 1]) cyl(B, 0.2, 0.2, 4.2, 6, s * 4.2, 2.1, W / 2 + 2.6, 0x3a4a56);
  B.box(-L * 0.25, h + 1.4, W / 2 + 0.1, 10, 2.2, 0.3, 0xf2ead4, G_GLOW);
  if (p.pool) for (let i = 0; i < 8; i++) B.geo(new THREE.TorusGeometry(2.2, 0.3, 5, 8, Math.PI), composeMatrix(-L * 0.55 - 8 + i * 1.8, 6 + Math.sin(i * 0.5) * 1.4, W * 0.42 + 2, 0, 0, i * 0.12), 0xd8423a);
  for (let i = 0; i < 12; i++) B.box(-L / 2 + 3 + i * (L - 6) / 12, 0.05, W / 2 + 6, 0.12, 0.05, 4, 0xe6e0d4);
}

// A seal rescue centre: a long low brick house with a glazed gable, open pools in front with low walls, a viewing platform,
// a rock group with two seal shapes (grey, lit by nothing), a blue-grey pool surface.
function opvang(B, p, lod) {
  const L = p.len, W = p.wid, he = 3.6;
  B.box(0, he / 2, 0, L, he, W, 0xc4a066);
  gable(B, -L / 2, L / 2, W / 2, he, he + W * 0.34, 0x4a5a62, 0xc4a066);
  if (lod === LOD_SKY || lod === LOD_MASS) { B.box(0, 0.1, W / 2 + 8, L * 0.7, 0.2, 10, POOL_BLUE); return; }
  B.box(0, 0.12, W / 2 + 8, L * 0.7, 0.24, 10, POOL_BLUE);
  for (const s of [-1, 1]) B.box(0, 0.5, W / 2 + 8 + s * 5.2, L * 0.7 + 1, 1.0, 0.5, 0x8a8478);
  for (const s of [-1, 1]) B.box(s * (L * 0.35 + 0.25), 0.5, W / 2 + 8, 0.5, 1.0, 10.4, 0x8a8478);
  B.box(L / 2 + 0.06, 2.4, 0, 0.1, 3.4, W * 0.7, 0x9fc0cc, G_GLASS);
  for (let i = 0; i < Math.floor(L / 4); i++) { win(B, -L / 2 + 2 + i * 4, 2.0, W / 2, 1, 1.4, 1.2); }
  B.box(0, 1.1, W / 2 + 1.4, L * 0.6, 0.1, 2.4, WOOD_LIGHT); for (let i = 0; i <= 8; i++) B.box(-L * 0.3 + i * L * 0.075, 0.55, W / 2 + 2.5, 0.1, 1.0, 0.1, WOOD);
  for (const [x, z, s] of [[-L * 0.2, W / 2 + 8, 1.0], [L * 0.12, W / 2 + 9.5, 0.8]]) {
    B.geo(new THREE.IcosahedronGeometry(2.0 * s, 0), composeMatrix(x, 0.9, z, 0, 0, 0, 1.4, 0.7, 1), 0x7a7a72);
    B.geo(new THREE.CapsuleGeometry(0.4 * s, 1.2 * s, 3, 6), composeMatrix(x + 0.4, 1.7 * s, z + 0.3, 0, 0, Math.PI / 2 - 0.2), 0x8a8a84);
    B.geo(new THREE.IcosahedronGeometry(0.34 * s, 0), composeMatrix(x + 1.3 * s, 1.9 * s, z + 0.3), 0x8a8a84);
  }
}

// ============================================================================================================================
// EXTRA ITEMS: landmarks that need no new data, only existing anchors (the church of Bourtange, the locks of sluizen.json)
// ============================================================================================================================
// items: game/landmarkkits.json items; locks: rows of game/sluizen.json ({ x, y, a, l, w, zee }). Returns kit items to add to the list.
export function provExtraItems(items, locks = []) {
  const out = [];
  // Bourtange: the three bastion anchors of M30 (monumentdecor.js ANKERS.bolwerken), the tip pointing away from the market square
  if ((items || []).some((i) => /Kerk van Bourtange/i.test(i.n || ''))) {
    const [cx, cy] = BOURTANGE_PLEIN;
    for (const [x, y] of BOURTANGE_BASTIONS) out.push({ k: 'fort', n: 'Bolwerk Bourtange', x, y, a: Math.atan2(y - cy, x - cx), t: {} });
  }
  for (const l of locks || []) {
    if (!(l.l >= 12) || !Number.isFinite(l.x)) continue;
    out.push({ k: 'sluis', n: '', x: l.x, y: l.y, a: l.a || 0, kolk: l.l, w: Math.max(5, l.w || 8), sea: !!l.zee, t: {} });
  }
  return out;
}
export const BOURTANGE_PLEIN = [42470, 22806];
export const BOURTANGE_BASTIONS = [[42574, 22729], [42580, 22889], [42375, 22792]];
