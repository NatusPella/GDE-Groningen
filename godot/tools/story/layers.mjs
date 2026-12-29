// The layer the JavaScript game lays over its mission definitions (missions_akte12/3/45.js, akte34_beats.js,
// missionstory*.js, missionicons.js): set dressing, waiting figures, the people at a start, the talk after a
// failed mission and one sign per mission. Run it after convert.mjs:
//   node godot/tools/story/layers.mjs
// Writes godot/data-src/story/layers.json and godot/text/story.layers.nl.json.
import fs from 'node:fs';
import { register } from 'node:module';
register('./stub-hook.mjs', import.meta.url);

const root = new URL('../../../', import.meta.url);
const game = new URL('game/', root);
const load = (name) => import(new URL('js/' + name, game).href);
const readJson = (path) => JSON.parse(fs.readFileSync(new URL(path, root)));
const source = (name) => fs.readFileSync(new URL('js/' + name, game), 'utf8').replaceAll('\r\n', '\n');

const arc = await load('storyarc_nieuw.js');
const { MISSION_IDS } = await load('storyarc.js');
const nieuw = await load('missions_nieuw.js');
const defs = await load('missions_defs.js');
const { PLANNEN_AKTE12 } = await load('missions_akte12.js');
const { PLANNEN_AKTE3 } = await load('missions_akte3.js');
const { PLAN_TRIJNTJE } = await load('missions_akte2.js');
const { PLANNEN_AKTE6 } = await load('missions_akte6.js');
const { PLANNEN_AKTE34 } = await load('akte34_beats.js');
const { wgsToWorld } = await load('rdnew.js');
const icons = await load('missionicons.js');

const map = { graph: null, spawnZ: () => 0 };
const spot = (x, y) => ({ x, y });
const list = [
  ...defs.buildDefsVoorMuseum({ map, walk: spot, drive: spot }),
  ...defs.buildDefsNaMuseum({ map, walk: spot, drive: spot }),
  ...nieuw.buildNieuwDefs({ map, walk: spot, drive: spot, models: {} }),
];
nieuw.applyNieuw(list);

const known = readJson('godot/text/story.nl.json');
const built = [1, 2, 3, 4, 5, 6].flatMap((n) => readJson(`godot/data-src/story/act${n}.json`).steps);
const tasks = readJson('godot/data-src/story/world.json').stages;
const steps = arc.STEPS.filter((s) => s.kind === 'mission');

const text = {};
const key = (id, value) => {
  if (text[id] !== undefined && text[id] !== value) throw new Error(`text key ${id} used twice`);
  text[id] = value;
  return id;
};
const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const speaker = (name) => {
  const id = 'speaker.' + slug(name);
  return known[id] !== undefined ? id : key(id, name);
};
const round = (v) => +v.toFixed(2);

// ---- dressing

// the plans Dressing.cs already holds by hand (the same places)
const OWN = new Set(['naspeling', 'schuur', 'plein', 'stuntarena', 'kade', 'perron', 'haven']);
const PLANS = { ...PLANNEN_AKTE12, ...PLANNEN_AKTE3, ...PLANNEN_AKTE34, ...PLANNEN_AKTE6, trijntje: PLAN_TRIJNTJE };
const KINDS = { banner: 'spandoek', hek: 'dranghek' };
const WAIT_PROPS = new Set(['ton', 'kist']);
const pointOf = (t) => {
  if (!t) return null;
  if (Array.isArray(t)) return { x: t[0], y: t[1] };
  if (t.ll) {
    const [x, y] = wgsToWorld(...t.ll);
    return { x, y };
  }
  if (Number.isFinite(t.x)) return t;
  return null;
};
const taskPoint = (t) => t?.spots?.[0] ?? t?.path?.[0] ?? (Number.isFinite(t?.vehicle?.x) ? t.vehicle : null);

const dressing = [];
for (const step of steps) {
  const def = list.find((d) => d.label === step.title);
  const mine = built.find((s) => s.id === step.id);
  if (!def || !mine) continue;
  let previous = mine.start ?? { x: 0, y: 0 };
  let last = 0;
  (def.stages || []).forEach((s, n) => {
    let index = mine.stages.findIndex((t) => t.label !== undefined && known[t.label] === s.label);
    if (index < 0) index = Math.min(mine.stages.length - 1, last);
    last = index;
    const stage = mine.stages[index];
    const at =
      (Number.isFinite(s.dressingAt?.x) ? s.dressingAt : null) ??
      pointOf(s.target) ??
      stage.at ??
      taskPoint(tasks[`${step.id}:${index}`]) ??
      previous;
    // the plan looks the way somebody comes walking up
    const facing =
      Math.hypot(at.x - previous.x, at.y - previous.y) > 3 ? Math.atan2(at.y - previous.y, at.x - previous.x) : 0;
    const turn = (item) => ({
      along: round(item.along * Math.cos(facing) - item.side * Math.sin(facing)),
      side: round(item.along * Math.sin(facing) + item.side * Math.cos(facing)),
      angle: round((item.a ?? 0) + facing),
    });
    previous = pointOf(s.target) ?? stage.at ?? previous;
    const props = [];
    const people = [];
    const plan = s.dressing && !OWN.has(s.dressing) ? PLANS[s.dressing] : null;
    if (s.dressing && !OWN.has(s.dressing) && !plan) throw new Error(`${step.id}: unknown dressing ${s.dressing}`);
    for (const item of plan?.props ?? [])
      props.push({
        kind: KINDS[item.kind] ?? item.kind,
        ...turn(item),
        ...(item.y ? { up: item.y } : {}),
        ...(item.title ? { text: key(`layers.banner.${slug(item.title)}`, item.title) } : {}),
      });
    for (const item of plan?.people ?? [])
      people.push({
        kind: { talk: 'speler', wave: 'zwaaien', point: 'zwaaien', cheer: 'juichen' }[item.anim] ?? 'kijker',
        ...turn(item),
      });
    // somebody who keeps you company while you wait (wachtprops.js): a figure and, where the port has it, the thing
    if (s.wacht?.figuur) {
      people.push({ kind: 'speler', ...turn({ along: 2.5, side: -3.5, a: 1.2 }) });
      if (WAIT_PROPS.has(s.wacht.prop)) props.push({ kind: s.wacht.prop, ...turn({ along: 3.3, side: -4.2 }) });
    }
    if (!props.length && !people.length) return;
    dressing.push({
      mission: step.id,
      firstStage: index,
      lastStage: index,
      x: round(at.x),
      y: round(at.y),
      props,
      people,
    });
  });
}

// ---- figures and failure talk

const literal = (file, name, open, close, scope = {}) => {
  const src = source(file);
  const from = src.indexOf(`const ${name} = ${open}`);
  const to = src.indexOf(`\n${close};`, from);
  if (from < 0 || to < 0) throw new Error(`${name} not found in ${file}`);
  const body = src.slice(src.indexOf(open, from), to + 2);
  return new Function(...Object.keys(scope), `return (${body});`)(...Object.values(scope));
};
const table = literal('missionstory.js', 'STORY', '[', ']');
const byId = Object.fromEntries(table.map((e, i) => [MISSION_IDS[i], e]));
for (const [file, name] of [
  ['missionstory_akte2.js', 'STORY_AKTE2'],
  ['missionstory_akte4.js', 'STORY_AKTE4'],
  ['missionstory_akte5.js', 'AKTE5_STORY'],
  ['missionstory_akte6.js', 'STORY_AKTE6'],
])
  Object.assign(byId, (await load(file))[name]);
const names = Object.fromEntries(
  [...source('missionstory.js').matchAll(/^ {2}(\w+): \{[^\n]*?name: '((?:[^'\\]|\\.)*)'/gm)].map((m) => [m[1], m[2]]),
);
const manifests = ['story', 'lines'].map((b) => [b, readJson(`game/audio/voicelines/${b}/manifest.json`)]);
const clipOf = (voices, line) => {
  for (const voice of voices)
    for (const [bank, entries] of manifests) {
      const found = entries[`${voice}|${line}`];
      if (found) return { clip: `audio/voicelines/${bank}/${found.src}`, seconds: round(found.dur) };
    }
  return { seconds: round(Math.max(1.8, line.length / 14)) };
};
const ACTION = { cheer: 'Clap', wave: 'Wave', phone: 'Phone' };

const figures = {};
const scenes = [];
for (const step of steps) {
  const entry = byId[step.mission];
  if (!entry || !built.some((s) => s.id === step.id)) continue;
  const npc = step.story?.npc ?? entry.npc;
  const who = (k) => (k === 'T' ? 'Tammo' : k === 'A' ? 'Tessa' : k === 'V' ? 'Rikus' : names[k === 'N' ? npc : k]);
  const cast = (entry.introCast ?? []).map((c, i) => ({
    speaker: speaker(names[c.key]),
    action: ACTION[c.pose] ?? 'Move',
    along: c.at?.[0] ?? 3,
    side: c.at?.[1] ?? 1.5 + i * 1.4,
  }));
  if (entry.introNpc !== false && names[npc])
    cast.unshift({ speaker: speaker(names[npc]), action: ACTION[entry.outroPose] ?? 'Move', along: 0, side: 0 });
  if (cast.length) figures[step.id] = cast;
  const fail = step.story?.fail ?? entry.fail;
  if (!fail?.length) continue;
  scenes.push({
    id: `fail:${step.id}`,
    lines: fail.map(([k, line], i) => {
      const name = who(k);
      if (!name) throw new Error(`${step.id}: unknown speaker ${k}`);
      return {
        speaker: speaker(name),
        text: key(`layers.fail.${step.id}.${i}`, line),
        channel: 'stem',
        ...clipOf(name === 'Tessa' ? ['Tessa', 'Anita'] : [name], line),
      };
    }),
  });
}

// ---- icons: the inside of the 24x24 sign of the JavaScript game

const signs = {};
for (const step of steps) {
  const i = MISSION_IDS.indexOf(step.mission);
  const inner = i < 0 ? '' : icons.missionIconInner(i);
  if (inner) signs[step.id] = inner;
}
const sides = literal('missionicons.js', 'ZIJ_ICONS', '{', '}', { ARC_ICONS: (await load('sidearcs.js')).ARC_ICONS });
for (const [id, sign] of Object.entries(sides)) {
  signs[id] =
    (sign.fill ? `<path fill="currentColor" fill-rule="evenodd" d="${sign.fill}"/>` : '') +
    (sign.stroke
      ? `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${sign.stroke}"/>`
      : '');
}

const write = (path, value) => fs.writeFileSync(new URL(path, root), JSON.stringify(value, null, 1) + '\n');
write('godot/data-src/story/layers.json', { format: 1, dressing, figures, scenes, icons: signs });
write('godot/text/story.layers.nl.json', text);
console.log(
  `layers: ${dressing.length} dressed spots, ${Object.keys(figures).length} casts, ${scenes.length} failure talks, ${Object.keys(signs).length} signs, ${Object.keys(text).length} texts`,
);
