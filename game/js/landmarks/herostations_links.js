import { HC, G_PLAIN, G_GLASS, G_METAL } from './herokit.js';
import { SC, steelPost, canopyDeck, lampPost, signBoard, bench } from './stationkit.js';

// Stations-hero: the ends of the station footbridges and tunnels (docs/STATIONS-HERO.md): the stair-and-lift tower of a footbridge and the lift head with
// canopy and rails beside a tunnel mouth. The deck, the piers, the tunnel roof and the portals themselves are the bridge layer's (roadstructures3d.js):
// nothing here draws a deck or a portal, so no bridge is doubled; these stand BESIDE or AT the end of the way.
// Local frame: x runs along the way, +x pointing away from the bridge or tunnel (outwards); z across; y = 0 is the ground at the end.

// The stair-and-lift tower: a glass lift shaft, a switchback stair (two flights of 18 steps round a landing), a top platform under a glass canopy.
// Length 9 (the top platform's end is at local x = -4.5, where the bridge deck arrives), width 3.6, height 7.2.
export function makeTrappenhuis(S) {
  return function* buildTrappenhuis(B, P) {
    const H = P.h, ox = -1.35, f = B.hero;
    const X = (x) => x + ox;
    const rise = 0.18, run = 0.27, N = 18;
    // lift shaft: glass walls between four steel posts, a cabin inside, up to the top platform
    const lx = X(-1.9), top = H - 0.5;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) steelPost(B, lx + px * 1.0, pz * 0.95, 0, top, 0.09);
    if (f) { B.blk(lx, 0.1, 0, 2.0, top - 0.1, 0.03, 0, HC.glassLight, G_GLASS); B.blk(lx, 0.1, 0, 0.03, top - 0.1, 1.9, 0, HC.glassLight, G_GLASS); }
    else B.blk(lx, 0.1, 0, 2.0, top - 0.1, 1.9, 0, HC.glassLight, G_GLASS);
    B.blk(lx, 0.0, 0, 2.2, 0.1, 2.1, 0, SC.concrete, G_PLAIN);
    B.blk(lx + 0.45, 0.6, 0, 0.9, 2.3, 1.3, 0, SC.steelLight, G_METAL); // the cabin
    yield;
    // flight A (rising, z = +1.2) with its landing, flight B (rising back, z = -1.2) to the top platform
    for (let i = 0; i < N; i++) B.blk(X(-0.2 + i * run + run / 2), 0, 1.2, run, (i + 1) * rise, 1.2, 0, SC.concrete, G_PLAIN, 0.03);
    const lc = X(-0.2 + N * run + 0.8);
    B.blk(lc, 0, 0, 1.6, N * rise, 3.4, 0, SC.concreteDark, G_PLAIN);
    for (let i = 0; i < N; i++) B.blk(X(-0.2 + N * run - i * run - run / 2), N * rise, -1.2, run, (i + 1) * rise, 1.2, 0, SC.concrete, G_PLAIN, 0.03);
    yield;
    // the top platform (a slab at the end of flight B and the lift) and a glass canopy on four posts
    const pt = N * rise * 2;
    B.blk(X(-1.7), pt - 0.2, 0, 3.2, 0.2, 3.4, 0, SC.concreteDark, G_PLAIN);
    for (const [px, pz] of [[-3.1, -1.6], [-3.1, 1.6], [-0.4, -1.6], [-0.4, 1.6]]) steelPost(B, X(px) + 0.2, pz, pt, H - 0.25, 0.08);
    yield* canopyDeck(B, X(-3.3), X(-0.2), -1.7, 1.7, H - 0.25, H - 0.25, { t: 0.12, pitch: 1.0, glass: 0.8, color: SC.steelGrey, rafterColor: SC.steelGrey, strip: 1.5 });
    // rails along the flights (a post every second step and a rail segment), lamps, sign board
    if (f) {
      for (let i = 0; i < N; i += 2) for (const [z0, sgn] of [[0.6, 1], [1.8, 1], [-0.6, -1], [-1.8, -1]]) {
        const xA = sgn > 0 ? X(-0.2 + i * run + run / 2) : X(-0.2 + N * run - i * run - run / 2), yA = (sgn > 0 ? (i + 1) * rise : N * rise + (i + 1) * rise);
        B.blk(xA, yA, z0, 0.05, 0.95, 0.05, 0, SC.steelGrey, G_METAL);
        B.blk(xA, yA + 0.92, z0, run * 2, 0.04, 0.05, 0, SC.steelLight, G_METAL);
      }
      lampPost(B, lc + 0.3, 1.5, 3.0, 0.0, 0, N * rise);
      lampPost(B, X(2.8), 1.5, 3.0, 0.0, 0, 0);
      signBoard(B, X(3.1), -1.6, 0, 1.2, 0.6);
      bench(B, X(0.2), -1.6, 1.6, 0, 0);
    }
    yield;
  };
}

// The lift head beside a tunnel mouth: a glass lift housing with a canopy, a stair-head canopy with balustrades, a lamp and a sign.
// Length 4, width 3, height 3.6.
export function makeLiftkoker(S) {
  return function* buildLiftkoker(B, P) {
    const H = P.h, hz = P.wid / 2, f = B.hero;
    const lx = -1.0;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) steelPost(B, lx + px * 0.95, pz * 0.95, 0, H - 0.3, 0.08);
    B.blk(lx, 0.0, 0, 2.1, 0.12, 2.1, 0, SC.concrete, G_PLAIN);
    B.blk(lx, 0.12, 0, 1.9, H - 0.45, 1.9, 0, HC.glassLight, G_GLASS);
    B.blk(lx, H - 0.3, 0, 2.3, 0.3, 2.3, 0, SC.steelGrey, G_METAL);
    if (f) B.blk(lx + 0.4, 0.2, 0, 0.9, 2.2, 1.2, 0, SC.steelLight, G_METAL);
    yield;
    // the stair head: a canopy on two posts over the top of the stairs, and a balustrade each side
    yield* canopyDeck(B, 0.5, 1.95, -hz + 0.1, hz - 0.1, 2.9, 2.5, { t: 0.1, pitch: 0.6, glass: 0.8, color: SC.steelGrey, rafterColor: SC.steelGrey, strip: 1.0 });
    steelPost(B, 1.8, -hz + 0.2, 0, 2.7, 0.07); steelPost(B, 1.8, hz - 0.2, 0, 2.7, 0.07);
    for (const z of [-hz + 0.25, hz - 0.25]) { B.blk(1.2, 0.0, z, 1.5, 0.1, 0.08, 0, SC.steelGrey, G_METAL); B.blk(1.2, 0.95, z, 1.5, 0.05, 0.06, 0, SC.steelLight, G_METAL); }
    if (f) { for (const z of [-hz + 0.25, hz - 0.25]) for (let x = 0.55; x < 1.9; x += 0.3) B.blk(x, 0.1, z, 0.03, 0.85, 0.03, 0, SC.steelLight, G_METAL); lampPost(B, 1.9, hz - 0.2, H - 0.01, 0.0, 0); signBoard(B, 1.9, -hz + 0.2, 0, 1.0, 0.5); }
    yield;
  };
}
