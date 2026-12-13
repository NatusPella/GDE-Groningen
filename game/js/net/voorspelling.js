// Samen spelen (#1669): de eigen beweging van een gast voorspellen en een rem bij een trage gast. Pure logica, geen DOM, geen
// imports (scripts/net_voorspelling_test.mjs). De gast tekent zijn eigen poppetje of voertuig direct uit zijn eigen invoer en
// trekt het zacht naar de stand die de host terugstuurt; zo voelt hij zijn eigen beweging ook met 80 ms vertraging.
// Wat hier staat is de kern en nog niet aan het net gekoppeld: de host blijft de baas over de echte stand (geen host-recht, maar
// de simulatie van de wereld), de gast corrigeert alleen zijn eigen tekening.

export const SNAP_M = 3;            // m: een verschil groter dan dit is een teleport of een botsing: direct overnemen
export const DOODZONE_M = 0.04;     // m: kleiner dan dit trekken we niet bij (geen trilling)
export const BIJTREK_PER_S = 9;     // hoe snel het verschil kleiner wordt (1/s)
export const VERSNELLING = 38;      // m/s^2 te voet: zo snel haalt de eigen tekening de gewenste snelheid

// state: { x, y, vx, vy }, stick: { x, y } in wereldrichting (lengte 0..1), vmax: m/s. Geeft een nieuwe state.
export function voorspelStap(state, stick, dt, vmax) {
  const sx = Number.isFinite(stick && stick.x) ? stick.x : 0, sy = Number.isFinite(stick && stick.y) ? stick.y : 0;
  const l = Math.hypot(sx, sy), k = l > 1 ? 1 / l : 1;
  const wx = sx * k * vmax, wy = sy * k * vmax;
  const a = Math.min(1, (VERSNELLING * dt) / Math.max(0.001, vmax));
  const vx = state.vx + (wx - state.vx) * a, vy = state.vy + (wy - state.vy) * a;
  return { x: state.x + vx * dt, y: state.y + vy * dt, vx, vy };
}

// pred: de voorspelde stand, auth: de laatste stand van de host (op dezelfde tijd gerekend). Geeft de gecorrigeerde stand.
export function herstel(pred, auth, dt) {
  const ex = auth.x - pred.x, ey = auth.y - pred.y, e = Math.hypot(ex, ey);
  if (!(e === e)) return pred;
  if (e > SNAP_M) return { x: auth.x, y: auth.y, vx: Number.isFinite(auth.vx) ? auth.vx : 0, vy: Number.isFinite(auth.vy) ? auth.vy : 0 };
  if (e < DOODZONE_M) return pred;
  const f = Math.min(1, BIJTREK_PER_S * dt);
  return { x: pred.x + ex * f, y: pred.y + ey * f, vx: pred.vx, vy: pred.vy };
}

// De rem bij een trage gast (I093): hoe vaak de host momentopnamen stuurt naar een gast, naar zijn omlooptijd (ms). Met
// terugslag: boven de grens gaat het meteen omlaag, pas ruim eronder weer omhoog, zodat de snelheid niet heen en weer springt.
export const HZ_STAPPEN = [20, 15, 10, 6];
const OMHOOG_BIJ_MS = [Infinity, 160, 260, 420];   // vanaf deze omlooptijd hoort een gast bij de stap
const TERUG_MS = [0, 110, 190, 330];                // eronder mag hij een stap terug
export function snapshotStap(rttMs, huidig = 0) {
  const r = Number.isFinite(rttMs) ? rttMs : 0;
  let s = Math.max(0, Math.min(HZ_STAPPEN.length - 1, huidig | 0));
  while (s + 1 < HZ_STAPPEN.length && r >= OMHOOG_BIJ_MS[s + 1]) s++;
  while (s > 0 && r < TERUG_MS[s]) s--;
  return s;
}
export const snapshotHz = (stap) => HZ_STAPPEN[Math.max(0, Math.min(HZ_STAPPEN.length - 1, stap | 0))];
