// Writes godot/data-src/story/world.json: what the world has to offer for every "signal" stage that no other
// system reports by itself (mission vehicles, targets, chases, spots for a timed action).
// Usage: node godot/tools/story/world.mjs (after convert.mjs). Positions come from the JavaScript game.
import fs from 'node:fs';
import { register } from 'node:module';
register('./stub-hook.mjs', import.meta.url);

const root = new URL('../../../', import.meta.url);
const load = (name) => import(new URL('game/js/' + name, root).href);
const nieuw = await load('missions_nieuw.js');
const defs = await load('missions_defs.js');
const { wgsToWorld } = await load('rdnew.js');
const json = (path) => JSON.parse(fs.readFileSync(new URL('godot/' + path, root)));

const round = (v) => +v.toFixed(1);
const spot = (x, y) => ({ x: round(x), y: round(y), road: null });
const map = { graph: null, spawnZ: () => 0 };
const list = [
  ...defs.buildDefsVoorMuseum({ map, walk: spot, drive: spot }),
  ...defs.buildDefsNaMuseum({ map, walk: spot, drive: spot }),
  ...nieuw.buildNieuwDefs({ map, walk: spot, drive: spot, models: {} }),
];
nieuw.applyNieuw(list);

// Over the real roads (ProvinceRouter over the baked world): a straight line runs through houses and canals.
const ROUTES = {
  M07: [
    [1905.2, 335.2],
    [1897.7, 337.1],
    [1914.5, 413.0],
    [1863.9, 422.3],
    [1824.7, 416.3],
    [1817.4, 416.2],
    [1687.2, 489.2],
    [1641.2, 449.4],
    [1601.3, 472.1],
    [1461.3, 330.2],
    [1390.1, 250.7],
    [1385.4, 241.4],
    [1300.3, 292.9],
    [1142.2, 387.2],
    [1133.9, 377.7],
    [1110.1, 392.4],
    [1029.5, 440.3],
    [1001.0, 458.0],
    [960.6, 490.4],
    [930.5, 508.5],
    [873.3, 521.1],
    [831.0, 515.5],
    [766.5, 507.5],
    [748.8, 514.4],
    [604.8, 649.6],
    [542.1, 706.1],
    [456.3, 755.6],
    [353.8, 800.7],
    [269.7, 838.9],
    [180.8, 867.4],
    [68.5, 866.4],
    [42.8, 872.1],
    [-34.4, 867.9],
    [-88.0, 848.9],
    [-207.9, 807.0],
    [-323.0, 762.9],
    [-394.9, 748.3],
    [-416.4, 749.7],
    [-433.5, 750.9],
    [-474.6, 741.0],
    [-520.3, 705.3],
    [-535.9, 696.6],
    [-592.4, 646.2],
    [-609.6, 643.6],
    [-603.1, 625.9],
    [-602.4, 601.7],
    [-607.1, 596.9],
    [-686.5, 590.6],
    [-716.7, 587.6],
    [-802.9, 574.6],
    [-835.7, 566.0],
    [-843.9, 555.5],
    [-858.2, 535.0],
    [-867.6, 530.7],
    [-881.9, 531.6],
    [-892.4, 535.8],
    [-918.6, 550.2],
    [-958.4, 558.2],
    [-996.8, 543.9],
    [-1048.6, 543.5],
    [-1227.1, 609.6],
    [-1239.3, 607.0],
    [-1402.3, 673.1],
    [-1526.8, 701.4],
    [-1546.8, 687.5],
    [-1562.4, 694.7],
    [-1572.5, 714.0],
    [-1671.2, 720.4],
    [-1813.3, 703.1],
    [-1958.9, 646.6],
    [-2137.2, 572.6],
    [-2229.6, 549.5],
    [-2245.1, 505.8],
    [-2277.2, 501.1],
    [-2284.0, 427.2],
    [-2297.5, 384.1],
    [-2335.3, 281.0],
    [-2403.4, 70.6],
    [-2422.2, 76.4],
    [-2477.4, 94.2],
  ],
  M14: [
    [20273.8, -19363.6],
    [20127.7, -19269.1],
    [20052.8, -19217.3],
    [19933.8, -19136.8],
    [19895.7, -19072.2],
    [19885.6, -18986.0],
    [19866.4, -18925.0],
    [19870.0, -18847.6],
    [19859.5, -18829.4],
    [19788.9, -18803.7],
    [19698.4, -18758.2],
    [19635.2, -18685.5],
    [19581.0, -18603.0],
    [19559.5, -18562.9],
    [19567.6, -18465.8],
    [19604.4, -18309.2],
    [19651.9, -18143.5],
    [19647.9, -18126.1],
    [19572.4, -18092.4],
    [19529.1, -18014.3],
    [19504.9, -17870.7],
    [19525.9, -17839.8],
    [19716.3, -17654.4],
    [19812.8, -17575.1],
    [19982.5, -17473.8],
    [19996.8, -17430.0],
    [19940.0, -17313.9],
    [19882.3, -17128.1],
    [19830.5, -16926.9],
    [19782.2, -16827.7],
    [19752.7, -16631.5],
    [19731.1, -16496.8],
    [19782.2, -16465.5],
    [20114.6, -16269.6],
    [20421.9, -16088.7],
    [20699.6, -15925.0],
    [20867.5, -15826.2],
    [21138.5, -15691.4],
    [21327.1, -15610.4],
    [21497.0, -15510.7],
    [21645.2, -15378.5],
    [21763.0, -15219.9],
    [21852.8, -15047.8],
    [22025.4, -14699.6],
    [22180.9, -14335.7],
    [22271.2, -14081.3],
    [22354.3, -13784.4],
    [22442.8, -13429.3],
    [22474.1, -13299.6],
    [22468.0, -13281.0],
    [22491.0, -13259.1],
    [22542.2, -13087.6],
    [22606.9, -12838.1],
    [22623.9, -12815.3],
    [22644.0, -12842.1],
    [22700.4, -12891.2],
    [22724.0, -12937.1],
    [22816.1, -12982.8],
    [23025.7, -13036.5],
    [23367.9, -13091.3],
    [23586.6, -13122.8],
    [23637.2, -13104.9],
    [23641.2, -13072.0],
    [23609.4, -12983.1],
    [23630.7, -12945.1],
    [23619.4, -12734.5],
    [23633.5, -12702.0],
    [23695.4, -12655.8],
    [23776.5, -12627.2],
    [23808.4, -12598.5],
    [23833.6, -12441.5],
    [23879.7, -12412.1],
    [23874.9, -12389.1],
    [23913.5, -12217.5],
    [23942.0, -12160.8],
  ],
  M19: [
    [21723.8, 12338.7],
    [21714.2, 12331.7],
    [21668.8, 12389.6],
    [21620.2, 12448.7],
    [21588.0, 12529.2],
    [21531.7, 12623.0],
    [21558.6, 12649.2],
    [21663.1, 12753.7],
    [21738.9, 12676.8],
    [21793.2, 12592.3],
    [21805.6, 12585.8],
    [21853.1, 12579.3],
    [21872.9, 12585.7],
    [21948.5, 12637.6],
    [22024.7, 12707.8],
    [22034.0, 12728.5],
    [22065.6, 12736.2],
    [22251.3, 12889.5],
    [22322.3, 12951.1],
    [22343.5, 12971.3],
    [22357.7, 12952.5],
    [22354.6, 12939.7],
    [22369.1, 12912.7],
    [22421.8, 12980.3],
    [22488.8, 13042.2],
    [22615.6, 13137.3],
    [22752.7, 13257.4],
    [22817.2, 13140.7],
  ],
  M26: [
    [19.8, 97.6],
    [8.3, 82.8],
    [-3.0, 67.5],
    [-6.9, 61.2],
    [-23.0, 35.1],
    [-37.5, 11.6],
    [-64.7, -31.1],
    [-67.3, -35.7],
  ],
};
const LANDMARKS = {
  'Grote Markt': [168.69, 70.04],
  'Groninger Museum': [83.35, 802.56],
  Martinitoren: wgsToWorld(53.219, 6.568),
};
const text = json('text/story.nl.json');
const steps = [1, 2, 3, 4, 5, 6].flatMap((a) => json(`data-src/story/act${a}.json`).steps);
const byId = new Map(steps.map((s) => [s.id, s]));
const def = (id) => list.find((d) => d.label === text[`story.${id}.title`]);
const where = (t) =>
  t.at && Array.isArray(t.at)
    ? t.at
    : t.landmark
      ? [LANDMARKS[t.landmark][0] + (t.off?.[0] ?? 0), LANDMARKS[t.landmark][1] + (t.off?.[1] ?? 0)]
      : t.ll
        ? wgsToWorld(...t.ll)
        : [t.x ?? t[0], t.y ?? t[1]];
const at = (x, y, radius) => ({ x: round(x), y: round(y), radius });
const car = (model, x, y, heading = 0) => ({ model, x: round(x), y: round(y), heading });

const stages = {};
// biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
const put = (key, value) => Object.assign((stages[key] ??= {}), value);
const stagesWith = (id, signal) =>
  byId
    .get(id)
    .stages.map((s, i) => [s, i])
    .filter(([s]) => s.signal === signal);
/** The place the step was last sent to before this stage. */
const before = (id, i) => {
  const step = byId.get(id);
  for (let n = i - 1; n >= 0; n--) if (step.stages[n].at) return [step.stages[n].at.x, step.stages[n].at.y];
  return [step.start.x, step.start.y];
};
const defStage = (id, kind) => def(id).stages.find((s) => s.kind === kind);

// Mission vehicles. Keyed by step (there from the start) or by the stage that asks to get in.
const start = (id, model, dx = 3, dy = 0) => car(model, byId.get(id).start.x + dx, byId.get(id).start.y + dy);
put('M01', { vehicle: start('M01', 'klusbus') });
const board = (id, vehicle, n = 0) => put(`${id}:${stagesWith(id, `boarded:${id}`)[n][1]}`, { type: 'board', vehicle });
// three metres beside the start is inside the shop
put(`M02:${stagesWith('M02', 'boarded:m02-van')[0][1]}`, {
  type: 'board',
  vehicle: car('klusbus', 235.4, 405.1, 1.571),
});
board('M07', start('M07', 'mug'));
board('M07', { model: 'tankwagen' }, 1); // where the chase ended
board('M09', start('M09', 'trekker'));
board('M10', start('M10', 'quad'));
board('M11', car('rubberboot', -18075, -12902, 2.8));
board('M14', start('M14', 'knakker'));
board('M15', car('kist', 30056.2, 1501.9, 1.3));
// in the middle of the canal: a boat with its bow on the bank cannot move
board('M17', car('sloep', 19352, 17799.4, -1.33));
board('M22', start('M22', 'escapade'));
board('M23', start('M23', 'bakwagen'));
board('M26', start('M26', 'bakwagen', 6));
board('M28', start('M28', 'klusbus'));

// The getaway boat lies in the canal behind the museum (game/js/heist.js spawns it when the alarm goes).
put(`M06:${byId.get('M06').stages.findIndex((s) => s.label === 'story.M06.stage14.label')}`, {
  vehicle: car('sloep', 38, 778),
});

// Timed actions: the meter of game/js, one speed per round.
function act(id, signal, points, extra = {}) {
  for (const [, i] of stagesWith(id, signal)) put(`${id}:${i}`, { type: 'act', spots: points(i), ...extra });
}
const rhythm = (rounds) => ({ speeds: rounds.map((r) => r.speed), zoneFrom: 0.4, zoneTo: 0.6 });
// enough hits set the good tag; a gesture (the JavaScript game's `gebaar`) always counts and goes by itself after 5 s
const scored = (d) => ({
  ...(d.gebaar ? { speeds: [], zoneFrom: 0, zoneTo: 1, auto: 5 } : rhythm(d.rounds)),
  ...(d.goodAt ? { goodAt: d.goodAt, tagGood: d.tagGood, tagLow: d.tagLow } : {}),
});
for (const id of ['M13', 'M20', 'M21', 'M22', 'M27']) {
  const d = defStage(id, 'timing');
  act(id, `timing:${id}`, (i) => [at(...(d.target ? where(d.target) : before(id, i)), 8)], scored(d));
}
const steady = { speeds: [0.8], zoneFrom: 0.35, zoneTo: 0.65 };
act('M13', 'panel:M13', (i) => [at(...where(defStage('M13', 'fuse').target), 6)], steady);
// the walk through the lasers ends at the case (HeistSystem sends back whoever touches one)
for (const [, i] of stagesWith('M06', 'heist:lasers'))
  put(`M06:${i}`, { type: 'touch', spots: [at(86.56, 818.57, 1.4)] });
for (const id of ['M25', 'M26']) {
  const d = defStage(id, 'bake');
  act(id, `bake:${id}`, () => [at(...where(d.target), Math.min(d.radius ?? 12, 40))], steady);
}
act('M10', 'vault:M10', () => [at(5960.4, -21132.8, 40)], steady);
for (const id of ['h3x-padel']) act(id, 'padel', () => [at(-2270, -1855, 25)], steady);
for (const step of steps)
  for (const signal of ['telling:training', 'telling:wedstrijd'])
    act(step.id, signal, (i) => [at(...before(step.id, i), 40)], steady);

// Targets to photograph or untie: a press per spot, no meter. Two of the museum pigeons sit on the roof: they are
// photographed from the quay.
const OUTSIDE = { 'M04:2': [109.5, 767.7], 'M04:3': [105.5, 861.2] };
// The museum heist happens inside the Groninger Museum: its walls do not stop whoever is on the job.
put('M06', { open: { x: 62, y: 795, radius: 75 } });
for (const [id, signal] of [
  ['M04', 'pigeon:photo'],
  ['M24', 'pigeon:M24'],
])
  act(id, signal, () =>
    defStage(id, 'pigeon').targets.map((t, n) => ({
      id: String(n),
      ...at(...(OUTSIDE[`${id}:${n}`] ?? where(t)), t.r ? Math.max(t.r, 8) : 14),
    })),
  );

// The story carries everybody along after a scene (the only warp: along the dike to Noordpolderzijl).
const warp = def('M11').stages.find((s) => s.warp).warp.at;
put(`M11:${byId.get('M11').stages.findIndex((s) => s.label === 'story.M11.stage7.label')}`, {
  warp: { x: warp[0], y: warp[1] },
});

// The column that follows the snack wagon to the Grote Markt.
put('M23', { convoy: ['stadsbus', 'trekker', 'klusbus', 'bakfiets'] });

// Flying.
// the banner pole stands on the strip itself: 630 m past where the plane waits
const gates = defStage('M15', 'airgates').gates.map((g) =>
  g.x === undefined ? { ...g, x: 30056.2 + Math.cos(1.33) * 606, y: 1501.9 + Math.sin(1.33) * 606 } : g,
);
for (const [, i] of stagesWith('M15', 'airgate:M15'))
  put(`M15:${i}`, {
    type: 'touch',
    aircraft: true,
    spots: gates.map((g, n) => ({ id: String(n), ...at(...where(g), g.r ?? 80) })),
  });
for (const [, i] of stagesWith('M15', 'landed:M15'))
  put(`M15:${i}`, { type: 'land', spots: [at(30056.2, 1501.9, 500)] });
const umcg = wgsToWorld(53.2217, 6.5755);
put('M12', { vehicle: start('M12', 'wiekenwubbo', 6) });
for (const [, i] of stagesWith('M12', 'heli:M12')) put(`M12:${i}`, { type: 'land', spots: [at(...umcg, 120)] });
for (const step of steps)
  for (const [, i] of stagesWith(step.id, 'telling:vlucht'))
    put(`${step.id}:${i}`, { type: 'flight', vehicle: car('wiekenwubbo', ...before(step.id, i)) });

// Chases: a target that moves along a path once somebody comes close.
function follow(id, signal, path, extra) {
  const [, i] = stagesWith(id, signal)[0];
  put(`${id}:${i}`, { type: 'follow', path: path.map(([x, y]) => ({ x: round(x), y: round(y) })), ...extra });
}
// the chased vehicle is real: flat tyres (health lost), getting in or boxing it in stops it (missions_defs.js)
follow('M07', 'chase:M07', ROUTES.M07, { speed: 15.5, reach: 18, lose: 380, look: 'tankwagen', hits: 70, parked: 60 });
follow('M14', 'chase:M14', ROUTES.M14, { speed: 13, reach: 30, lose: 100000, race: true, look: 'kanselier' });
follow('M26', 'chase:M26', ROUTES.M26, {
  speed: 14,
  reach: 14,
  lose: 500,
  look: 'trekkerlimo',
  hits: 90,
  parked: 80,
  closeFor: 25,
  closeWithin: 45,
});
// one long leg of the boat clips a bank: a point beside it keeps it in the water
const boat = [...defStage('M11', 'boatchase').path];
boat.splice(17, 0, [-24956, -15816]);
follow('M11', 'boatchase:M11', boat, { speed: 8, reach: 20, seconds: 4, lose: 1500, look: 'zeilboot' });
const rit = defStage('M19', 'rit');
put(`M19:${stagesWith('M19', 'rit:M19')[0][1]}`, {
  type: 'rail',
  path: ROUTES.M19.map(([x, y]) => ({ x: round(x), y: round(y) })),
  speed: 14,
  reach: rit.radius,
});

// Jelle's balloon over the Dollard: the flight is cut to it, and holding station beside the basket catches the case
const dollard = wgsToWorld(53.28, 7.15);
{
  const [, i] = stagesWith('M12', 'balloon:M12')[0];
  put(`M12:${i}`, {
    type: 'follow',
    aircraft: true,
    lift: { x: round(dollard[0] - 60), y: round(dollard[1]) },
    speed: 3,
    reach: 32,
    seconds: 4,
    lose: 1800,
    path: [
      { x: round(dollard[0]), y: round(dollard[1]) },
      { x: round(dollard[0] + 2000), y: round(dollard[1] - 300) },
    ],
  });
}

// The Kiezelweek students, the fatbikes of the Oude Ebbingestraat and the kermis crowds.
const { KEI_ROUTE } = await load('keiroute.js');
const stageOfKind = (id, kind) => byId.get(id).stages.findIndex((s) => s.kind === kind);
put(`M05:${stageOfKind('M05', 'route')}`, {
  rivals: KEI_ROUTE.filter((_, i) => i % 3 === 0 || i === KEI_ROUTE.length - 1).map(([x, y]) => ({
    x: round(x),
    y: round(y),
  })),
});
put(`M08:${stageOfKind('M08', 'goto')}`, {
  lane: [
    [117.2, -13.68],
    [24.97, -259.81],
    [-289.25, -106.7],
  ].map(([x, y]) => ({ x, y })),
});
put(`M16:${stageOfKind('M16', 'route')}`, { crowds: def('M16').crowds.map((c) => ({ x: round(c.x), y: round(c.y) })) });

// Eggs hang off named places the game resolves itself; three of them are known here.
for (const step of steps)
  for (const [, i] of stagesWith(step.id, 'egg'))
    put(`${step.id}:${i}`, {
      type: 'touch',
      spots: ['Martinitoren', 'Groninger Museum', 'Grote Markt'].map((n) => ({
        id: n,
        ...at(...(n === 'Groninger Museum' ? [61.6, 812.6] : LANDMARKS[n]), 6),
      })),
    });

fs.writeFileSync(
  new URL('godot/data-src/story/world.json', root),
  JSON.stringify({ format: 1, stages }, null, 1) + '\n',
);
console.log(`${Object.keys(stages).length} stages`);
