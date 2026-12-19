import { HC, G_PLAIN, G_GLASS, G_METAL, frame, farBlock } from './herokit.js';
import { SC, castColumn, steelPost, canopyDeck, truss, bench, bin, lampPost, timetable, signBoard, bikeRack } from './stationkit.js';

// Stations-hero: the station CANOPIES and shelters (docs/STATIONS-HERO.md): the platform roof (perrondak), the platform shelter (halte),
// the bus shelter row (busoverkapping) and the covered bike store (fietsenstalling). Each sits on the footprint of the OSM roof or
// shelter building next to the platform and never touches the platform floor or the track: they only stand on it.
// Local frame: x along the long axis, z across, +z the track side; y = 0 is the floor the model stands on.

// the arc of a barrel vault across z: points [z, y] from -hz to +hz at the spring line y0, rise r, n segments
const arc = (hz, y0, r, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = -hz + (2 * hz * i) / n, t = a / hz; o.push([a, y0 + r * (1 - t * t)]); } return o; };
const shell = (outer, th) => outer.map((p) => [p[0], p[1] - th]);

// ---------------------------------------------------------------- the platform roof
export function makePerrondak(S) {
  return function* buildPerrondak(B, P) {
    const hx = P.len / 2, hz = P.wid / 2, H = P.h;
    const long = P.len > 100;
    const pitch = long ? 8 : 6;
    const x0 = -hx + 0.3, x1 = hx - 0.3;
    const cols = Math.max(2, Math.round((x1 - x0) / pitch));
    // butterfly deck: high along the centre line, falling to both edges; closed, with rafters and glass strips
    yield* canopyDeck(B, x0, x1, 0, hz - 0.1, H - 0.25, H - 0.95, { t: 0.14, pitch: long ? 2.4 : 1.2, glass: 0.7, color: S.cast ? SC.castGreen : SC.steelGrey, strip: long ? 4 : 2.4 });
    yield* canopyDeck(B, x0, x1, 0, -hz + 0.1, H - 0.25, H - 0.95, { t: 0.14, pitch: long ? 2.4 : 1.2, glass: 0.7, color: S.cast ? SC.castGreen : SC.steelGrey, strip: long ? 4 : 2.4 });
    for (let i = 0; i <= cols; i++) {
      const x = x0 + 0.25 + (i / cols) * (x1 - x0 - 0.5);
      if (S.cast) castColumn(B, x, 0, 0, H - 0.3); else steelPost(B, x, 0, 0, H - 0.3, 0.2);
      if (B.hero) { B.blk(x, H - 1.0, 0, 0.14, 0.7, P.wid - 0.8, 0, S.cast ? SC.castGreen : SC.steelGrey, G_METAL); } // a cross beam over each column
      if (i % 4 === 0) yield;
    }
    truss(B, x0, x1, 0, H - 1.25, H - 0.35, { step: long ? 3 : 1.5 });
    yield;
    if (B.hero) {
      // under the roof: lamps, benches, timetable cases, bins and sign boards, spread along the length
      const step = long ? 14 : 9;
      for (let x = x0 + 3; x < x1 - 8; x += step) {
        lampPost(B, x, hz * 0.55, 0.01 + H - 0.5 > 4.6 ? 4.2 : H - 0.5, 0.01, 0, 0, SC.steelGrey);
        bench(B, x + 3, -hz * 0.55, 1.8, 0);
        timetable(B, x + 6, hz * 0.5);
        bin(B, x + 4.5, -hz * 0.5);
        if (long && x > x0 + step * 2) yield;
      }
      signBoard(B, x0 + 2, hz * 0.4, 0, 1.4, 0.7);
    }
    yield;
  };
}

// ---------------------------------------------------------------- the platform shelter
export function makeHalte(S) {
  return function* buildHalte(B, P) {
    const hx = P.len / 2, hz = P.wid / 2, H = P.h;
    const rib = H;
    // posts at both ends and every 2.5 m, a glass back wall in framed panels, a barrel roof of glass on steel ribs
    const n = Math.max(1, Math.round(P.len / 2.4));
    const F = frame([hx, 0, 0], [0, 0, 1], [0, 1, 0]);
    const segs = B.hero ? 20 : 6;
    const outer = arc(hz, rib - 0.5, 0.5, segs);
    for (const key of ['lamp']) void key;
    for (let i = 0; i <= n; i++) {
      const x = -hx + 0.1 + (i / n) * (P.len - 0.2);
      const d = hx - x;
      B.ext([...outer, ...shell(outer, 0.09).reverse()], F, Math.max(0, d - 0.04), Math.min(P.len, d + 0.04), SC.steelGrey, G_METAL);
      if (i === 0 || i === n || S.mid) { steelPost(B, x, -hz + 0.2, 0, rib - 0.45, 0.09); steelPost(B, x, hz - 0.2, 0, rib - 0.45, 0.09); }
      if (i % 3 === 0) yield;
    }
    B.ext([...outer, ...shell(outer, 0.025).reverse()], F, 0.05, P.len - 0.05, HC.glassLight, G_GLASS);
    // the back wall and the ends: glass panels between frames
    const panels = Math.max(2, Math.round(P.len / 1.1));
    for (let i = 0; i < panels; i++) {
      const x = -hx + (i + 0.5) * (P.len / panels);
      B.blk(x, 0.35, -hz + 0.2, P.len / panels - 0.08, rib - 1.0, 0.025, 0, HC.glassLight, G_GLASS);
      if (B.hero) B.blk(x - P.len / panels / 2, 0.3, -hz + 0.2, 0.05, rib - 0.8, 0.06, 0, SC.steelGrey, G_METAL);
    }
    B.blk(0, 0.0, -hz + 0.2, P.len, 0.3, 0.07, 0, SC.steelGrey, G_METAL);
    yield;
    bench(B, 0, -hz + 0.7, Math.min(2.4, P.len * 0.5), 0);
    if (B.hero) {
      B.blk(hx - 0.45, 0.4, -hz + 0.5, 0.5, 0.05, 0.04, 0, SC.steelLight, G_METAL); // a perch seat
      timetable(B, hx + 0.6, 0);
      bin(B, -hx - 0.5, 0);
      lampPost(B, hx + 0.7, hz - 0.3, H - 0.3, 0.0, 0);
      // a light strip and a strip of poster frames inside the roof
      B.blk(0, rib - 0.62, 0, P.len - 0.4, 0.04, 0.12, 0, SC.signWhite, 5);
    }
    yield;
  };
}

// ---------------------------------------------------------------- the bus shelter row
export function makeBusoverkapping(S) {
  return function* buildBus(B, P) {
    const hx = P.len / 2, hz = P.wid / 2, H = P.h;
    const x0 = -hx + 0.2, x1 = hx - 0.2;
    yield* canopyDeck(B, x0, x1, -hz + 0.2, hz - 0.1, H - 0.2, H - 0.7, { t: 0.14, pitch: 1.3, glass: 0.55, color: SC.steelGrey, rafterColor: SC.steelGrey, strip: 2.6 });
    const cols = Math.max(1, Math.round((x1 - x0) / 4));
    for (let i = 0; i <= cols; i++) {
      const x = x0 + 0.15 + (i / cols) * (x1 - x0 - 0.3);
      steelPost(B, x, -hz + 0.3, 0, H - 0.15, 0.14);
      steelPost(B, x, hz - 0.35, 0, H - 0.7, 0.12);
      if (i < cols) {
        const xm = x + (x1 - x0) / cols / 2;
        B.blk(xm, 0.4, -hz + 0.3, (x1 - x0) / cols - 0.4, H - 1.0, 0.03, 0, HC.glassLight, G_GLASS); // windscreen
        bench(B, xm, -hz + 0.9, Math.min(2.0, (x1 - x0) / cols - 0.8), 0);
        if (B.hero) { B.blk(xm, H - 0.95, -hz + 0.34, 0.8, 0.18, 0.04, 0, SC.noordTeal, G_PLAIN); }
      }
      if (i % 3 === 0) yield;
    }
    if (B.hero) {
      for (let i = 0; i < Math.max(1, Math.floor(P.len / 14)); i++) {
        const x = x0 + 2 + i * 14;
        timetable(B, x, hz - 0.4);
        bin(B, x + 3, hz - 0.4);
        signBoard(B, x + 6, hz - 0.4, 0, 1.0, 0.5);
        bikeRack(B, x - 1.5, x + 1.5, hz - 1.2, { pitch: 0.45 });
      }
      B.blk(hx - 1.2, 0, -hz + 1.0, 0.7, 2.3, 0.4, 0, SC.steelGrey, G_METAL); // an information column
      B.blk(hx - 1.2, 1.1, -hz + 1.0 + 0.21, 0.55, 0.9, 0.02, 0, HC.glassLight, 5);
    }
    yield;
  };
}

// ---------------------------------------------------------------- the covered bike store
export function makeFietsenstalling(S) {
  return function* buildFiets(B, P) {
    const hx = P.len / 2, hz = P.wid / 2, H = P.h;
    const F = frame([hx, 0, 0], [0, 0, 1], [0, 1, 0]);
    const outer = arc(hz, H - 0.55, 0.55, B.hero ? 12 : 6);
    const n = Math.max(2, Math.round(P.len / 2.2));
    for (let i = 0; i <= n; i++) {
      const x = -hx + 0.1 + (i / n) * (P.len - 0.2), d = hx - x;
      B.ext([...outer, ...shell(outer, 0.08).reverse()], F, Math.max(0, d - 0.04), Math.min(P.len, d + 0.04), S.blue ? SC.bikeBlue : SC.steelGrey, G_METAL);
      steelPost(B, x, -hz + 0.15, 0, H - 0.6, 0.08);
      steelPost(B, x, hz - 0.15, 0, H - 0.6, 0.08);
      if (i % 3 === 0) yield;
    }
    B.ext([...outer, ...shell(outer, 0.025).reverse()], F, 0.05, P.len - 0.05, HC.glassLight, G_GLASS);
    const rows = Math.max(1, Math.floor((P.wid - 0.8) / 1.0));
    for (let r = 0; r < rows; r++) { bikeRack(B, -hx + 0.5, hx - 0.5, -hz + 0.5 + r * ((P.wid - 1.0 - 0.3) / Math.max(1, rows - 1 || 1)), { pitch: B.hero ? 0.42 : 1.0 }); if (r % 2) yield; }
    if (B.hero) { B.blk(0, H - 0.1, 0, P.len - 0.6, 0.04, 0.1, 0, SC.signWhite, 5); lampPost(B, hx + 0.5, hz - 0.3, H - 0.3, 0.0, 0); }
    yield;
  };
}

export function* farCanopy(B, P) { B.blk(0, P.h - 0.5, 0, P.len, 0.5, P.wid, 0, SC.steelGrey, G_METAL); yield; }
export { farBlock };

// ---------------------------------------------------------------- the platform set (a canopy with a clock, benches, lamp and signs on a platform)
// Stands on a platform strip (the map's perron rows) at the strip's own height; the width is the roof width, never more than the platform
// minus 0.5 m a side, so nothing reaches the track clearance.
export function makePerronset(S) {
  const base = makePerrondak({ cast: !!S.cast });
  return function* buildPerronset(B, P) {
    yield* base(B, P);
    const hx = P.len / 2, H = P.h;
    // a double-sided clock hanging under the truss at one end
    const x = hx - 0.9;
    B.blk(x, H - 2.55, 0, 0.12, 0.08, 0.12, 0, SC.steelGrey, G_METAL);
    B.blk(x, H - 3.3, 0, 0.14, 0.75, 0.9, 0, SC.signWhite, G_PLAIN);
    B.blk(x, H - 3.36, 0, 0.1, 0.87, 1.02, 0, SC.steelGrey, G_METAL);
    if (B.hero) { B.blk(-hx + 1.4, H - 2.8, 0, 0.14, 0.5, 1.4, 0, SC.noordTeal, G_PLAIN); B.blk(-hx + 1.4, H - 2.7, 0, 0.18, 0.1, 1.2, 0, SC.signWhite, G_PLAIN); }
    yield;
  };
}

// ---------------------------------------------------------------- the kiosk (an OV kiosk with a counter, awning and sign)
export function makeKiosk(S) {
  return function* buildKiosk(B, P) {
    const hx = P.len / 2, hz = P.wid / 2, H = P.h;
    const bz = hz - 0.9, bd = P.wid - 0.9; // the body is the back part, the awning covers the rest
    B.blk(0, 0, -hz + bd / 2, P.len, 0.18, bd, 0, SC.concrete, G_PLAIN);
    B.blk(0, 0.18, -hz + bd / 2, P.len - 0.2, H - 0.7 - 0.18, bd - 0.2, 0, SC.stuccoWarm, G_PLAIN);
    // the glass front with mullions, a counter ledge and a door at one end
    B.blk(-0.4, 0.9, bz + 0.03, P.len - 1.6, 1.6, 0.05, 0, HC.glassLight, 5);
    if (B.hero) for (let i = 0; i <= 6; i++) B.blk(-0.4 - (P.len - 1.6) / 2 + (i / 6) * (P.len - 1.6), 0.9, bz + 0.05, 0.06, 1.6, 0.08, 0, SC.steelGrey, G_METAL);
    B.blk(-0.4, 0.85, bz + 0.2, P.len - 1.4, 0.07, 0.35, 0, SC.timber, G_PLAIN);
    B.blk(hx - 0.55, 0.18, bz + 0.03, 0.8, 2.1, 0.06, 0, HC.door, G_PLAIN);
    // flat roof with a parapet, a sign band (the invented operator colours) and an awning on two posts
    B.blk(0, H - 0.7, -hz + bd / 2, P.len + 0.3, 0.2, bd + 0.3, 0, SC.concreteDark, G_PLAIN);
    B.blk(0, H - 0.5, bz + 0.07, P.len - 0.1, 0.5, 0.12, 0, SC.noordTeal, G_PLAIN);
    B.blk(0, H - 0.35, bz + 0.15, P.len - 0.8, 0.07, 0.03, 0, SC.signWhite, G_PLAIN);
    B.blk(0, H - 0.7 + 0.2, -hz + bd / 2, 1.2, H - (H - 0.7 + 0.2) - 0.001, 1.0, 0, SC.steelGrey, G_METAL);
    B.blk(0, 2.55, hz - 0.45, P.len - 0.2, 0.1, 0.8, 0, SC.steelGrey, G_METAL);
    steelPost(B, -hx + 0.3, hz - 0.15, 0, 2.55, 0.07);
    steelPost(B, hx - 0.3, hz - 0.15, 0, 2.55, 0.07);
    if (B.hero) { bench(B, -hx + 1.1, hz - 0.4, 1.4, 0); bin(B, hx - 0.9, hz - 0.4); lampPost(B, -hx + 0.2, -hz + 0.2, H - 0.01, 0.0, 0); }
    yield;
  };
}
