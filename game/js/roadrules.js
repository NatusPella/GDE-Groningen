// The rules of a road (docs/WEGEN-REALISME.md): the one source of truth for the legal speed limit, the access in time
// (inrijverbod, voetgangersgebied with a loading window, fietsstraat, woonerf), the cross-section of the road and the
// marking the Dutch practice puts on it, and the kind of a level crossing. Pure: a road row (worldbuilder.js buildRoad)
// and a moment in, numbers out. The speed sign beside the meter (speedlimit.js), the agent's fine (offences.js), the
// speed camera (flitspaal.js), the traffic AI (vehicle/traffic.js) and the markings (roadsurface.js) all ask here, and the
// road signs (roadsigns/placement.js via speedlimit.js legalLimitKmh) read the same function: one limit per road, never two.
//
// Road fields the world builder writes from the OSM tags (all optional: an older world has none and gets the defaults):
//   vmax        km/h from `maxspeed`                       vmaxF / vmaxB  km/h from `maxspeed:forward/backward`
//   vmaxC       `maxspeed:conditional`, as tagged           kom            1 inside the built-up area, 0 outside
//   zone        'woonerf' | 'fietsstraat' | 'zone30' | 'voetgangers'
//   dlv         the loading window of a car-free street (`motor_vehicle:conditional` / `access:conditional`), as tagged
//   owb         1: a one-way street that cyclists may ride both ways (`oneway:bicycle=no`)
//   cyc         bits: CYC.LANE_R/L (fietsstrook), CYC.TRACK_R/L (fietspad alongside), CYC.SHARED (fietssuggestiestrook)
//   sw          bits: SW.RIGHT, SW.LEFT (trottoir), SW.NONE (tagged: no sidewalk)
//   surf        the `surface` tag;  lit  1 when lit
// Right and left are seen along pts (the forward direction); NL drives on the right.

// ------------------------------------------------------------------ speed

export const NL_LIMITS = [15, 30, 50, 60, 70, 80, 100, 120, 130];

// `maxspeed` values that are not a number (the NL ones and the OSM generic ones)
const NAMED = {
  'nl:urban': 50, 'nl:rural': 80, 'nl:motorway': 130, 'nl:trunk': 100, 'nl:expressway': 100, 'nl:zone30': 30,
  'nl:zone60': 60, 'nl:living_street': 15, 'nl:bicycle_road': 30, 'nl:zone15': 15, walk: 15, 'nl:walk': 15,
};

// km/h of one `maxspeed` value, or null (none, signals, unknown). mph is converted and kept on whole km/h.
export function parseMaxspeed(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim().toLowerCase();
  if (!s) return null;
  if (NAMED[s] !== undefined) return NAMED[s];
  const m = /^(\d+(?:[.,]\d+)?)\s*(mph|km\/h|kmh)?$/.exec(s);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  if (!(n > 0) || n > 200) return null;
  return Math.round(m[2] === 'mph' ? n * 1.609344 : n);
}

const DAY = { su: 0, mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6 };
const hm = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  return m ? Math.min(24 * 60, +m[1] * 60 + +m[2]) : null;
};

// Split on `;` outside parentheses.
function topLevel(s) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ';' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

// The days of an opening-hours fragment ('Mo-Fr', 'Sa,Su', 'Mo-Sa') as a set of getUTCDay numbers (calendar.js weekdayOf).
const DAYS_RE = /^(Mo|Tu|We|Th|Fr|Sa|Su)(-(Mo|Tu|We|Th|Fr|Sa|Su))?(,(Mo|Tu|We|Th|Fr|Sa|Su)(-(Mo|Tu|We|Th|Fr|Sa|Su))?)*$/i;
function daysOf(token) {
  if (!DAYS_RE.test(token)) return null;
  const out = new Set();
  for (const part of token.split(',')) {
    const [a, b] = part.split('-').map((x) => DAY[x.trim().slice(0, 2).toLowerCase()]);
    if (a === undefined) return null;
    if (b === undefined) { out.add(a); continue; }
    for (let d = a, k = 0; k < 7; d = (d + 1) % 7, k++) { out.add(d); if (d === b) break; }
  }
  return out;
}

// One condition ('06:00-19:00', 'Mo-Fr 07:00-11:00,16:00-18:00', 'wet') -> { wet, days, spans } or null.
export function parseCondition(c) {
  const s = String(c || '').trim().replace(/^\(|\)$/g, '').trim();
  if (!s) return null;
  if (/^wet$/i.test(s)) return { wet: true, days: null, spans: null };
  let days = null;
  const spans = [];
  for (const tok of s.split(/\s+/)) {
    if (/^[A-Za-z]{2}/.test(tok)) {
      const d = daysOf(tok);
      if (!d) return null;
      days = d;
      continue;
    }
    for (const span of tok.split(',')) {
      const [a, b] = span.split('-');
      const fa = a !== undefined ? hm(a) : null, fb = b !== undefined ? hm(b) : null;
      if (fa === null || fb === null) return null;
      spans.push([fa, fb]);
    }
  }
  if (!days && !spans.length) return null;
  return { wet: false, days, spans: spans.length ? spans : null };
}

// A `*:conditional` value ('100 @ (06:00-19:00); 130 @ (19:00-06:00)', 'delivery @ (Mo-Sa 06:00-11:00)') ->
// [{ value, cond }] in tag order; fragments that do not parse are left out.
export function parseConditional(v) {
  if (!v) return [];
  const out = [];
  for (const frag of topLevel(String(v))) {
    const at = frag.indexOf('@');
    if (at < 0) continue;
    const value = frag.slice(0, at).trim();
    const cond = parseCondition(frag.slice(at + 1));
    if (value && cond) out.push({ value, cond });
  }
  return out;
}

// Does a condition hold at { minute (0-1440), weekday (0 Su .. 6 Sa, -1 unknown), wet }?
export function conditionHolds(cond, { minute = 12 * 60, weekday = -1, wet = false } = {}) {
  if (!cond) return false;
  if (cond.wet) return !!wet;
  if (cond.days && weekday >= 0 && !cond.days.has(weekday)) return false;
  if (!cond.spans) return true;
  for (const [a, b] of cond.spans) {
    if (a <= b ? minute >= a && minute < b : minute >= a || minute < b) return true; // (a span over midnight: 19:00-06:00)
  }
  return false;
}

// Car classes the limit applies to (the rest, foot and cycle, have no car limit)
const CAR_CATS = new Set(['major', 'normal', 'minor']);

// The NL default per road type, without a tag: erftoegangsweg 30 inside (zone 30) and 60 outside, gebiedsontsluitingsweg
// 50 inside and 80 (60 for a tertiary) outside, autoweg 70 inside and 100 outside, autosnelweg 100 (130 only where it is
// tagged), woonerf 15; a service road or track none (the same table as speedlimit.js DEFAULT_KMH of the signs agent).
// builtUp: true, false or null (unknown: the type decides).
export function defaultLimitKmh(type, builtUp = null, zone = null) {
  if (zone === 'woonerf') return 15;
  if (zone === 'fietsstraat' || zone === 'zone30') return 30;
  const inKom = builtUp === null ? null : !!builtUp;
  switch (type) {
    case 'motorway': return 100;
    case 'motorway_link': return 100;
    case 'trunk': return inKom ? 70 : 100;
    case 'trunk_link': return inKom ? 70 : 80;
    case 'primary': case 'secondary': case 'primary_link': case 'secondary_link': return inKom === false ? 80 : 50;
    case 'tertiary': case 'tertiary_link': return inKom === false ? 60 : 50;
    case 'unclassified': return inKom === false ? 60 : 30;
    case 'residential': return inKom === false ? 60 : 30;
    case 'living_street': return 15;
    case 'service': case 'track': return 0; // (geen bord en geen boete: een dienstweg of landweg heeft geen eigen limiet in het spel)
    case 'busway': return 50;
    default: return 0;
  }
}

// The legal limit (km/h) on this road for traffic going `dir` (1 along pts, -1 against) at ctx { minute, weekday, wet,
// builtUp }; 0 for a road without a car limit (foot, cycle). The tagged value wins over the default, a direction's own
// value over the general one, and a condition that holds now (night, wet) over both.
export function roadLimitKmh(road, ctx = {}) {
  // (a road without cat, as the signs' tests make them, goes by its type: defaultLimitKmh gives 0 for a path)
  if (!road || (road.cat !== undefined ? !CAR_CATS.has(road.cat) : !road.type)) return 0;
  const dir = ctx.dir === -1 ? -1 : 1;
  // (road.maxspeed: dezelfde km/h onder de naam die de borden-agent gebruikt, docs/WEGEN-REALISME.md 'Afstemming')
  let lim = (dir > 0 ? road.vmaxF : road.vmaxB) || road.vmax || (road.maxspeed > 0 ? road.maxspeed : 0);
  if (road.vmaxC) {
    for (const { value, cond } of parseConditional(road.vmaxC)) {
      const v = parseMaxspeed(value);
      if (v && conditionHolds(cond, ctx)) { lim = v; break; }
    }
  }
  if (lim) return lim;
  const builtUp = road.kom === 1 || road.kom === 0 || road.kom === true || road.kom === false ? !!road.kom : ctx.builtUp === undefined ? null : ctx.builtUp;
  return defaultLimitKmh(road.type, builtUp, road.zone || null);
}

// The cruise speed (m/s) of the traffic AI on this road: its class speed, never above the legal limit.
export function cruiseCapMs(road, ctx = {}) {
  const lim = roadLimitKmh(road, ctx);
  const own = road && road.speed > 0 ? road.speed : 8;
  return lim > 0 ? Math.min(own, lim / 3.6) : own;
}

// The cruise speed of the traffic AI on a road it drives `dir` (vehicle/traffic.js): the class speed (or fallback), capped
// by the legal limit with the built-up area of the road (roadKom). Cached per road and direction while no condition (a
// time of day) is on the road; with one, the clock decides each time.
export function aiRoadCruise(road, map, dir = 1, fallback = 8, clockHours = 12) {
  if (!road) return fallback;
  const own = road.speed || fallback;
  if (road.vmaxC) {
    const lim = roadLimitKmh(road, { builtUp: roadKom(map, road), dir, ...momentOf(clockHours) });
    return lim > 0 ? Math.min(own, lim / 3.6) : own;
  }
  const k = dir < 0 ? '_capB' : '_capF';
  let lim = road[k];
  if (lim === undefined) { lim = roadLimitKmh(road, { builtUp: roadKom(map, road), dir }); road[k] = lim; }
  return lim > 0 ? Math.min(own, lim / 3.6) : own;
}

// The built-up area by the buildings beside the road (the rule the old road signs used): three or more within 45 m.
export function builtUpAt(map, x, y) {
  const near = map && map.buildingsNear ? map.buildingsNear(x, y, 45) : [];
  return near.length >= 3;
}

// Inside the built-up area? The road's own flag (the world builder's kom), else once per road by the buildings round
// its middle (cached on the road, a property the packer never sees).
export function roadKom(map, road) {
  if (!road) return null;
  if (road.kom === 0 || road.kom === 1) return road.kom === 1;
  if (road._kom === undefined) {
    if (!map || !road.pts || !road.pts.length) return null;
    const p = road.pts[Math.floor(road.pts.length / 2)];
    road._kom = builtUpAt(map, p[0], p[1]);
  }
  return road._kom;
}

// The direction (1 along pts, -1 against) of a heading on the road's nearest segment to (x, y).
export function dirOnRoad(road, x, y, angle) {
  if (!road || !road.pts || road.pts.length < 2) return 1;
  let best = Infinity, dot = 1;
  const p = road.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l2 = dx * dx + dy * dy;
    if (l2 < 1e-9) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (d < best) { best = d; dot = Math.cos(angle) * dx + Math.sin(angle) * dy; }
  }
  return dot < 0 ? -1 : 1;
}

// The moment the conditions ask about: { minute, weekday } from the game clock (hours) and the weekday (0 Su .. 6 Sa,
// calendar.js weekdayOf; -1 unknown).
export function momentOf(clockHours, weekday = -1) {
  const h = Number.isFinite(clockHours) ? ((clockHours % 24) + 24) % 24 : 12;
  return { minute: Math.floor(h * 60), weekday: Number.isFinite(weekday) ? weekday : -1 };
}

// ------------------------------------------------------------------ access in time

// Is a car (or a delivery van, when `delivery`) allowed on this road at ctx { minute, weekday }? Only the loading window
// of a car-free street (dlv) is a question of time; the static access (acc, navgraph.js ACC) stays roadaccess.js's.
// null: no window on this road (the static rule holds).
export function loadingWindowOpen(road, ctx = {}, delivery = true) {
  if (!road || !road.dlv) return null;
  for (const { value, cond } of parseConditional(road.dlv)) {
    if (!conditionHolds(cond, ctx)) continue;
    const v = value.toLowerCase();
    if (v === 'yes' || v === 'permissive' || v === 'designated') return true;
    if (v === 'no' || v === 'private') return false;
    if (v === 'delivery' || v === 'destination') return !!delivery;
  }
  return false;
}

// Cyclists both ways on a one-way street (oneway:bicycle=no), or by type for the roads without that tag.
export function bikeBothWays(road) {
  return !!(road && road.owb);
}

// ------------------------------------------------------------------ cross-section and marking

export const CYC = { LANE_R: 1, LANE_L: 2, TRACK_R: 4, TRACK_L: 8, SHARED: 16 };
export const SW = { RIGHT: 1, LEFT: 2, NONE: 4 };

// The road category in the Dutch sense (Duurzaam Veilig): stroomweg, gebiedsontsluitingsweg (GOW), erftoegangsweg (ETW),
// woonerf, fietsstraat. From the type, the limit and the built-up area.
export function roadCategory(road, ctx = {}) {
  if (!road || !CAR_CATS.has(road.cat)) return null;
  if (road.zone === 'woonerf' || road.type === 'living_street') return 'woonerf';
  if (road.zone === 'fietsstraat') return 'fietsstraat';
  const lim = roadLimitKmh(road, ctx);
  if (road.type === 'motorway' || road.type === 'motorway_link' || ((road.type === 'trunk' || road.type === 'trunk_link') && lim >= 100)) return 'stroomweg';
  if (lim >= 70) return 'gow80';
  if (lim >= 50 && road.type !== 'residential' && road.type !== 'service' && road.type !== 'unclassified') return 'gow50';
  if (lim >= 60) return 'etw60';
  return 'etw30';
}

// The marking the Essentiële Herkenbaarheidskenmerken (CROW) put on that category:
//   edge   'solid' | 'dashed' | null     the kantstreep
//   centre 'dashed' | 'double' | null    the asstreep (on a two-way road): GOW 80 the double line, GOW 50 the dashed one
//   lanes  'dashed' | null               the line between two lanes in one direction (3 m line, 9 m gap on a stroomweg)
//   red    true: the cycle lanes and suggestion strips are red asphalt (in the built-up area always, outside on a GOW)
//   suggest true: an ETW 60 wide enough for fietssuggestiestroken without lanes of its own
// One plan per road; the renderer draws it, the audit checks it against the lanes.
export function markingPlan(road, ctx = {}) {
  const cat = roadCategory(road, ctx);
  const twoWay = road && !road.oneway;
  const plan = { cat, edge: null, centre: null, lanes: null, red: false, suggest: false, cycleLanes: 0 };
  if (!cat) return plan;
  const cyc = road.cyc || 0;
  plan.cycleLanes = (cyc & CYC.LANE_R ? 1 : 0) + (cyc & CYC.LANE_L ? 1 : 0);
  switch (cat) {
    case 'stroomweg': plan.edge = 'solid'; plan.lanes = 'dashed'; plan.centre = twoWay ? 'double' : null; break;
    case 'gow80': plan.edge = 'solid'; plan.lanes = 'dashed'; plan.centre = twoWay ? 'double' : null; plan.red = true; break;
    case 'gow50': plan.centre = twoWay && (road.width || 0) >= 5.5 ? 'dashed' : null; plan.lanes = 'dashed'; plan.red = true; break;
    case 'etw60':
      plan.edge = 'dashed';
      plan.suggest = twoWay && (road.width || 0) >= 5.5 && !plan.cycleLanes;
      plan.red = true;
      break;
    default: break; // etw30, woonerf, fietsstraat: no lines (the fietsstraat is red asphalt by its surface)
  }
  if (plan.cycleLanes) plan.red = true;
  return plan;
}

// The width of the cycle lane drawn inside the carriageway (m): 1.5 to 2.0 by the room there is
export function cycleLaneWidth(road) {
  const w = road && road.width ? road.width : 6;
  return w >= 9 ? 1.8 : w >= 7 ? 1.6 : 1.5;
}

// ------------------------------------------------------------------ level crossings and bridges

// The kind of a level crossing from the OSM tags of its node: { barrier: 'full'|'half'|'no', light, bell, cross }.
// Without tags the old rule holds (by the road, railway.js crossingFullBarrier); with them the tags win.
export function levelCrossingKind(tags = {}) {
  const b = String(tags['crossing:barrier'] || '').toLowerCase();
  const barrier = b === 'full' || b === 'double_half' ? 'full' : b === 'half' || b === 'yes' ? 'half' : b === 'no' ? 'no' : null;
  const yes = (k) => (tags[k] === undefined ? null : !['no', 'none'].includes(String(tags[k]).toLowerCase()));
  return { barrier, light: yes('crossing:light'), bell: yes('crossing:bell'), cross: yes('crossing:saltire') };
}

// The approach beacons (bakens) on a road towards an unguarded or half-guarded crossing outside the built-up area:
// at 240, 160 and 80 m with 3, 2 and 1 red slanting stripes (RVV, bord J11 with onderbord). [] where there are none.
export function crossingBeacons(road, ctx = {}) {
  const lim = roadLimitKmh(road, ctx);
  if (!lim || lim < 60) return [];
  return [{ d: 240, stripes: 3 }, { d: 160, stripes: 2 }, { d: 80, stripes: 1 }];
}

// The clearance (m) a road needs under a bridge: the tagged maxheight, else 4.2 m (the NL norm for a road, 4.6 on a
// motorway), 2.5 m for a cycle or foot path.
export function clearanceNeeded(lower) {
  if (!lower) return 0;
  const mh = parseFloat(String(lower.maxheight || '').replace(',', '.'));
  if (Number.isFinite(mh) && mh > 0) return mh;
  if (lower.cat === 'cycle' || lower.cat === 'foot') return 2.5;
  return lower.type === 'motorway' || lower.type === 'trunk' ? 4.6 : 4.2;
}
