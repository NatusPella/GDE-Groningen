// Losse opleggers op bedrijventerreinen (#1887): met de achterkant tegen een hal, zoals bij een laaddeur. parkedcars.js maakt er
// gewone geparkeerde voertuigen van. Puur: kaart-API erin, plekken eruit; vast per gebouw, dus voor elke speler gelijk.
import { pointInPolygon, closestPointOnSegment, inMapWater } from './util.js';
import { hash3 } from './rng.js';

const LEN = 11.9,
  WID = 2.5,
  SPELING = 0.6,
  KANS = 0.5,
  PER_HAL = 2,
  TUSSEN = 4.2;
const HAL = new Set(['industrial', 'warehouse', 'factory', 'manufacture', 'storage']);
const KLEUREN = ['#c98a22', '#eeeee8', '#2e4a34', '#1f5f8a', '#a3473f'];
// een vaste set modelobjecten: parked3d.js deelt het gebakken beeld per object
const MODELLEN = [
  { vorm: 'oplegger' },
  { vorm: 'koeloplegger' },
  { vorm: 'zeiloplegger' },
  { vorm: 'tankoplegger' },
  { vorm: 'dieploplegger', lading: 'leeg' },
  { vorm: 'dieploplegger' },
  { vorm: 'dieploplegger', lading: 'buizen' },
  { vorm: 'dieploplegger', lading: 'pallets' },
  { vorm: 'dieploplegger', lading: 'stammen' },
  { vorm: 'dieploplegger', lading: 'bieten' },
].map((m, i) =>
  Object.freeze({
    name: 'aanhanger',
    len: LEN,
    wid: WID,
    maxSpeed: 1,
    accel: 0,
    brake: 6,
    turnRate: 0,
    color: KLEUREN[i % KLEUREN.length],
    ...m,
  }),
);

function vrij(map, x, y, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  for (let u = -LEN / 2; u <= LEN / 2 + 0.01; u += LEN / 6) {
    for (const v of [-WID / 2 - 0.3, 0, WID / 2 + 0.3]) {
      const px = x + c * u - s * v,
        py = y + s * u + c * v;
      if (inMapWater(map, px, py)) return false;
      for (const b of map.buildingsNear(px, py, 0.5)) if (b.pts && pointInPolygon(px, py, b.pts)) return false;
      for (const r of map.roadsNear(px, py, 8)) {
        const hw = (r.width || 3) / 2 + 0.3;
        for (let i = 0; i < r.pts.length - 1; i++) {
          if (closestPointOnSegment(px, py, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]).dist2 < hw * hw)
            return false;
        }
      }
    }
  }
  return true;
}

// De plekken in de cel [x0, x0+cel) x [y0, y0+cel). isIndustrie(x, y): ook een gewoon pand ('yes') telt daar als hal.
export function opleggerPlekken(map, x0, y0, cel, isIndustrie = () => false, bezet = () => false) {
  const uit = [];
  for (const b of map.buildingsNear(x0 + cel / 2, y0 + cel / 2, cel)) {
    if (!b.pts || b.pts.length < 3) continue;
    const [bx, by] = b.pts[0];
    if (!HAL.has(b.type) && !(b.type === 'yes' && isIndustrie(bx, by))) continue;
    const zaad = Math.round(bx * 10),
      zaad2 = Math.round(by * 10);
    if (hash3(zaad, zaad2, 91) > KANS) continue;
    let rand = null,
      lang = 12; // alleen een gevel van minstens 12 m
    for (let i = 0; i < b.pts.length; i++) {
      const p = b.pts[i],
        q = b.pts[(i + 1) % b.pts.length],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l > lang) {
        lang = l;
        rand = [p, q];
      }
    }
    if (!rand) continue;
    const [p, q] = rand,
      tx = (q[0] - p[0]) / lang,
      ty = (q[1] - p[1]) / lang;
    let nx = -ty,
      ny = tx;
    if (pointInPolygon((p[0] + q[0]) / 2 + nx, (p[1] + q[1]) / 2 + ny, b.pts)) {
      nx = -nx;
      ny = -ny;
    }
    const a = Math.atan2(ny, nx);
    for (let k = 0, n = 0, t = 2.5; t <= lang - 2.5 && n < PER_HAL; k++, t += TUSSEN) {
      if (hash3(zaad, zaad2, 100 + k) > 0.55) continue;
      const x = p[0] + tx * t + nx * (SPELING + LEN / 2),
        y = p[1] + ty * t + ny * (SPELING + LEN / 2);
      if (x < x0 || x >= x0 + cel || y < y0 || y >= y0 + cel) continue;
      const model = MODELLEN[Math.floor(hash3(zaad, zaad2, 200 + k) * MODELLEN.length) % MODELLEN.length];
      if (bezet(x, y, a, model) || !vrij(map, x, y, a)) continue;
      uit.push({ x, y, angle: a, model, v: null, taken: false });
      n++;
    }
  }
  return uit;
}
