// Sim-kern (#1460, v077-b): voetgangersbeweging op typed arrays. Eén stap voor alle lopers: sturen naar het volgende punt (bochtsnelheid
// begrensd), afstand houden van buren (PointGrid), opzij stappen voor een rijdend voertuig (dodgePlayerVehicle uit pedestrians.js, nu
// voor alle voertuigen), bewegen, en uit gebouwen duwen (sim/collide.js). Keuzes (wie waarheen, gesprekken, schrikken, de dood) blijven
// in pedestrians.js: de kern doet alleen het rekenwerk per frame; de laag eromheen zet de doelen en leest de uitkomst.
//
// Invoer (SoA, Float64Array tenzij anders): x y angle speed(m/s, gewenst) radius, tx ty (huidig doel), arrive (aankomststraal)
//   state  Uint8Array: 0 = staat, 1 = loopt naar het doel, 2 = vlucht (rent met runSpeed zonder aankomst), 255 = overslaan
//   turn   draaisnelheid rad/s
// Uitvoer: dist (afstand tot het doel), arrived (Uint8Array 1 = aangekomen deze stap), hit (Uint8Array 1 = door een gebouw verschoven),
//   dodged (Uint8Array 1 = deze stap opzij gestapt voor een voertuig).
import { pushOutOfPolys } from './collide.js';

export const WALK_SEP = 0.55; // m: dichterbij dan dit duwen twee lopers elkaar weg (som van de stralen komt erbij)
export const SEP_PUSH = 1.4;  // m/s duwsnelheid bij volledige overlap

export function makeWalkerState(cap) {
  const f = () => new Float64Array(cap);
  return {
    x: f(), y: f(), angle: f(), speed: f(), radius: f(), tx: f(), ty: f(), arrive: f(), turn: f(),
    state: new Uint8Array(cap), dist: f(), arrived: new Uint8Array(cap), hit: new Uint8Array(cap), dodged: new Uint8Array(cap),
  };
}

/**
 * Opzij stappen voor een rijdend voertuig (pedestrians.js dodgePlayerVehicle): de koers die de loper moet kiezen, of NaN als hij niet in de weg staat.
 * Pure functie op getallen: loper (px, py), voertuig (vx, vy, hoek, snelheid, halve lengte, halve breedte).
 */
export function dodgeHeading(px, py, vx, vy, vangle, vspeed, halfLen, halfWid) {
  const fx = Math.cos(vangle), fy = Math.sin(vangle);
  const dx = px - vx, dy = py - vy;
  const fwd = dx * fx + dy * fy, lat = dy * fx - dx * fy;
  const reach = halfLen + 2.5 + Math.max(0, vspeed) * 1.1;
  if (fwd < 0 || fwd > reach || Math.abs(lat) > halfWid + 1.2) return NaN;
  const side = lat >= 0 ? 1 : -1;
  return Math.atan2(fx * side, -fy * side);
}

const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/**
 * @param {object} W walkerstate (makeWalkerState)  @param {number} n aantal
 * @param {number} dt tijdstap (s)
 * @param {import('./grid.js').PointGrid} grid gebouwd over W.x/W.y (voor de buren)  @param {Int32Array} near werkruimte
 * @param {object|null} V voertuigen: { n, x, y, angle, speed, halfLen, halfWid } (Float64Array) of null
 * @param {import('./collide.js').PolyStore|null} store gebouwen of null  @param {Int32Array|null} cand werkruimte voor store.near
 */
export function stepWalkers(W, n, dt, grid, near, V = null, store = null, cand = null) {
  for (let i = 0; i < n; i++) {
    W.arrived[i] = 0; W.hit[i] = 0; W.dodged[i] = 0;
    const st = W.state[i];
    if (st === 255) continue;
    let x = W.x[i], y = W.y[i], a = W.angle[i];
    const r = W.radius[i];
    let vx = 0, vy = 0;
    if (st === 1 || st === 2) {
      const dx = W.tx[i] - x, dy = W.ty[i] - y, d = Math.hypot(dx, dy);
      W.dist[i] = d;
      if (st === 1 && d <= W.arrive[i]) { W.arrived[i] = 1; }
      else {
        const want = Math.atan2(dy, dx);
        let da = wrapPi(want - a);
        const maxTurn = W.turn[i] * dt;
        da = da > maxTurn ? maxTurn : da < -maxTurn ? -maxTurn : da;
        a = wrapPi(a + da);
        const sp = Math.min(W.speed[i], d / Math.max(dt, 1e-6)); // niet voorbij het doel schieten
        vx = Math.cos(a) * sp; vy = Math.sin(a) * sp;
      }
    }
    // afstand houden van buren
    const nn = grid.queryRadius(near, x, y, r + WALK_SEP + 1);
    let sx = 0, sy = 0;
    for (let k = 0; k < nn; k++) {
      const o = near[k];
      if (o === i || W.state[o] === 255) continue;
      const ox = x - W.x[o], oy = y - W.y[o];
      const lim = r + W.radius[o] + WALK_SEP, d2 = ox * ox + oy * oy;
      if (d2 >= lim * lim || d2 < 1e-12) continue;
      const d = Math.sqrt(d2), w = (lim - d) / lim;
      sx += ox / d * w; sy += oy / d * w;
    }
    vx += sx * SEP_PUSH; vy += sy * SEP_PUSH;
    // opzij voor een voertuig (formule van dodgePlayerVehicle)
    if (V) {
      for (let k = 0; k < V.n; k++) {
        const dx = x - V.x[k], dy = y - V.y[k];
        if (dx * dx + dy * dy > 400 || Math.abs(V.speed[k]) < 0.5) continue;
        const ang = dodgeHeading(x, y, V.x[k], V.y[k], V.angle[k], V.speed[k], V.halfLen[k], V.halfWid[k]);
        if (ang !== ang) continue;
        const sp = Math.max(2.2, W.speed[i]);
        vx = Math.cos(ang) * sp; vy = Math.sin(ang) * sp;
        W.dodged[i] = 1; break;
      }
    }
    x += vx * dt; y += vy * dt;
    if (store && store.np) {
      const nc = store.near(cand, x, y, r + 2);
      if (nc) {
        const o = pushOutOfPolys(store, cand, nc, x, y, r);
        if (o.x !== x || o.y !== y) { x = o.x; y = o.y; W.hit[i] = 1; }
      }
    }
    W.x[i] = x; W.y[i] = y; W.angle[i] = a;
  }
}
