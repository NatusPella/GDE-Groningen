// De kamers van interiorrooms.js in een plan zetten: de tussenmuren met hun deuropeningen, en per kamer de meubels die bij de functie en het
// tijdperk van het pand passen (opdracht eigenaar 19-12; epic #1150, #1162). Alleen bestaande itemtypes (interiorlayout.js ITEM_TYPES, door
// interiorbuild3d.js getekend), dus geen nieuwe geometrie of materialen (INTERIEUR-PERFORMANCE eis 3). Werkt op een Plan van
// interiorlayout.js (add, onWall, partition, wall, npcAt, rnd, chance); add geeft null als iets niet past, dus een kleine kamer krijgt minder.
// Samen spelen: alles uit het pandzaad, elke speler krijgt dezelfde kamers en meubels.

const FACE = { DOOR: 0, E: 1, BACK: 2, W: 3 }; // = interiorlayout.js FACE (no import: interiorlayout.js imports this module)

// Per tijdperk (interiorprofile.js: 1 voor 1900 ... 5 vanaf 1990, 0 onbekend): de vloer, de stof van de bank en wat extra's.
export const ERA_LOOK = {
  0: { floor: 0x9a7448, fabric: null, extra: [] },
  1: { floor: 0x6a4a30, fabric: 0x7a2a2a, extra: ['piano', 'bookcase'] },
  2: { floor: 0x7d5a3a, fabric: 0x4a6a3a, extra: ['bookcase', 'cabinet'] },
  3: { floor: 0xb8a27a, fabric: 0xc8943c, extra: ['cabinet', 'floorlamp'] },
  4: { floor: 0x8a6a4a, fabric: 0x9a5a4a, extra: ['cabinet', 'plant', 'floorlamp'] },
  5: { floor: 0xcdb89a, fabric: 0x7a7a80, extra: ['plant', 'floorlamp'] },
};
export const ERA_SIZES = { piano: [1.4, 0.6, 1.2], bookcase: [1.0, 0.35, 2.0], cabinet: [1.1, 0.45, 0.9], floorlamp: [0.4, 0.4, 1.7], plant: [0.6, 0.6, 1.2] };

// What each room function holds: [type, wall ('back'|'left'|'right'|'front'|'mid'), w, d, h, along 0..1, props]
// 'front' is the wall toward the door side of the room (inside the pand, never the facade: the front room has no 'front' entries).
export const ROOM_SETS = {
  wonen: [['sofa', 'left', 2.0, 0.9, 0.85, 0.5, { fabric: true }], ['tv', 'right', 1.1, 0.4, 0.9, 0.5], ['rug', 'mid', 2.2, 2.0, 0.02, 0.5, { solid: false, fabric2: true }],
    ['table', 'mid', 1.0, 0.6, 0.42, 0.5], ['floorlamp', 'back', 0.4, 0.4, 1.7, 0.9], ['plant', 'back', 0.6, 0.6, 1.2, 0.1], ['chair', 'back', 0.5, 0.5, 0.9, 0.5]],
  keuken: [['kitchen', 'back', 0.9, 0.6, 0.9, 0.3, { run: 3, color: 0xdad6cc }], ['fridge', 'left', 0.7, 0.7, 1.8, 0.85, { color: 0xe4e6e8 }], ['table', 'mid', 1.2, 0.8, 0.75, 0.5, { chairs: 2 }]],
  bad: [['sink', 'back', 0.6, 0.45, 0.85, 0.25], ['cubicle', 'back', 0.9, 0.9, 2.1, 0.8, { tag: 'douche' }], ['cabinet', 'left', 0.5, 0.35, 1.6, 0.5]],
  wc: [['sink', 'back', 0.45, 0.35, 0.85, 0.5]],
  slapen: [['bed', 'back', 1.6, 2.0, 0.55, 0.5, { fabric: true }], ['wardrobe', 'left', 1.4, 0.55, 2.1, 0.5], ['cabinet', 'right', 0.5, 0.4, 0.5, 0.75]],
  werken: [['desk', 'back', 1.3, 0.65, 0.75, 0.4, { chair: true }], ['bookcase', 'left', 1.0, 0.35, 2.0, 0.5], ['plant', 'right', 0.5, 0.5, 1.0, 0.8]],
  opslag: [['rack', 'back', 1.8, 0.6, 2.2, 0.5, { run: 4 }], ['rack', 'left', 1.8, 0.6, 2.2, 0.5], ['crate', 'mid', 0.6, 0.6, 0.6, 0.5]],
  personeel: [['table', 'mid', 1.2, 0.8, 0.75, 0.5, { chairs: 2 }], ['locker', 'back', 0.5, 0.45, 1.8, 0.5, { run: 3 }], ['coffee', 'left', 0.5, 0.4, 1.0, 0.5]],
  kleden: [['locker', 'back', 0.5, 0.45, 1.8, 0.5, { run: 5 }], ['bench', 'mid', 1.6, 0.45, 0.45, 0.5], ['mirror', 'left', 0.8, 0.06, 1.2, 0.5, { solid: false }]],
  vergaderen: [['table', 'mid', 2.2, 1.0, 0.75, 0.5, { chairs: 3 }], ['board', 'back', 1.6, 0.1, 1.2, 0.5, { y0: 0.9, solid: false }]],
  wachten: [['bench', 'left', 1.6, 0.5, 0.45, 0.5], ['bench', 'right', 1.6, 0.5, 0.45, 0.5], ['newsrack', 'back', 0.7, 0.35, 1.2, 0.5], ['plant', 'back', 0.6, 0.6, 1.2, 0.1]],
  lezen: [['bookcase', 'back', 1.0, 0.35, 2.0, 0.5, { run: 5 }], ['table', 'mid', 1.4, 0.8, 0.75, 0.5, { chairs: 2 }]],
  trap: [],
  lift: [],
};

const sideOf = (r, side) => (side === 'back' || side === 'front' ? [r.u0, r.u1] : [r.v0, r.v1]);

// The walls of the rooms and a free lane from the front door to the doorway of the corridor (nothing is put in the way of who walks in).
export function applyRoomWalls(p, rp) {
  for (const part of rp.parts) {
    if (part.doorAt === null || part.doorAt === undefined) p.wall(part.axis, part.at, part.from, part.to);
    else p.partition(part.axis, part.at, part.from, part.to, part.doorAt, part.doorW);
  }
  const front = rp.rooms[0], first = rp.parts[0];
  if (first && first.axis === 'u' && first.doorAt !== null && first.doorAt !== undefined) {
    const lane = 0.5, g = first.doorAt;
    p.reserved.push({ u0: -lane, u1: lane, v0: front.v0, v1: front.v1 });
    p.reserved.push({ u0: Math.min(0, g) - lane, u1: Math.max(0, g) + lane, v0: front.v1 - 1.1, v1: front.v1 });
  }
  for (const r of rp.rooms) p.rooms.push({ id: r.id, role: r.role, u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1 });
}

// rp: the planRooms result (applyRoomWalls already done); era: 0..5. The front room is furnished too unless fillFront is false.
export function furnishRooms(p, rp, { era = 0, fillFront = true, resident = 'bewoner' } = {}) {
  const look = ERA_LOOK[era] || ERA_LOOK[0];
  const areas = {};
  rp.rooms.forEach((r, i) => {
    areas[r.id] = r;
    if (i === 0 && !fillFront) return;
    furnishRoom(p, r, look, i === 0);
  });
  // the era's extras along the walls of the front room (the first that fit)
  const front = rp.rooms[0];
  for (const type of look.extra) {
    const [w, d, h] = ERA_SIZES[type];
    for (const side of ['back', 'right', 'left']) {
      const [a, b] = sideOf(front, side);
      const along = a + 0.6 + p.rnd() * Math.max(0.1, b - a - 1.2);
      if (p.onWall(front, side, type, along, w, d, { h })) break;
    }
  }
  if (resident) {
    const liv = rp.rooms.find((r) => r.role === 'wonen' || r.role === 'keuken') || front;
    if (p.chance(0.65)) p.npcAt(resident, (liv.u0 + liv.u1) / 2, (liv.v0 + liv.v1) / 2 + 0.6, FACE.BACK, 'stand');
  }
  return areas;
}

// One room of a recipe (the back rooms of a shop or a cafe, interiorlayout.js backRooms) with the set of its role
export function furnishRoomAs(p, r, era = 0) { furnishRoom(p, r, ERA_LOOK[era] || ERA_LOOK[0], false); }
function furnishRoom(p, r, look, isFront) {
  for (const [type, side, w, d, h, at, o] of ROOM_SETS[r.role] || []) {
    if (isFront && side === 'front') continue;
    const props = { h };
    if (o && o.solid === false) props.solid = false;
    if (o && o.color !== undefined) props.color = o.color;
    if (o && o.tag) props.tag = o.tag;
    if (o && o.y0 !== undefined) props.y0 = o.y0; // a board on the wall: from 0,9 m up, under any ceiling
    if (o && o.fabric) props.color = look.fabric ?? p.pickFabric;
    if (o && o.fabric2) props.color = p.pickFabric2;
    if (side === 'mid') {
      const it = p.add(type, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2, w, d, FACE.DOOR, props, r);
      if (it && o && o.chairs) for (let k = 0; k < o.chairs; k++) {
        const du = (k - (o.chairs - 1) / 2) * 0.6;
        p.add('chair', it.u + du, it.v - d / 2 - 0.35, 0.42, 0.42, FACE.BACK, { h: 0.9 }, r);
        p.add('chair', it.u + du, it.v + d / 2 + 0.35, 0.42, 0.42, FACE.DOOR, { h: 0.9 }, r);
      }
      continue;
    }
    const [a, b] = sideOf(r, side);
    if (o && o.run) {
      const n = Math.min(o.run, Math.floor((b - a - 0.3) / (w + 0.04)));
      const start = a + 0.15 + (b - a - 0.3 - n * (w + 0.04)) * at;
      let placed = 0;
      for (let k = 0; k < n; k++) if (p.onWall(r, side, type, start + w / 2 + k * (w + 0.04), w, d, props)) placed++;
      // 19-12: a run that does not fit where it should (the clear zone of a door, a piece placed earlier) slides along the wall in half units
      for (let x = a + 0.05 + w / 2; placed < n && x <= b - 0.05 - w / 2 + 1e-6; x += (w + 0.04) / 2) if (p.onWall(r, side, type, x, w, d, props)) placed++;
      continue;
    }
    // (19-12: where the clear zone of a door takes its place, the piece tries the other end of the wall and its middle)
    let it = null;
    for (const t of [at, 0.15, 0.85, 0.5]) {
      it = p.onWall(r, side, type, Math.max(a + w / 2 + 0.05, Math.min(b - w / 2 - 0.05, a + (b - a) * t)), w, d, props);
      if (it) break;
    }
    if (it && o && o.chair) {
      const [du, dv] = [[0, -1], [1, 0], [0, 1], [-1, 0]][it.face & 3];
      p.add('chair', it.u + du * (d / 2 + 0.35), it.v + dv * (d / 2 + 0.35), 0.42, 0.42, (it.face + 2) & 3, { h: 0.9 }, r);
    }
  }
}
