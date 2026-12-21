// Straatdetail (28-11, #1353): de detaillaag voor wijken en dorpen, een tegel tegelijk en deterministisch. Dezelfde tegeldata geeft
// in elke build, bij elke speler en voor host en gast dezelfde items: elk zaad komt uit de plek van het gebouw of de weg (geen
// Math.random, geen speltoestand). Puur: geen scene, geen kaartvragen; de aanroeper geeft de wegen, gebouwen en het water van de
// tegel. streetfurniture3d.js voegt de items bij die van furnitureForTile en tekent ze met één InstancedMesh per soort.
//
//   detailForTile({ x0, y0, size, roads, buildings, water, rails }) -> [{ k, x, y, a, s?, h?, key }]
//
// Soorten (k): hedge (voortuinhaag, s m lang, h hoog; dezelfde soort en botsing als de gemapte heggen), lattenhek, schutting en
// tuinpad (stukken van 2 m, 2 m en 1 m, `a` is de looprichting), fence (hekwerk voor bedrijven), klikogrijs/klikogroen/
// klikoblauw, fietszwart/fietsrood/fietsblauw, plantenbak, kabelkast, afvalzuil, bord30, voorrangsbord (voorkant langs +a),
// bermpaal, rietpol en hooibaal; brievenbus (op een paal aan de rand van de voortuin), carport (naast een woonhuis met ruimte),
// pallets (op het terrein van een bedrijf, binnen het hek) en speeltoestel (bij een flat met ruimte).
// Regels per buurttype (wat een gebouw is, volgt uit zijn voetafdruk en verdiepingen):
//   woonhuis (25-450 m2, tot 3 lagen) met een straat ervoor: een voortuin met haag, lattenhek of open, een tuinpad naar de deur met
//     een opening in de haag, kliko's, een fiets, een plantenbak; staat de gevel aan de stoep, dan hoogstens een kliko en een fiets;
//   flat (450 m2 of 4+ lagen): fietsen tegen de gevel en een afvalzuil bij de straat;
//   bedrijf (450+ m2, tot 2 lagen) met ruimte voor de gevel: hekwerk langs de straat met een brede poort;
//   erf (180-1500 m2, tot 2 lagen, weinig buren): hooibalen naast de schuur;
//   straat: kabelkasten langs woonstraten, zone-30-borden aan de uiteinden, voorrangsborden op zijwegen, bermpalen langs
//     landwegen buiten de bebouwing en rietpollen langs sloten.
// Niets staat op een rijbaan, in een gebouw, in water of op het spoor (clear()), en een kliko of fiets staat nooit op een
// stuk dat al een ander item heeft (taken()).
import { boxOf } from './tileplace.js';
import { PARK, automatenIn } from './parkeerdata.js';
import { pointInPolygon, polygonBounds } from './util.js';
import { mulberry32 } from './rng.js';

export const DETAIL_KINDS = ['hedge', 'tuinhaag', 'lattenhek', 'schutting', 'tuinpad', 'fence', 'klikogrijs', 'klikogroen', 'klikoblauw', 'fietszwart', 'fietsrood', 'fietsblauw', 'plantenbak', 'kabelkast', 'afvalzuil', 'bord30', 'voorrangsbord', 'bermpaal', 'rietpol', 'hooibaal', 'boomspiegel', 'brievenbus', 'carport', 'pallets', 'speeltoestel', 'huisnummer', 'laadpaal', 'parkeerautomaat', 'wegwijzer', 'bouwhek', 'gevelplant', 'deurbankje', 'afvalcontainer'];
export const DETAIL_RULES = {
  houseMin: 25, houseMax: 450, houseLevels: 3, flatMin: 450, yardMin: 180, yardMax: 1500,
  sidewalk: 1.7,            // m tussen het hekje en de rand van de weg
  gardenMax: 6,             // m diepte van een voortuin
  streetReach: 16,          // m van de gevel tot de hartlijn van de straat
  facadePlant: 0.4, doorBench: 0.16, flatContainer: 0.22, worksContainer: 0.5, cabinetEvery: 95, chargerEvery: 120, meterEvery: 90, signEvery: 420, verge: 52, ditchRiet: 11,
};
const KINDS = new Map(DETAIL_KINDS.map((k, i) => [k, i + 1]));
const STREET_TYPES = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'secondary', 'primary']);
const HOME_STREETS = new Set(['residential', 'living_street']);

const seedOf = (a, b, c = 0) => (Math.imul(Math.round(a * 10) | 0, 73856093) ^ Math.imul(Math.round(b * 10) | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0;
const keyOf = (k, x, y) => `${k}@${Math.round(x * 10)},${Math.round(y * 10)}`;

function area(P) {
  let s = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  return Math.abs(s) / 2;
}
// de ondertekende oppervlakte (positief = tegen de klok in)
function polyArea2(P) {
  let s = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  return s / 2;
}
function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
}

// Als generator (#1534): de detaillaag van een tegel kostte 150 tot 400 ms in één beeld. Een yield per DETAIL_SLICE gebouwen of wegen,
// de volgorde en dus de uitvoer blijven gelijk; detailForTile draait hem in één keer uit.
const DETAIL_SLICE = 12;
export function detailForTile(args) {
  const g = detailForTileSteps(args);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}
export function* detailForTileSteps({ x0, y0, size = 1000, roads = [], buildings = [], water = [], rails = [], trees = [], opts = {} }) {
  const items = [];
  const inTile = (x, y) => x >= x0 && x < x0 + size && y >= y0 && y < y0 + size;
  // dubbele plekken weren met een getal per soort en plek (10 cm); alleen wat een botsing krijgt heeft een sleutel (breakables.js)
  const seen = new Set();
  const KEYED = new Set(['tuinhaag', 'fence']);
  const put = (it) => {
    if (!inTile(it.x, it.y)) return false;
    const id = (KINDS.get(it.k) || 0) * 1e13 + (Math.round(it.x * 10) + 1e6) * 4e6 + (Math.round(it.y * 10) + 1e6);
    if (seen.has(id)) return false;
    seen.add(id);
    if (KEYED.has(it.k)) it.key = keyOf(it.k, it.x, it.y);
    items.push(it);
    return true;
  };

  // --- rasters: wegen (alle ways, zonder voetpad) en gebouwen, per cel van 24 m ---------------------------------------------
  const RG = 24, rg = new Map(), bg = new Map();
  const cell = (gx, gy) => gx * 65536 + gy;
  const roadsList = [];
  for (const r of roads) {
    if (!r.pts || r.pts.length < 2 || r.tunnel) continue;
    if (r.cat === 'foot') continue;
    roadsList.push(r);
    const h = (r.width || (r.cat === 'cycle' ? 2 : 5)) / 2 + 2;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const A = r.pts[i], Bp = r.pts[i + 1];
      for (let gx = Math.floor((Math.min(A[0], Bp[0]) - h) / RG); gx <= Math.floor((Math.max(A[0], Bp[0]) + h) / RG); gx++)
        for (let gy = Math.floor((Math.min(A[1], Bp[1]) - h) / RG); gy <= Math.floor((Math.max(A[1], Bp[1]) + h) / RG); gy++) {
          const k = cell(gx, gy);
          (rg.get(k) || rg.set(k, []).get(k)).push(r, i);
        }
    }
  }
  const blds = [];
  for (const b of buildings) {
    if (!b.pts || b.pts.length < 4) continue;
    const q = b.bounds || (b.bounds = polygonBounds(b.pts));
    blds.push(b);
    for (let gx = Math.floor((q[0] - 1) / RG); gx <= Math.floor((q[2] + 1) / RG); gx++)
      for (let gy = Math.floor((q[1] - 1) / RG); gy <= Math.floor((q[3] + 1) / RG); gy++) {
        const k = cell(gx, gy);
        (bg.get(k) || bg.set(k, []).get(k)).push(b);
      }
  }
  // de dichtstbijzijnde weg van een soort bij een punt: { d (tot de hartlijn), road, px, py, ux, uy }
  const nearest = (x, y, reach, accept) => {
    let best = null, bd = reach;
    const gx0 = Math.floor((x - reach) / RG), gx1 = Math.floor((x + reach) / RG), gy0 = Math.floor((y - reach) / RG), gy1 = Math.floor((y + reach) / RG);
    for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
      const c = rg.get(cell(gx, gy));
      if (!c) continue;
      for (let k = 0; k < c.length; k += 2) {
        const r = c[k], i = c[k + 1];
        if (accept && !accept(r)) continue;
        const A = r.pts[i], Bp = r.pts[i + 1];
        const d = segDist(x, y, A[0], A[1], Bp[0], Bp[1]);
        if (d < bd) {
          const dx = Bp[0] - A[0], dy = Bp[1] - A[1], L = Math.hypot(dx, dy) || 1;
          const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (L * L)));
          bd = d; best = { d, road: r, px: A[0] + dx * t, py: A[1] + dy * t, ux: dx / L, uy: dy / L };
        }
      }
    }
    return best;
  };
  const isStreet = (r) => r.cat !== 'cycle' && STREET_TYPES.has(r.type) && !r.tunnel;
  const buildingGap = (x, y, reach = 3) => {
    let best = Infinity;
    // een gebouw staat in elke cel die zijn bounds raken: kijk in alle cellen binnen `reach` van het punt (ook diagonaal en meer dan een cel verder) en ontdubbel
    const gx0 = Math.floor((x - reach) / RG), gx1 = Math.floor((x + reach) / RG), gy0 = Math.floor((y - reach) / RG), gy1 = Math.floor((y + reach) / RG);
    const seenB = new Set();
    for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
      const list = bg.get(cell(gx, gy));
      if (!list) continue;
      for (const b of list) {
        if (seenB.has(b)) continue;
        seenB.add(b);
        const q = b.bounds;
        if (x < q[0] - reach || x > q[2] + reach || y < q[1] - reach || y > q[3] + reach) continue;
        if (pointInPolygon(x, y, b.pts)) return 0;
        for (let i = 0; i < b.pts.length - 1; i++) best = Math.min(best, segDist(x, y, b.pts[i][0], b.pts[i][1], b.pts[i + 1][0], b.pts[i + 1][1]));
      }
    }
    return best;
  };
  const inWater = (x, y) => {
    for (const w of water) {
      if (!w.pts || w.pts.length < 4) continue;
      const q = w.bounds || (w.bounds = polygonBounds(w.pts));
      if (x < q[0] - 0.4 || x > q[2] + 0.4 || y < q[1] - 0.4 || y > q[3] + 0.4) continue;
      if (pointInPolygon(x, y, w.pts)) return true;
    }
    return false;
  };
  const onRail = (x, y) => {
    for (const r of rails) {
      const P = r.pts;
      if (!P || P.length < 2) continue;
      // a segment whose box (2,6 m wider) misses the point cannot be within 2,6 m: the tile's rail list is long and every candidate asks (28-11)
      for (let i = 0; i < P.length - 1; i++) {
        const A = P[i], Bp = P[i + 1];
        if ((x < A[0] - 2.6 && x < Bp[0] - 2.6) || (x > A[0] + 2.6 && x > Bp[0] + 2.6) || (y < A[1] - 2.6 && y < Bp[1] - 2.6) || (y > A[1] + 2.6 && y > Bp[1] + 2.6)) continue;
        if (segDist(x, y, A[0], A[1], Bp[0], Bp[1]) < 2.6) return true;
      }
    }
    return false;
  };
  // vrij: niet op een rijbaan of fietspad (rand + margin), niet in een gebouw (house m), niet in water en niet op het spoor
  const clear = (x, y, { house = 0.45, road = 0.35 } = {}) => {
    if (buildingGap(x, y, house) < house) return false;
    const c = rg.get(cell(Math.floor(x / RG), Math.floor(y / RG)));
    if (c) {
      for (let k = 0; k < c.length; k += 2) {
        const r = c[k], A = r.pts[c[k + 1]], Bp = r.pts[c[k + 1] + 1];
        if (segDist(x, y, A[0], A[1], Bp[0], Bp[1]) < (r.width || (r.cat === 'cycle' ? 2 : 5)) / 2 + road) return false;
      }
    }
    return !inWater(x, y) && !onRail(x, y);
  };
  // iets wat al staat: een kliko, fiets of plantenbak mag er niet bovenop (0,7 m)
  const spots = new Map();
  const sk = (gx, gy) => gx * 65536 + gy;
  const taken = (x, y, r = 0.7) => {
    const g = Math.floor(x / 2), h = Math.floor(y / 2), n = Math.ceil(r / 2);
    for (let a = g - n; a <= g + n; a++) for (let b = h - n; b <= h + n; b++) {
      const l = spots.get(sk(a, b));
      if (l) for (const p of l) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r) return true;
    }
    return false;
  };
  const claim = (x, y) => { const k = sk(Math.floor(x / 2), Math.floor(y / 2)); (spots.get(k) || spots.set(k, []).get(k)).push([x, y]); };
  // de parkeerautomaten van de gemeente Groningen op hun echte plek (parkeerdata.js): de Parkeerpaal, met het scherm naar de weg; vervangt de verzonnen automaten
  if (PARK.automaten.length) {
    for (const a of automatenIn(x0, y0, x0 + size, y0 + size)) {
      const n = nearest(a.x, a.y, 14, isStreet);
      if (put({ k: 'parkeerautomaat', x: a.x, y: a.y, a: n ? Math.atan2(n.py - a.y, n.px - a.x) : 0 })) claim(a.x, a.y);
    }
  }

  // vaste volgorde: het resultaat hangt niet af van de volgorde waarin de kaart de rijen levert (een claim van het ene gebouw telt voor het volgende)
  blds.sort((p, q) => p.bounds[0] - q.bounds[0] || p.bounds[1] - q.bounds[1]);
  roadsList.sort((p, q) => p.pts[0][0] - q.pts[0][0] || p.pts[0][1] - q.pts[0][1]);

  yield;
  // --- gebouwen ------------------------------------------------------------------------------------------------------------
  const R = DETAIL_RULES;
  const lo = (v) => v - 14;
  let slice = 0;
  for (const b of blds) {
    if (++slice % DETAIL_SLICE === 0) yield;
    const q = b.bounds;
    const cx = (q[0] + q[2]) / 2, cy = (q[1] + q[3]) / 2;
    if (cx < lo(x0) || cx >= x0 + size + 14 || cy < lo(y0) || cy >= y0 + size + 14) continue;
    const lv = b.h || 1, ar = area(b.pts);
    if (ar < R.houseMin || b.kind === 'church') continue;
    const box = boxOf(b);
    const rnd = mulberry32(seedOf(box.x, box.y));
    const house = ar <= R.houseMax && lv <= R.houseLevels;
    const flat = ar > R.flatMin && lv > 2.5 && lv <= 12;
    const works = ar > R.flatMin && lv <= 2.5;
    // de gevel naar de straat: van de vier zijden van de oriëntatiebox die met de kortste afstand tot een straat
    const ca = Math.cos(box.a), sa = Math.sin(box.a);
    let front = null;
    for (const [nx, ny, half, tx, ty, halfT] of [[ca, sa, box.w / 2, -sa, ca, box.l / 2], [-ca, -sa, box.w / 2, sa, -ca, box.l / 2], [-sa, ca, box.l / 2, ca, sa, box.w / 2], [sa, -ca, box.l / 2, -ca, -sa, box.w / 2]]) {
      const mx = box.x + nx * (half + 0.2), my = box.y + ny * (half + 0.2);
      const hit = nearest(mx, my, R.streetReach, isStreet);
      if (!hit) continue;
      // de straat moet voor de gevel liggen, niet ernaast
      const vx = hit.px - mx, vy = hit.py - my, vl = Math.hypot(vx, vy) || 1;
      if ((vx * nx + vy * ny) / vl < 0.5) continue;
      const hw = (hit.road.width || 6) / 2;
      const space = hit.d - hw - 0.2;
      if (!front || space < front.space) front = { nx, ny, tx, ty, half, halfT, hit, space, mx, my };
    }
    if (flat) { flatDetail(b, box, front, rnd); continue; }
    if (works) { worksDetail(b, box, front, rnd); continue; }
    if (!house) continue;
    if (!front) { yardDetail(b, box, rnd); continue; }
    houseDetail(b, box, front, rnd);
  }

  function houseDetail(b, box, f, rnd) {
    const { nx, ny, tx, ty, half, halfT, space } = f;
    const faceA = Math.atan2(ny, nx);
    const tAng = Math.atan2(ty, tx);
    const at = (u, d) => [box.x + nx * (half + d) + tx * u, box.y + ny * (half + d) + ty * u];
    const rowOk = (u, d, o) => { const [x, y] = at(u, d); return clear(x, y, o); };
    const doorU = Math.round((rnd() - 0.5) * halfT * 0.9 * 2 * 2) / 2;
    const gd = Math.min(space - R.sidewalk, R.gardenMax);
    const style = rnd();
    // huisnummerbord naast de voordeur, tegen de gevel (een laag paaltje, alleen waar ruimte is)
    if (halfT >= 2 && rnd() < 0.85) {
      const u = doorU + (doorU > 0 ? -0.8 : 0.8), [x, y] = at(u, 0.5);
      if (Math.abs(u) < halfT - 0.2 && rowOk(u, 0.5, { house: 0.2, road: 0.4 }) && !taken(x, y, 0.6)) { put({ k: 'huisnummer', x, y, a: faceA }); claim(x, y); }
    }
    if (gd >= 1.5 && halfT >= 2) {
      // voortuin: de haag of het hekje op gd van de gevel, over de hele breedte met een opening bij het tuinpad
      const u0 = -halfT - 0.1, u1 = halfT + 0.1, gate = 0.65;
      const hedgeH = 0.62 + Math.round(rnd() * 4) * 0.08;
      const kind = style < 0.5 ? 'hedge' : style < 0.82 ? 'lattenhek' : null;
      if (kind) {
        for (const [a0, a1] of [[u0, doorU - gate], [doorU + gate, u1]]) {
          if (a1 - a0 < 0.8) continue;
          // de lijn is vrij als beide uiteinden en het midden vrij zijn; anders geen haag of hek voor dit stuk
          if (!rowOk(a0, gd, { house: 0.5, road: 0.5 }) || !rowOk(a1, gd, { house: 0.5, road: 0.5 }) || !rowOk((a0 + a1) / 2, gd, { house: 0.5, road: 0.5 })) continue;
          const n = Math.max(1, Math.round((a1 - a0) / 2)), len = (a1 - a0) / n;
          for (let i = 0; i < n; i++) { // stukken van 2 m, iets geschaald in de lengte
            const u = a0 + len * (i + 0.5), [x, y] = at(u, gd);
            if (kind === 'hedge') put({ k: 'tuinhaag', x, y, a: tAng, s: len / 2, h: hedgeH });
            else put({ k: 'lattenhek', x, y, a: faceTo(tAng, faceA), s: len / 2 });
          }
        }
      }
      // tuinpad: van de gevel door de opening naar de rand van het trottoir
      const reach = Math.min(gd + 1.2, space - 0.9);
      if (reach >= 1.2 && clear(...at(doorU, reach), { house: 0.1 })) {
        for (let d = 1.1; d - 1 < reach; d += 2) { const [x, y] = at(doorU, d); put({ k: 'tuinpad', x, y, a: faceA }); }
      }
      // plantenbak naast de deur (zomer: altijd bloeiend)
      if (rnd() < 0.3 && gd >= 2) {
        const side = rnd() < 0.5 ? -1 : 1, u = doorU + side * 1.5, [x, y] = at(u, 0.4);
        if (Math.abs(u) < halfT - 0.4 && rowOk(u, 0.4, { house: 0.2 }) && !taken(x, y, 0.9)) { put({ k: 'plantenbak', x, y, a: faceA }); claim(x, y); }
      }
      // brievenbus op een paal aan de rand van de tuin, naast het hek
      if (rnd() < 0.45) {
        const side = rnd() < 0.5 ? -1 : 1, u = doorU + side * 1.2, d = gd - 0.35, [x, y] = at(u, d);
        if (Math.abs(u) < halfT && rowOk(u, d, { house: 0.4, road: 0.4 }) && !taken(x, y, 0.8)) { put({ k: 'brievenbus', x, y, a: faceA }); claim(x, y); }
      }
      // carport naast het huis (alleen met ruimte aan de zijkant: de lange kant loopt langs het huis, tot net voor de gevel uit)
      if (space >= 4 && halfT >= 3 && rnd() < 0.18) {
        const side = rnd() < 0.5 ? -1 : 1, u = side * (halfT + 2.1), d = -1.8, [x, y] = at(u, d);
        const corners = [[-2.6, -1.4], [-2.6, 1.4], [2.6, -1.4], [2.6, 1.4]];
        const ok = clear(x, y, { house: 0.5, road: 0.6 }) && corners.every(([cu, cv]) => clear(x + nx * cu + tx * cv, y + ny * cu + ty * cv, { house: 0.5, road: 0.6 })) && !taken(x, y, 3);
        if (ok) { put({ k: 'carport', x, y, a: faceA }); claim(x, y); }
      }
      // kliko's: één of twee in de tuin, aan de kant van de gevel zonder deur
      const kn = rnd() < 0.78 ? (rnd() < 0.42 ? 2 : 1) : 0;
      for (let i = 0; i < kn; i++) {
        const side = doorU > 0 ? -1 : 1, u = side * (halfT * (0.45 + rnd() * 0.4)) + (i ? side * 0.85 : 0);
        const d = 0.65 + rnd() * Math.max(0, Math.min(gd - 1.3, 1.6));
        const [x, y] = at(u, d);
        if (Math.abs(u) > halfT - 0.3 || !rowOk(u, d, { house: 0.25 }) || taken(x, y)) continue;
        const kk = i === 0 ? (rnd() < 0.7 ? 'klikogrijs' : 'klikogroen') : (rnd() < 0.5 ? 'klikoblauw' : 'klikogroen');
        put({ k: kk, x, y, a: faceA + (rnd() - 0.5) * 0.5 });
        claim(x, y);
      }
      // een fiets bij de deur, parallel aan de gevel
      if (rnd() < 0.38) {
        const side = rnd() < 0.5 ? -1 : 1, u = doorU + side * (1.5 + rnd() * 1.2), d = 0.55 + rnd() * 0.5, [x, y] = at(u, d);
        if (Math.abs(u) < halfT - 0.9 && rowOk(u, d, { house: 0.2 }) && !taken(x, y, 1.2)) {
          put({ k: FIETS[Math.floor(rnd() * 3)], x, y, a: tAng + (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.2 });
          claim(x, y);
        }
      }
    } else if (space >= 2.4) {
      // de gevel staat aan de stoep: een kliko of fiets tegen de gevel
      if (rnd() < 0.3) {
        const u = (rnd() - 0.5) * halfT * 1.4, [x, y] = at(u, 0.5);
        if (rowOk(u, 0.5, { house: 0.2 }) && !taken(x, y)) { put({ k: rnd() < 0.7 ? 'klikogrijs' : 'klikogroen', x, y, a: faceA }); claim(x, y); }
      }
      if (rnd() < 0.25) {
        const u = (rnd() - 0.5) * halfT * 1.4, [x, y] = at(u, 0.55);
        if (rowOk(u, 0.55, { house: 0.2 }) && !taken(x, y, 1.2)) { put({ k: FIETS[Math.floor(rnd() * 3)], x, y, a: tAng + (rnd() < 0.5 ? 0 : Math.PI) }); claim(x, y); }
      }
    }
    // gevelbeplanting en een bankje naast de deur (#1353); eigen rng, zodat de plekken van de oudere props gelijk blijven
    const rx = mulberry32(seedOf(box.x, box.y, 77));
    if (halfT >= 2.5 && space >= 1.6 && rx() < R.facadePlant) {
      const side = rx() < 0.5 ? -1 : 1, u = doorU + side * (2 + rx() * 1.2), [x, y] = at(u, 0.3);
      if (Math.abs(u) < halfT - 0.5 && rowOk(u, 0.3, { house: 0.1, road: 0.4 }) && !taken(x, y, 0.8)) { put({ k: 'gevelplant', x, y, a: faceA }); claim(x, y); }
    }
    if (gd >= 2 && halfT >= 3 && rx() < R.doorBench) {
      const side = rx() < 0.5 ? -1 : 1, u = doorU + side * 2.6, [x, y] = at(u, 0.5);
      if (Math.abs(u) < halfT - 0.7 && rowOk(u, 0.5, { house: 0.2, road: 0.4 }) && !taken(x, y, 1.1)) { put({ k: 'deurbankje', x, y, a: faceA }); claim(x, y); }
    }
  }

  function flatDetail(b, box, f, rnd) {
    if (!f) return;
    const { nx, ny, tx, ty, half, halfT, space } = f;
    const at = (u, d) => [box.x + nx * (half + d) + tx * u, box.y + ny * (half + d) + ty * u];
    // een rij fietsen loodrecht tegen de gevel, elk een eigen kleur en een eigen hoek; nooit dezelfde twee naast elkaar
    if (space >= 3 && rnd() < 0.85) {
      const n = 2 + Math.floor(rnd() * 4), u0 = (rnd() - 0.5) * Math.max(0, halfT * 1.2 - n * 0.35);
      let last = -1;
      for (let i = 0; i < n; i++) {
        const u = u0 + (i - n / 2) * 0.72, [x, y] = at(u, 0.95);
        if (Math.abs(u) > halfT - 0.5 || !clear(x, y, { house: 0.15 }) || taken(x, y, 0.5)) continue;
        let k = Math.floor(rnd() * 3); if (k === last) k = (k + 1) % 3; last = k;
        put({ k: FIETS[k], x, y, a: Math.atan2(-ny, -nx) + (rnd() - 0.5) * 0.35 });
        claim(x, y);
      }
    }
    // afvalzuil bij de straat
    if (space >= 6 && rnd() < 0.55) {
      const u = (rnd() < 0.5 ? -1 : 1) * Math.min(halfT - 1.5, 4 + rnd() * 4), [x, y] = at(u, space - 3.2);
      if (clear(x, y, { house: 1, road: 0.8 }) && !taken(x, y, 2)) { put({ k: 'afvalzuil', x, y, a: Math.atan2(ny, nx) }); claim(x, y); }
    }
    // gevelbeplanting, een bankje bij de ingang en een afvalcontainer (#1353); eigen rng voor gelijke oudere plekken
    const rx = mulberry32(seedOf(box.x, box.y, 78));
    for (let i = 0; i < 2 && space >= 2.4; i++) {
      if (rx() > R.facadePlant) continue;
      const u = (rx() - 0.5) * Math.max(0, halfT * 1.6), [x, y] = at(u, 0.3);
      if (Math.abs(u) < halfT - 0.6 && clear(x, y, { house: 0.1, road: 0.4 }) && !taken(x, y, 1.1)) { put({ k: 'gevelplant', x, y, a: Math.atan2(ny, nx) }); claim(x, y); }
    }
    if (space >= 3 && rx() < R.doorBench) {
      const u = (rx() - 0.5) * Math.max(0, halfT * 1.4), [x, y] = at(u, 0.5);
      if (Math.abs(u) < halfT - 0.8 && clear(x, y, { house: 0.2, road: 0.4 }) && !taken(x, y, 1.4)) { put({ k: 'deurbankje', x, y, a: Math.atan2(ny, nx) }); claim(x, y); }
    }
    if (space >= 7 && rx() < R.flatContainer) {
      const u = (rx() < 0.5 ? -1 : 1) * Math.min(halfT - 2, 6 + rx() * 4), [x, y] = at(u, space - 4.2);
      if (clear(x, y, { house: 1.2, road: 1.2 }) && !taken(x, y, 2.4)) { put({ k: 'afvalcontainer', x, y, a: Math.atan2(ny, nx) }); claim(x, y); }
    }
    // een speeltoestel op het grasveld voor de flat (alleen met ruimte)
    if (space >= 11 && halfT >= 6 && rnd() < 0.3) {
      const u = (rnd() < 0.5 ? -1 : 1) * (2 + rnd() * Math.max(0, halfT - 6)), [x, y] = at(u, 5.2);
      const corners = [[-1.8, -0.9], [-1.8, 0.9], [1.8, -0.9], [1.8, 0.9]];
      if (clear(x, y, { house: 1.5, road: 1.5 }) && corners.every(([cu, cv]) => clear(x + nx * cu + tx * cv, y + ny * cu + ty * cv, { house: 1.2, road: 1.2 })) && !taken(x, y, 3)) { put({ k: 'speeltoestel', x, y, a: Math.atan2(ny, nx) }); claim(x, y); }
    }
  }

  function worksDetail(b, box, f, rnd) {
    if (!f || f.space < 5.5 || f.halfT < 5) return;
    const { nx, ny, tx, ty, half, halfT, space } = f;
    const at = (u, d) => [box.x + nx * (half + d) + tx * u, box.y + ny * (half + d) + ty * u];
    const d = space - 2.4, gate = 3.2, tAng = Math.atan2(ty, tx);
    if (d < 2.5) return;
    // pallets met lading op het terrein, tussen gevel en hek
    const stacks = rnd() < 0.7 ? 1 + Math.floor(rnd() * 3) : 0;
    for (let i = 0; i < stacks; i++) {
      const u = (rnd() < 0.5 ? -1 : 1) * (gate + 1.2 + rnd() * Math.max(0, halfT - gate - 2.4)), dd = 1.4 + rnd() * Math.max(0, d - 3), [x, y] = at(u, dd);
      if (Math.abs(u) > halfT - 0.4 || !clear(x, y, { house: 0.7, road: 0.8 }) || taken(x, y, 1.6)) continue;
      put({ k: 'pallets', x, y, a: tAng + (rnd() - 0.5) * 0.3 });
      claim(x, y);
    }
    // een afvalcontainer binnen het hek (#1353); eigen rng
    const rx = mulberry32(seedOf(box.x, box.y, 79));
    if (rx() < R.worksContainer) {
      const u = (rx() < 0.5 ? -1 : 1) * (gate + 2.4 + rx() * Math.max(0, halfT - gate - 4.8)), dd = 1.8 + rx() * Math.max(0, d - 3.6), [x, y] = at(u, dd);
      if (Math.abs(u) < halfT - 1.2 && clear(x, y, { house: 1.2, road: 1.2 }) && !taken(x, y, 2.6)) { put({ k: 'afvalcontainer', x, y, a: Math.atan2(ny, nx) }); claim(x, y); }
    }
    for (const [a0, a1] of [[-halfT - 0.5, -gate], [gate, halfT + 0.5]]) {
      if (a1 - a0 < 3) continue;
      const n = Math.ceil((a1 - a0) / 4), len = (a1 - a0) / n;
      for (let i = 0; i < n; i++) {
        const u = a0 + len * (i + 0.5), [x, y] = at(u, d);
        if (!clear(x, y, { house: 0.6, road: 0.6 }) || !clear(...at(u - len / 2, d)) || !clear(...at(u + len / 2, d))) continue;
        put({ k: 'fence', x, y, a: tAng, s: len });
      }
    }
  }

  function yardDetail(b, box, rnd) {
    // een erf: een schuur of boerderij met weinig buren; hooibalen aan de zijkant, nooit voor de deur
    if (box.lv > 2.5) return;
    const ar = box.w * box.l;
    if (ar < R.yardMin || ar > R.yardMax) return;
    let near = 0;
    for (const o of blds) { if (o !== b && Math.abs(o.bounds[0] - box.x) < 70 && Math.abs(o.bounds[1] - box.y) < 70) near++; }
    if (near > 6 || rnd() > 0.45) return;
    const ca = Math.cos(box.a), sa = Math.sin(box.a);
    const side = rnd() < 0.5 ? 1 : -1, n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const u = box.w / 2 + 2 + i * 2.9 * (rnd() < 0.5 ? 1 : 0.9), v = (rnd() - 0.5) * box.l * 0.5;
      const x = box.x + ca * u * side - sa * v, y = box.y + sa * u * side + ca * v;
      if (!clear(x, y, { house: 1.1, road: 1.2 }) || taken(x, y, 1.6)) continue;
      put({ k: 'hooibaal', x, y, a: rnd() * Math.PI * 2 });
      claim(x, y);
    }
    // erfsingel (#1353): een hoge windhaag langs drie zijden van het erf, 9 m van de muren; de vierde zijde blijft open als erftoegang; eigen rng
    const rs = mulberry32(seedOf(box.x, box.y, 41)), open = Math.floor(rs() * 4), hw = box.w / 2 + 9, hl = box.l / 2 + 9;
    const lijnen = [[hw, -hl, hw, hl], [-hw, -hl, -hw, hl], [-hw, hl, hw, hl], [-hw, -hl, hw, -hl]]; // [u0, v0, u1, v1] per zijde
    const wereld = (u, v) => [box.x + ca * u - sa * v, box.y + sa * u + ca * v];
    let nHaag = 0;
    for (let z = 0; z < 4 && nHaag < 40; z++) {
      if (z === open) continue;
      const [u0, v0, u1, v1] = lijnen[z], L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 4)), len = L / n, langs = z < 2 ? box.a + Math.PI / 2 : box.a;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, [x, y] = wereld(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t);
        const dx = (u1 - u0) / n / 2, dv = (v1 - v0) / n / 2, e0 = wereld(u0 + (u1 - u0) * t - dx, v0 + (v1 - v0) * t - dv), e1 = wereld(u0 + (u1 - u0) * t + dx, v0 + (v1 - v0) * t + dv);
        if (rs() < 0.12) continue; // een gat in de singel
        if (!clear(x, y, { house: 0.8, road: 1.2 }) || !clear(e0[0], e0[1], { house: 0.8, road: 1.2 }) || !clear(e1[0], e1[1], { house: 0.8, road: 1.2 }) || taken(x, y, 1.2)) continue;
        if (put({ k: 'tuinhaag', x, y, a: langs, s: len / 2, h: 1.5 })) { claim(x, y); nHaag++; }
      }
    }
  }

  // --- bouwterreinen: een rij bouwhekpanelen om de omtrek (#1694) ------------------------------------------------------------
  // een pand met type 'construction' krijgt gaaspanelen van 3,5 m op 1,2 m van de gevel, met een opening voor de poort; eigen rng
  for (const b of blds) {
    if (b.type !== 'construction' && b.kind !== 'construction') continue;
    const P = b.pts, ccw = polyArea2(P) > 0, rb = mulberry32(seedOf(P[0][0], P[0][1], 31));
    const gate = Math.floor(rb() * Math.max(1, P.length - 1));
    let placed = 0;
    for (let i = 0; i < P.length - 1 && placed < 60; i++) {
      const A = P[i], Bp = P[i + 1], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
      if (L < 2) continue;
      const ux = (Bp[0] - A[0]) / L, uy = (Bp[1] - A[1]) / L, nx = ccw ? uy : -uy, ny = ccw ? -ux : ux; // naar buiten
      const n = Math.max(1, Math.round(L / 3.5)), len = L / n;
      for (let k = 0; k < n; k++) {
        if (i === gate && k === Math.floor(n / 2)) continue; // de poort
        const t = (k + 0.5) * len, x = A[0] + ux * t + nx * 1.2, y = A[1] + uy * t + ny * 1.2;
        if (!clear(x, y, { house: 0.5, road: 0.5 }) || taken(x, y, 1.2)) continue;
        if (put({ k: 'bouwhek', x, y, a: Math.atan2(uy, ux), s: len / 2 })) { claim(x, y); placed++; }
      }
    }
  }

  // --- straten: kabelkasten, borden, bermpalen ----------------------------------------------------------------------------
  const ends = new Map(); // eindpunt -> aantal wegen dat er eindigt of langskomt
  for (const r of roadsList) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) { const k = Math.round(p[0]) * 100003 + Math.round(p[1]); ends.set(k, (ends.get(k) || 0) + 1); }
  yield;
  for (const r of roadsList) {
    if (++slice % DETAIL_SLICE === 0) yield;
    if (!isStreet(r)) continue;
    const P = r.pts, hw = (r.width || 6) / 2;
    let total = 0;
    const rnd = mulberry32(seedOf(P[0][0], P[0][1], 7));
    let next = R.cabinetEvery * (0.3 + rnd() * 0.7), nextPost = R.verge * (0.3 + rnd());
    for (let i = 0; i < P.length - 1; i++) {
      const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      if (L < 0.5) continue;
      const ux = (P[i + 1][0] - P[i][0]) / L, uy = (P[i + 1][1] - P[i][1]) / L;
      while (total + L > next) {
        const t = next - total, x = P[i][0] + ux * t, y = P[i][1] + uy * t, side = rnd() < 0.5 ? -1 : 1;
        next += R.cabinetEvery * (0.8 + rnd() * 0.5);
        if (!HOME_STREETS.has(r.type) || r.type === 'living_street' && rnd() < 0.5) continue;
        const off = hw + 1.45, px = x - uy * side * off, py = y + ux * side * off;
        // de kast staat met zijn deuren naar de straat
        if (clear(px, py, { house: 1.0, road: 0.6 }) && buildingGap(px, py, 6) < 6 && !taken(px, py, 2)) { put({ k: 'kabelkast', x: px, y: py, a: Math.atan2(-side * ux, side * uy) }); claim(px, py); }
      }
      while (!HOME_STREETS.has(r.type) && r.type !== 'living_street' && total + L > nextPost) {
        const t = nextPost - total, x = P[i][0] + ux * t, y = P[i][1] + uy * t, side = (Math.round(nextPost / R.verge) & 1) ? -1 : 1;
        nextPost += R.verge;
        // bermpalen alleen buiten de bebouwing (geen gebouw binnen 40 m): langs de landweg
        if (r.type === 'primary' || r.type === 'secondary' || buildingGap(x, y, 40) < 40) continue;
        const off = hw + 1.2, px = x - uy * side * off, py = y + ux * side * off;
        if (clear(px, py, { house: 2, road: 0.8 })) put({ k: 'bermpaal', x: px, y: py, a: Math.atan2(uy, ux) + (side > 0 ? 0 : Math.PI) });
      }
      total += L;
    }
    // laadpalen langs woonstraten en parkeerautomaten langs drukkere straten tussen gebouwen (#1663); eigen rng, zodat de rest niet verschuift
    {
      const rl = mulberry32(seedOf(P[0][0], P[0][1], 11)), thuis = HOME_STREETS.has(r.type);
      const every = thuis ? R.chargerEvery : R.meterEvery;
      let nextL = every * (0.3 + rl() * 0.7), tot = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
        if (L < 0.5) continue;
        const ux = (P[i + 1][0] - P[i][0]) / L, uy = (P[i + 1][1] - P[i][1]) / L;
        while (tot + L > nextL) {
          const t = nextL - tot, x = P[i][0] + ux * t, y = P[i][1] + uy * t, side = rl() < 0.5 ? -1 : 1;
          nextL += every * (0.8 + rl() * 0.5);
          if (r.type === 'living_street' || rl() < 0.4) continue;
          if (!thuis && PARK.automaten.length) continue; // met de data van de gemeente staan de automaten op hun echte plek
          const off = hw + (thuis ? 0.9 : 1.1), px = x - uy * side * off, py = y + ux * side * off;
          if (!thuis && buildingGap(px, py, 10) >= 10) continue; // een automaat alleen waar bebouwing is
          if (clear(px, py, { house: 1.0, road: 0.5 }) && !taken(px, py, 2.5)) { put({ k: thuis ? 'laadpaal' : 'parkeerautomaat', x: px, y: py, a: Math.atan2(-side * ux, side * uy) }); claim(px, py); }
        }
        tot += L;
      }
    }
    // wegwijzer-paddenstoelen langs doorgaande wegen buiten de bebouwing (#1694); eigen rng, zodat de rest niet verschuift
    if (r.type === 'secondary' || r.type === 'tertiary') {
      const rw = mulberry32(seedOf(P[0][0], P[0][1], 12));
      let nextW = R.signEvery * (0.3 + rw() * 0.7), totW = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
        if (L < 0.5) continue;
        const ux = (P[i + 1][0] - P[i][0]) / L, uy = (P[i + 1][1] - P[i][1]) / L;
        while (totW + L > nextW) {
          const t = nextW - totW, x = P[i][0] + ux * t, y = P[i][1] + uy * t, side = rw() < 0.5 ? -1 : 1;
          nextW += R.signEvery * (0.8 + rw() * 0.5);
          if (buildingGap(x, y, 40) < 40) continue;
          const off = hw + 1.6, px = x - uy * side * off, py = y + ux * side * off;
          if (clear(px, py, { house: 2, road: 0.8 }) && !taken(px, py, 2.5)) { put({ k: 'wegwijzer', x: px, y: py, a: Math.atan2(-side * ux, side * uy) }); claim(px, py); }
        }
        totW += L;
      }
    }
    // borden aan de uiteinden van een woonstraat (zone 30) en op zijwegen (voorrang)
    for (const [idx, dir] of [[0, 1], [P.length - 1, -1]]) {
      const p = P[idx], q = P[idx === 0 ? 1 : P.length - 2];
      const key = Math.round(p[0]) * 100003 + Math.round(p[1]);
      if ((ends.get(key) || 0) < 2) continue;
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
      const off = hw + 0.9, x = p[0] + ux * 7 + uy * off, y = p[1] + uy * 7 - ux * off;
      if (!clear(x, y, { house: 0.6, road: 0.5 }) || taken(x, y, 2)) continue;
      // het bord kijkt tegen de verkeersrichting in (de bestuurder die de straat inrijdt ziet de voorkant)
      const faceAng = Math.atan2(-uy, -ux);
      if (HOME_STREETS.has(r.type) && L >= 20) { put({ k: 'bord30', x, y, a: faceAng }); claim(x, y); }
      else if ((r.type === 'tertiary' || r.type === 'unclassified') && L >= 20) { put({ k: 'voorrangsbord', x, y, a: faceAng }); claim(x, y); }
    }
  }

  // --- boomspiegels: een boom naast een woonstraat in de bebouwde kom (een gebouw binnen 30 m) staat in een spiegel ----------------
  const rndT = mulberry32(seedOf(x0, y0, 5));
  for (const t of trees) {
    const tx = Array.isArray(t) ? t[0] : t.x !== undefined ? t.x : t.pts ? t.pts[0][0] : NaN, ty = Array.isArray(t) ? t[1] : t.y !== undefined ? t.y : t.pts ? t.pts[0][1] : NaN;
    if (!Number.isFinite(tx) || !inTile(tx, ty)) continue;
    const hit = nearest(tx, ty, 9, isStreet);
    if (!hit || hit.d < (hit.road.width || 6) / 2 + 0.6 || hit.d > (hit.road.width || 6) / 2 + 5.5) continue;
    if (buildingGap(tx, ty, 30) >= 30) continue;
    if (rndT() < 0.15 || !clear(tx, ty, { house: 0.5, road: 0.3 })) continue;
    put({ k: 'boomspiegel', x: tx, y: ty, a: Math.atan2(hit.uy, hit.ux) });
  }

  // --- rietpollen langs sloten en vijvers -----------------------------------------------------------------------------------
  let riet = 0;
  for (const w of water) {
    if (!w.pts || w.pts.length < 4) continue;
    const q = w.bounds || (w.bounds = polygonBounds(w.pts));
    if (q[2] < x0 - 20 || q[0] > x0 + size + 20 || q[3] < y0 - 20 || q[1] > y0 + size + 20) continue;
    if (area(w.pts) > 6000) continue; // alleen sloten en vijvers; geen meren of kanalen
    const rnd = mulberry32(seedOf(q[0], q[1], 11));
    const P = w.pts;
    let next = rnd() * R.ditchRiet, total = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      if (L < 0.3) continue;
      const ux = (P[i + 1][0] - P[i][0]) / L, uy = (P[i + 1][1] - P[i][1]) / L;
      while (total + L > next) {
        const t = next - total, bx = P[i][0] + ux * t, by = P[i][1] + uy * t;
        next += R.ditchRiet * (0.7 + rnd() * 0.9);
        if (rnd() < 0.45) continue;
        // naar de oever toe: aan de kant buiten het water
        let px = bx - uy * 0.9, py = by + ux * 0.9;
        if (pointInPolygon(px, py, P)) { px = bx + uy * 0.9; py = by - ux * 0.9; }
        if (!inTile(px, py) || riet >= 100) continue;
        if (clear(px, py, { house: 1.4, road: 0.9 }) && !taken(px, py, 2)) { put({ k: 'rietpol', x: px, y: py, a: rnd() * Math.PI * 2 }); claim(px, py); riet++; }
      }
      total += L;
    }
  }
  return items;
}

const FIETS = ['fietszwart', 'fietsrood', 'fietsblauw'];
// de hoek waarmee een hekstuk (voorkant -z lokaal na de draai, zie streetfurniture3d.js) naar de straat kijkt
function faceTo(tAng, faceA) {
  // de lokale -z van een stuk met hoek a wijst naar (sin a, -cos a); gewenst: de straat (faceA)
  const c1 = Math.sin(tAng) * Math.cos(faceA) - Math.cos(tAng) * Math.sin(faceA);
  return c1 > 0 ? tAng : tAng + Math.PI;
}
