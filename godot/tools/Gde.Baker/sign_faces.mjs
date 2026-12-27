// Turns the draw commands of a sign (game/js/roadsigns/draw.js: filled and stroked SVG paths and lines of text in a box
// 100 wide) into flat triangles and texts in metres, so that the baker draws the real pictograms of the catalogue.
//   flatten(cmds, width, vh) -> { layers: [[colour, [x0,y0,x1,y1,x2,y2, ...]], ...], texts: [[colour, text, x, y, size, maxWidth], ...] }
// x is to the right of who reads the sign, y up, both from the middle of the board; layers in painting order.

const SEGMENT = Math.PI / 8; // an arc per this angle
const CURVE = 5;

// the arguments of each path command
const ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** The closed or open polylines of an SVG path. */
export function subpaths(d) {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
  const paths = [];
  let at = [0, 0],
    start = [0, 0],
    command = '',
    path = null,
    control = null,
    i = 0;
  const number = () => Number(tokens[i++]);
  const line = (p) => {
    if (!path) {
      path = [at];
      paths.push(path);
    }
    path.push(p);
    at = p;
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const kind = command.toLowerCase(),
      rel = command === kind;
    if (!(kind in ARGS)) throw new Error(`unknown path command ${command} in ${d}`);
    if (kind === 'z') {
      if (path) path.closed = true;
      at = start;
      path = null;
      control = null;
      command = '';
      continue;
    }
    const point = () => {
      const x = number(),
        y = number();
      return rel ? [at[0] + x, at[1] + y] : [x, y];
    };
    if (kind === 'm') {
      at = start = point();
      path = [at];
      paths.push(path);
      command = rel ? 'l' : 'L';
      control = null;
      continue;
    }
    if (kind === 'l') {
      line(point());
      control = null;
    } else if (kind === 'h') {
      const x = number();
      line([rel ? at[0] + x : x, at[1]]);
      control = null;
    } else if (kind === 'v') {
      const y = number();
      line([at[0], rel ? at[1] + y : y]);
      control = null;
    } else if (kind === 'c' || kind === 's') {
      const p0 = at;
      const p1 =
        kind === 'c' ? point() : control?.kind === 'c' ? [2 * p0[0] - control.p[0], 2 * p0[1] - control.p[1]] : p0;
      const p2 = point(),
        p3 = point();
      for (let k = 1; k <= CURVE; k++) {
        const t = k / CURVE,
          u = 1 - t;
        line([0, 1].map((n) => u * u * u * p0[n] + 3 * u * u * t * p1[n] + 3 * u * t * t * p2[n] + t * t * t * p3[n]));
      }
      control = { kind: 'c', p: p2 };
    } else if (kind === 'q' || kind === 't') {
      const p0 = at;
      const p1 =
        kind === 'q' ? point() : control?.kind === 'q' ? [2 * p0[0] - control.p[0], 2 * p0[1] - control.p[1]] : p0;
      const p2 = point();
      for (let k = 1; k <= CURVE; k++) {
        const t = k / CURVE,
          u = 1 - t;
        line([0, 1].map((n) => u * u * p0[n] + 2 * u * t * p1[n] + t * t * p2[n]));
      }
      control = { kind: 'q', p: p1 };
    } else if (kind === 'a') {
      const rx = number(),
        ry = number(),
        turn = (number() * Math.PI) / 180,
        large = number(),
        sweep = number();
      for (const p of arc(at, point(), rx, ry, turn, large, sweep)) line(p);
      control = null;
    }
  }
  return paths.filter((p) => p.length > 1);
}

// SVG implementation notes, F.6: from the end points to the centre
function arc(from, to, rx, ry, turn, large, sweep) {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry || (from[0] === to[0] && from[1] === to[1])) return [to];
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  const dx = (from[0] - to[0]) / 2,
    dy = (from[1] - to[1]) / 2;
  const x1 = cos * dx + sin * dy,
    y1 = -sin * dx + cos * dy;
  const grow = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (grow > 1) {
    rx *= Math.sqrt(grow);
    ry *= Math.sqrt(grow);
  }
  const top = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, top) / (rx * rx * y1 * y1 + ry * ry * x1 * x1));
  const cx1 = (k * rx * y1) / ry,
    cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2,
    cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2;
  const angle = (x, y) => Math.atan2(y, x);
  const a0 = angle((x1 - cx1) / rx, (y1 - cy1) / ry);
  let sweepBy = angle((-x1 - cx1) / rx, (-y1 - cy1) / ry) - a0;
  if (sweep && sweepBy < 0) sweepBy += 2 * Math.PI;
  if (!sweep && sweepBy > 0) sweepBy -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(sweepBy) / SEGMENT));
  return Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return to;
    const a = a0 + (sweepBy * (i + 1)) / n,
      x = rx * Math.cos(a),
      y = ry * Math.sin(a);
    return [cx + cos * x - sin * y, cy + sin * x + cos * y];
  });
}

const area = (p) =>
  p.reduce((s, a, i) => {
    const b = p[(i + 1) % p.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0) / 2;

function contains(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j];
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
  }
  return inside;
}

/** Triangles of a filled path, by the nonzero rule of the canvas: a ring turning against the one round it is a hole. */
function fill(rings, triangulate) {
  const items = rings
    .map((r) => {
      const p = r.slice();
      const [a, b] = [p[0], p[p.length - 1]];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) p.pop();
      return { p, area: area(p) };
    })
    .filter((r) => r.p.length > 2)
    .sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  const outers = [];
  for (const r of items) {
    const around = outers.filter((o) => contains(o.p, r.p[0])).pop();
    if (around && Math.sign(around.area) !== Math.sign(r.area)) around.holes.push(r.p);
    else outers.push({ p: r.p, area: r.area, holes: [] });
  }
  const out = [];
  for (const o of outers) {
    const all = o.p.concat(...o.holes);
    for (const t of triangulate(o.p, o.holes)) out.push(...t.map((i) => all[i]));
  }
  return out;
}

/** Triangles of a stroked path: a quad per segment and a small fan at every corner (round joins). */
function stroke(rings, width) {
  const out = [],
    h = width / 2;
  for (const r of rings) {
    const p = r.closed ? [...r, r[0]] : r;
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1],
        [bx, by] = p[i],
        l = Math.hypot(bx - ax, by - ay);
      if (l < 1e-6) continue;
      const nx = (-(by - ay) / l) * h,
        ny = ((bx - ax) / l) * h;
      const q = [
        [ax + nx, ay + ny],
        [bx + nx, by + ny],
        [bx - nx, by - ny],
        [ax - nx, ay - ny],
      ];
      out.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      if (i < p.length - 1 || r.closed) {
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4,
            b = a + Math.PI / 4;
          out.push(
            [bx, by],
            [bx + h * Math.cos(a), by + h * Math.sin(a)],
            [bx + h * Math.cos(b), by + h * Math.sin(b)],
          );
        }
      }
    }
  }
  return out;
}

export function flatten(cmds, width, vh, triangulate, textWidth) {
  const unit = width / 100,
    round = (v) => Math.round(v * 10000) / 10000;
  const place = ([x, y]) => [round((x - 50) * unit), round((vh / 2 - y) * unit)];
  const layers = [],
    texts = [];
  const add = (colour, points) => {
    if (!points.length) return;
    const flat = points.flatMap(place),
      last = layers[layers.length - 1];
    if (last && last[0] === colour) for (const v of flat) last[1].push(v);
    else layers.push([colour, flat]);
  };
  for (const c of cmds) {
    if (c[0] === 'f') add(c[1], fill(subpaths(c[2]), triangulate));
    else if (c[0] === 's') add(c[1], stroke(subpaths(c[3]), c[2]));
    else if (c[0] === 't' && c[2]) {
      const [, colour, text, x, y, size, , anchor, maxW = 90] = c;
      // the game places text by its middle
      const w = Math.min(textWidth(text, size), maxW || 90);
      const middle = anchor === 's' ? x + w / 2 : anchor === 'e' ? x - w / 2 : x;
      const [mx, my] = place([middle, y]);
      // a line set from one side gets exactly the width it was placed with, however wide the game's letters are
      texts.push([colour, String(text), mx, my, round(size * unit), round((anchor === 'm' ? maxW || 90 : w) * unit)]);
    }
  }
  return { layers, texts };
}
