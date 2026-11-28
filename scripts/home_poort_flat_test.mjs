// De flat en de privégarage (28-11, "de flat gaat door de garage heen, je kunt niet de garage inrijden", #1335): de gevel van de
// flat (de toren van home.js) mag de poort niet insluiten, en elke auto die thuis kan staan moet van de straat recht of schuin de poort
// in kunnen. Gedrag op de echte plattegrond: de torenvoetafdruk, de garagemuren en de poort worden als vlakken tegen elkaar gelegd;
// rechthoeken ter grootte van de voertuigen worden langs de rijlijn geschoven en mogen geen muur en geen gevel raken.
// node scripts/home_poort_flat_test.mjs
import './node3d.mjs';
globalThis.requestAnimationFrame = (f) => setImmediate(f);
const H = await import('../game/js/home.js');
const stub = { buildingsNear: () => [], roadsNear: () => [], treesNear: () => [], dropRoad() {}, groundHeightAt: () => 0, roadGrid: {}, buildingGrid: {} };
try { H.prepareHomeMap(stub); } catch (e) { /* de rest van prepareHomeMap hoeft niet te lukken: de plattegrond staat er al */ }
const home = H.getHome();

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
ok(!!home, 'de plattegrond bestaat');
const g = home.garage, d = g.door, tower = home.tower.pts;
const O = g.pw(0, 0);
const uv = (x, y) => [(x - O[0]) * g.U[0] + (y - O[1]) * g.U[1], (x - O[0]) * g.V[0] + (y - O[1]) * g.V[1]];
const xy = (u, v) => g.pw(u, v);
const [du, dv] = uv(d.cx, d.cy);
const gateW = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);

const segDist = (px, py, [x1, y1, x2, y2]) => {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
};
const inPoly = (x, y, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const towerEdges = tower.map((p, i) => [p[0], p[1], tower[(i + 1) % tower.length][0], tower[(i + 1) % tower.length][1]]);
const towerDist = (x, y) => (inPoly(x, y, tower) ? 0 : Math.min(...towerEdges.map((e) => segDist(x, y, e))));
const WALL_R = 0.18; // de botsmaat van een muurstuk (initHome)

// 1. de gevel van de flat sluit de poort niet in: de gang van de poort (de breedte van de poort, 25 m naar buiten en 6 m naar binnen) is vrij van de toren
let torenInGang = null, minGevel = Infinity;
for (let u = du - gateW / 2; u <= du + gateW / 2 + 1e-6 && torenInGang === null; u += 0.25) for (let v = dv - 6; v <= dv + 25; v += 0.25) {
  const [x, y] = xy(u, v);
  if (towerDist(x, y) === 0) { torenInGang = [+u.toFixed(1), +v.toFixed(1)]; break; }
  minGevel = Math.min(minGevel, towerDist(x, y));
}
ok(torenInGang === null, 'geen stuk van de toren staat in de gang van de poort', torenInGang ? JSON.stringify(torenInGang) : '');
// naast de poort blijft een meter lucht tussen de rand van de poort en de gevel: de gevel loopt langs de poort, niet erdoor
const jambs = [[d.x1, d.y1], [d.x2, d.y2]];
const jambToTower = Math.min(...jambs.map(([x, y]) => towerDist(x, y)));
ok(jambToTower >= 1.0, 'de gevel van de flat staat minstens 1 m van de poortstijlen', jambToTower.toFixed(2));
// geen garagemuur loopt dwars door de gang van de poort (de poort is open tot de binnenmuur)
let muurInGang = null;
for (let u = du - gateW / 2 + 0.7; u <= du + gateW / 2 - 0.7 && muurInGang === null; u += 0.2) for (let v = dv - 14; v <= dv + 25; v += 0.2) {
  const [x, y] = xy(u, v);
  if (g.walls.some((w) => segDist(x, y, w) < WALL_R)) { muurInGang = [+u.toFixed(1), +v.toFixed(1)]; break; }
}
ok(muurInGang === null, 'geen garagemuur in de gang van de poort (tot 14 m naar binnen)', muurInGang ? JSON.stringify(muurInGang) : '');

// 2. maten: de poort is breed en hoog genoeg voor wat thuis staat
const VOERTUIGEN = [
  ['Escapade', 4.0, 1.65], ['hatchback', 3.8, 1.7], ['sedan', 4.3, 1.8], ['stationwagen', 4.5, 1.8], ['bestelbus', 5.0, 2.0], ['lange wagen', 6.0, 2.2],
];
const breedste = Math.max(...VOERTUIGEN.map((v) => v[2]));
ok(gateW >= breedste + 2 * 1.2, 'de poort is minstens 1,2 m breder dan het breedste voertuig per kant', `${gateW.toFixed(2)} m`);
ok(g.height >= 3.0, 'de poort is minstens 3 m hoog (bestelbus 2,3 m, dakdrager erbij)', g.height);

// 3. inrijproef: een rechthoek schuift langs een rijlijn van 12 m buiten de poort tot zijn achterkant door de poort is; hij mag geen muur en geen gevel raken
function raakt(x, y, a, len, wid) {
  const fx = Math.cos(a), fy = Math.sin(a), sx = -fy, sy = fx;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
    const lx = (i / 8 - 0.5) * len, ly = (j / 4 - 0.5) * wid;
    const px = x + fx * lx + sx * ly, py = y + fy * lx + sy * ly;
    if (g.walls.some((w) => segDist(px, py, w) < WALL_R)) return 'muur';
    if (towerDist(px, py) < 0.05) return 'gevel';
  }
  return null;
}
const inward = Math.atan2(-g.V[1], -g.V[0]);
const fails2 = [];
for (const [naam, len, wid] of VOERTUIGEN) {
  for (const alfaGr of [0, 15, -15]) {
    for (const off of (alfaGr === 0 ? [-1.5, -0.75, 0, 0.75, 1.5] : [-0.75, 0, 0.75])) {
      const a = inward + (alfaGr * Math.PI) / 180;
      const dx = Math.cos(a), dy = Math.sin(a);
      // de rijlijn gaat op de poort (v = dv) door het punt du + off
      const [px, py] = xy(du + off, dv);
      let raak = null;
      const inV = Math.abs(Math.cos(a - inward)) || 1;
      for (let s = -12 / inV; s <= (len / 2 + 0.3) / inV && raak === null; s += 0.1) {
        const r = raakt(px + dx * s, py + dy * s, a, len, wid);
        if (r) raak = `${r} bij ${(s * inV).toFixed(1)} m`;
      }
      if (raak) fails2.push(`${naam} ${alfaGr} graden, ${off} m naast het midden: ${raak}`);
    }
  }
}
ok(fails2.length === 0, 'elk voertuig rijdt de poort in: recht tot 1,5 m en schuin (15 graden) tot 0,75 m naast het midden', fails2.slice(0, 3).join('; '));

// 4. te voet over de hele poort, ook langs de gevel van de flat
let voet = null;
for (let off = -gateW / 2 + 0.9; off <= gateW / 2 - 0.9 && voet === null; off += 0.2) for (let v = dv + 8; v >= dv - 8; v -= 0.1) {
  const [x, y] = xy(du + off, v);
  if (g.walls.some((w) => segDist(x, y, w) < WALL_R + 0.35) || towerDist(x, y) < 0.35) { voet = [+off.toFixed(1), +(v - dv).toFixed(1)]; break; }
}
ok(voet === null, 'een wandelaar komt over de hele poort naar binnen', voet ? JSON.stringify(voet) : '');

console.log(`${fails ? 'FAIL' : 'OK'} home_poort_flat_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
