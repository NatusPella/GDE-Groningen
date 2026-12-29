// The wereldbouwer (docs/PROVINCIE-PLAN.md 2.5): one generator that turns a
// source feature into the row the game holds, for every tile of the world.
// The city's packer (scripts/world/pack_tiles.mjs) and the province builders
// (scripts/world/build_corridor.mjs, build_province.mjs) all go through these
// functions; only the adapters that read their source differ (a GameMap row,
// an old Ommeland box, a raw OSM element).
//
// Rules, not zones: a building's height comes from the best evidence there
// is (3D BAG > OSM height > OSM levels > a default per type), a road's class,
// lanes, width, speed and access from its tags, with one cap for village
// streets. Nothing here asks "is this the city?".
import { capBuilding } from './buildingcap.js';
import { wgsToWorld } from './rdnew.js';
import { mappedFromOsm, mappedSignsFromOsm } from './streetfurniture.js';
import { heightOf, levelsFor } from './buildingheights.js';
import { hash2 } from './greenery.js';
import { orchardAxis } from './treeplacement.js';
import { segDist } from './util.js';
import { ACC } from './navgraph.js';
import { EDGE_CLASSES } from './edgeclasses.js';
import { typeFromBag, floorsOf, bagLevels } from './buildingtype.js';
import { parseMaxspeed, parseConditional, CYC, SW } from './roadrules.js';

export const WB_VERSION = 1;
export const LEVEL_M = 3.1;

// ------------------------------------------------------------------ roads

// highway -> class defaults (the same table process_osm.py builds the city with)
export const ROAD_SPEC = {
  motorway: { width: 12, speed: 25, lanes: 2, cat: 'major' },
  motorway_link: { width: 9, speed: 16, lanes: 1, cat: 'major' },
  trunk: { width: 12, speed: 22, lanes: 2, cat: 'major' },
  trunk_link: { width: 9, speed: 16, lanes: 1, cat: 'major' },
  primary: { width: 10, speed: 18, lanes: 2, cat: 'major' },
  primary_link: { width: 7, speed: 13, lanes: 1, cat: 'major' },
  secondary: { width: 9, speed: 16, lanes: 2, cat: 'major' },
  secondary_link: { width: 7, speed: 13, lanes: 1, cat: 'major' },
  tertiary: { width: 8, speed: 14, lanes: 2, cat: 'normal' },
  tertiary_link: { width: 6, speed: 11, lanes: 1, cat: 'normal' },
  residential: { width: 6.5, speed: 11, lanes: 2, cat: 'normal' },
  unclassified: { width: 6, speed: 11, lanes: 2, cat: 'normal' },
  living_street: { width: 5, speed: 7, lanes: 1, cat: 'minor' },
  service: { width: 4, speed: 6, lanes: 1, cat: 'minor' },
  pedestrian: { width: 4, speed: 0, lanes: 0, cat: 'foot' },
  footway: { width: 1.8, speed: 0, lanes: 0, cat: 'foot' },
  steps: { width: 1.8, speed: 0, lanes: 0, cat: 'foot' },
  track: { width: 3, speed: 4, lanes: 1, cat: 'minor' },
  cycleway: { width: 2, speed: 0, lanes: 0, cat: 'cycle' },
};

// AI speed on a village street (the built-up stretch of a country road):
// the 50 and 30 km/h of the kom instead of the class speed
export const VILLAGE_SPEED = {
  trunk: 14, primary: 14, secondary: 14, tertiary: 13, unclassified: 11, residential: 8.5, living_street: 8.5, cycleway: 5,
};

// The lane model (scripts/world/lanemodel.py, docs 2.12), the same numbers.
export const LANE_W = {
  motorway: 3.5, motorway_link: 3.5, trunk: 3.25, trunk_link: 3.25, primary: 3.25, primary_link: 3.0, secondary: 3.0,
  secondary_link: 3.0, tertiary: 3.0, tertiary_link: 2.75, unclassified: 2.75, residential: 2.75, living_street: 2.75,
  service: 2.75, track: 2.75, busway: 3.25,
};
const ONEWAY_EXTRA = {
  motorway: 3.5, motorway_link: 3.0, trunk: 1.0, trunk_link: 1.5, primary: 1.0, primary_link: 1.5, secondary: 2.0,
  secondary_link: 1.6, tertiary: 2.0, tertiary_link: 1.6,
};
const ONEWAY_LANES = { motorway: 2, trunk: 2, primary: 2 };
const DUAL_ALWAYS = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary_link', 'tertiary_link']);

const num = (v) => {
  if (v === undefined || v === null) return null;
  const n = parseInt(parseFloat(String(v).split(';')[0]), 10);
  return Number.isFinite(n) ? n : null;
};
const turnList = (v) => (v ? String(v).split('|').map((s) => s.trim() || 'none') : null);

export function isOneway(hw, tags) {
  return tags.junction === 'roundabout' || ['yes', '1', 'true'].includes(tags.oneway) || ((hw === 'motorway' || hw === 'motorway_link') && tags.oneway !== 'no');
}

export function tagWidth(tags) {
  const tw = tags.width || tags.est_width;
  if (!tw) return null;
  const v = parseFloat(String(tw).split(/\s+/)[0].replace(',', '.'));
  return Number.isFinite(v) ? Math.max(2.5, v) : null;
}

const r2 = (v) => Math.round(v * 100) / 100;

// {laneW, lanesFwd, lanesBwd, lanesBoth?, turnFwd?, turnBwd?, lanes, placement?, width, widthSrc}
export function laneFields(hw, tags, defaultWidth, dual = true) {
  const oneway = isOneway(hw, tags);
  const total = num(tags.lanes);
  const fwd = num(tags['lanes:forward']), bwd = num(tags['lanes:backward']), both = num(tags['lanes:both_ways']);
  const lw = LANE_W[hw] !== undefined ? LANE_W[hw] : 3.0;
  const out = { laneW: lw };
  if (oneway) {
    out.lanesFwd = fwd || total || ONEWAY_LANES[hw] || 1;
    out.lanesBwd = 0;
    const t = turnList(tags['turn:lanes'] || tags['turn:lanes:forward']);
    if (t) out.turnFwd = t;
  } else {
    let f, b;
    if (fwd || bwd) { f = fwd || 1; b = bwd || 1; }
    else if (total) { const rest = total - (both || 0); f = Math.max(1, Math.floor((rest + 1) / 2)); b = Math.max(1, Math.floor(rest / 2)); }
    else { f = 1; b = 1; }
    out.lanesFwd = f; out.lanesBwd = b;
    if (both) out.lanesBoth = both;
    for (const [key, k] of [['turn:lanes:forward', 'turnFwd'], ['turn:lanes:backward', 'turnBwd']]) {
      const t = turnList(tags[key]);
      if (t) out[k] = t;
    }
  }
  for (const [k, nk] of [['turnFwd', 'lanesFwd'], ['turnBwd', 'lanesBwd']]) {
    if (k in out && out[k].length !== out[nk]) {
      if (oneway && !(fwd || total) && k === 'turnFwd') out[nk] = out[k].length;
      else delete out[k];
    }
  }
  out.lanes = out.lanesFwd + out.lanesBwd + (both || 0);
  if (tags.placement) out.placement = String(tags.placement);
  const tw = tagWidth(tags);
  if (tw) { out.width = tw; out.widthSrc = 'tag'; }
  else if (oneway && hw in ONEWAY_EXTRA && (DUAL_ALWAYS.has(hw) || dual)) { out.width = r2(out.lanesFwd * lw + ONEWAY_EXTRA[hw]); out.widthSrc = 'lanes'; }
  else if (total) { out.width = Math.max(defaultWidth, r2(out.lanes * 3.1 + 0.6)); out.widthSrc = 'lanes'; }
  else { out.width = defaultWidth; out.widthSrc = 'class'; }
  return out;
}

// OSM landuse to the countryside's land use
export const PARCEL_USE = { farmland: 'akker', meadow: 'weide', orchard: 'boomgaard' };
// a mapped lawn from this size on may be a real pasture (fromOsm ctx.grassland: the BRP says farmed grass)
export const GRASSLAND_MIN_M2 = 10000;

// the width (m) of an open ditch, drain or brook that OSM gives no width for
export const DITCH_WIDTH = EDGE_CLASSES.ditch.width; // de ene tabel van de randen (edgeclasses.js)

// Legal access per mode (the navgraph.js ACC bits); null when the class default holds.
export function accessMask(hw, cat, tags) {
  let def;
  if (hw === 'motorway' || hw === 'motorway_link' || hw === 'trunk' || hw === 'trunk_link') def = ACC.CAR | ACC.BUS;
  else if (cat === 'cycle') def = ACC.BIKE;
  else if (cat === 'foot') def = hw === 'pedestrian' ? ACC.FOOT | ACC.BIKE : ACC.FOOT;
  else def = ACC.FOOT | ACC.BIKE | ACC.CAR | ACC.BUS;
  let mask = def;
  const NO = ['no', 'private', 'customers', 'delivery'], YES = ['yes', 'designated', 'permissive'];
  if (tags.motorroad === 'yes') mask &= ~(ACC.FOOT | ACC.BIKE);
  for (const [key, bit] of [['access', ACC.FOOT | ACC.BIKE | ACC.CAR | ACC.BUS], ['vehicle', ACC.BIKE | ACC.CAR | ACC.BUS]]) if (NO.includes(tags[key])) mask &= ~bit;
  for (const [key, bit] of [['foot', ACC.FOOT], ['bicycle', ACC.BIKE], ['motor_vehicle', ACC.CAR | ACC.BUS], ['motorcar', ACC.CAR]]) {
    const v = tags[key];
    if (NO.includes(v)) mask &= ~bit;
    else if (YES.includes(v) && hw !== 'motorway' && hw !== 'motorway_link') mask |= bit;
  }
  if (YES.includes(tags.bus) || YES.includes(tags.psv)) mask |= ACC.BUS;
  return mask === def ? null : mask;
}

// The rules of a road from its tags (game/js/roadrules.js reads them; docs/WEGEN-REALISME.md): the limit (per direction,
// with a condition), the zone (woonerf, fietsstraat, zone 30, voetgangersgebied), the loading window of a car-free
// street, cyclists both ways on a one-way street, cycle lanes and tracks, sidewalks, surface, lighting and the
// clearance. Only the keys that apply: a road without these tags gets nothing (and the NL default at run time).
const LOAD_KEYS = ['motor_vehicle:conditional', 'vehicle:conditional', 'motorcar:conditional', 'access:conditional'];
export function ruleFields(hw, tags) {
  const out = {};
  if (!tags) return out;
  const v = parseMaxspeed(tags.maxspeed);
  if (v) out.vmax = v;
  const f = parseMaxspeed(tags['maxspeed:forward']), b = parseMaxspeed(tags['maxspeed:backward']);
  if (f) out.vmaxF = f;
  if (b) out.vmaxB = b;
  const c = tags['maxspeed:conditional'];
  if (c && parseConditional(c).length) out.vmaxC = String(c);
  const zt = String(tags['zone:maxspeed'] || tags['maxspeed:type'] || tags.maxspeed || '').toLowerCase();
  if (tags.bicycle_road === 'yes' || tags.cyclestreet === 'yes') out.zone = 'fietsstraat';
  else if (hw === 'pedestrian') out.zone = 'voetgangers';
  else if (hw !== 'living_street' && (zt === 'nl:living_street' || tags.maxspeed === 'walk')) out.zone = 'woonerf';
  else if (zt === 'nl:30' || zt === 'nl:zone30') out.zone = 'zone30';
  for (const k of LOAD_KEYS) if (tags[k] && parseConditional(tags[k]).length) { out.dlv = String(tags[k]); break; }
  const cw = (k) => String(tags[k] || '');
  if (tags['oneway:bicycle'] === 'no' || /^opposite/.test(cw('cycleway'))) out.owb = 1;
  let cyc = 0;
  const bits = (val, right) => {
    if (val === 'lane' || val === 'opposite_lane') return right ? CYC.LANE_R : CYC.LANE_L;
    if (val === 'track' || val === 'opposite_track' || val === 'separate') return right ? CYC.TRACK_R : CYC.TRACK_L;
    if (val === 'shared_lane' || val === 'shoulder') return CYC.SHARED;
    return 0;
  };
  const both = cw('cycleway:both') || cw('cycleway');
  if (both && both !== 'no' && both !== 'opposite') {
    // (cycleway=opposite_lane on a one-way street is the lane against the flow: on the left)
    if (both === 'opposite_lane' || both === 'opposite_track') cyc |= bits(both, false);
    else cyc |= bits(both, true) | bits(both, false);
  }
  if (cw('cycleway:right')) cyc = (cyc & ~(CYC.LANE_R | CYC.TRACK_R)) | bits(cw('cycleway:right'), true);
  if (cw('cycleway:left')) cyc = (cyc & ~(CYC.LANE_L | CYC.TRACK_L)) | bits(cw('cycleway:left'), false);
  if (cyc) out.cyc = cyc;
  const swv = cw('sidewalk') || cw('sidewalk:both');
  let sw = swv === 'both' || swv === 'yes' || swv === 'separate' ? SW.RIGHT | SW.LEFT : swv === 'right' ? SW.RIGHT : swv === 'left' ? SW.LEFT : swv === 'no' || swv === 'none' ? SW.NONE : 0;
  for (const [k, bit] of [['sidewalk:right', SW.RIGHT], ['sidewalk:left', SW.LEFT]]) {
    const s = cw(k);
    if (s === 'yes' || s === 'separate') sw = (sw | bit) & ~SW.NONE;
    else if (s === 'no') sw &= ~bit;
  }
  if (sw === 0 && (cw('sidewalk:right') === 'no' || cw('sidewalk:left') === 'no')) sw = SW.NONE;
  if (sw) out.sw = sw;
  if (tags.surface) out.surf = String(tags.surface);
  if (hw === 'service' && tags.service) out.svc = String(tags.service); // alley, parking_aisle, driveway (road_streetspace.mjs)
  if (tags.lit === 'yes' || tags.lit === '24/7' || tags.lit === 'automatic') out.lit = 1;
  const mh = parseFloat(String(tags.maxheight || '').replace(',', '.'));
  if (Number.isFinite(mh) && mh > 0 && mh < 10) out.maxheight = Math.round(mh * 100) / 100;
  if (tags['bridge:name']) out.bridgeName = String(tags['bridge:name']);
  return out;
}

const intTag = (tags, k) => { const v = parseInt(String(tags[k] !== undefined ? tags[k] : '0').split(';')[0], 10); return Number.isFinite(v) ? v : 0; };

// One road row. src: { pts, highway, tags?, width?, oneway?, name?, bridge?,
// layer?, osm? }; ctx: { village (a built-up stretch out of town), dual }.
// With tags, the lanes, grade and access come from them; without (the
// Ommeland's compact roads) the source gives width and flags.
export function buildRoad(src, ctx = {}) {
  const hw = src.highway;
  const spec = ROAD_SPEC[hw];
  if (!spec || !src.pts || src.pts.length < 2) return null;
  const tags = src.tags || null;
  const speed = ctx.village && VILLAGE_SPEED[hw] !== undefined ? VILLAGE_SPEED[hw] : spec.speed;
  let width = src.width;
  let lane = null;
  if (tags && (spec.cat === 'major' || spec.cat === 'normal' || spec.cat === 'minor')) {
    lane = laneFields(hw, tags, spec.width, !!ctx.dual);
    if (width === undefined) width = lane.width;
    delete lane.width;
  } else if (width === undefined) width = (tags && tagWidth(tags)) || spec.width;
  const roundabout = !!(tags && tags.junction === 'roundabout');
  // the same rule as the lanes: a motorway without a oneway tag is one way too
  const oneway = src.oneway !== undefined ? !!src.oneway : !!(tags && isOneway(hw, tags));
  let bridge = !!src.bridge;
  if (tags && src.bridge === undefined) {
    bridge = tags.bridge !== undefined && tags.bridge !== 'no';
    if (!bridge && tags.layer !== undefined) bridge = intTag(tags, 'layer') > 0;
  }
  const row = {
    pts: src.pts, cat: spec.cat, type: hw, width, speed, oneway, roundabout,
    name: src.name !== undefined ? src.name : (tags && tags.name) || null, bridge,
  };
  if (src.layer !== undefined) row.layer = src.layer;
  if (tags) {
    const layer = intTag(tags, 'layer');
    if (layer) row.layer = layer;
    if (tags.tunnel === 'yes' || tags.tunnel === 'culvert') row.tunnel = true;
    if (tags.bridge === 'viaduct') row.viaduct = true;
    if (bridge && tags['bridge:movable'] && tags['bridge:movable'] !== 'no') row.movable = tags['bridge:movable'];
    for (const k of ['cutting', 'embankment']) if (tags[k] !== undefined && tags[k] !== 'no') row[k] = true;
    if (tags.ref) row.ref = tags.ref;
    const acc = accessMask(hw, spec.cat, tags);
    if (acc !== null) row.acc = acc;
    if (lane) Object.assign(row, lane);
    Object.assign(row, ruleFields(hw, tags));
    if (spec.cat === 'major' || spec.cat === 'normal' || spec.cat === 'minor') row.kom = ctx.village ? 1 : 0;
    if (src.osm !== undefined) row.osm = src.osm;
    // for applyDuals; the packer drops `_` keys
    Object.defineProperty(row, '_tags', { value: tags, enumerable: false, writable: true });
  }
  return row;
}

const CAR = new Set(['major', 'normal', 'minor']);

// The one-way rows that are one carriageway of a dual road: a one-way way of
// the same name or ref runs the other way within 40 m (lanes.py duals).
export function dualCarriageways(roads) {
  const GD = 50;
  const one = roads.filter((r) => r.oneway && !r.roundabout && CAR.has(r.cat) && (r.name || r.ref));
  const grid = new Map();
  for (const r of one) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      for (let gx = Math.floor(Math.min(a[0], b[0]) / GD); gx <= Math.floor(Math.max(a[0], b[0]) / GD); gx++) {
        for (let gy = Math.floor(Math.min(a[1], b[1]) / GD); gy <= Math.floor(Math.max(a[1], b[1]) / GD); gy++) {
          const k = gx + ',' + gy;
          (grid.get(k) || grid.set(k, []).get(k)).push([r, a, b]);
        }
      }
    }
  }
  const out = new Set();
  for (const r of one) {
    const P = r.pts;
    let i = Math.floor(P.length / 2) - (P.length % 2 === 0 ? 1 : 0);
    i = Math.max(0, Math.min(P.length - 2, i));
    const a = P[i], b = P[i + 1];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (let gx = Math.floor((mx - 40) / GD); gx <= Math.floor((mx + 40) / GD) && !out.has(r); gx++) {
      for (let gy = Math.floor((my - 40) / GD); gy <= Math.floor((my + 40) / GD); gy++) {
        for (const [o, c, d] of grid.get(gx + ',' + gy) || []) {
          if (o === r || !((r.ref && o.ref === r.ref) || (r.name && o.name === r.name))) continue;
          const Lo = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1;
          if (((d[0] - c[0]) * ux + (d[1] - c[1]) * uy) / Lo > -0.7 || segDist(mx, my, c[0], c[1], d[0], d[1]) > 40) continue;
          out.add(r);
        }
      }
    }
  }
  return out;
}

// A dual road's one-way carriageways get the width of their own lanes.
export function applyDuals(roads) {
  const dual = dualCarriageways(roads);
  for (const r of dual) {
    if (!r._tags || r.widthSrc === 'tag') continue;
    const lf = laneFields(r.type, r._tags, ROAD_SPEC[r.type].width, true);
    r.width = lf.width;
    r.widthSrc = lf.widthSrc;
  }
  return dual.size;
}

// ------------------------------------------------------------- buildings

// OSM building tag -> the compact code the Ommeland keeps (fetch_ommeland.py)
export const BUILDING_CODE = {
  house: 1, detached: 1, semidetached_house: 1, terrace: 1, bungalow: 1, residential: 1, apartments: 2, farm: 3, farmhouse: 3,
  barn: 4, farm_auxiliary: 4, cowshed: 4, stable: 4, greenhouse: 5, industrial: 6, warehouse: 6, commercial: 6, retail: 6,
  office: 6, church: 7, chapel: 7, shed: 8, garage: 8, garages: 8, carport: 8, school: 9, houseboat: 10,
};

// Height from the best evidence (docs 0.1): 3D BAG {hmax, hg, h50, roof},
// OSM {h (height), lv (levels), rl (roof levels)}, else the type's levels.
// The keys come in the order the tiles store them; `hasRoof`: the row
// already has a roof type (from the OSM tags), which 3D BAG then leaves.
export function heightFields(bag3d, osm, levels, hasRoof = false) {
  if (bag3d && bag3d.hmax !== undefined && bag3d.hg !== undefined) {
    const f = { hm: r2(bag3d.hmax - bag3d.hg), hmax: bag3d.hmax, hg: bag3d.hg };
    if (bag3d.h50 !== undefined) f.h50 = bag3d.h50;
    if (bag3d.roof && !hasRoof) f.roof = bag3d.roof;
    f.hsrc = '3dbag';
    // the walls and the roof the renderer draws (buildingheights.js); a big low bulk under a small tall part has its top at the median
    const hh = heightOf(osm && osm.roof ? osm : null, bag3d, levels);
    f.hm = Math.min(f.hm, hh.hm);
    f.eave = hh.eave;
    if (hh.roof) f.rk = hh.roof;
    return f;
  }
  if (osm && osm.h) return { hm: osm.h, hsrc: 'osm_height', eave: osm.h };
  if (osm && osm.lv) return { hm: r2(osm.lv * LEVEL_M + (osm.rl || 0) * LEVEL_M), hsrc: 'osm_levels' };
  return { hm: r2((levels || 1) * LEVEL_M), hsrc: 'default' };
}

const polyArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a / 2); };

// What a building is (the form the generators know) from its code, area,
// levels and how built-up the spot is, when the source does not say.
export function formOf({ code = 0, area = 0, levels = 0, urban = 1 }) {
  if (code === 7) return 'church';
  if (code === 8 || code === 10 || (code === 0 && area < 38)) return 'shed';
  if (code === 5) return 'glass';
  if (code === 2 || code === 9 || levels >= 3) return 'block';
  if (code === 6) return 'shed';
  if (code === 4 || (code === 0 && area > 380 && urban < 0.5)) return 'barn';
  if (code === 0 && area > 380) return 'block';
  return 'house';
}

// The city archetype (models3d_buildings.js archetypeOf reads `type`) for a
// form. keepRural: a farmhouse, barn, greenhouse or church out in the polder
// returns null, for a caller that still has a countryside model for it
// (none does now); a tile has no other model, so it gets a type of its own.
export function cityTypeOf(form, { code = 0, urban = 1, hip = false, row = false, levels = 0, keepRural = false } = {}) {
  if (code === 7 || form === 'church') return keepRural ? null : 'church';
  if (form === 'house') {
    if (keepRural && ((code === 3 && urban < 0.35) || (hip && urban < 0.35 && !row))) return null;
    return row ? 'terrace' : 'house';
  }
  if (form === 'block') {
    if (code === 2 || levels >= 3) return 'apartments';
    if (code === 9) return 'school';
    return 'yes';
  }
  if (form === 'shed') return code === 6 ? 'industrial' : 'garage';
  if (keepRural) return null;
  if (form === 'barn') return 'farm_auxiliary';
  if (form === 'glass') return 'greenhouse';
  return 'yes';
}

// Storeys for the generators' 3.1 m levels from a wall height; a shed or
// hall has taller storeys. 'yes' (a generic block) is capped at four.
export function levelsOf(type, wall) {
  const lv = type === 'garage' || type === 'industrial' ? Math.max(1, Math.round(wall / 3.6)) : Math.max(1, Math.round(wall / 3.1));
  return type === 'yes' ? Math.min(4, lv) : lv;
}

// One building row. src: { pts, code?, tag?, form?, levels? (OSM), height?
// (OSM, m), roofLevels?, roofShape?, wall? (m, a modelled wall), roofH?,
// hip?, row?, urban?, tint?, roofTint?, name?, bag3d? }.
// the build's switch for the BAG kind rules (the audit builds once with and once without)
const process_env_bagtype = () => typeof process === 'undefined' || !process.env || process.env.GDE_BAGTYPE !== '0';

export function buildBuilding(src, ctx = {}) {
  if (!src.pts || src.pts.length < 3) return null;
  const code = src.code !== undefined ? src.code : BUILDING_CODE[src.tag] || 0;
  const urban = src.urban !== undefined ? src.urban : 1;
  const area = src.area !== undefined ? src.area : polyArea(src.pts);
  const osmLv = src.levels || 0;
  const roofH = src.roofH !== undefined ? src.roofH : 0;
  let type, h;
  if (src.tag !== undefined && src.wall === undefined) {
    // an OSM outline keeps its own tag (models3d_buildings.js archetypeOf
    // reads it); storeys from the levels, else the height, else 2 for a
    // house and 3 for the rest (as process_osm.py)
    type = src.tag === 'yes' || !src.tag ? 'yes' : src.tag;
    h = osmLv ? Math.max(1, osmLv) : src.height ? Math.max(1, Math.round((src.height - roofH) / LEVEL_M)) : type === 'house' || type === 'detached' ? 2 : 3;
  } else {
    const form = src.form || formOf({ code, area, levels: osmLv, urban });
    type = cityTypeOf(form, { code, urban, hip: !!src.hip, row: !!src.row, levels: osmLv, keepRural: !!ctx.keepRural });
    if (!type) return null;
    // the wall: modelled by the source, else from the levels, else the form's
    const wall = src.wall !== undefined ? src.wall : osmLv ? osmLv * LEVEL_M : form === 'block' ? 3 * LEVEL_M : form === 'barn' ? 4.4 : form === 'shed' ? 3 : 2 * LEVEL_M;
    h = levelsOf(type, wall);
  }
  // BAG (#1504, ADR 0070): the use, the count of objects and the year of the pand decide the kind where the OSM tag does not say
  // (GDE_BAGTYPE=0: the old rules, for the audit's baseline); a farm, church or hand-made building keeps its own
  const rec = src.bag3d;
  let bagType = null, floors = 1;
  if (rec && src.tag !== undefined && process_env_bagtype()) {
    const wall = rec.hmax !== undefined && rec.hg !== undefined ? (rec.h50 !== undefined ? rec.h50 : rec.hmax) - rec.hg : 0;
    floors = floorsOf(rec, wall);
    bagType = typeFromBag(src.tag, rec, { a: area, floors, urban });
    if (bagType) {
      type = bagType.type;
      // a flat's storeys from the data: the generators draw what the BAG says is there
      if (rec.lv && (type === 'apartments' || type === 'retail' || type === 'office')) h = Math.max(h, Math.min(rec.lv, 14));
    }
  }
  const b = { pts: src.pts, h, type, name: src.name !== undefined ? src.name : '' };
  if (rec) {
    if (rec.year) b.year = rec.year;
    if (rec.ug !== undefined) b.ug = rec.ug;
    if (rec.vo !== undefined) b.vo = rec.vo;
    b._fl = floors;
    if (bagType) { b.tsrc = 'bag'; if (bagType.bk) b.bk = bagType.bk; if (bagType.single) b.single = true; }
  }
  if (src.monument) b.mon = src.monument;
  if (src.heritage && !b.mon) b.her = 1;
  if (src.colour) b.colour = String(src.colour).slice(0, 16);
  if (src.rcolour) b.rcolour = String(src.rcolour).slice(0, 16);
  if (src.mat) b.mat = String(src.mat).slice(0, 16);
  if (src.dk > 0) b.dk = src.dk;
  if (src.tint !== undefined) b.tint = src.tint;
  if (src.roofTint !== undefined) b.roofTint = src.roofTint;
  const hf = heightFields(src.bag3d, { h: src.height, lv: osmLv, rl: src.roofLevels }, b.h);
  // a modelled wall + roof is the best guess there is without data
  if (hf.hsrc === 'default' && src.wall !== undefined) hf.hm = r2(src.wall + roofH);
  b.hm = hf.hm;
  b.hsrc = hf.hsrc;
  // a measured building: its walls in storeys, its roof (buildingheights.js)
  if (hf.eave !== undefined) b.h = levelsFor(hf.eave);
  // the BAG's own count of storeys (b3_bouwlagen) beats the guess from the height (#1504)
  const bl = rec && process_env_bagtype() ? bagLevels(b.type, rec) : null;
  if (bl) { b.h = bl; b.lsrc = 'bag'; }
  if (hf.rk) b.rk = hf.rk;
  // the ridge's direction from the 3D BAG roof planes (#1504): the generator lays the ridge that way where the span allows it
  if (rec && Number.isFinite(rec.rd) && b.rk && b.rk !== 'flat') b.rd = rec.rd;
  b.roof = src.roofShape || (src.hip ? 'hipped' : roofH > 0 ? 'gabled' : 'flat');
  return capBuilding(b);
}

// ---------------------------------------------- water, rail, green, POIs

export function buildWater(src) {
  if (!src.pts || src.pts.length < 4) return null;
  return { pts: src.pts, name: src.name || null };
}

// The water bitten back at a junction of car roads at ground level (#1460 G10): where three or more road ends
// meet (as scripts/world/kruising_water_audit.mjs counts them), no water lies within the junction's disk (half the
// width of its widest road plus JUNCTION_BANK). The bank that runs through the disk is pushed out onto its circle
// (the part of an edge inside it first cut into pieces of at most 0.5 m), so the water ends at the kerb. A junction
// on a bridge or in a tunnel, and water that holds the junction's centre (a dry crossing: mapdata.js markDryRoad
// lays a deck there), are left alone. roads, water: the rows of one build (water[].pts replaced) -> rows bitten.
export const JUNCTION_BANK = 1;
const JUNCTION_CATS = new Set(['major', 'normal', 'minor']);
// a road end at ground level: no height profile, or its height there within the band mapdata.js markDryRoad calls
// ground (an end on the ramp of a viaduct is no junction on the ground: the water under it is the water under a bridge)
export const atGroundEnd = (r, end) => !r.z || !Number.isFinite(r.z[end]) || (r.z[end] >= -1 && r.z[end] <= 1.5);
export function junctionDisks(roads) {
  const ends = new Map();
  for (const r of roads) {
    if (!JUNCTION_CATS.has(r.cat) || !r.pts || r.pts.length < 2) continue;
    for (const end of [0, r.pts.length - 1]) {
      const p = r.pts[end], k = Math.round(p[0]) + ',' + Math.round(p[1]);
      let e = ends.get(k);
      if (!e) ends.set(k, (e = { x: p[0], y: p[1], n: 0, w: 0, raised: false }));
      e.n++;
      e.w = Math.max(e.w, r.width || 6);
      if (r.bridge || r.tunnel || r.layer > 0 || !atGroundEnd(r, end)) e.raised = true;
    }
  }
  const out = [];
  for (const e of ends.values()) if (e.n >= 3 && !e.raised) out.push({ x: e.x, y: e.y, r: e.w / 2 + JUNCTION_BANK });
  return out;
}
const inRingXY = (x, y, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// a closed ring with the part inside disk d ({ x, y, r }) pushed onto its circle, or null when nothing lies inside
export function biteRing(P, d) {
  const out = [];
  let moved = false, lastA = null;
  // (pushed onto a circle a hair wider than the disk, with a point every 0.5 m along the arc: the chords stay outside the disk)
  const rr = d.r + 0.02;
  const push = (x, y) => { const p = [Math.round(x * 100) / 100, Math.round(y * 100) / 100], o = out[out.length - 1]; if (!o || o[0] !== p[0] || o[1] !== p[1]) out.push(p); };
  const put = (x, y) => {
    const dx = x - d.x, dy = y - d.y, l = Math.hypot(dx, dy);
    if (l >= d.r) { lastA = null; push(x, y); return; }
    moved = true;
    const a = Math.atan2(dy, dx);
    if (lastA !== null) {
      let da = a - lastA;
      if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
      const n = Math.ceil((Math.abs(da) * rr) / 0.5);
      for (let k = 1; k < n; k++) { const t = lastA + (da * k) / n; push(d.x + Math.cos(t) * rr, d.y + Math.sin(t) * rr); }
    }
    lastA = a;
    push(d.x + Math.cos(a) * rr, d.y + Math.sin(a) * rr);
  };
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    if (segDist(d.x, d.y, a[0], a[1], b[0], b[1]) >= d.r) { lastA = null; push(a[0], a[1]); continue; }
    put(a[0], a[1]);
    // the stretch of the edge inside the circle: |a + t (b - a) - c| = r
    const ex = b[0] - a[0], ey = b[1] - a[1], fx = a[0] - d.x, fy = a[1] - d.y;
    const A = ex * ex + ey * ey, B = 2 * (fx * ex + fy * ey), C = fx * fx + fy * fy - d.r * d.r, D = B * B - 4 * A * C;
    if (A < 1e-12 || D <= 0) continue;
    const t0 = Math.max(0, (-B - Math.sqrt(D)) / (2 * A)), t1 = Math.min(1, (-B + Math.sqrt(D)) / (2 * A));
    if (t1 <= t0) continue;
    const n = Math.max(1, Math.ceil((Math.sqrt(A) * (t1 - t0)) / 0.5));
    for (let k = 0; k <= n; k++) { const t = t0 + ((t1 - t0) * k) / n; if (t > 0 && t < 1) put(a[0] + ex * t, a[1] + ey * t); }
  }
  if (!moved) return null;
  // (a ring that starts inside the disk: the arc from its last point back to its first)
  const s = P[0], sl = Math.hypot(s[0] - d.x, s[1] - d.y);
  if (lastA !== null && sl < d.r) put(s[0], s[1]);
  const f = out[0], l = out[out.length - 1];
  if (f[0] !== l[0] || f[1] !== l[1]) out.push([f[0], f[1]]);
  return out.length >= 4 ? out : null;
}
export function clearJunctionWater(roads, water) {
  const disks = junctionDisks(roads);
  if (!disks.length || !water.length) return 0;
  let bitten = 0;
  for (const w of water) {
    if (!w.pts || w.pts.length < 4) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of w.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    let hit = false;
    for (const d of disks) {
      if (d.x + d.r < x0 || d.x - d.r > x1 || d.y + d.r < y0 || d.y - d.r > y1) continue;
      if (inRingXY(d.x, d.y, w.pts)) continue;
      const P = biteRing(w.pts, d);
      if (P) { w.pts = P; hit = true; }
    }
    if (hit) bitten++;
  }
  return bitten;
}

export function buildRail(src) {

  if (!src.pts || src.pts.length < 2) return null;
  return { pts: src.pts, service: src.service || null };
}

const GREEN = new Set(['park', 'garden', 'playground', 'pitch', 'dog_park', 'grass', 'forest', 'meadow', 'cemetery']);
export function buildGreen(src) {
  if (!src.pts || src.pts.length < 4 || !GREEN.has(src.kind)) return null;
  return { pts: src.pts, kind: src.kind };
}

// A point of interest as the facilities layer keeps it (kind, place, street);
// no business names (docs 4.3).
export function buildPoi(src) {
  if (!Number.isFinite(src.x) || !src.kind) return null;
  return { x: src.x, y: src.y, kind: src.kind, place: src.place || '', street: src.street || '' };
}

// ------------------------------------------------- furniture and greenery

// Hooks for the scatter rules (docs 2.14, 2.15): a function per kind gets
// the tile's rows and returns extra rows ({ kind, x, y, a?, ... }). The
// furniture and tree work (F1c) registers here; the builder runs them in
// registration order, so a tile stays deterministic.
const HOOKS = { furniture: [], greenery: [] };
export function registerHook(kind, fn) {
  if (!HOOKS[kind]) throw new Error(`unknown hook ${kind}`);
  HOOKS[kind].push(fn);
}
export function runHooks(kind, tile) {
  const out = [];
  for (const fn of HOOKS[kind] || []) for (const r of fn(tile) || []) out.push(r);
  return out;
}

// --------------------------------------------------------- OSM adapter

const HIDDEN = (tags) => tags['bridge:support'] || tags.location === 'underground'
  || (intTag(tags, 'layer') < 0 && !['surface', 'overground', 'roof', 'rooftop'].includes(tags.location));

// Points every `spacing` m along a line, the remainder carried over a vertex
// (process_osm.py sample_along)
function sampleAlong(P, spacing) {
  const out = [];
  let carry = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-6) continue;
    let d = carry;
    while (d < len) { out.push([ax + ((bx - ax) * d) / len, ay + ((by - ay) * d) / len]); d += spacing; }
    carry = d - len;
  }
  return out;
}
export const TREE_ROW_SPACING = EDGE_CLASSES.treerow.spacing;

// the tags of a mapped tree the greenery hook reads (species, genus, leaf type, height, denotation), or null
const TREE_TAGS = ['species', 'genus', 'species:nl', 'taxon', 'leaf_type', 'height', 'denotation'];
export function treeTags(tags) {
  let out = null;
  for (const k of TREE_TAGS) if (tags[k] !== undefined) (out || (out = {}))[k] = tags[k];
  return out;
}
// A tree area for the greenery hook (#1460): { cls, pts, leaf?, axis? } or null. cls: forest (only to carry its leaf type:
// the wood itself is a green row), scrub, orchard, farmyard, residential.
export function groveOf(tags, P) {
  const leaf = tags.leaf_type === 'needleleaved' || tags.leaf_type === 'mixed' ? tags.leaf_type : undefined;
  let cls = null;
  if (tags.landuse === 'forest' || tags.natural === 'wood') cls = leaf ? 'forest' : null;
  else if (tags.natural === 'scrub') cls = 'scrub';
  else if (tags.landuse === 'orchard') cls = 'orchard';
  else if (tags.landuse === 'farmyard') cls = 'farmyard';
  else if (tags.landuse === 'residential') cls = 'residential';
  if (!cls) return null;
  const row = { cls, pts: P };
  if (leaf) row.leaf = leaf;
  if (cls === 'orchard') { const ax = orchardAxis(P); if (ax) row.axis = ax; }
  return row;
}

const project = (g) => g.map(([lat, lon]) => wgsToWorld(lat, lon).map((v) => Math.round(v * 100) / 100));
const closed = (P) => P.length > 3 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1];

// A raw OSM element (Overpass JSON: `geometry` [{lat, lon}] or the slim
// caches' `g` [[lat, lon]]) as features: [{ kind, row }]. ctx: { urbanAt(x, y)
// (0..1), village(x, y), signs (keep mapped signals, signs, crossings, gates), bag3d(pts, tags) (the 3D BAG record of a building:
// { hmax, hg, h50?, roof? }, scripts/world/bag3d.mjs), grassland(pts) (true: the BRP has farmed grass there) }.
// Water OSM maps that is dry in the game's summer: a reflecting pool is a film of water on the paving of a square (the
// one by the Grote Markt read as a pond), and intermittent or seasonal water (a wadi, the winter ice rink) stands empty.
export const dryWater = (tags) => tags.water === 'reflecting_pool' || tags.intermittent === 'yes' || tags.seasonal === 'yes';

export function fromOsm(el, ctx = {}) {
  const tags = el.tags || {};
  const g = el.g || (el.geometry ? el.geometry.filter(Boolean).map((p) => [p.lat, p.lon]) : null);
  const out = [];
  if (el.type === 'node' && tags.natural === 'tree' && el.lat !== undefined) {
    const [x, y] = wgsToWorld(el.lat, el.lon);
    const row = [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
    // (the tags the greenery hook reads: species, height, leaf type; not written into the tile, the hook turns them into s and h)
    const tt = treeTags(tags);
    if (tt) row.tags = tt;
    out.push({ kind: 'trees', row });
    return out;
  }
  // mapped street furniture (docs 2.14), in the rows the game keeps
  // (streetfurniture.js mappedFromOsm: { k, pts, v?, h?, osm })
  if (el.type === 'node' && el.lat !== undefined) {
    for (const row of mappedFromOsm([el])) out.push({ kind: 'furniture', row });
    // signals, signs, crossings and gates (ctx.signs: the province's tiles)
    if (ctx.signs) for (const row of mappedSignsFromOsm(el)) out.push({ kind: 'furniture', row });
    return out;
  }
  if (!g || g.length < 2) return out;
  if ((tags.barrier || tags.traffic_calming) && tags.building === undefined && !tags.highway) {
    for (const row of mappedFromOsm([{ ...el, geometry: g.map(([lat, lon]) => ({ lat, lon })) }], { hedges: true })) out.push({ kind: 'furniture', row });
    if (tags.barrier !== 'hedge') return out;
  }
  const P = project(g);
  // a tree row (an avenue, a hedge of trees): a tree every 6 m along it, as process_osm.py does for the city
  if (tags.natural === 'tree_row') {
    // (rowSeed: the row's own seed, so the greenery hook gives it one species)
    const rowSeed = hash2(P[0][0], P[0][1]);
    const tt = treeTags(tags);
    for (const [x, y] of sampleAlong(P, TREE_ROW_SPACING)) { const t = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; t.rowSeed = rowSeed; if (tt) t.tags = tt; out.push({ kind: 'trees', row: t }); }
    return out;
  }
  if (tags.building !== undefined) {
    if (!closed(P) || HIDDEN(tags)) return out;
    const lv = num(tags['building:levels']);
    const h = parseFloat(String(tags.height || '').replace(',', '.'));
    const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
    const row = buildBuilding({
      pts: P, tag: tags.building, levels: lv ? Math.max(1, lv) : 0, height: Number.isFinite(h) && h > 0 ? h : undefined,
      roofLevels: num(tags['roof:levels']) || 0, roofShape: tags['roof:shape'], name: tags.name || null,
      urban: ctx.urbanAt ? ctx.urbanAt(c[0], c[1]) : 1,
      bag3d: ctx.bag3d ? ctx.bag3d(P, tags) : undefined,
      monument: ctx.monument ? ctx.monument(P) : 0,
      // the facade and roof the map knows (OSM building:colour, building:material, roof:colour; buildingprofile.js), a local
      // monument (heritage, historic) and the roof colour of the aerial photo (fetch_dakkleur.mjs, #1504)
      colour: tags['building:colour'] || tags.colour, rcolour: tags['roof:colour'], mat: tags['building:material'],
      heritage: !!(tags.heritage || tags.historic === 'building' || tags.historic === 'monument'),
      dk: ctx.dakkleur ? ctx.dakkleur(P) : 0,
    });
    if (row) { if (el.id !== undefined) row.osm = el.id; out.push({ kind: 'buildings', row }); }
    return out;
  }
  if (tags.highway && ROAD_SPEC[tags.highway]) {
    const mid = P[Math.floor(P.length / 2)];
    const row = buildRoad({ pts: P, highway: tags.highway, tags, osm: el.id }, { village: ctx.village ? ctx.village(mid[0], mid[1]) : false });
    if (row) out.push({ kind: 'roads', row });
    return out;
  }
  if (tags.railway === 'rail' && !['abandoned', 'disused'].includes(tags.usage)) {
    const row = buildRail({ pts: P, service: tags.service });
    if (row) out.push({ kind: 'rails', row });
    return out;
  }
  if ((tags.natural === 'water' || tags.waterway === 'riverbank') && closed(P)) {
    if (intTag(tags, 'layer') < 0 || tags.covered === 'yes' || dryWater(tags)) return out;
    const row = buildWater({ pts: P, name: tags.name });
    if (row) out.push({ kind: 'water', row });
    return out;
  }
  if (tags.waterway === 'canal' || tags.waterway === 'river') {
    const w = parseFloat(String(tags.width || '').replace(',', '.'));
    // (fixed: the width is mapped; else it is a guess that derive_tiles.mjs trims round the footprints on the bank)
    out.push({ kind: 'waterways', row: { pts: P, hw: (Number.isFinite(w) && w > 0 ? w : tags.waterway === 'canal' ? 14 : 10) / 2, name: tags.name || null, fixed: Number.isFinite(w) && w > 0 } });
    return out;
  }
  // ditches, drains and brooks: the real ones, 1037 km in the province (the polder's painted ditches are a hash and know nothing of them).
  // A culvert or a covered stretch is no open water: the road over it stays whole (markDryRoad needs no help), the ditch has no ribbon there.
  if (DITCH_WIDTH[tags.waterway] && !tags.tunnel && tags.covered !== 'yes' && ctx.ditches !== false) {
    const w = parseFloat(String(tags.width || '').replace(',', '.'));
    out.push({ kind: 'waterways', row: { pts: P, hw: (Number.isFinite(w) && w > 0 ? Math.min(w, 12) : DITCH_WIDTH[tags.waterway]) / 2, name: tags.name || null, fixed: true, ditch: true } });
    return out;
  }
  // #1460 the areas with trees OSM maps without single trees (docs/BOMEN-REALISME.md): the greenery hook fills them by
  // their own rule (treeplacement.js). They go to the hook as 'groves' and are not written into the tile; a natural=wood
  // is a wood like landuse=forest (it was neither drawn nor filled)
  if (closed(P)) {
    const grove = groveOf(tags, P);
    if (grove) out.push({ kind: 'groves', row: grove });
    if (tags.natural === 'wood' && !tags.landuse && !tags.leisure) { const row = buildGreen({ pts: P, kind: 'forest' }); if (row) out.push({ kind: 'green', row }); }
  }
  // the land use the countryside's fences and herds follow: arable (no fence, no herd) and pasture (fenced, grazed)
  const use = PARCEL_USE[tags.landuse];
  if (use && closed(P) && ctx.parcels !== false) {
    const A = Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
    if (A >= 2000) out.push({ kind: 'parcels', row: { pts: P, use } });
  } else if (tags.landuse === 'grass' && ctx.grassland && closed(P) && ctx.parcels !== false) {
    // OSM landuse=grass that the BRP Gewaspercelen knows as farmed grassland (scripts/world/brp_gewas.mjs): a real pasture, so the
    // herds graze it too. Its own use 'grasland' keeps it out of the buyable parcels of Bezit (bezit_index.mjs USE_TO_KIND): their ids stay.
    const A = Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
    if (A >= GRASSLAND_MIN_M2 && ctx.grassland(P)) out.push({ kind: 'parcels', row: { pts: P, use: 'grasland' } });
  }
  const gk = tags.leisure || tags.landuse;
  if (gk && closed(P)) {
    const row = buildGreen({ pts: P, kind: gk });
    if (row) out.push({ kind: 'green', row });
  }
  return out;
}
