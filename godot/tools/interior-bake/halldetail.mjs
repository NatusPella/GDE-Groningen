// What makes the Forum and the Martinikerk recognisable from inside, on top of the sober decor of interieurplan.js
// (the JavaScript game is left as it is). Same frame as the decor there: a along the room, c across it, y up.
// Only decor at the walls, overhead or flat on the floor: nothing here stops a walker.
const WOOD = 0x6b4a2e,
  WOOD_L = 0x9b7650,
  GOLD = 0xc9a04a,
  STONE = 0xcfc8b8,
  DARK = 0x2b2b2b,
  WHITE = 0xf1efe9;
const BOOKS = [0xa8453a, 0x3d5d8a, 0x5f7f4a, 0xd0a23a, 0xe8e0cc, 0x6a4a7a];
const GLASS = 0xbfd9e8,
  SKY = 0xd8ecf6;
const STAINED = [0x3a62a8, 0xb23b36, 0xd9a63a, 0x3f7f5a, 0x6c4a90];

// a tall church window flat on the wall at side * hw, pointed by stepping in; lead lines over coloured panes
function lancet({ P, G }, r, a, side, y0, h, w, seed) {
  const c = side * (r.hw - 0.04),
    inner = side * (r.hw - 0.09),
    lead = side * (r.hw - 0.13);
  P(a, c, y0 + h / 2, w + 0.3, h, 0.06, STONE, r);
  P(a, c, y0 - 0.15, w + 0.6, 0.18, 0.2, STONE, r);
  const panes = Math.floor((h - 0.2) / 0.8);
  for (let k = 0; k < panes; k++) {
    for (const s of [-1, 1])
      P(
        a + (s * w) / 4,
        inner,
        y0 + 0.5 + k * 0.8,
        w / 2 - 0.08,
        0.72,
        0.04,
        k % 3 === 1 ? STAINED[(seed + k + (s > 0 ? 1 : 0)) % 5] : SKY,
        r,
        G,
      );
  }
  P(a, lead, y0 + h / 2, 0.08, h, 0.03, DARK, r);
  [0.82, 0.58, 0.32].forEach((share, k) => {
    P(a, c, y0 + h + 0.15 + k * 0.3, (w + 0.3) * share, 0.3, 0.06, STONE, r);
    P(a, inner, y0 + h + 0.12 + k * 0.3, w * share - 0.14, 0.26, 0.04, STAINED[(seed + k) % 5], r, G);
  });
}

function martinikerk(t) {
  const { room, P, G } = t;
  const nave = room('schip'),
    choir = room('koor'),
    tower = room('torenhal');
  // windows in the long walls, above the portals where those are
  [-20, -15, -10, -5, 0, 5, 10, 15, 20].forEach((a, i) => {
    for (const side of [-1, 1]) lancet(t, nave, a, side, 5.2, 5.6, 1.8, i + (side > 0 ? 2 : 0));
  });
  for (const a of [-3, 2]) for (const side of [-1, 1]) lancet(t, choir, a, side, 3.6, 6, 1.5, a + 7);
  // the three tall windows behind the altar (the choir ends at -a)
  [-3, 0, 3].forEach((c, i) => {
    const a = -choir.hl + 0.06;
    P(a, c, 6.2, 0.05, 6.6, 1.9, STONE, choir);
    for (let k = 0; k < 8; k++)
      P(a + 0.04, c, 3.4 + k * 0.8, 0.04, 0.72, 1.55, k % 2 ? STAINED[(i + k) % 5] : SKY, choir, G);
    P(a + 0.07, c, 6.2, 0.03, 6.5, 0.08, DARK, choir);
    P(a, c, 9.75, 0.05, 0.5, 1.2, STONE, choir);
  });
  // arches from column to column, and the painted vault of the choir
  for (const c of [-6, 6]) {
    for (let a = -14; a < 14; a += 4) {
      [
        [0.55, 9.6],
        [1.05, 10.2],
        [1.55, 10.65],
      ].forEach(([d, y]) => {
        for (const s of [-1, 1]) P(a + 2 + s * (2 - d), c, y, 0.75, 0.5, 0.7, 0xe2dac6);
      });
      P(a + 2, c, 11.3, 4, 0.8, 0.5, 0xd8cdb2);
    }
  }
  for (const side of [-1, 1]) {
    const c = side * (choir.hw - 0.07);
    for (let k = -2; k <= 2; k++) {
      P(k * 2.3, c, 11.6, 1.7, 1.5, 0.05, 0xc58a52, choir);
      P(k * 2.3, side * (choir.hw - 0.11), 11.6, 0.8, 0.8, 0.04, k % 2 ? 0x8a3a2a : 0x3a5f4a, choir);
    }
  }
  // the organ at the tower end: a carved case with gilded caps around the pipes of the plan
  for (const c of [-4.4, 4.4]) {
    P(7.3, c, 4.2, 1.0, 8.4, 0.5, 0x4a3320, tower);
    P(7.3, c, 8.55, 1.2, 0.3, 0.7, GOLD, tower);
  }
  P(7.3, 0, 8.9, 0.9, 0.35, 9.4, 0x4a3320, tower);
  P(7.0, 0, 9.3, 0.3, 0.5, 2.2, GOLD, tower);
  P(6.5, 0, 2.5, 1.8, 0.35, 9.0, 0x4a3320, tower); // the gallery it stands on
  for (let k = -8; k <= 8; k++) P(5.65, k * 0.5, 3.05, 0.1, 0.8, 0.12, GOLD, tower);
  for (let k = -5; k <= 5; k++)
    P(6.55, k * 0.55, 3.7 + (5 - Math.abs(k)) * 0.22, 0.2, 2.0 + (5 - Math.abs(k)) * 0.45, 0.24, 0xd9d6cc, tower);
  // grave slabs in the floor, beside the runner
  [-17, -8, 1, 9, 18].forEach((a, i) => {
    for (const side of [-1, 1]) {
      const c = side * (8.6 + (i % 2) * 0.9);
      P(a, c, 0.05, 2.3, 0.02, 1.2, 0x6e6a62);
      P(a, c, 0.065, 1.8, 0.02, 0.8, 0x827d73);
      P(a + 0.5, c, 0.078, 0.5, 0.015, 0.5, 0x6e6a62);
    }
  });
  // hymn boards, flowers by the altar and banners in the choir
  for (const side of [-1, 1]) {
    P(-19, side * (nave.hw - 0.08), 2.6, 1.1, 1.5, 0.06, 0x2b1d12);
    [3.1, 2.75, 2.4, 2.05].forEach((y) => {
      P(-19, side * (nave.hw - 0.13), y, 0.75, 0.16, 0.03, WHITE);
    });
    P(-4.5, side * 2.0, 0.35, 0.45, 0.7, 0.45, 0x8a6a3a, choir);
    P(-4.5, side * 2.0, 0.95, 0.7, 0.55, 0.7, 0x4f8f4a, choir);
    P(-4.5, side * 2.0, 1.28, 0.45, 0.2, 0.45, side > 0 ? 0xd85a5a : 0xf0d060, choir);
  }
  P(-4.45, 0, 1.08, 1.0, 0.03, 2.9, 0x7a2a2a, choir);
}

function forum(t) {
  const { room, P, G, signs } = t;
  const foyer = room('foyer'),
    reading = room('leeszaal'),
    film = room('filmzaal'),
    expo = room('expo');
  // large stone tiles
  for (let a = -16; a <= 16; a += 2.4) P(a, 0, 0.042, 0.03, 0.01, 17.8, 0xb4b4ac);
  for (let c = -7.2; c <= 7.2; c += 2.4) P(0, c, 0.044, 33.8, 0.01, 0.03, 0xb4b4ac);
  // the escalators: the crossing stairs that go up through the building, against the back wall
  [
    [-8.35, 4.5, 1],
    [-7.05, 13.5, -1],
  ].forEach(([c, a0, dir]) => {
    for (let k = 0; k < 15; k++) {
      const a = a0 + dir * k * 0.5,
        y = (k + 1) * 0.185;
      P(a, c, y - 0.09, 0.5, 0.18, 0.95, k % 2 ? 0x7d8288 : 0x8b9096);
      P(a, c, y - 0.33, 0.52, 0.3, 1.05, WHITE);
      P(a, c, y + 0.008, 0.06, 0.012, 0.95, 0xf0c040, foyer, G);
      for (const s of [-1, 1]) {
        P(a, c + s * 0.55, y + 0.38, 0.5, 0.62, 0.03, GLASS);
        P(a, c + s * 0.55, y + 0.75, 0.52, 0.09, 0.09, DARK);
      }
    }
    P(a0 + dir * 7.3, c, 3.36, 1.6, 0.04, 1.2, 0x3a4248); // the opening to the floor above
  });
  // the white slanted pillars of the atrium, stepped to lean
  for (const [a, c, lean] of [
    [-13, -4.5, 1],
    [-4.5, 5.5, -1],
    [12.5, 2.5, 1],
  ]) {
    for (let k = 0; k < 10; k++) P(a + lean * (k - 4.5) * 0.09, c, 0.17 + k * 0.34, 0.5, 0.36, 0.5, WHITE);
    P(a, c, 0.06, 0.9, 0.12, 0.9, 0x8d8d88);
  }
  // wooden slats and light strips under the ceiling
  for (let c = -8; c <= 8; c += 1.6) P(0, c, 3.33, 33.6, 0.07, 0.22, WOOD_L);
  for (let a = -14; a <= 14; a += 7) P(a, 0, 3.28, 0.18, 0.04, 15, 0xfff4da, foyer, G);
  // the glass front beside the main entrance
  for (let a = -15.8; a <= 3.5; a += 1.9) {
    P(a, foyer.hw - 0.05, 1.75, 1.75, 2.7, 0.04, SKY, foyer, G);
    P(a - 0.95, foyer.hw - 0.1, 1.7, 0.09, 3.4, 0.1, DARK);
    P(a, foyer.hw - 0.09, 2.35, 1.9, 0.07, 0.06, DARK);
    // the roofs of the city through the glass
    const h = 0.55 + Math.abs(Math.sin(a * 1.7)) * 0.7;
    P(a, foyer.hw - 0.08, 0.4 + h / 2, 1.6, h, 0.02, 0x9a5a48);
    P(a, foyer.hw - 0.08, 0.45 + h, 0.9, 0.14, 0.03, 0x5a4a46);
  }
  // shelves with books along the short walls
  for (const end of [-1, 1]) {
    for (const c of [3.6, 6.4]) {
      const a = end * (foyer.hl - 0.22);
      P(a, c, 0.95, 0.4, 1.9, 2.3, WOOD_L);
      [0.35, 0.8, 1.25, 1.7].forEach((y, row) => {
        for (let k = 0; k < 9; k++)
          P(
            a - end * 0.21,
            c - 0.96 + k * 0.24,
            y - 0.02 - ((k + row) % 3) * 0.015,
            0.04,
            0.3,
            0.17,
            BOOKS[(k * 5 + row) % 6],
          );
      });
    }
  }
  // the coffee bar with its machine, cups and board, and high stools
  P(-14.6, -7.2, 0.55, 4.4, 1.1, 0.8, 0x2f4a52);
  P(-14.6, -7.2, 1.13, 4.6, 0.07, 0.95, WOOD);
  P(-15.8, -7.3, 1.45, 0.8, 0.56, 0.5, 0xb9bec4);
  P(-15.8, -7.02, 1.52, 0.5, 0.1, 0.06, DARK);
  for (let k = 0; k < 5; k++) P(-14.4 + k * 0.28, -7.1, 1.23, 0.12, 0.14, 0.12, WHITE);
  P(-12.9, -7.2, 1.28, 0.7, 0.2, 0.45, GLASS);
  P(-12.9, -7.2, 1.21, 0.55, 0.07, 0.3, 0xc8943c);
  P(-14.6, -8.92, 2.35, 3.4, 1.1, 0.08, 0x1f2a2e);
  for (let k = 0; k < 4; k++) P(-15.2, -8.86, 2.7 - k * 0.22, 1.5, 0.05, 0.02, WHITE);
  for (let k = 0; k < 4; k++) {
    const a = -16.2 + k * 1.05;
    P(a, -6.45, 0.74, 0.4, 0.08, 0.4, 0xe0b73a);
    P(a, -6.45, 0.36, 0.08, 0.72, 0.08, DARK);
  }
  // lounge seats in the colours of the Forum, around low tables
  for (const [a, c, colour] of [
    [-9, 6.6, 0xe0b73a],
    [-1, 7, 0xc94a4a],
    [15, -4, 0x3d6d8a],
  ]) {
    for (const s of [-1, 1]) {
      P(a + s * 1.05, c, 0.22, 0.75, 0.44, 0.75, colour);
      P(a + s * 1.4, c, 0.62, 0.16, 0.45, 0.75, colour);
    }
    P(a, c, 0.36, 0.7, 0.07, 0.7, WHITE);
    P(a, c, 0.17, 0.1, 0.34, 0.1, DARK);
    P(a + 0.1, c - 0.1, 0.42, 0.3, 0.05, 0.22, BOOKS[1]);
  }
  // screens of the desk and a pillar with the floors of the building
  for (const a of [-7.2, -5]) {
    P(a, -4, 1.42, 0.55, 0.36, 0.05, DARK);
    P(a, -3.97, 1.42, 0.49, 0.3, 0.02, 0x6ab0e0, foyer, G);
  }
  P(2.6, -8.8, 1.5, 1.1, 2.6, 0.12, 0xd9412b);
  for (let k = 0; k < 6; k++) P(2.6, -8.72, 2.55 - k * 0.36, 0.8, 0.09, 0.02, WHITE);
  signs.push({ room: 'foyer', a: -14.6, side: -1, y: 3.1, w: 2.6, lines: ['KOFFIEHOEK'] });
  signs.push({ room: 'foyer', a: 9, side: -1, y: 3.15, w: 2.6, lines: ['ROLTRAP', 'Naar boven'] });
  // reading room: more books, green lamps on the tables
  for (const a of [-11.8, -3.2, 0, 10.4]) {
    if (Math.abs(a) < 2) continue;
    P(a, -reading.hw + 0.28, 1.1, 1.3, 2.2, 0.45, WOOD, reading);
    [0.45, 1.0, 1.55].forEach((y, row) => {
      for (let k = 0; k < 6; k++)
        P(a - 0.5 + k * 0.2, -reading.hw + 0.53, y, 0.14, 0.34, 0.04, BOOKS[(k + row * 2) % 6], reading);
    });
  }
  for (const a of [-6, 6]) {
    P(a, 0.5, 0.9, 0.05, 0.28, 0.05, GOLD, reading);
    P(a, 0.5, 1.08, 0.5, 0.14, 0.24, 0x2f7a4a, reading);
    P(a, 0.5, 1.0, 0.4, 0.02, 0.16, 0xfff1c0, reading, G);
  }
  // cinema: red curtains beside the screen, aisle lights, more rows and the projector
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++)
      P(
        -3 + s * (3.9 + k * 0.3),
        -film.hw + 0.18 + (k % 2) * 0.08,
        1.7,
        0.3,
        3.3,
        0.14,
        k % 2 ? 0x8a1f2a : 0x6e1822,
        film,
      );
  }
  for (let i = 0; i < 6; i++)
    for (const c of [-2.6, 2.6]) P(-2 + i * 1.3, c, 0.06, 0.12, 0.03, 0.12, 0xffd36a, film, G);
  P(film.hl - 0.4, 0, 2.9, 0.6, 0.35, 0.7, DARK, film);
  P(film.hl - 0.72, 0, 2.9, 0.06, 0.14, 0.14, 0xfff6d0, film, G);
  // exhibition: partitions with frames and plinths with objects
  for (const a of [-4.5, 4.5]) {
    P(a, 4.5, 1.25, 0.15, 2.5, 3.2, WHITE, expo);
    for (const s of [-1, 1]) {
      P(a + s * 0.1, 4.5, 1.5, 0.04, 1.1, 1.7, DARK, expo);
      P(a + s * 0.13, 4.5, 1.5, 0.03, 0.9, 1.5, s > 0 ? 0xd6a53a : 0x4f7fa8, expo);
      P(a + s * 0.15, 4.1, 1.35, 0.02, 0.4, 0.5, 0xb23b36, expo);
    }
  }
  [
    [-2.5, -5, 0xd9412b],
    [0, -5, 0x3f7f5a],
    [2.5, -5, GOLD],
  ].forEach(([a, c, colour]) => {
    P(a, c, 0.5, 0.7, 1.0, 0.7, WHITE, expo);
    P(a, c, 1.22, 0.36, 0.44, 0.36, colour, expo);
    P(a, c, 1.55, 0.2, 0.22, 0.2, colour, expo);
  });
}

const DETAIL = { martinikerk, forum };

/** The extra boxes of one hall, or null. Signs it adds go on the list of the hall. */
export function detailOf(id, rooms, signs, { GeoBuilder, at, G_SOLID, G_LAMP, interiorMat, lampMat, THREE }) {
  if (!DETAIL[id]) return null;
  const B = new GeoBuilder(2);
  const room = (name) => rooms.find((r) => r.id === name);
  const main = rooms[0];
  // P(a, c, y, sizeA, sizeY, sizeC, colour, room, group): without a room in the first one of the hall (schip, foyer)
  const P = (a, c, y, sa, sy, sc, colour, r = main, grp = G_SOLID) => {
    const q = typeof r === 'object' && r ? r : main;
    const [x, , z] = at(q, a, c, 0);
    B.box(x, y, z, sa, sy, sc, colour, grp, 0, -Math.atan2(q.uy, q.ux), 0);
  };
  DETAIL[id]({ room, P, G: G_LAMP, signs });
  return new THREE.Mesh(B.build(), [interiorMat, lampMat]);
}
