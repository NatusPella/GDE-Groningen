// Waar welk verkeersbord staat, uit het wegennet en de kaartdata (docs/VERKEERSBORDEN.md). Puur: geen THREE, geen DOM; elke
// speler rekent met dezelfde kaart dezelfde borden uit (Samen spelen: deterministisch, niets over het net).
//
//   roadSignsForMapSteps(map) -> (generator)  [{ id, x, y, a, clear, road, arm, rule }]  gecachet per kaart (junctionVer)
//   signRecords(list)     -> { buf: ArrayBuffer, count }   compact: 12 bytes per bord (de tegelopslag van signs3d.js)
//   readRecord(view, i)   -> { t, x, y, a, clear }
//   onCarriageway(map, x, y, margin)   staat een punt op een rijbaan (ook van een kruisende weg)?
//   priorityBoardSpots(yv)            de B1-borden van een voorrangskruispunt
//
// id: een code uit catalog.js; a: de wereldhoek van de bordnormaal (de kant met het pictogram, naar het verkeer dat het bord
// leest); clear: hoogte van de onderrand (2,2 m bij een voetpad of in de kom, 1,5 m in de berm). Elk bord staat rechts van het
// verkeer dat het moet lezen (rechtsrijden), 0,6 m van de rand van de rijbaan tot de rand van het bord.
//
// Regels: snelheid (A1) waar de limiet verandert en na een kruispunt als herhaling op een weg met een afwijkende limiet, de 30-zone
// (A1-30-ZB / A2-30-ZE) bij de ingang van een erftoegangsweg; eenrichting (C2 aan het uiteinde, C3 aan het begin); zebra (L2);
// voorrang (B6, B7 waar de kruising een stop heeft, D1 boven B6 bij een rotonde, B1 op de voorrangsweg); autosnelweg en autoweg
// (G1/G3 aan het begin van een toerit, G2/G4 aan het eind van een afrit); doodlopende weg (L8); overweg (J10 met de aftelbakens
// buiten de kom); verkeerslichten (J32 buiten de kom); fietspad (G11 waar een fietspad een autoweg verlaat).
// De snelheid op elk bord komt uit speedlimit.js legalLimitKmh: dezelfde bron als de AI, de boete en het bordje bij de meter.
import { junctionIndexSteps, yieldArmsSteps, allSignals } from '../junctions.js';
import { gridItems } from '../spatialgrid.js';
import { legalLimitKmh } from '../speedlimit.js';
import { SIGN_INDEX, MOUNT, speedSignId } from './catalog.js';

const CAR = new Set(['major', 'normal', 'minor']);
const NO_SIGN_TYPES = new Set(['service', 'track', 'living_street', 'busway', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const SIGN_HALF = 0.3; // een half bord van 60 cm: 0,6 m van de rand van de rijbaan tot de rand van het bord
const LATERAL = MOUNT.lateral + SIGN_HALF;

const roadLength = (r) => {
  if (r._len === undefined) { let L = 0; for (let i = 1; i < r.pts.length; i++) L += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); r._len = L; }
  return r._len;
};
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};

// Een paal staat nooit op de rijbaan van een weg (ook niet van een kruisende) of op een fietspad
export function onCarriageway(map, x, y, margin = 0.3) {
  for (const r of map.roadsNear(x, y, 14)) {
    if (!CAR.has(r.cat) && r.cat !== 'cycle') continue;
    const hw = (r.width || 5) / 2 + margin;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      // #1613: eerst de omhullende rechthoek; hypot alleen voor stukken die dichtbij genoeg kunnen zijn
      if ((a[0] < x - hw && b[0] < x - hw) || (a[0] > x + hw && b[0] > x + hw) || (a[1] < y - hw && b[1] < y - hw) || (a[1] > y + hw && b[1] > y + hw)) continue;
      if (segDist(x, y, a[0], a[1], b[0], b[1]) < hw) return true;
    }
  }
  return false;
}

// de onderrand: 2,2 m waar voetgangers of fietsers onder het bord door lopen (kom, stoep), anders 1,5 m (berm)
const clearOf = (road, x, y) => ((road.cat === 'major' || road.cat === 'normal') && legalLimitKmh(road, x, y, false) <= 50 ? MOUNT.clearFoot : MOUNT.clearVerge);

// Het bord naast een arm van een knoop: travel +1 voor verkeer dat van de knoop af rijdt (langs +u), -1 voor verkeer dat naar de
// knoop rijdt; along m vanaf de knoop. Rechts van het verkeer (y naar het zuiden: rechts van (ux, uy) is (-uy, ux)), kijkend naar het verkeer.
function spotOnArm(node, a, travel, along) {
  const ux = a.ux * travel, uy = a.uy * travel, off = (a.road.width || 6) / 2 + LATERAL;
  return { x: node.x + a.ux * along - uy * off, y: node.y + a.uy * along + ux * off, a: Math.atan2(-uy, -ux) };
}
// waar de kruising ophoudt: de halve breedte van de breedste andere weg plus een marge
function mouth(node, a) {
  let m = 0;
  for (const o of node.arms) if (o.road !== a.road) m = Math.max(m, (o.road.width || 6) / 2);
  return Math.max(8, m + 5);
}
// een punt along m langs de arm (over de punten van de weg, niet in een rechte lijn)
function alongArm(a, s) {
  const P = a.road.pts;
  let i = a.idx, acc = 0;
  while (i + a.d >= 0 && i + a.d < P.length) {
    const p = P[i], q = P[i + a.d], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (acc + L >= s) { const t = (s - acc) / (L || 1); return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, ux: (q[0] - p[0]) / (L || 1), uy: (q[1] - p[1]) / (L || 1) }; }
    acc += L; i += a.d;
  }
  return null;
}
const limitOnArm = (a, s = 25) => { const p = alongArm(a, s); return p ? legalLimitKmh(a.road, p.x, p.y, false) : 0; };

// Waar de B1-borden van een voorrangskruispunt staan: op elke arm van een voorrangsweg die je op kunt rijden, 9 m voor de rijbaan
// van de weg die voorrang verleent, rechts van het aankomende verkeer
export function priorityBoardSpots(yv) {
  const out = [];
  const half = (yv.road.width || 6) / 2;
  for (const o of yv.node.arms) {
    if (!o.enter || o.road === yv.road || o.rank < 2 || o.rank <= yv.rank || o.road.roundabout) continue;
    const off = (o.road.width || 6) / 2 + LATERAL;
    out.push({ x: yv.node.x + o.ux * (half + 9) + o.uy * off, y: yv.node.y + o.uy * (half + 9) - o.ux * off, angle: Math.atan2(o.uy, o.ux), road: o.road, arm: o });
  }
  return out;
}

const store = new WeakMap();
// The whole map's signs, as a generator (perf 20-12: one run cost 400 to 800 ms in a frame, every time a streamed tile changed the
// junctions): a yield when SLICE_MS went by, so signs3d.js spreads the run over frames. tests and audits drain it in one go;
// the output is the same.
const SLICE_MS = 2;
export function* roadSignsForMapSteps(map) {
  const hit = store.get(map);
  const ver = (map.junctionVer || 0) + ':' + (map.signalVer || 0);
  if (hit && hit.ver === ver) return hit.list;
  let sT = performance.now();
  const due = () => performance.now() - sT > SLICE_MS;
  const list = [];
  const taken = new Map(); // raster van 1 m: twee borden op dezelfde plek
  const cellKey = (x, y) => Math.floor(x) * 1000003 + Math.floor(y);
  const near = (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of taken.get(cellKey(x + i, y + j)) || []) if (Math.hypot(t[0] - x, t[1] - y) < 0.6) return true; return false; };
  const push = (id, sp, road, arm, rule) => {
    if (!SIGN_INDEX.has(id)) return;
    // twee borden op dezelfde plek: het tweede schuift 1,2 m op (in de rijrichting terug)
    if (near(sp.x, sp.y)) sp = { ...sp, x: sp.x + Math.cos(sp.a) * 1.2, y: sp.y + Math.sin(sp.a) * 1.2 };
    if (onCarriageway(map, sp.x, sp.y)) return;
    const k = cellKey(sp.x, sp.y);
    (taken.get(k) || taken.set(k, []).get(k)).push([sp.x, sp.y]);
    list.push({ id, x: sp.x, y: sp.y, a: sp.a, clear: clearOf(road, sp.x, sp.y), road, arm, rule });
  };
  yield;
  const nodes = yield* junctionIndexSteps(map);
  yield;
  for (const node of nodes.values()) {
    if (due()) { yield; sT = performance.now(); }
    for (const a of node.arms) {
      const r = a.road;
      if (!CAR.has(r.cat) || NO_SIGN_TYPES.has(r.type) || r.roundabout || roadLength(r) < 40) continue;
      const leaves = !r.oneway || a.d > 0;
      const m = mouth(node, a);
      // 1. snelheid: waar de limiet over de doorgaande route verandert, bij de ingang van een 30-weg vanaf een grotere weg (zonebord),
      //    en als herhaling na een kruispunt op een weg met een limiet die afwijkt van de standaard van de kom (50) of daarbuiten (80)
      if (leaves) {
        const Lm = limitOnArm(a);
        const cont = node.arms.find((c) => c !== a && c.enter && (c.ux * a.ux + c.uy * a.uy) < -0.85 && CAR.has(c.road.cat));
        let ref = 0;
        if (cont) ref = limitOnArm(cont);
        else if (Lm <= 30 && a.rank <= 2) ref = Math.max(0, ...node.arms.filter((o) => o.road !== r && o.enter && o.rank >= 3).map((o) => limitOnArm(o)));
        if (Lm && ref && ref !== Lm) {
          const zone = Lm === 30 && a.rank <= 2 && !cont;
          push(zone ? 'A1-30-ZB' : speedSignId(Lm), spotOnArm(node, a, 1, m + 3), r, a, zone ? 'zone' : 'wissel');
        } else if (Lm && Lm === ref && a.rank >= 4 && node.arms.length >= 3 && Lm !== 50 && Lm !== 80 && roadLength(r) > 300) {
          push(speedSignId(Lm), spotOnArm(node, a, 1, m + 25), r, a, 'herhaling');
        }
      }
      // het einde van een 30-zone: de 30-weg uit, naar een grotere weg (het bord staat voor het verkeer dat de zone verlaat)
      if (a.enter && a.rank <= 2) {
        const Lm = limitOnArm(a);
        const big = node.arms.some((o) => o.road !== r && o.rank >= 3 && limitOnArm(o) > 30);
        const noCont = !node.arms.some((c) => c !== a && (c.ux * a.ux + c.uy * a.uy) < -0.85 && c.rank <= 2);
        if (Lm === 30 && big && noCont) push('A2-30-ZE', spotOnArm(node, a, -1, m + 2), r, a, 'zone');
      }
      // 2. eenrichting: inrijden verboden (C2) aan het uiteinde waar het verkeer de weg uit rijdt, de eenrichtingsweg (C3) aan het begin
      if (r.oneway && roadLength(r) >= 25 && !r.bridge) {
        const atEnd = a.idx === r.pts.length - 1 && a.d < 0;
        const atStart = a.idx === 0 && a.d > 0;
        if (atEnd) push('C2', spotOnArm(node, a, 1, m - 1.5), r, a, 'eenrichting');
        if (atStart && r.cat !== 'major') push('C3', spotOnArm(node, a, 1, m + 4), r, a, 'eenrichting');
      }
      // 3. doodlopende weg (L8): een woonstraat van een kruispunt naar een eind zonder aansluiting
      if (leaves && (r.type === 'residential' || r.type === 'unclassified') && roadLength(r) > 60) {
        const far = a.d > 0 ? r.pts[r.pts.length - 1] : r.pts[0];
        const farKey = Math.round(far[0] * 10) + ',' + Math.round(far[1] * 10);
        const farIdx = a.d > 0 ? r.pts.length - 1 : 0;
        if ((a.d > 0 ? a.idx === 0 : a.idx === r.pts.length - 1) && !nodes.has(farKey) && !map.roadsNear(far[0], far[1], 3).some((o) => o !== r && CAR.has(o.cat) && (o.pts.some((p) => Math.hypot(p[0] - far[0], p[1] - far[1]) < 1))) && farIdx >= 0) push('L8', spotOnArm(node, a, 1, m + 2), r, a, 'doodlopend');
      }
    }
  }
  // 4. voorrang: B6 (of B7 waar de kruising een stop heeft), D1 erboven bij een rotonde, B1 op de voorrangsweg (eenmaal per knoop)
  const b1Done = new Set();
  yield;
  const yArms = yield* yieldArmsSteps(map);
  yield;
  sT = performance.now();
  for (const yv of yArms) {
    if (due()) { yield; sT = performance.now(); }
    const half = (yv.road.width || 6) / 2;
    const along = yv.J + 1.4, off = half + LATERAL;
    // rechts van het verkeer dat naar de knoop rijdt: dat rijdt tegen de arm in, rechts ervan is (uy, -ux)
    const sp = { x: yv.node.x + yv.ux * along + yv.uy * off, y: yv.node.y + yv.uy * along - yv.ux * off, a: Math.atan2(yv.uy, yv.ux) };
    const before = list.length;
    push(yv.stop ? 'B7' : 'B6', sp, yv.road, yv, 'voorrang');
    // D1 boven het B6-bord op dezelfde paal (0,9 m hoger: de driehoek plus een kier)
    if (yv.roundabout && list.length > before) { const b = list[list.length - 1]; list.push({ ...b, id: 'D1', clear: b.clear + 0.95, rule: 'rotonde', stacked: true }); }
    if (yv.roundabout || b1Done.has(yv.node)) continue;
    b1Done.add(yv.node);
    for (const b of priorityBoardSpots(yv)) push('B1', { x: b.x, y: b.y, a: b.angle }, b.road, b.arm, 'voorrang');
  }
  // 5. zebra (L2): waar een voetpad een gebiedsontsluitingsweg midden in de weg kruist (dezelfde regel als de zebrastrepen)
  // #1613: alleen een punt midden in een gewone of grote weg kan een zebrabord geven, dus alleen die sleutels verzamelen; de rest van de
  // wegpunten (het grootste deel van de kaart) kreeg eerder een tekstsleutel en een lijst voor niets (ca. 40% van de hele bordenplaatsing).
  // De volgorde in byNode blijft de eerste keer in het raster, dus de uitkomst is dezelfde.
  const byNode = new Map();
  const nk = (p) => Math.round(p[0] * 10) * 16777216 + Math.round(p[1] * 10);
  const kan = new Set();
  let gi = 0;
  for (const r of gridItems(map.roadGrid)) {
    if (++gi % 200 === 0 && due()) { yield; sT = performance.now(); }
    if ((r.cat !== 'normal' && r.cat !== 'major') || NO_SIGN_TYPES.has(r.type)) continue;
    for (let i = 1; i < r.pts.length - 1; i++) kan.add(nk(r.pts[i]));
  }
  gi = 0;
  for (const r of gridItems(map.roadGrid)) {
    if (++gi % 200 === 0 && due()) { yield; sT = performance.now(); }
    if (r.pts.length < 2 || (r.cat !== 'foot' && r.cat !== 'normal' && r.cat !== 'major' && r.cat !== 'cycle')) continue;
    for (let i = 0; i < r.pts.length; i++) {
      const k = nk(r.pts[i]);
      if (!kan.has(k)) continue;
      let l = byNode.get(k);
      if (!l) byNode.set(k, l = []);
      l.push(r, i);
    }
  }
  for (const lst of byNode.values()) {
    if (due()) { yield; sT = performance.now(); }
    if (lst.length < 4) continue;
    for (let k = 0; k < lst.length; k += 2) {
      const r = lst[k], i = lst[k + 1];
      if ((r.cat !== 'normal' && r.cat !== 'major') || NO_SIGN_TYPES.has(r.type) || i <= 0 || i >= r.pts.length - 1) continue;
      if (!lst.some((o, m) => m % 2 === 0 && o !== r && o.cat === 'foot' && lst[m + 1] > 0 && lst[m + 1] < o.pts.length - 1)) continue;
      const p = r.pts[i], pa = r.pts[i - 1], pb = r.pts[i + 1];
      let fx = pb[0] - pa[0], fy = pb[1] - pa[1];
      const fl = Math.hypot(fx, fy) || 1;
      fx /= fl; fy /= fl;
      const half = (r.width || 6) / 2;
      for (const travel of r.oneway ? [1] : [1, -1]) {
        const ux = fx * travel, uy = fy * travel;
        push('L2', { x: p[0] - ux * 3 - uy * (half + LATERAL), y: p[1] - uy * 3 + ux * (half + LATERAL), a: Math.atan2(-uy, -ux) }, r, { ux: fx, uy: fy, node: p }, 'zebra');
      }
    }
  }
  // 6. autosnelweg en autoweg: G1/G3 aan het begin van een toerit (waar hij van een gewone weg komt), G2/G4 aan het eind van een afrit
  yield;
  for (const node of nodes.values()) {
    if (due()) { yield; sT = performance.now(); }
    const links = node.arms.filter((a) => a.road.type === 'motorway_link' || a.road.type === 'trunk_link');
    const plain = node.arms.some((a) => CAR.has(a.road.cat) && !/motorway|trunk/.test(a.road.type));
    if (!links.length || !plain) continue;
    for (const a of links) {
      const mw = a.road.type === 'motorway_link';
      if (a.road.oneway && a.d > 0 && a.idx === 0) push(mw ? 'G1' : 'G3', spotOnArm(node, a, 1, 12), a.road, a, 'autoweg');
      if (a.road.oneway && a.d < 0 && a.idx === a.road.pts.length - 1) push(mw ? 'G2' : 'G4', spotOnArm(node, a, -1, 14), a.road, a, 'autoweg');
    }
  }
  // 7. overweg: J10 (met slagbomen) 240 m ervoor, buiten de kom met de aftelbakens 3, 2, 1 op 240, 160 en 80 m
  for (const c of map.levelCrossings || []) {
    for (const rr of c.roads || []) {
      const ux = Math.cos(rr.angle), uy = Math.sin(rr.angle), mid = (rr.t0 + rr.t1) / 2;
      const cx = rr.x + ux * mid, cy = rr.y + uy * mid, half = (rr.t1 - rr.t0) / 2;
      const road = map.roadsNear(cx, cy, 6).find((o) => CAR.has(o.cat)) || { cat: 'minor', width: 6 };
      for (const travel of rr.oneway ? [1] : [1, -1]) {
        // verkeer rijdt in richting travel*(ux, uy) naar de overweg toe
        const tx = ux * travel, ty = uy * travel, off = (road.width || 6) / 2 + LATERAL;
        const at = (d) => ({ x: cx - tx * (half + d) - ty * off, y: cy - ty * (half + d) + tx * off, a: Math.atan2(-ty, -tx) });
        const kom = legalLimitKmh(road, cx, cy, false) <= 50;
        if (kom) { push('J10', at(60), road, null, 'overweg'); continue; }
        push('J10', at(242), road, null, 'overweg');
        for (const [d, n] of [[240, 3], [160, 2], [80, 1]]) push('SPOOR-baken-' + n, at(d), road, null, 'overweg');
      }
    }
  }
  // 8. verkeerslichten: J32 150 m voor een kruispunt met lichten buiten de kom (limiet 70 of meer)
  for (const sig of allSignals(map) || []) {
    const node = nodes.get(Math.round(sig.x * 10) + ',' + Math.round(sig.y * 10)) || null;
    if (!node || !node.arms) continue;
    for (const a of node.arms) {
      if (!a.enter || !CAR.has(a.road.cat) || NO_SIGN_TYPES.has(a.road.type)) continue;
      if (limitOnArm(a, 150) < 70) continue;
      const p = alongArm(a, 150);
      if (!p) continue;
      const off = (a.road.width || 6) / 2 + LATERAL;
      // verkeer rijdt naar de knoop: richting -(p.ux, p.uy); rechts daarvan is (p.uy, -p.ux)
      push('J32', { x: p.x + p.uy * off, y: p.y - p.ux * off, a: Math.atan2(p.uy, p.ux) }, a.road, a, 'lichten');
    }
  }
  // 9. fietspad: G11 (verplicht fietspad) 3 m na het begin van een vrijliggend fietspad dat bij een weg met een limiet van 60 of meer begint
  //    (een fietspad in de kom langs een 50-weg krijgt geen bord: daar is het fietspad de norm); alleen paden van 80 m of langer
  yield;
  let ci = 0;
  for (const r of gridItems(map.roadGrid)) {
    if (++ci % 200 === 0 && due()) { yield; sT = performance.now(); }
    if (r.cat !== 'cycle' || r.type !== 'cycleway' || r.pts.length < 2 || roadLength(r) < 80 || r.bridge || r.tunnel) continue;
    for (const atStart of [true, false]) {
      const e = atStart ? r.pts[0] : r.pts[r.pts.length - 1], n = atStart ? r.pts[1] : r.pts[r.pts.length - 2];
      const host = map.roadsNear(e[0], e[1], 5).find((o) => CAR.has(o.cat) && !NO_SIGN_TYPES.has(o.type) && !/motorway|trunk/.test(o.type) && legalLimitKmh(o, e[0], e[1], false) >= 60);
      if (!host) continue;
      const dl = Math.hypot(n[0] - e[0], n[1] - e[1]);
      if (dl < 3) continue;
      const ux = (n[0] - e[0]) / dl, uy = (n[1] - e[1]) / dl; // de rijrichting van de fietser het pad in
      const off = (r.width || 2) / 2 + LATERAL;
      const before = list.length;
      push('G11', { x: e[0] + ux * 3 - uy * off, y: e[1] + uy * 3 + ux * off, a: Math.atan2(-uy, -ux) }, r, { ux, uy, node: e }, 'fietspad');
      if (list.length > before) list[list.length - 1].clear = 2.2; // fietsers rijden onder het bord door
    }
  }
  store.set(map, { ver, list });
  return list;
}

// ---- de compacte opslag: 12 bytes per bord ----
// x, y in cm (Int32), type (Uint16, de index in catalog.js SIGNS), hoek in 256 stappen (Uint8), onderrand in dm (Uint8)
export const RECORD_BYTES = 12;
export function signRecords(list) {
  const buf = new ArrayBuffer(list.length * RECORD_BYTES), dv = new DataView(buf);
  let n = 0;
  for (const s of list) {
    const t = SIGN_INDEX.get(s.id);
    if (t === undefined) continue;
    const o = n++ * RECORD_BYTES;
    dv.setInt32(o, Math.round(s.x * 100), true);
    dv.setInt32(o + 4, Math.round(s.y * 100), true);
    dv.setUint16(o + 8, t, true);
    dv.setUint8(o + 10, Math.round(((s.a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI) * 256) & 255);
    dv.setUint8(o + 11, Math.max(0, Math.min(255, Math.round((s.clear || 0) * 10))));
  }
  return { buf, count: n };
}
export function readRecord(dv, i) {
  const o = i * RECORD_BYTES;
  return { x: dv.getInt32(o, true) / 100, y: dv.getInt32(o + 4, true) / 100, t: dv.getUint16(o + 8, true), a: dv.getUint8(o + 10) / 256 * 2 * Math.PI, clear: dv.getUint8(o + 11) / 10 };
}
