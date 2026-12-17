import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// De pure kern van een gras-cel (#1460, stap 1 van docs/PERF-WORKER-HAALBAARHEID-17-12.md): vlakke getallen in,
// instance-matrices en -kleuren uit. Geen kaart, geen scene, geen DOM: dezelfde functie draait in geoworker.js
// (kernel 'grassCell') en, zonder worker, op de hoofdthread. grass.js verzamelt de invoer (gatherCell) en
// pakt de uitvoer in.
//
// De kaart-orakels die een functie zijn (map.reservedAt, het water van een gestroomde tegel) leven op de
// hoofdthread. Met oracle = null neemt de kern aan dat ze overal 'nee' zeggen en schrijft elk punt dat ze
// zouden hebben gezien in out.queries (x, y, vlaggen: 1 = reservedAt, 2 = water); de hoofdthread toetst die
// punten na en bouwt de cel zelf opnieuw als er een 'ja' bij zit. Zo blijft de uitkomst gelijk aan de oude
// gewone bouw, ook de reeks toevalsgetallen (een geblokkeerd punt slaat die over).

export function hashi(x, y) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul((y | 0) + 0x165667b1, 0x85ebca77);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hashi(ix, iy), b = hashi(ix + 1, iy), c = hashi(ix, iy + 1), d = hashi(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function rng(seed) {
  let s = (seed * 4294967296) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CELL = 10;
export const TYPES = ['grass', 'flower', 'shrub', 'hedge'];

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const _dry = new THREE.Color(), _moss = new THREE.Color();

function pushInstance(list, x, y, rot, sx, sy, sz, color, tiltX = 0, tiltZ = 0) {
  _e.set(tiltX, rot, tiltZ);
  _q.setFromEuler(_e);
  _m.compose(_p.set(x, 0.004, y), _q, _s.set(sx, sy, sz));
  for (let i = 0; i < 16; i++) list.m.push(_m.elements[i]);
  list.c.push(color.r, color.g, color.b);
}

// punt in een veelhoek uit een vlakke lijst x,y,x,y (dezelfde rekenvolgorde als polygon.js pointInPolygon)
function inFlatPoly(px, py, p) {
  let inside = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2], yi = p[i * 2 + 1];
    const xj = p[j * 2], yj = p[j * 2 + 1];
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// inp: zie gatherCell in grass.js. oracle: { reserved(x, y), water(x, y) } of null (opnemen, zie boven).
export function computeGrassCell(inp, oracle = null) {
  const { ci, cj, full, Q, greens, segs, blds, waterBoxes, pleinen } = inp;
  const x0 = ci * CELL, y0 = cj * CELL, x1 = x0 + CELL, y1 = y0 + CELL;
  const out = { full };
  for (const t of TYPES) out[t] = { m: [], c: [] };
  const queries = [];
  const finish = () => {
    for (const t of TYPES) {
      out[t].m = new Float32Array(out[t].m);
      out[t].c = new Float32Array(out[t].c);
    }
    out.queries = new Float64Array(queries);
    return out;
  };
  if (!greens.length) return finish();
  _dry.setHex(inp.pal.dry);
  _moss.setHex(inp.pal.moss);

  const classify = (x, y) => {
    if (pleinen) {
      for (let k = 0; k < pleinen.length; k += 3) if (Math.hypot(x - pleinen[k], y - pleinen[k + 1]) <= pleinen[k + 2]) return -1;
    }
    for (let gi = 0; gi < greens.length; gi++) {
      const g = greens[gi], b = g.b;
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      const e = g.row;
      let inside = false;
      for (let k = 0; k < e.length; k += 4) {
        const xi = e[k], yi = e[k + 1], xj = e[k + 2], yj = e[k + 3];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) return gi;
    }
    return -1;
  };
  const blocked = (x, y, clear) => {
    for (let k = 0; k < segs.length; k += 5) {
      const ax = segs[k], ay = segs[k + 1], dx = segs[k + 2] - ax, dy = segs[k + 3] - ay;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + dx * t - x, ey = ay + dy * t - y;
      const lim = segs[k + 4] + clear;
      if (ex * ex + ey * ey < lim * lim) return true;
    }
    for (const b of blds) {
      const bb = b.b;
      if (x < bb[0] - clear || x > bb[2] + clear || y < bb[1] - clear || y > bb[3] + clear) continue;
      if (inFlatPoly(x, y, b.p)) return true;
    }
    if (oracle) {
      if (oracle.reserved && oracle.reserved(x, y)) return true;
      return oracle.water ? oracle.water(x, y) : false;
    }
    let flags = inp.reserved ? 1 : 0;
    if (waterBoxes) {
      for (let k = 0; k < waterBoxes.length; k += 4) {
        if (x >= waterBoxes[k] && x <= waterBoxes[k + 2] && y >= waterBoxes[k + 1] && y <= waterBoxes[k + 3]) { flags |= 2; break; }
      }
    }
    if (flags) queries.push(x, y, flags);
    return false;
  };
  const inCell = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
  const R = rng(hashi(ci * 7 + 3, cj * 13 + 1));

  const tint = (K, dryChance) => {
    _c.setHex(K.base);
    _c.multiplyScalar(0.78 + R() * 0.3);
    if (R() < dryChance) _c.lerp(_dry, 0.4 + R() * 0.4);
    else if (R() < 0.2) _c.lerp(_moss, 0.4);
    return _c;
  };

  if (full) {
    let maxD = 0;
    for (const g of greens) maxD = Math.max(maxD, g.tuft * (1 + g.wild * 0.8) * (1 - g.mow * 0.3));
    maxD = Math.min(maxD * Q.density * 1.8, Q.maxDensity);
    if (maxD > 0) {
      const step = 1 / Math.sqrt(maxD);
      for (let y = y0 + step * 0.5; y < y1; y += step) {
        for (let x = x0 + step * 0.5; x < x1; x += step) {
          const px = x + (R() - 0.5) * step, py = y + (R() - 0.5) * step;
          const gi = classify(px, py);
          if (gi < 0) continue;
          const info = greens[gi];
          const d = info.tuft * (1 + info.wild * 0.8) * (1 - info.mow * 0.3) * Q.density * 1.8;
          const clump = vnoise(px * 0.18, py * 0.18);
          if (R() * maxD > d * (0.25 + clump * 1.1)) continue;
          if (blocked(px, py, 0.2)) continue;
          const tall = 0.14 + info.wild * 0.28 + (1 - info.mow) * 0.08;
          const h = tall * (0.7 + R() * 0.6) * (0.8 + clump * 0.4);
          const w = 0.3 + R() * 0.2 + info.wild * 0.1;
          pushInstance(out.grass, px, py, R() * 6.283, w, h, w, tint(info, info.dry * 0.25), (R() - 0.5) * 0.3, (R() - 0.5) * 0.3);
          const fd = info.flower * info.wild * 4;
          if (fd > 0 && R() < fd * 0.12 && vnoise(px * 0.3 + 40, py * 0.3) > 0.45) {
            const ft = R();
            _c.setHex(ft < 0.55 ? 0xf2f0e6 : ft < 0.85 ? 0xf2c21a : ft < 0.95 ? 0xa37fc4 : 0xd8392b);
            const fs = 0.22 + R() * 0.1;
            pushInstance(out.flower, px + 0.1, py + 0.07, R() * 6.283, fs, 0.18 + R() * 0.2 + info.wild * 0.12, fs, _c);
          }
        }
      }
    }
    // longer grass along kerbs and path verges, where the mower doesn't reach
    for (let gi = 0; gi < greens.length; gi++) {
      const info = greens[gi];
      if (!info.tuft) continue;
      const E = info.edges;
      for (let k = 0; k < E.length; k += 7) {
        const ax = E[k], ay = E[k + 1], bx = E[k + 2], by = E[k + 3], len = E[k + 4], enx = E[k + 5], eny = E[k + 6];
        const n = Math.floor(len / Q.edgeStep);
        for (let q = 0; q < n; q++) {
          const t = (q + R()) / n;
          const ins = 0.1 + R() * R() * 0.6;
          const px = ax + (bx - ax) * t + enx * ins, py = ay + (by - ay) * t + eny * ins;
          if (!inCell(px, py) || R() < 0.25) continue;
          if (classify(px, py) !== gi || blocked(px, py, 0.08)) continue;
          const h = (0.22 + R() * 0.25) * (1 - ins * 0.5) * (0.6 + 0.4 * (1 - info.mow * 0.5));
          const w = 0.26 + R() * 0.18;
          pushInstance(out.grass, px, py, R() * 6.283, w, h, w, tint(info, 0.3), (R() - 0.5) * 0.4, (R() - 0.5) * 0.4);
        }
      }
    }
    for (let k = 0; k < segs.length; k += 5) {
      const ax = segs[k], ay = segs[k + 1], dx = segs[k + 2] - ax, dy = segs[k + 3] - ay;
      const len = Math.hypot(dx, dy);
      if (len < 0.3) continue;
      const nx = -dy / len, ny = dx / len;
      const n = Math.floor(len / (Q.edgeStep * 1.3));
      for (let i = 0; i < n; i++) {
        const t = (i + R()) / n;
        const sd = R() < 0.5 ? -1 : 1;
        const off = segs[k + 4] + 0.1 + R() * R() * 0.5;
        const px = ax + dx * t + nx * sd * off, py = ay + dy * t + ny * sd * off;
        if (!inCell(px, py)) continue;
        const gi = classify(px, py);
        if (gi < 0 || !greens[gi].tuft || blocked(px, py, 0.05)) continue;
        const info = greens[gi];
        const h = 0.16 + R() * 0.22;
        const w = 0.24 + R() * 0.16;
        pushInstance(out.grass, px, py, R() * 6.283, w, h, w, tint(info, 0.4), (R() - 0.5) * 0.4, (R() - 0.5) * 0.4);
      }
    }
  }

  for (let gi = 0; gi < greens.length; gi++) {
    const info = greens[gi];
    if (info.shrub > 0) {
      const b = info.b;
      const ax0 = Math.max(x0, b[0]), ax1 = Math.min(x1, b[2]), ay0 = Math.max(y0, b[1]), ay1 = Math.min(y1, b[3]);
      const n = Math.round((ax1 - ax0) * (ay1 - ay0) * info.shrub * (0.5 + Q.density * 0.5) + R() - 0.5);
      for (let i = 0; i < n; i++) {
        const px = ax0 + R() * (ax1 - ax0), py = ay0 + R() * (ay1 - ay0);
        if (classify(px, py) !== gi || blocked(px, py, 0.8)) continue;
        const s = 0.6 + R() * 0.9;
        _c.setHex(info.base).multiplyScalar(1 + R() * 0.4).lerp(R() < 0.6 ? _moss : _dry, 0.25);
        pushInstance(out.shrub, px, py, R() * 6.283, s * (1 + R() * 0.4), s * (0.6 + R() * 0.5), s, _c);
      }
    }
    // #1092: geen heg langs de rand van een grasvlak meer; een heg heeft een getekende lijn nodig
  }
  return finish();
}
