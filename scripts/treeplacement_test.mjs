// Bomen op hun echte plek (#1460, docs/BOMEN-REALISME.md): de regels per gebied (treeplacement.js), de kronen uit het
// AHN-kroonhoogtemodel (scripts/world/canopy_trees.mjs), de haak van de wereldbouwer met en zonder model
// (builderhooks.js), de soort per omgeving (greenery.js) en het budget per tegel. Zonder netwerk, zonder wereld.
//   node scripts/treeplacement_test.mjs
import * as TP from '../game/js/treeplacement.js';
import * as GR from '../game/js/greenery.js';
import * as BHK from '../game/js/builderhooks.js';
import { fromOsm, groveOf, treeTags } from '../game/js/worldbuilder.js';
import { worldToWgs } from '../game/js/rdnew.js';
import { detectCrowns, decodeChm, windowRadius } from './world/canopy_trees.mjs';

let n = 0, fails = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', m, extra); } };
const S = GR.SPECIES_INDEX;
const square = (x0, y0, s) => [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s], [x0, y0]];
const perHa = (list, P) => list.length / (TP.polygonArea(P) / 1e4);

// ---------------------------------------------------------------- soorten
ok(GR.SPECIES.length === 15 && S.els === 12 && S.knotwilg === 13 && S.fruitboom === 14, 'de nieuwe soorten staan achteraan (oude tegels houden hun index)');
ok(GR.speciesFor({ place: 'orchard' }, 0.5) === S.fruitboom, 'een boomgaard heeft fruitbomen');
ok(GR.speciesFor({ leaf: 'needleleaved', place: 'forest' }, 0.2) === S.den, 'een naaldbos (leaf_type) heeft dennen');
const ditch = new Set(); for (let i = 0; i < 100; i++) ditch.add(GR.speciesFor({ rural: true, water: 2 }, i / 100));
ok(ditch.has(S.knotwilg) && ditch.has(S.els) && !ditch.has(S.linde), 'aan een sloot buiten: knotwilg en els, geen linde', [...ditch].join(','));
const lane = new Set(); for (let i = 0; i < 100; i++) lane.add(GR.speciesFor({ rural: true, water: 99, road: 'normal' }, i / 100));
ok(lane.has(S.populier) && lane.has(S.eik) && !lane.has(S.kers), 'langs een weg buiten: populier, es, eik', [...lane].join(','));
ok(GR.speciesFor({ rural: true, water: 99, church: true }, 0.2) === S.linde, 'een dorpskerk houdt zijn linden');
ok(GR.speciesFor({ water: 2 }, 0.1) === S.wilg, 'zonder de nieuwe velden blijft de oude regel (de stad verandert niet)');
ok(GR.speciesFromTags({ genus: 'Alnus' }) === S.els && GR.speciesFromTags({ species: 'Malus domestica' }) === S.fruitboom, 'els en appel uit OSM');
for (const id of ['els', 'knotwilg', 'fruitboom']) {
  const d = GR.treeDims([0, 0, S[id], 0, 0]);
  ok(d.h > 3 && d.h < 17 && d.r > 1 && d.trunkH < d.h, `${id}: maat binnen het bereik`, JSON.stringify({ h: d.h, r: d.r }));
}

// ---------------------------------------------------------------- de gebiedsregels
{
  const P = square(0, 0, 200);
  const a = TP.orchardRows(P), b = TP.orchardRows(P);
  const d = perHa(a, P);
  ok(JSON.stringify(a) === JSON.stringify(b) && d >= TP.DENSITY_BANDS.orchard[0] && d <= TP.DENSITY_BANDS.orchard[1], 'boomgaard: rijen, deterministisch, dichtheid in de band', d.toFixed(0) + '/ha');
  // een boomgaard die de tegelrand doorsnijdt houdt aan beide kanten dezelfde rijen (as uit de hele omtrek)
  const axis = TP.orchardAxis(P);
  const left = TP.orchardRows([[0, 0], [100, 0], [100, 200], [0, 200], [0, 0]], { axis }), right = TP.orchardRows([[100, 0], [200, 0], [200, 200], [100, 200], [100, 0]], { axis });
  const key = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2);
  const whole = new Set(a.map(key));
  ok(left.concat(right).every((p) => whole.has(key(p))) && left.length + right.length === a.length, 'boomgaard over een tegelrand: dezelfde bomen als heel', `${left.length}+${right.length} vs ${a.length}`);
  const belt = TP.beltAlong(square(0, 0, 100), { skip: (x, y) => y < 10 });
  ok(belt.length > 25 && belt.every(([x, y]) => x > 2 && x < 98 && y > 2 && y < 98 && y >= 10), 'erfsingel: binnen de rand, de wegkant open', belt.length);
  const cw = TP.beltAlong(square(0, 0, 100).slice().reverse());
  ok(cw.length > 25 && cw.every(([x, y]) => x > 2 && x < 98 && y > 2 && y < 98), 'erfsingel: ook met de klok mee naar binnen');
  const cut = TP.beltAlong(square(0, 0, 100), { cut: (p, q) => p[0] === 100 && q[0] === 100 });
  ok(cut.every(([x]) => x < 96), 'erfsingel: geen bomen langs een tegelsnede');
  const yard = TP.yardTrees(square(0, 0, 400), { roadDist: (x, y) => Math.abs(y - 200) });
  ok(yard.every(([, y]) => Math.abs(y - 200) >= TP.GROVE_RULES.yard.back) && perHa(yard, square(0, 0, 400)) < TP.DENSITY_BANDS.yard[1] && yard.length > 5, 'achtertuinen: achter het huis, weinig', perHa(yard, square(0, 0, 400)).toFixed(1) + '/ha');
}

// ---------------------------------------------------------------- AHN-kronen
{
  const w = 100, h = 100, cell = 2;
  const chm = new Float32Array(w * h);
  const crown = (cx, cy, H, R) => { for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const d = Math.hypot((c + 0.5) * cell - cx, (r + 0.5) * cell - cy); if (d < R) chm[r * w + c] = Math.max(chm[r * w + c], H * Math.sqrt(1 - (d / R) ** 2)); } };
  crown(40, 40, 18, 6); crown(56, 42, 14, 5); crown(150, 60, 26, 3.4);
  // een plat dak van 30 x 20 m (een loods die de kaart niet heeft) en lage struiken onder de 3 m
  for (let r = 70; r < 80; r++) for (let c = 10; c < 25; c++) chm[r * w + c] = 7;
  crown(160, 160, 2.5, 3);
  const found = detectCrowns(chm, w, h, cell, 1000, 2000);
  ok(found.length === 3, 'drie bomen gevonden, het dak en de struik niet', JSON.stringify(found));
  const near = (x, y) => found.find((q) => Math.hypot(q.x - x, q.y - y) < 2.5);
  const A = near(1040, 2040), B = near(1056, 2042), P = near(1150, 2060);
  ok(A && B && P, 'op hun plek (wereldcoördinaten, rij 0 op y0)');
  ok(A && Math.abs(A.h - 18) < 1.5 && A.r > 3 && A.r < 8, 'hoogte en kroon van de grote boom', JSON.stringify(A));
  ok(P && TP.speciesHintFromCrown(P.h, P.r) === 'populier', 'hoog en smal: een populier', JSON.stringify(P));
  ok(A && TP.speciesHintFromCrown(A.h, A.r) === null, 'een brede kroon laat de soort aan de plek');
  ok(JSON.stringify(detectCrowns(chm, w, h, cell, 1000, 2000)) === JSON.stringify(found), 'deterministisch');
  ok(decodeChm(new Uint8Array([0, 5, 255]))[2] === 51 && windowRadius(30) === 3, 'uint8 in stappen van 0,2 m; venster groeit met de hoogte');
  const m = TP.mergeCrowns([[1040.5, 2039.5]], found);
  ok(m.heightOf.get(0) === Math.round(A.h * 10) && m.extra.length === 2, 'een gemapte boom krijgt de gemeten hoogte, de rest is nieuw');
}

// ---------------------------------------------------------------- OSM naar de haak
{
  const wgs = (x, y) => worldToWgs(x, y);
  const way = (tags, pts) => ({ type: 'way', id: 9, tags, g: pts.map(([x, y]) => wgs(x, y)) });
  const ring = square(24000, 4000, 120);
  const wood = fromOsm(way({ natural: 'wood', leaf_type: 'needleleaved' }, ring), {});
  ok(wood.some((f) => f.kind === 'green' && f.row.kind === 'forest') && wood.some((f) => f.kind === 'groves' && f.row.leaf === 'needleleaved'), 'natural=wood is een bos (getekend en gevuld), met zijn bladtype');
  const orch = fromOsm(way({ landuse: 'orchard' }, ring), {});
  ok(orch.some((f) => f.kind === 'parcels') && orch.some((f) => f.kind === 'groves' && f.row.cls === 'orchard' && f.row.axis), 'een boomgaard blijft een perceel en krijgt een as voor zijn rijen');
  ok(groveOf({ landuse: 'forest' }, ring) === null && groveOf({ natural: 'scrub' }, ring).cls === 'scrub', 'een bos zonder bladtype hoeft geen extra rij');
  const node = fromOsm({ type: 'node', id: 3, lat: wgs(24010, 4010)[0], lon: wgs(24010, 4010)[1], tags: { natural: 'tree', genus: 'Alnus', height: '12' } }, {});
  ok(node[0].row.tags && node[0].row.tags.genus === 'Alnus' && treeTags({ natural: 'tree' }) === null, 'een gemapte boom neemt soort en hoogte mee naar de haak');
}

// ---------------------------------------------------------------- de haak
const tile = { i: 2, j: -1, x0: 2330, y0: -925, size: 1000 };
const base = () => ({
  tile, trees: [{ gid: 1, 0: 2400, 1: -800, tags: { genus: 'Alnus', height: '11' } }],
  green: [{ kind: 'forest', pts: square(2500, -800, 150) }, { kind: 'park', pts: square(2350, -400, 200) }],
  groves: [
    { cls: 'orchard', pts: square(2700, -800, 100), axis: TP.orchardAxis(square(2700, -800, 100)) },
    { cls: 'farmyard', pts: square(2900, -600, 80) },
    { cls: 'scrub', pts: square(2700, -500, 80) },
    { cls: 'residential', pts: square(2350, -150, 300) },
    { cls: 'forest', leaf: 'needleleaved', pts: square(2500, -800, 150) },
  ],
  water: [{ pts: square(2600, -300, 30) }],
  roads: [{ pts: [[2330, -600], [3330, -600]], width: 6, cat: 'normal' }, { pts: [[2330, 0], [3330, 0]], width: 6, cat: 'minor' }],
  rails: [], buildings: [{ pts: square(2905, -560, 15), type: 'farm' }],
});
const inside = (t, P) => GR.treeDims && t[0] > P[0][0] && t[0] < P[1][0] && t[1] > P[0][1] && t[1] < P[2][1];
BHK.setGreeneryContext({});
{
  const rows = base();
  BHK.greeneryHook(rows);
  const T = rows.trees;
  ok(T[0][2] === S.els && T[0][3] === 110, 'gemapte els met zijn hoogte uit OSM');
  const forest = T.filter((t) => inside(t, square(2500, -800, 150)) && t[4] & GR.TREE_FLAG.fill);
  ok(forest.length > 150 && forest.filter((t) => t[2] === S.den).length / forest.length > 0.7, 'naaldbos gevuld, vooral dennen', forest.length);
  const orchard = T.filter((t) => inside(t, square(2700, -800, 100)));
  ok(orchard.length > 120 && orchard.every((t) => t[2] === S.fruitboom && t[3] >= 35 && t[3] <= 55), 'boomgaard: fruitbomen, laag', orchard.length);
  const belt = T.filter((t) => inside(t, square(2900, -600, 80)));
  ok(belt.length > 15 && belt.every((t) => Math.hypot(t[0] - 2912.5, t[1] + 552.5) > 9), 'erfsingel rond het erf, niet op de schuur', belt.length);
  const park = T.filter((t) => inside(t, square(2350, -400, 200)));
  ok(park.length > 10 && perHa(park, square(2350, -400, 200)) <= TP.DENSITY_BANDS.park[1], 'park: verspreid', park.length);
  const yard = T.filter((t) => inside(t, square(2350, -150, 300)));
  ok(yard.every((t) => Math.abs(t[1]) >= TP.GROVE_RULES.yard.back - 0.01), 'achtertuinbomen niet aan de straat');
  ok(T.every((t) => Math.abs(t[1] + 600) > 3 + 0.8 && !(t[0] > 2600 && t[0] < 2630 && t[1] > -300 && t[1] < -270)), 'geen boom op de weg of in het water');
  ok(new Set(T.map((t) => t.gid)).size === T.length && T.length <= TP.TILE_TREE_CAP + 1, 'eigen ids, onder het tegelbudget');
  const again = base(); BHK.greeneryHook(again);
  ok(JSON.stringify(again.trees.map((t) => [t[0], t[1], t[2], t[3], t[4], t.gid])) === JSON.stringify(T.map((t) => [t[0], t[1], t[2], t[3], t[4], t.gid])), 'dezelfde tegel twee keer: dezelfde bomen (elke speler ziet hetzelfde)');
  // de stadsbouw vult geen parken, tuinen en achtertuinen (de minigames en missies liggen om de bomen die er staan)
  BHK.setGreeneryContext({ city: true });
  const city = base(); BHK.greeneryHook(city);
  ok(!city.trees.some((t) => inside(t, square(2350, -400, 200)) || inside(t, square(2350, -150, 300)) || inside(t, square(2700, -800, 100))), 'stad: park, boomgaard en achtertuinen alleen met hun gemapte bomen');
  ok(city.trees.some((t) => inside(t, square(2500, -800, 150))), 'stad: het bos wordt gevuld zoals voor #1460');
  // een overlaytegel (het lege deel van een stadstegel, FLAG.OVERLAY 64) is een stadstegel: het eerste bezoek van de webversie laadt hem
  BHK.setGreeneryContext({});
  const ovl = base(); ovl.tile = { ...tile, flags: 64 }; BHK.greeneryHook(ovl);
  ok(ovl.trees.length === city.trees.length, 'overlaytegel: dezelfde bomen als de stadsbouw');
  // waar de stadstegels tekenen zet een overlaytegel niets
  BHK.setGreeneryContext({ coverAt: (x) => x < 2600 });
  const ov = base(); BHK.greeneryHook(ov);
  ok(!ov.trees.some((t) => t.gid > 1 && t[0] < 2600), 'overlay: geen nieuwe bomen in de dekking van de stad');
  // het oude gedrag (voor de meting voor/na)
  BHK.setGreeneryContext({ legacy: true });
  const old = base(); BHK.greeneryHook(old);
  ok(!old.trees.some((t) => inside(t, square(2700, -800, 100)) || inside(t, square(2900, -600, 80))), 'legacy: geen boomgaard of erfsingel');
}
// met het kroonhoogtemodel: de gemeten kronen in plaats van de regels
{
  const crowns = [
    { x: 2400.6, y: -799.6, h: 13.2, r: 3 }, // de gemapte els
    { x: 2520, y: -780, h: 21, r: 5 }, { x: 2530, y: -770, h: 24, r: 2.5 }, // in het bos; de tweede is smal: populier
    { x: 2500, y: -600, h: 15, r: 4 }, // boven de weg: weg
    { x: 2612, y: -290, h: 9, r: 3 }, // boven het water: weg
    { x: 2912, y: -552, h: 8, r: 6 }, // op het dak van de schuur: weg
    { x: 2800, y: -200, h: 11, r: 4 }, // los in een weiland
  ];
  BHK.setGreeneryContext({ crownsFor: (i, j) => (i === tile.i && j === tile.j ? crowns : null) });
  const rows = base();
  BHK.greeneryHook(rows);
  const T = rows.trees;
  ok(T[0][3] === 110, 'OSM-hoogte gaat voor de gemeten hoogte');
  const extra = T.slice(1);
  ok(extra.length === 3 && extra.every((t) => t[4] & GR.TREE_FLAG.ahn), 'alleen de echte kronen naast weg, water en dak; geen regelbomen', JSON.stringify(extra.map((t) => [t[0], t[1]])));
  ok(extra.some((t) => t[2] === S.populier && t[3] === 240) && extra.some((t) => t[3] === 210 && t[4] & GR.TREE_FLAG.fill), 'gemeten hoogte, smal is populier, in het bos tekent hij als bosboom');
  const noHeight = base(); noHeight.trees[0].tags = { genus: 'Alnus' };
  BHK.greeneryHook(noHeight);
  ok(noHeight.trees[0][3] === 132 && noHeight.trees[0][4] & GR.TREE_FLAG.ahn, 'zonder OSM-hoogte: de gemeten hoogte van zijn kroon');
  // een stadstegel neemt uit het model alleen de hoogtes van zijn gemapte bomen (de extra data van #1460 stroomt alleen)
  BHK.setGreeneryContext({ city: true, crownsFor: () => crowns });
  const cityCh = base(); cityCh.trees[0].tags = { genus: 'Alnus' }; BHK.greeneryHook(cityCh);
  ok(cityCh.trees[0][3] === 132 && !cityCh.trees.some((t) => t[4] & GR.TREE_FLAG.ahn && t.gid > 1), 'stad met model: alleen de hoogte, geen extra kronen');
}
BHK.setGreeneryContext({});

// ---------------------------------------------------------------- budget
// geen regel mag dichter staan dan MAX_DENSITY_HA (een bos op 9 m is ~123/ha; de dichtste regel is de boomgaard)
{
  const P = square(0, 0, 300);
  for (const [cls, list] of [['forest', GR.fillPolygon(P, { spacing: TP.GROVE_RULES.forest.spacing })], ['orchard', TP.orchardRows(P)], ['scrub', GR.fillPolygon(P, TP.GROVE_RULES.scrub)], ['park', GR.fillPolygon(P, TP.GROVE_RULES.park)], ['garden', GR.fillPolygon(P, TP.GROVE_RULES.garden)]]) {
    const d = perHa(list, P);
    ok(d <= TP.MAX_DENSITY_HA && d <= TP.DENSITY_BANDS[cls][1], `budget: ${cls} ${d.toFixed(0)}/ha`);
  }
  // een tegel vol boomgaard en bos blijft onder het tegelbudget (de ids per tegel: builderhooks.js FILL_GID0)
  BHK.setGreeneryContext({});
  const full = { tile: { i: 0, j: 0, x0: 330, y0: 75, size: 1000 }, trees: [], green: [{ kind: 'forest', pts: square(330, 75, 1000) }], groves: [{ cls: 'orchard', pts: square(330, 75, 1000) }], water: [], roads: [], rails: [], buildings: [] };
  BHK.greeneryHook(full);
  ok(full.trees.length === TP.TILE_TREE_CAP, 'een volle tegel stopt op het tegelbudget', full.trees.length);
}

console.log(`${n - fails}/${n} treeplacement checks passed`);
process.exit(fails ? 1 : 0);
