// #953: de M30-plekken van Vesting Bourtange op de geladen tegels. De plekken zijn destijds met
// de hand tegen het OSM-uittreksel gecontroleerd, niet op de tegels; deze test doet dat wel:
//  - elk punt is droog (geen waterpolygoon, een brug telt als droog), geen gebouw, open grond;
//  - het is te voet bereikbaar vanaf de Marktplein (vloedvulling over droge grond);
//  - de drie bolwerken liggen ver genoeg van de gracht dat de cirkel van de missiestap (12 m)
//    niet in het water valt -- daar viel de speler bij de marker in de gracht (#953).
//   node scripts/bourtange_test.mjs   (zonder game/world: SKIP)
import fs from 'node:fs';
import './node3d.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP bourtange_test: geen game/world met de provincie'); process.exit(0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { isInWater, pointInPolygon } = await import('../game/js/util.js');
const { BOURTANGE } = await import('../game/js/missions_akte6.js');
const { PLACES: AKTE4 } = await import('../game/js/missions_akte4.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { patchRows } = await import('../game/js/vaarnet.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const keys = new Set();
for (let dx = -320; dx <= 320; dx += 100) for (let dy = -320; dy <= 320; dy += 100) {
  const [i, j] = G.tileIndexOf(BOURTANGE.plein[0] + dx, BOURTANGE.plein[1] + dy);
  const k = G.tileKey(i, j);
  if (T.index.tiles[k]) keys.add(k);
}
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);
// de vaarnet-waterstukken (vaarload.js zet ze bij het laden van de wereld in het water): de test telt ze mee, want de speler
// ziet ze ook; zonder ze zei de test 'droog' waar het spel de bolwerken onder water zette (#953)
map.addWaterPatches(patchRows(JSON.parse(fs.readFileSync(new URL('../game/vaarnet_fixes.json', import.meta.url), 'utf8'))).filter((r) => !r.strip));

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

const segDist = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0;
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
};
const inBuilding = (x, y) => map.buildingsNear(x, y, 0.4).some((b) => {
  const [minx, miny, maxx, maxy] = b.bounds;
  return x >= minx && x <= maxx && y >= miny && y <= maxy && pointInPolygon(x, y, b.pts);
});
// afstand tot de dichtstbijzijnde waterrand (0 = erin)
const waterDist = (x, y) => {
  if (isInWater(map, x, y)) return 0;
  let best = Infinity;
  for (const w of map.waterNear(x, y, 80)) {
    for (let i = 0, j = w.pts.length - 1; i < w.pts.length; j = i++) {
      const [ax, ay] = w.pts[i], [bx, by] = w.pts[j];
      if (Math.max(ax, bx) < x - best || Math.min(ax, bx) > x + best || Math.max(ay, by) < y - best || Math.min(ay, by) > y + best) continue;
      best = Math.min(best, segDist(x, y, w.pts[j], w.pts[i]));
    }
  }
  return best;
};

// --- 1. elk punt: droog, geen gebouw, open grond --------------------------------------------
for (const [key, [x, y]] of Object.entries(BOURTANGE)) {
  ok(!isInWater(map, x, y), `${key} ligt niet in het water`, `${x},${y}`);
  ok(!inBuilding(x, y), `${key} ligt niet in een gebouw`);
  ok(map.canWalkOut(x, y, 6), `${key} is open grond waar je weg kunt lopen`);
}

// --- 2. te voet bereikbaar vanaf het Marktplein ----------------------------------------------
// droog (een brug telt droog) en geen gebouw: dezelfde regel als canWalkOut, over 2 m-cellen
const CELL = 2, X0 = 42260, Y0 = 22540, X1 = 42690, Y1 = 23010;
const W = Math.ceil((X1 - X0) / CELL), H = Math.ceil((Y1 - Y0) / CELL);
const seen = new Uint8Array(W * H);
const cellOf = (x, y) => [Math.floor((x - X0) / CELL), Math.floor((y - Y0) / CELL)];
const free = (x, y) => !isInWater(map, x, y) && !inBuilding(x, y);
const [sx, sy] = cellOf(BOURTANGE.plein[0], BOURTANGE.plein[1]);
const stack = [sy * W + sx];
seen[stack[0]] = 1;
let reached = 0;
while (stack.length) {
  const k = stack.pop(); reached++;
  const i = k % W, j = (k - i) / W;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ni = i + di, nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
    const nk = nj * W + ni;
    if (seen[nk] || !free(X0 + (ni + 0.5) * CELL, Y0 + (nj + 0.5) * CELL)) continue;
    seen[nk] = 1;
    stack.push(nk);
  }
}
ok(reached > 20000, `het Marktplein is met de vesting verbonden (${reached} droge cellen)`);
// hooiberg en gracht liggen aan de aanvallerskant, buiten de gracht; die komen met de reisstap
for (const key of ['plein', 'poort', 'brug', 'bolwerk1', 'bolwerk2', 'bolwerk3']) {
  const [i, j] = cellOf(BOURTANGE[key][0], BOURTANGE[key][1]);
  ok(seen[j * W + i] === 1, `${key} is te voet vanaf het Marktplein te bereiken`);
}

// --- 3. de bolwerken en de gracht niet met de cirkel in het water ----------------------------
// De missiestap bij de bolwerken heeft radius 12 (missions_akte6.js): daar moet de speler zes
// tellen blijven staan. Zweeft het bolwerk zelf minder dan dat van het water, dan zet de marker
// hem in de gracht (#953). De grachtstap heeft radius 10; die moet op de oever blijven. De
// poort en de ophaalbrug liggen per definitie aan het water (het deck is droog): daar telt dat
// het punt zelf droog is en niet verder dan een paar meter van de kant, want dat is de scène.
const NEAR = { bolwerk1: 10, bolwerk2: 10, bolwerk3: 10, gracht: 11, poort: 2, brug: 2 };
for (const [key, min] of Object.entries(NEAR)) {
  const d = waterDist(BOURTANGE[key][0], BOURTANGE[key][1]);
  ok(d > 0, `${key} ligt niet in de gracht`);
  ok(d >= min, `${key} ligt ver genoeg van het water (${d.toFixed(1)} m, minstens ${min})`);
}
// de bron van de missie noemt geen grotere radius dan deze test kent
const RADIUS = { gracht: 10, brug: 7, bolwerk1: 9, bolwerk2: 9, bolwerk3: 9, poort: 9 };
{
  const src = fs.readFileSync(new URL('../game/js/missions_akte6.js', import.meta.url), 'utf8');
  for (const [key, r] of Object.entries(RADIUS)) {
    const at = src.indexOf(`bourtangeAt('${key}'`);
    ok(at > 0, `${key} staat in de missie`);
    const win = src.slice(at, at + 220);
    const m = /radius: (\d+)/.exec(win);
    ok(!!m && Number(m[1]) <= r, `${key}: de missie gebruikt radius ${m ? m[1] : '?'} (hooguit ${r})`);
  }
  // de bolwerken: de stapcirkel blijft op de wal, en er staat geen boom of hek in de cirkel
  for (const key of ['bolwerk1', 'bolwerk2', 'bolwerk3']) {
    ok(waterDist(BOURTANGE[key][0], BOURTANGE[key][1]) >= RADIUS[key], `${key}: de cirkel van de stap valt niet in de gracht`);
    ok(map.canWalkOut(BOURTANGE[key][0], BOURTANGE[key][1], RADIUS[key]), `${key}: de hele walcirkel is beloopbaar`);
    // treesNear geeft de bomen van de rastercellen rond het punt (ook tientallen meters verder): zelf op afstand zeven
    const inCirkel = map.treesNear(BOURTANGE[key][0], BOURTANGE[key][1], RADIUS[key]).filter((t) => Math.hypot(t[0] - BOURTANGE[key][0], t[1] - BOURTANGE[key][1]) <= RADIUS[key]);
    ok(inCirkel.length === 0, `${key}: geen boom in de stapcirkel`, JSON.stringify(inCirkel));
    // een bolwerk is een wal en geen brugdek of steiger: de speler staat er droog, niet op een brug tussen het water (beeld #953)
    let wet = 0, brug = 0;
    for (let a = 0; a < 16; a++) {
      const px = BOURTANGE[key][0] + Math.cos(a * Math.PI / 8) * RADIUS[key], py = BOURTANGE[key][1] + Math.sin(a * Math.PI / 8) * RADIUS[key];
      if (isInWater(map, px, py)) wet++;
      if (map.isOnBridge(px, py)) brug++;
    }
    ok(!map.isOnBridge(BOURTANGE[key][0], BOURTANGE[key][1]) && brug === 0, `${key}: niet op of naast een brugdek`, `${brug} van 16 punten`);
    ok(wet === 0, `${key}: de rand van de stapcirkel is overal droog`, `${wet} van 16 punten nat`);
  }
  // de grachtstap: de cirkel blijft op de oever
  ok(waterDist(BOURTANGE.gracht[0], BOURTANGE.gracht[1]) >= RADIUS.gracht, 'gracht: de cirkel van de stap valt niet in de gracht');
}

// de wallen (#953): geen voet- of fietsbrug die hoog klimt zonder water, spoor of weg eronder (een dek op pijlers boven vlak maaiveld)
{
  const seen = new Set();
  for (const r of map.roadsNear(BOURTANGE.plein[0], BOURTANGE.plein[1], 400)) {
    if (seen.has(r)) continue;
    seen.add(r);
    if (!r.z || !(r.cat === 'foot' || r.cat === 'cycle') || !r.bridge) continue;
    ok(Math.max(...r.z) < 2, 'voetbrug zonder water heeft geen dek op pijlers', `weg ${r.id} zmax ${Math.max(...r.z).toFixed(1)}`);
  }
  // Sinds het monumentgebied (heritagearea.js) mogen de wallen wél hoog zijn: een pad met profiel zonder brugvlag is een aarden
  // ophoging met grashelling (elevation.js), begrensd op rampart.maxZ. Geen dek op pijlers, wel een echte wal.
  const { heritageAreaById } = await import('../game/js/heritagearea.js');
  const maxZ = heritageAreaById('bourtange').rampart.maxZ;
  for (const r of map.roadsNear(BOURTANGE.plein[0], BOURTANGE.plein[1], 320)) {
    if (!r.rampart) continue;
    ok(!r.bridge && Array.isArray(r.z) && Math.max(...r.z) <= maxZ + 1e-9, 'een wal is een ophoging (geen dek) binnen de maximale hoogte', `weg ${r.id}`);
  }
}
// --- 4. M20 (F3c, #1485): de plekken van het beleg, met de waterstukken die het spel erbij legt -------------------------
// De westwal, de tweede en de derde deur lagen in de binnengracht en de noordwal op de rand van een brug: de spelbot liep vast
// en een speler stond in het water. Elke plek is droog, zijn stapcirkel valt niet in het water en is te voet bereikbaar; een stap
// met een klok is te halen met gemiddeld 4 m/s (rennen 6,8 m/s, met een omweg) over de echte looproute.
{
  const W20 = (k) => wgsToWorld(AKTE4[k][0], AKTE4[k][1]);
  const RAD20 = { bourtangeWal: 12, bourtangeWalB: 12, bourtangeGracht: 12, bourtangeKruit: 7, bourtangeKruitB: 7, bourtangeKruitC: 7, bourtangePoort: 9 };
  for (const [key, r] of Object.entries(RAD20)) {
    const [x, y] = W20(key);
    ok(!isInWater(map, x, y) && !inBuilding(x, y), `M20 ${key} ligt droog en niet in een gebouw`, `${x.toFixed(0)},${y.toFixed(0)}`);
    if (key !== 'bourtangeGracht' && key !== 'bourtangePoort') { const [i, j] = cellOf(x, y); ok(seen[j * W + i] === 1, `M20 ${key} is te voet vanaf het Marktplein te bereiken`); }
    let wet = 0;
    for (let a = 0; a < 16; a++) if (isInWater(map, x + Math.cos(a * Math.PI / 8) * r * 0.8, y + Math.sin(a * Math.PI / 8) * r * 0.8)) wet++;
    ok(wet === 0, `M20 ${key}: de stapcirkel (${r} m) valt niet in de gracht`, `${wet} van 16 punten nat`);
  }
  // looproute in meters: Dijkstra over cellen van 1 m (droog, geen gebouw), met de diagonaal; een smalle brug of poort van 2 m telt mee
  const C1 = 1, XA = 42200, YA = 22340, W1 = Math.ceil((42720 - XA) / C1), H1 = Math.ceil((23080 - YA) / C1); // ruimer dan de vloedvulling: de route om de vesting loopt tot 23030
  const free1 = new Int8Array(W1 * H1).fill(-1);
  const isFree1 = (k) => { if (free1[k] < 0) { const i = k % W1, j = (k - i) / W1; free1[k] = free(XA + (i + 0.5) * C1, YA + (j + 0.5) * C1) ? 1 : 0; } return free1[k] === 1; };
  const walkM = (a, b) => {
    const cell = (x, y) => Math.floor((y - YA) / C1) * W1 + Math.floor((x - XA) / C1);
    const dist = new Float64Array(W1 * H1).fill(Infinity), s0 = cell(...a), goal = cell(...b);
    dist[s0] = 0;
    const heap = [[0, s0]];
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [dk, k] = pop();
      if (dk > dist[k]) continue;
      if (k === goal) return dk;
      const i = k % W1, j = (k - i) / W1;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= W1 || nj >= H1) continue;
        const nk = nj * W1 + ni, c = dk + Math.hypot(di, dj) * C1;
        if (c >= dist[nk] || !isFree1(nk)) continue;
        dist[nk] = c; push([c, nk]);
      }
    }
    return Infinity;
  };
  const src = fs.readFileSync(new URL('../game/js/missions_akte4.js', import.meta.url), 'utf8');
  // M30: de poortklok (van het derde bolwerk naar de poort)
  {
    const src6 = fs.readFileSync(new URL('../game/js/missions_akte6.js', import.meta.url), 'utf8');
    const at = src6.indexOf("target: bourtangeAt('poort'"), m = at > 0 ? /limit: (\d+)/.exec(src6.slice(at, at + 200)) : null;
    const meters = walkM(BOURTANGE.bolwerk3, BOURTANGE.poort);
    ok(!!m && Number.isFinite(meters) && meters / Number(m[1]) <= 4, `M30 bolwerk3 -> poort: ${Math.round(meters)} m lopen in ${m ? m[1] : '?'} s (hooguit 4 m/s nodig)`);
  }
  for (const [from, to] of [['bourtangeWal', 'bourtangeWalB'], ['bourtangeKruit', 'bourtangeKruitB']]) {
    const at = src.indexOf(`ll('${to}'`), m = at > 0 ? /limit: (\d+)/.exec(src.slice(at, src.indexOf('\n', at))) : null;
    ok(!!m, `M20: de stap naar ${to} heeft een klok`);
    const meters = walkM(W20(from), W20(to));
    ok(Number.isFinite(meters) && m && meters / Number(m[1]) <= 4, `M20 ${from} -> ${to}: ${Math.round(meters)} m lopen in ${m ? m[1] : '?'} s (hooguit 4 m/s nodig)`);
  }
  // F3h (#1485): elk been van M20 met de loopregels van het spel (relingen, keerwanden, de vangrails op de kruin van een wal), een loper die
  // het voetpad afloopt zoals de spelbot, en een GPS-route die tot bij het doel komt. De klokken over het voetpad, op Uitdagend (x0,85):
  // hooguit 4 m/s (een stap die "Ren" heet; rennen is 6,8 m/s), en over de GPS-route ook hooguit 4 m/s (F3h: met 40 s en 164 m GPS-lijn haalde de spelbot de noordwal drie keer niet).
  {
    const { walkRules } = await import('./lib/walkrules.mjs');
    const WR = await walkRules(map);
    const ORDER20 = ['bourtangeWal', 'bourtangeWalB', 'bourtangeGracht', 'bourtangeKruit', 'bourtangeKruitB', 'bourtangeKruitC', 'bourtangePoort'];
    const RAD = { bourtangeWalB: 10, bourtangeGracht: 12, bourtangeKruit: 6, bourtangeKruitB: 6, bourtangeKruitC: 6, bourtangePoort: 9 };
    // de spelbot op de kruin van de noordwal (3 m hoog, run 10-12): het voetpad vindt de weg naar beneden (de cel toetst niet meer op straathoogte)
    {
      const st0 = { z: 3.07, ribbon: null, kind: 'ground' }; map.surfaceAt(42409.8, 22756.7, st0);
      const L0 = await import('../game/js/botlogic.js');
      const fp = L0.gridPath({ x: 42409.8, y: 22756.7, state: { z: st0.z, ribbon: st0.ribbon } }, { x: W20('bourtangeGracht')[0], y: W20('bourtangeGracht')[1] }, WR.cell, { pad: 120, maxCells: 400000, step: WR.step });
      ok(st0.z > 2 && !!fp, 'M20: vanaf de kruin van de noordwal vindt het voetpad de weg naar de gracht', fp ? Math.round(fp.length) + ' m' : 'geen');
    }
    for (let k = 1; k < ORDER20.length; k++) {
      const from = ORDER20[k - 1], to = ORDER20[k];
      const r = WR.leg(ok, `M20 ${from}`, to, W20(from), W20(to), RAD[to]);
      const at = src.indexOf(`kind: 'goto'`, src.indexOf(`ll('${to}'`) - 120);
      const m = at > 0 ? /limit: (\d+)/.exec(src.slice(at, src.indexOf('\n', at))) : null;
      if (!m) continue;
      const t = Number(m[1]) * 0.85;
      ok(r.walk !== null && r.walk / t <= 4, `M20 ${to}: de klok (${m[1]} s) over het voetpad`, `${Math.round(r.walk)} m, ${(r.walk / t).toFixed(1)} m/s op Uitdagend`);
      ok(r.gps !== null && r.gps / t <= 4, `M20 ${to}: de klok (${m[1]} s) over de GPS-route`, `${Math.round(r.gps)} m, ${(r.gps / t).toFixed(1)} m/s op Uitdagend`);
    }
  }
}

// F3h (#1485): een binnenset (de kruitkelder) wordt om de speler heen gezet waar de goto-stap hem loslaat. Lag de stapcirkel van de goto
// (12 m) ruimer dan de houdcirkel (7 m), dan stond de kamer om een speler 11,7 m van het doel: de muren hielden hem buiten de houdcirkel
// en de deur ging nooit dicht (de spelbot gaf het na 5 minuten op). Elke goto vlak voor een hold met een set op hetzelfde doel stopt
// binnen de houdcirkel.
{
  const { buildAkte4Defs, applyAkte4 } = await import('../game/js/missions_akte4.js');
  const { applyAkte45 } = await import('../game/js/missions_akte45.js');
  const defs = buildAkte4Defs(); applyAkte4(defs); applyAkte45(defs);
  const m20 = defs.find((d) => d.label === 'Het beleg van Bourtange');
  ok(!!m20, 'M20 staat in de defs');
  const st = (m20 && m20.stages) || [];
  let sets = 0;
  for (let i = 0; i < st.length; i++) {
    if (st[i].kind !== 'hold' || !st[i].set) continue;
    sets++;
    let j = i - 1; while (j >= 0 && st[j].kind === 'scene') j--;
    const g = st[j], same = g && g.kind === 'goto' && g.target && st[i].target && JSON.stringify(g.target.ll || [g.target.x, g.target.y]) === JSON.stringify(st[i].target.ll || [st[i].target.x, st[i].target.y]);
    ok(!same || g.radius <= st[i].radius, `M20 "${st[i].label}": de goto ervoor stopt binnen de houdcirkel`, same ? `goto ${g.radius} m, hold ${st[i].radius} m` : 'geen goto op hetzelfde doel');
  }
  ok(sets === 3, 'M20 heeft drie deuren in de kruitkelder-set', String(sets));
}

// F3t (#1485): de kruitkelder-set van de drie deuren staat niet in een echt huis. Hij mocht in een gebouw (een kelder "onder de vesting"),
// maar hij staat op straathoogte: bij deur 1 stak de gevel van een Bourtanger huis met deur en dakrand de kamer in. Nu zoekt de set een
// vrije plek (findSetSpot) en is de hele voetafdruk (op een raster, niet alleen de hoeken) vrij van gebouwen.
{
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const { buildStageSet, disposeStageSet } = await import('../game/js/stagesets.js');
  const { ROOMS } = await import('../game/js/roomspec.js');
  const { buildingAt } = await import('../game/js/tileplace.js'); // (niet isInsideBuilding: die telt ook het eigen binnenvolume van de set)
  const R = ROOMS.kruitkelder;
  for (const k of ['bourtangeKruit', 'bourtangeKruitB', 'bourtangeKruitC']) {
    const [x, y] = wgsToWorld(...AKTE4[k]);
    const set = buildStageSet({ map }, 'kruitkelder', { x, y, angle: 0 }, new THREE.Scene(), { noReal: true });
    ok(!!set, `M20 ${k}: de kruitkelder-set wordt gebouwd`);
    if (!set) continue;
    const L = set.layout;
    let inHuis = 0;
    for (let u = -R.w / 2; u <= R.w / 2 + 1e-6; u += 0.25) for (let v = -R.d / 2; v <= R.d / 2 + 1e-6; v += 0.25) if (buildingAt(map, L.x + u, L.y + v)) inHuis++;
    ok(inHuis === 0, `M20 ${k}: geen echt huis in de kruitkelder`, `${inHuis} rasterpunten in een gebouw, kamer op ${L.x.toFixed(1)},${L.y.toFixed(1)}`);
    const sh = set.shift ? Math.hypot(set.shift.x, set.shift.y) : 0;
    ok(sh <= 20, `M20 ${k}: de set ligt dicht bij de deur (${sh.toFixed(1)} m verschoven)`);
    disposeStageSet(set);
  }
}

console.log(bad ? `${bad} van ${n} mislukt` : `bourtange_test: ok (${n} controles, ${reached} droge cellen bereikbaar)`);
process.exit(bad ? 1 : 0);
