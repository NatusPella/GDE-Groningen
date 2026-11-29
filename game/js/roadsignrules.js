// Waar welk verkeersbord staat, afgeleid uit de kaartdata (type, eenrichting, kruisingen, voetpaden):
// zuivere functies zonder scene, voor streetclutter.js (de borden) en voor de test op de echte kaart.
//
//   speedLimitKmh(map, road, x, y)  30 / 50 / 60 / 80 / 100, of 0 (geen bord: erf, parkeerweg, oprit)
//   roadSignSpots(map)              [{ kind, x, y, angle, road, arm }], gecachet per kaart
//
// kind: speed30 .. speed100 (A1, rode ring, witte schijf), noentry (C2, rood met witte balk), oneway (G7, blauw met witte pijl),
// zebra (L2, blauw vierkant met driehoek en voetganger). Het stopbord (B7) hangt aan junctions.yieldArms (veld `stop`): daar
// verving het de B6 en de haaientanden. Elk bord staat rechts van het verkeer dat het bord moet lezen, naast de rijbaan, en het
// kijkt naar dat verkeer. `angle` is de wereldhoek van de normaal van het bord (de kant waar de letters zitten).
import { junctionIndex } from './junctions.js';
import { gridItems } from './spatialgrid.js';

export const SIGN_KINDS = ['speed30', 'speed50', 'speed60', 'speed80', 'speed100', 'noentry', 'oneway', 'zebra'];
const CAR = new Set(['major', 'normal', 'minor']);
const NO_SIGN_TYPES = new Set(['service', 'track', 'living_street', 'busway', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);

// m van de rand van de kruising waar het bord staat en zijdelingse ruimte vanaf de rand van de rijbaan
const KERB = 0.9;

function builtUp(map, x, y) {
  const near = map.buildingsNear ? map.buildingsNear(x, y, 45) : [];
  return near.length >= 3;
}

// De snelheid die bij de wegsoort hoort (Nederlandse praktijk): erftoegang 30, binnen de bebouwde kom 50 op de
// gebiedsontsluitingswegen, buiten 60 (tertiair) of 80, de stroomweg 100. De bebouwde kom volgt uit de kaart: gebouwen langs de weg.
export function speedLimitKmh(map, road, x, y) {
  if (!road || !CAR.has(road.cat) || NO_SIGN_TYPES.has(road.type)) return 0;
  switch (road.type) {
    case 'residential': return 30;
    case 'unclassified': return builtUp(map, x, y) ? 30 : 60;
    case 'tertiary': return builtUp(map, x, y) ? 50 : 60;
    case 'secondary': case 'primary': return builtUp(map, x, y) ? 50 : 80;
    case 'trunk': case 'motorway': return builtUp(map, x, y) ? 50 : 100;
    default: return 0;
  }
}

function roadLength(r) {
  if (r._len === undefined) {
    let L = 0;
    for (let i = 1; i < r.pts.length; i++) L += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
    r._len = L;
  }
  return r._len;
}

const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};

// Een paal staat nooit op de rijbaan van een weg (ook niet van een kruisende)
export function onCarriageway(map, x, y, margin = 0.3) {
  for (const r of map.roadsNear(x, y, 14)) {
    if (!CAR.has(r.cat) && r.cat !== 'cycle') continue;
    const hw = (r.width || 5) / 2 + margin;
    for (let i = 0; i < r.pts.length - 1; i++) {
      if (segDist(x, y, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]) < hw) return true;
    }
  }
  return false;
}

// De stand van een bord naast een arm van een knoop: `travel` +1 voor verkeer dat van de knoop af rijdt (langs +u), -1 voor
// verkeer dat naar de knoop rijdt; `along` m vanaf de knoop. Rechts van het verkeer, kijkend naar het verkeer.
function spotOnArm(node, a, travel, along) {
  const ux = a.ux * travel, uy = a.uy * travel;
  const half = (a.road.width || 6) / 2;
  const off = half + KERB;
  // rechts van rijrichting (ux, uy) in de wereld (y naar het zuiden): (-uy, ux)
  return {
    x: node.x + a.ux * along + -uy * off,
    y: node.y + a.uy * along + ux * off,
    angle: Math.atan2(-uy, -ux),
  };
}

function mouth(node, a) {
  let m = 0;
  for (const o of node.arms) if (o.road !== a.road) m = Math.max(m, (o.road.width || 6) / 2);
  return Math.max(8, m + 5);
}

const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
export const nodeHash = hash;

const store = new WeakMap();

export function roadSignSpots(map) {
  const hit = store.get(map);
  if (hit && hit.ver === (map.junctionVer || 0)) return hit.spots;
  const spots = [];
  const push = (kind, sp, road, arm) => {
    if (onCarriageway(map, sp.x, sp.y)) return;
    spots.push({ kind, x: sp.x, y: sp.y, angle: sp.angle, road, arm });
  };
  const nodes = junctionIndex(map);
  for (const node of nodes.values()) {
    for (const a of node.arms) {
      const r = a.road;
      if (!CAR.has(r.cat) || NO_SIGN_TYPES.has(r.type) || r.roundabout || roadLength(r) < 40) continue;
      const leaves = !r.oneway || a.d > 0;
      const alongR = mouth(node, a);
      // 1. snelheid: waar de limiet over de doorgaande route verandert, of bij de ingang van een 30-gebied vanaf een grotere weg
      if (leaves) {
        const Lm = speedLimitKmh(map, r, node.x + a.ux * 25, node.y + a.uy * 25);
        if (Lm) {
          const cont = node.arms.find((c) => c !== a && c.enter && (c.ux * a.ux + c.uy * a.uy) < -0.85 && CAR.has(c.road.cat));
          let ref = 0;
          if (cont) ref = speedLimitKmh(map, cont.road, node.x + cont.ux * 25, node.y + cont.uy * 25);
          else if (Lm <= 30 && a.rank <= 2) ref = Math.max(0, ...node.arms.filter((o) => o.road !== r && o.enter && o.rank >= 3).map((o) => speedLimitKmh(map, o.road, node.x + o.ux * 25, node.y + o.uy * 25)));
          if (ref && ref !== Lm) push('speed' + Lm, spotOnArm(node, a, 1, alongR + 3), r, a);
        }
      }
      // 2. eenrichting: verboden in te rijden aan het uiteinde waar het verkeer de weg uit rijdt; het eenrichtingsbord aan het begin
      if (r.oneway && r.type !== 'service' && roadLength(r) >= 25 && !a.road.bridge) {
        const atEnd = a.idx === r.pts.length - 1 && a.d < 0;
        const atStart = a.idx === 0 && a.d > 0;
        if (atEnd) push('noentry', spotOnArm(node, a, 1, alongR - 1.5), r, a);
        if (atStart && r.cat !== 'major') push('oneway', spotOnArm(node, a, 1, alongR + 4), r, a);
      }
    }
  }
  // 3. zebra: waar een voetpad een gebiedsontsluitingsweg midden in de weg kruist (dezelfde regel als de zebrastrepen in roadsurface.js)
  const byNode = new Map();
  const nk = (p) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);
  for (const r of gridItems(map.roadGrid)) {
    if (r.pts.length < 2) continue;
    if (r.cat !== 'foot' && r.cat !== 'normal' && r.cat !== 'major') continue;
    r.pts.forEach((p, i) => {
      const k = nk(p);
      let l = byNode.get(k);
      if (!l) byNode.set(k, l = []);
      l.push(r, i);
    });
  }
  for (const list of byNode.values()) {
    if (list.length < 4) continue;
    for (let k = 0; k < list.length; k += 2) {
      const r = list[k], i = list[k + 1];
      if ((r.cat !== 'normal' && r.cat !== 'major') || NO_SIGN_TYPES.has(r.type) || i <= 0 || i >= r.pts.length - 1) continue;
      let footCross = false;
      for (let m = 0; m < list.length; m += 2) {
        const o = list[m];
        if (o !== r && o.cat === 'foot' && list[m + 1] > 0 && list[m + 1] < o.pts.length - 1) footCross = true;
      }
      if (!footCross) continue;
      const p = r.pts[i], pa = r.pts[i - 1], pb = r.pts[i + 1];
      let fx = pb[0] - pa[0], fy = pb[1] - pa[1];
      const fl = Math.hypot(fx, fy) || 1;
      fx /= fl; fy /= fl;
      const half = (r.width || 6) / 2;
      // aan elke kant van het zebrapad een bord, rechts van het verkeer dat erop aanrijdt (2 m voor het pad, buiten de stoeprand)
      for (const travel of r.oneway ? [1] : [1, -1]) {
        const ux = fx * travel, uy = fy * travel;
        push('zebra', { x: p[0] - ux * 3 + -uy * (half + KERB), y: p[1] - uy * 3 + ux * (half + KERB), angle: Math.atan2(-uy, -ux) }, r, { ux: fx, uy: fy, node: p });
      }
    }
  }
  store.set(map, { ver: map.junctionVer || 0, spots });
  return spots;
}
