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

const LANDMARKS = { 'Grote Markt': [168.69, 70.04], 'Groninger Museum': [83.35, 802.56], Martinitoren: wgsToWorld(53.219, 6.568) };
const text = json('text/story.nl.json');
const steps = [1, 2, 3, 4, 5, 6].flatMap((a) => json(`data-src/story/act${a}.json`).steps);
const byId = new Map(steps.map((s) => [s.id, s]));
const def = (id) => list.find((d) => d.label === text[`story.${id}.title`]);
const where = (t) => t.at && Array.isArray(t.at) ? t.at
  : t.landmark ? [LANDMARKS[t.landmark][0] + (t.off?.[0] ?? 0), LANDMARKS[t.landmark][1] + (t.off?.[1] ?? 0)]
  : t.ll ? wgsToWorld(...t.ll) : [t.x ?? t[0], t.y ?? t[1]];
const at = (x, y, radius) => ({ x: round(x), y: round(y), radius });
const car = (model, x, y, heading = 0) => ({ model, x: round(x), y: round(y), heading });

const stages = {};
const put = (key, value) => Object.assign((stages[key] ??= {}), value);
const stagesWith = (id, signal) => byId.get(id).stages.map((s, i) => [s, i]).filter(([s]) => s.signal === signal);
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
put(`M02:${stagesWith('M02', 'boarded:m02-van')[0][1]}`, { type: 'board', vehicle: start('M02', 'klusbus') });
board('M07', start('M07', 'mug'));
board('M07', { model: 'tankwagen' }, 1); // where the chase ended
board('M09', start('M09', 'trekker'));
board('M10', start('M10', 'quad'));
board('M11', car('rubberboot', -18075, -12902, 2.8));
board('M14', start('M14', 'knakker'));
board('M15', car('kist', 30056.2, 1501.9, 1.3));
board('M17', car('sloep', 19357.2, 17799.4, -1.2));
board('M22', start('M22', 'escapade'));
board('M23', start('M23', 'bakwagen'));
board('M26', start('M26', 'bakwagen', 6));
board('M28', start('M28', 'klusbus'));

// Timed actions: the meter of game/js, one speed per round.
function act(id, signal, points, extra = {}) {
  for (const [, i] of stagesWith(id, signal)) put(`${id}:${i}`, { type: 'act', spots: points(i), ...extra });
}
const rhythm = (rounds) => ({ speeds: rounds.map((r) => r.speed), zoneFrom: 0.4, zoneTo: 0.6 });
for (const id of ['M13', 'M20', 'M21', 'M22', 'M27']) {
  const d = defStage(id, 'timing');
  act(id, `timing:${id}`, (i) => [at(...(d.target ? where(d.target) : before(id, i)), 8)], rhythm(d.rounds));
}
const steady = { speeds: [0.8], zoneFrom: 0.35, zoneTo: 0.65 };
act('M13', 'panel:M13', (i) => [at(...where(defStage('M13', 'fuse').target), 6)], steady);
act('M06', 'heist:lasers', () => [at(86.56, 818.57, 9)], steady);
for (const id of ['M25', 'M26']) {
  const d = defStage(id, 'bake');
  act(id, `bake:${id}`, () => [at(...where(d.target), Math.min(d.radius ?? 12, 40))], steady);
}
act('M10', 'vault:M10', () => [at(5960.4, -21132.8, 40)], steady);
for (const id of ['h3x-padel']) act(id, 'padel', () => [at(-2270, -1855, 25)], steady);
for (const step of steps)
  for (const signal of ['telling:training', 'telling:wedstrijd'])
    act(step.id, signal, (i) => [at(...before(step.id, i), 40)], steady);

// Targets to photograph or untie: a press per spot, no meter.
for (const [id, signal] of [['M04', 'pigeon:photo'], ['M24', 'pigeon:M24']])
  act(id, signal, () => defStage(id, 'pigeon').targets.map((t, n) => ({ id: String(n), ...at(...where(t), t.r ? Math.max(t.r, 8) : 14) })));

// The story carries everybody along after a scene (the only warp: along the dike to Noordpolderzijl).
const warp = def('M11').stages.find((s) => s.warp).warp.at;
put(`M11:${byId.get('M11').stages.findIndex((s) => s.label === 'story.M11.stage7.label')}`, { warp: { x: warp[0], y: warp[1] } });

// Flying.
// the banner pole stands on the strip itself: 630 m past where the plane waits
const gates = defStage('M15', 'airgates').gates.map((g) => (g.x === undefined ? { ...g, x: 30056.2 + Math.cos(1.33) * 606, y: 1501.9 + Math.sin(1.33) * 606 } : g));
for (const [, i] of stagesWith('M15', 'airgate:M15'))
  put(`M15:${i}`, { type: 'touch', aircraft: true, spots: gates.map((g, n) => ({ id: String(n), ...at(...where(g), g.r ?? 80) })) });
for (const [, i] of stagesWith('M15', 'landed:M15')) put(`M15:${i}`, { type: 'land', spots: [at(30056.2, 1501.9, 500)] });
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
const m07 = defStage('M07', 'chase'), m14 = defStage('M14', 'chase'), m26 = defStage('M26', 'chase');
follow('M07', 'chase:M07', [m07.from, m07.flee], { speed: 12, reach: 18, seconds: 4, lose: 380 });
follow('M14', 'chase:M14', [[20273.8, -19363.6], m14.flee], { speed: 13, reach: 30, lose: 100000, race: true });
follow('M26', 'chase:M26', [m26.from, m26.flee], { speed: 7, reach: 14, seconds: 4, lose: 500 });
follow('M11', 'boatchase:M11', defStage('M11', 'boatchase').path, { speed: 8, reach: 20, seconds: 4, lose: 1500 });
const rit = defStage('M19', 'rit'), from = byId.get('M19').start;
follow('M19', 'rit:M19', [[from.x, from.y], [from.x + rit.length, from.y]], { speed: 12, reach: rit.radius, lose: 100000, escort: true });

// Eggs hang off named places the game resolves itself; three of them are known here.
for (const step of steps)
  for (const [, i] of stagesWith(step.id, 'egg'))
    put(`${step.id}:${i}`, { type: 'touch', spots: ['Martinitoren', 'Groninger Museum', 'Grote Markt'].map((n) => ({ id: n, ...at(...LANDMARKS[n], 6) })) });

fs.writeFileSync(new URL('godot/data-src/story/world.json', root), JSON.stringify({ format: 1, stages }, null, 1) + '\n');
console.log(`${Object.keys(stages).length} stages`);
