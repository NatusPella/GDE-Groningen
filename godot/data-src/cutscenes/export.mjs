// Writes cutscenes.act1.json and ../../text/cutscenes.nl.json from the JavaScript direction of act 1
// (game/js/cutscenes*.js), which stays the source. Run again when dialogue or staging changes:
// node godot/data-src/cutscenes/export.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const js = (f) => import(new URL('game/js/' + f, root));
const json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const akte1 = await js('cutscenes_akte1.js');
for (const f of readdirSync(new URL('game/js/', root)).filter((f) => /^cutscenes_.*\.js$/.test(f))) await js(f);
const { openingActs, flatScene, missionScene, quickScene, sceneSpec } = { ...await js('cutscenes.js'), ...akte1 };
const { calmShots } = await js('cineshots.js');
const { wgsToWorld } = await js('rdnew.js');
const { propFoot, CARRY_LOW } = await js('cutscenemodels.js');
const { isClip } = await js('poseclips.js');

const act = json('godot/data-src/story/act1.json');
const dialogue = new Map(json('godot/data-src/story/dialogue.act1.json').scenes.map((s) => [s.id, s]));
const texts = json('godot/text/story.nl.json');

// NPC looks: missionstory.js pulls in the whole game, so only the names and colours are read from its table
const looks = {};
const missionstory = readFileSync(new URL('game/js/missionstory.js', root), 'utf8');
const table = missionstory.slice(missionstory.indexOf('export const NPC = {'));
for (const m of table.slice(0, table.indexOf('\n};')).matchAll(/^  (\w+): \{.*?name: '([^']+)'(.*)\},?$/gm)) {
  const hex = /shirt: (0x[0-9a-f]+)/.exec(m[3]);
  looks[m[1]] = { name: m[2], shirt: hex ? Number(hex[1]) : undefined };
}
const PAIR = { tammo: 0x2f6f9f, anita: 0xb23a48 };
const colour = (n) => '#' + n.toString(16).padStart(6, '0');
const shirtOf = (look, id) => {
  if (typeof look === 'string') return colour(PAIR[look] ?? (looks[look]?.shirt) ?? 0x6a7280);
  return colour(look?.shirt ?? [0x4a5a3a, 0x7a3f8f, 0x56709e, 0x8a5a2a, 0x2e7d4f][id.length % 5]);
};

const nameKeys = {};
const cardKey = (text) => nameKeys[text] ??= 'cutscenes.card.' + (Object.keys(nameKeys).length + 1);

// the concatenated lines of a group, as the JavaScript timeline() gives them (seconds come from the clips)
function timeline(ids, lead) {
  let at = lead;
  return ids.flatMap((id) => dialogue.get(id).lines.map((l, line) => {
    const out = { scene: id, line, speaker: texts[l.speaker] ?? l.speaker, text: texts[l.text] ?? '', at, dur: l.seconds };
    at += l.seconds + 0.1;
    return out;
  }));
}
const round = (n) => Math.round(n * 1000) / 1000;
const speakerNames = (lines) => lines.map((l) => {
  const npc = Object.values(looks).find((q) => q.name === l.speaker || q.name.split(' ')[0] === l.speaker);
  return { ...l, speaker: npc ? npc.name : l.speaker };
});

function compile(id, ids, def, lines, duration, extra = {}) {
  const time = (t) => {
    if (typeof t === 'number') return t;
    if (t === 'end') return duration;
    const m = /^L(\d+)([+-]\d+(?:\.\d+)?)?$/.exec(t);
    if (!m || !lines[+m[1]]) return null;
    return lines[+m[1]].at + (m[2] ? +m[2] : 0);
  };
  const timed = (list) => (list || []).map((c) => ({ ...c, t: time(c.t) })).filter((c) => c.t !== null)
    .map((c) => ({ ...c, t: round(Math.max(0, c.t)) })).sort((a, b) => a.t - b.t);
  const actorOf = (name) => Object.entries(def.actors).find(([k, a]) => k === name || [].concat(a.speaker || []).includes(name))?.[0] ?? null;
  const actors = Object.entries(def.actors).map(([key, a]) => ({
    id: key, at: a.at, face: a.face ?? 0, anim: a.anim || 'idle', sit: a.sit || 0, gaze: a.gaze ?? null,
    shirt: shirtOf(a.look, key), hidden: !!a.hidden,
  }));
  const props = Object.entries(def.props || {}).map(([key, p]) => ({
    id: key, kind: p.kind, at: [p.at[0], p.at[1], p.at[2] ?? 0], face: p.face || 0, hidden: !!p.hidden,
    foot: propFoot(p.kind) || null, low: CARRY_LOW.includes(p.kind),
  }));
  // keyframe pose clips have no counterpart on the box figures: the base animation carries the scene
  const cues = timed(def.cues).map(({ mood, delay, mirror, ...c }) => {
    if (c.anim && isClip(c.anim)) delete c.anim;
    if (c.sit === true) c.sit = def.actors[c.actor].sit || 0.46;
    else if (c.sit === false) c.sit = 0;
    return c;
  }).filter((c) => Object.keys(c).some((k) => !['t', 'actor', 'prop', 'dur', 'speed'].includes(k)));
  const shots = calmShots(timed(def.shots), duration).map(({ light, offscreen, on, dt, ...s }) => s);
  const fx = timed(def.fx).filter((f) => ['naam', 'sfx'].includes(f.fx))
    .map((f) => (f.fx === 'naam' ? { t: f.t, fx: 'name', text: cardKey(f.text), dur: f.dur || 2.6 } : { t: f.t, fx: 'sfx', kind: f.kind }));
  if (!shots.length || shots[0].t !== 0) throw new Error(`${id}: no shot at t = 0`);
  return {
    id, scenes: ids, duration: round(duration), ...(def.set ? { set: def.set } : {}), ...extra,
    lines: lines.map((l) => ({ scene: l.scene, line: l.line, at: round(l.at), dur: l.dur, actor: actorOf(l.speaker) })),
    actors, props, cues, shots, fx,
  };
}

const out = [];

// the opening: three acts over C00.1-3
{
  const ids = ['C00.1', 'C00.2', 'C00.3'];
  const all = timeline(ids, 0.5);
  const acts = openingActs(all);
  if (acts.length !== 3) throw new Error('opening: expected three acts');
  acts.forEach((a, i) => out.push(compile('opening-' + (i + 1), [ids[i]], a.def, a.lines, a.duration)));
}

// which scenes the story plays as a film: the scene stages and the outros; stage cues stay plain dialogue
const groups = [];
const HOME = { W1: 'friet', N2: 'duif', J1: 'post' };
for (const step of act.steps) {
  let scenes = 0;
  for (const stage of step.stages || []) {
    if (stage.kind !== 'scene' || step.id === 'M00') continue;
    groups.push({ step, ids: stage.scenes, key: scenes === 0 && step.kind === 'mission' ? step.id + '.intro' : stage.scenes[0] });
    scenes++;
  }
  if (step.outro?.length) groups.push({ step, ids: step.outro, key: step.id + '.outro' });
}

let quick = 0;
for (const { ids, key } of groups) {
  const lines = speakerNames(timeline(ids, 0.6));
  const duration = lines.at(-1).at + lines.at(-1).dur + 1.5;
  const spec = sceneSpec(key);
  let def = HOME[key] ? { ...flatScene(HOME[key], lines), set: 'flat' } : spec ? missionScene(key, lines, { looks }) : null;
  if (!def) {
    const npc = Object.entries(looks).find(([, q]) => lines.some((l) => l.speaker === q.name && !['Tammo', 'Tessa'].includes(q.name)));
    def = quickScene(lines, { npc: npc ? { key: npc[0], look: npc[1] } : null });
    quick++;
  }
  if (!def) throw new Error(`${key}: no staging`);
  let place;
  if (spec?.place?.at) {
    const [x, y] = wgsToWorld(spec.place.at[0], spec.place.at[1]);
    place = { x: round(x), y: round(y), facing: round((spec.place.facing || 0) * Math.PI / 180) };
  }
  out.push(compile(key, ids, def, lines, duration, place ? { place } : {}));
}

const dir = new URL('godot/data-src/cutscenes/', root);
writeFileSync(new URL('cutscenes.act1.json', dir), '{"format":1,"cutscenes":[\n' + out.map((c) => JSON.stringify(c)).join(',\n') + '\n]}\n');
const table_ = { 'cutscenes.skip': 'Enter: overslaan', ...Object.fromEntries(Object.entries(nameKeys).map(([text, key]) => [key, text])) };
writeFileSync(new URL('godot/text/cutscenes.nl.json', root), JSON.stringify(table_, null, 1) + '\n');
console.log(`${out.length} cutscenes (${quick} from the standard staging), ${out.reduce((n, c) => n + c.scenes.length, 0)} scenes`);
const verbs = (k) => [...new Set(out.flatMap((c) => c[k].flatMap((e) => (k === 'shots' ? [e.shot] : k === 'actors' ? [e.anim] : Object.keys(e)))))].join(' ');
console.log('shots', verbs('shots'), '| cue fields', verbs('cues'), '| anims', [...new Set(out.flatMap((c) => c.cues.map((q) => q.anim).filter(Boolean)))].join(' '));
process.exit(0);
