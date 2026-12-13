// Entrance audit rules (epic Gebouwen en interieurs, #1554): is the way into a building with an interior sound? Pure, no scene and no
// files: one entrance (door, outward normal, footprint, the spot it belongs to) plus the world around it in, a list of findings out.
// scripts/interior_entrance_audit.mjs gathers the entrances from the real tiles; scripts/interior_entrance_test.mjs checks these rules.
//
// What counts (every limit is a number here so the test and the report agree):
//   - the marker (the place of the shop or cafe) stands within MARKER_DOOR_MAX of the door, else the E prompt and the door say different things;
//   - the approach point (APPROACH m straight out of the door) is outside the own footprint, free of other buildings, water and rails
//     (a door whose front is blocked cannot be reached from the street);
//   - the door faces the street side: the nearest road is not clearly nearer on the back of the building;
//   - two doors, or a door and a marker of another building, never lie closer than DOOR_GAP (their cues and prompts would overlap);
//   - a prop (tree, lamp, bin, sign, bench) never stands in the door zone: DOOR_PROP_CLEAR m around the door and APPROACH m in front of it.
export const MARKER_DOOR_MAX = 8;   // m: marker to door
export const MARKER_DEPTH_MAX = 30;  // m: a place inside the own footprint counts by its offset along the wall up to this depth
export const APPROACH = 1.6;        // m: how far in front of the door the walker must be able to stand (props)
export const BLOCK_AT = 1.0;        // m: a building, water or a rail this close in front of the door blocks it
export const DOOR_GAP = 2.2;        // m: nearest other door or marker
export const DOOR_PROP_CLEAR = 0.9; // m: free radius around the door line and the approach point
export const BACK_MARGIN = 8;       // m: the back side counts as 'the street' only when its road is this much nearer

const R = (n) => Math.round(n * 10) / 10;

// e: { id, door: {x, y}, n: {x, y} (outward), t: {x, y} (along the wall, optional), marker: {x, y} | null, own: (x, y) -> bool (inside the own footprint) }
// world: { blocked(x, y) -> 'building'|'water'|'rail'|null (outside the own footprint), roadDist(x, y) -> m, back: {x, y} | null,
//          props: [{ x, y, r, kind }], others: [{ id, x, y, what }] }
export function checkEntrance(e, world = {}) {
  const out = [];
  const add = (code, text, extra = {}) => out.push({ code, id: e.id, text, ...extra });
  if (e.marker) {
    let d = Math.hypot(e.marker.x - e.door.x, e.marker.y - e.door.y);
    // a place deeper inside the building is no distance to the door (the prompt and the icon stand on the same facade): only the offset
    // along the wall counts, as long as the place lies in the own footprint and at most MARKER_DEPTH_MAX m behind the door
    if (e.t && e.own && e.own(e.marker.x, e.marker.y) && d <= MARKER_DEPTH_MAX) d = Math.abs((e.marker.x - e.door.x) * e.t.x + (e.marker.y - e.door.y) * e.t.y);
    if (d > MARKER_DOOR_MAX) add('marker-ver', `de plek staat ${R(d)} m van de deur (max ${MARKER_DOOR_MAX} m)`, { d });
  }
  const ax = e.door.x + e.n.x * APPROACH, ay = e.door.y + e.n.y * APPROACH;
  const bx = e.door.x + e.n.x * BLOCK_AT, by = e.door.y + e.n.y * BLOCK_AT;
  if (e.own && e.own(bx, by)) add('deur-binnenwaarts', 'het punt voor de deur ligt in het eigen pand (de normaal wijst naar binnen)');
  else if (world.blocked) {
    const what = world.blocked(bx, by);
    if (what) add('voorkant-geblokkeerd', `voor de deur staat ${what}`, { what });
  }
  if (world.roadDist && world.back) {
    const front = world.roadDist(e.door.x + e.n.x * 6, e.door.y + e.n.y * 6), back = world.roadDist(world.back.x, world.back.y);
    if (Number.isFinite(front) && Number.isFinite(back) && back + BACK_MARGIN < front) add('achterzijde', `de weg ligt aan de achterkant (${R(back)} m) en niet voor de deur (${R(front)} m)`, { front, back });
  }
  for (const o of world.others || []) {
    const d = Math.hypot(o.x - e.door.x, o.y - e.door.y);
    if (d < DOOR_GAP) add('overlap', `${o.what} van ${o.id} ligt ${R(d)} m van de deur (min ${DOOR_GAP} m)`, { d, other: o.id });
  }
  for (const p of world.props || []) {
    // distance to the door line (door to approach point) minus the prop radius
    const dx = ax - e.door.x, dy = ay - e.door.y, L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((p.x - e.door.x) * dx + (p.y - e.door.y) * dy) / L2));
    const d = Math.hypot(e.door.x + dx * t - p.x, e.door.y + dy * t - p.y) - (p.r || 0);
    if (d < DOOR_PROP_CLEAR) add('prop-in-deurzone', `${p.kind || 'een prop'} staat ${R(Math.max(0, d))} m van de looplijn naar de deur`, { d, kind: p.kind });
  }
  return out;
}

// Pairs of entrances too close: returns the 'others' lists per id, so checkEntrance can stay per entrance.
export function nearOthers(list, gap = DOOR_GAP) {
  const by = new Map(list.map((e) => [e.id, []]));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (Math.abs(a.door.x - b.door.x) > gap || Math.abs(a.door.y - b.door.y) > gap) continue;
      if (Math.hypot(a.door.x - b.door.x, a.door.y - b.door.y) >= gap) continue;
      by.get(a.id).push({ id: b.id, x: b.door.x, y: b.door.y, what: 'de deur' });
      by.get(b.id).push({ id: a.id, x: a.door.x, y: a.door.y, what: 'de deur' });
    }
  }
  return by;
}
