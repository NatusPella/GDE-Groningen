// Converts the six acts of the JavaScript game into the Godot story data.
// Usage: node godot/tools/story/convert.mjs
// Writes godot/data-src/story/{actN,dialogue.actN}.json and godot/text/story.nl.json. Every step carries its
// place in the story ("order"), so an act that is missing leaves a gap that the story walks over.
import fs from 'node:fs';
import { missions } from './missions.mjs';
import { fromDefs, extras } from './defs.mjs';
import { opening as addOpening, openingSteps } from './apply-opening.mjs';
import { godotOrder, godotStep, GODOT_CLOCKS, GODOT_LEADS, GODOT_SCENES, GODOT_TEXTS } from './godot-order.mjs';

// the parts of the JavaScript story arc per act
const ACTS = { 1: 'kop', 2: 'romp', 3: 'staart', 4: 'zuid', 5: 'ontzet', 6: 'nazomer' };

const root = new URL('../../../', import.meta.url);
const game = new URL('game/', root);
const load = (name) => import(new URL('js/' + name, game).href);
const json = (path) => JSON.parse(fs.readFileSync(new URL(path, game)));

const arc = await load('storyarc_nieuw.js');
const { isChainStep } = await load('career_chains_data.js');
const { STEP_PAY } = await load('story_pay.js');
const { FLAT_AT } = await load('flat_location.js');
const { wgsToWorld } = await load('rdnew.js');
const storytext = await load('storytext.js');
const kei = await load('keiroute.js');

const script = json('storydata/script.json');
// The opening is the film of game/js/openingfilm.js: its lines are the lines of C00.1-3 (the talk about the
// competition moved to the first ride there, banter.js).
const opening = await load('openingfilm.js');
for (const scene of script.scenes.filter((s) => /^C00\.[123]$/.test(s.id))) {
  scene.lines = opening.LINES.filter((l) => l.scene === scene.id).map((l) => ({
    speaker: l.speaker,
    text: l.text,
    channel: l.channel || 'stem',
    rec: 'lines',
    voice: l.speaker === 'Tessa' ? 'Anita' : l.speaker,
    clip: opening.FILM_VOICES[`${l.speaker}|${l.text}`],
  }));
}
storytext.setStoryData(script);
const manifests = Object.fromEntries(
  ['story', 'lines', 'banter'].map((r) => [r, json(`audio/voicelines/${r}/manifest.json`)]),
);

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
const speaker = (name) => key('speaker.' + slug(name), name);
const at = ([lat, lon], radius) => {
  const [x, y] = wgsToWorld(lat, lon);
  return { x: +x.toFixed(2), y: +y.toFixed(2), radius };
};

// game/js/achievements.js MISSION_GOALS, for the missions the story still plays (N is their place in that list)
const MEDALS = {
  M05: { record: 'mission:3', gold: 248, silver: 297, wanted: 1 },
  M16: { record: 'mission:6', gold: 110, silver: 138, wanted: 0 },
  M08: { record: 'mission:7', gold: 110, silver: 138, wanted: 0 },
};

const electives = new Set(arc.ELECTIVE_STEP_IDS);
const storyScenes = new Map(script.scenes.map((s) => [s.id, s]));
const authored = missions(kei);

// Lines written inside a mission definition instead of the script.
function inlineScene(id, lines) {
  storyScenes.set(id, {
    id,
    lines: lines.map(([who, line]) => ({
      speaker: who === 'T' ? 'Tammo' : 'Tessa',
      text: line,
      channel: 'stem',
      voice: who === 'T' ? 'Tammo' : 'Tessa',
      textOnly: true,
    })),
  });
  return id;
}

function missionStages(id, m) {
  return m.stages.map((stage, i) => {
    const k = `story.${id}.stage${i}`;
    const { inline, inlineCue, ...out } = stage;
    if (inline) out.scenes = [inlineScene(`${id}:stage${i}`, inline)];
    if (inlineCue) out.cues = [...(out.cues || []), inlineScene(`${id}:stage${i}`, inlineCue)];
    // the toast at the first tent is a film (data-src/cutscenes/cutscenes.act3-toast.json): the clock waits for it
    if (id === 'M16' && stage.kind === 'route') out.clockHold = 17;
    if (stage.ticks) out.ticks = stage.ticks.map((t, n) => key(`${k}.tick${n}`, t));
    if (stage.card)
      out.card = Object.fromEntries(Object.entries(stage.card).map(([f, v]) => [f, key(`${k}.card.${f}`, v)]));
    for (const field of ['label', 'reason', 'question', 'timeUp', 'hitText', 'say'])
      if (stage[field]) out[field] = key(`${k}.${field}`, stage[field]);
    if (stage.options) {
      out.options = stage.options.map((o, n) => {
        const [label, reply, extra] = Array.isArray(o) ? [o[0], o[1], {}] : [o.label, o.reply, o];
        return { ...extra, label: key(`${k}.option${n}`, label), reply: key(`${k}.reply${n}`, reply) };
      });
    }
    if (stage.fails) out.fails = fails(k, stage.fails);
    return out;
  });
}

const fails = (k, list) => list.map((f, n) => ({ signal: f.signal, reason: key(`${k}.fail${n}`, f.reason) }));

function activityStages(s) {
  const goal = s.goal;
  const label = (value) => key(`story.${s.id}.goal`, value);
  const scene = (id) => ({ kind: 'scene', scenes: [id] });
  switch (goal.type) {
    case 'opening':
      return [{ kind: 'scene', scenes: s.scenes }];
    // the second scene, Jelle's letter, plays after the credits (see the epilogue step)
    case 'afscheid':
      return [{ kind: 'scene', scenes: [goal.scene] }];
    case 'epilogue':
      return [{ kind: 'scene', scenes: s.scenes }];
    case 'shop':
      return [
        { kind: 'signal', signal: `arrive:shop:${goal.shop}`, count: 1, label: label(s.title) },
        { kind: 'scene', scenes: s.scenes },
      ];
    case 'kermis':
      return [{ kind: 'signal', signal: 'kermis:ride', count: 1, label: label(s.title) }];
    case 'dienst':
      return [
        { kind: 'goto', at: at(goal.at, goal.r), label: label(`Ga naar ${goal.to}`) },
        ...(goal.scene ? [scene(goal.scene)] : []),
        {
          kind: 'signal',
          signal: goal.job ? `sidejob:${goal.job}` : `telling:${goal.telling}`,
          count: goal.rounds || 1,
          label: key(`story.${s.id}.work`, s.title),
        },
        ...(goal.rang ? [scene(goal.rang)] : []),
      ];
    case 'reis': {
      // the other scenes of a trip are the talk on the way there; N5.2 is the visit to the notary after N5
      const talk = s.scenes.filter((id) => id !== goal.scene && id !== 'N5.2');
      return [
        {
          kind: 'goto',
          at: at(goal.at, goal.r),
          label: label(`Ga naar ${goal.to}`),
          ...(talk.length ? { cues: talk } : {}),
        },
        ...(goal.scene ? [scene(goal.scene)] : []),
        ...(s.scenes.includes('N5.2') ? [scene('N5.2')] : []),
      ];
    }
    case 'home':
      return [
        { kind: 'goto', at: at(FLAT_AT, 25), label: label('Ga naar de flat') },
        ...(s.homeScene ? [scene(s.homeScene.id)] : []),
      ];
    case 'landmarks':
      return [
        {
          kind: 'signal',
          signal: 'landmark',
          count: goal.n,
          distinct: true,
          at: at(goal.at, goal.r),
          label: label(`Zoek ${goal.n} herkenningspunten: ${goal.to}`),
        },
      ];
    case 'sideJob':
      return [{ kind: 'signal', signal: `sidejob:${goal.job}`, count: goal.rounds || 1, label: label(s.title) }];
    case 'padel':
      return [{ kind: 'signal', signal: 'padel', count: goal.rounds || 1, label: label(s.title) }];
    case 'egg':
      return [{ kind: 'signal', signal: 'egg', count: goal.n || 1, distinct: true, label: label(s.title) }];
    default:
      throw new Error(`step ${s.id}: unknown goal ${goal.type}`);
  }
}

const apps = storytext.appSchedule();
const emitted = new Set();

function convertStep(s, order, sceneIds) {
  const mission = s.kind === 'mission';
  const out = { id: s.id, order, kind: s.kind, title: key(`story.${s.id}.title`, s.title) };
  const who = (w) => (w === 'T' ? 'Tammo' : w === 'A' ? 'Tessa' : w);
  if (s.lead)
    Object.assign(out, {
      lead: key(`story.${s.id}.lead`, GODOT_LEADS[s.id] ?? s.lead[1]),
      leadSpeaker: speaker(who(s.lead[0])),
    });
  if (s.done) out.done = key(`story.${s.id}.done`, s.done[1]);
  if (isChainStep(s.id) || electives.has(s.id)) out.optional = true;
  const reward = mission ? s.reward || 0 : (STEP_PAY[s.id] ?? s.pay ?? 0);
  if (reward) out.reward = reward;
  if (s.minReward) out.minReward = s.minReward;
  if (mission) {
    const def = authored[s.id] ?? fromDefs(s);
    if (authored[s.id]) {
      // the hand-taken stages of act 1 get the instructions of the JavaScript definition
      const more = extras(s.title);
      for (const t of def.stages)
        Object.assign(t, Object.fromEntries(Object.entries(more.byLabel.get(t.label) || {}).filter(([, v]) => v)));
      const opening = def.stages.find((t) => t.kind !== 'scene');
      if (opening && !opening.card && more.card) opening.card = more.card;
      if (opening && !opening.say && more.say) opening.say = more.say;
      if (more.handBack) def.handBack = more.handBack;
    }
    const { stages, outro, fails: failing, timeUp, window, ...rest } = def;
    Object.assign(out, rest, { stages: missionStages(s.id, def), outro });
    if (def.handBack) out.handBack = key(`story.${s.id}.handBack`, def.handBack);
    if (MEDALS[s.id]) out.medal = MEDALS[s.id];
    if (timeUp) out.timeUp = key(`story.${s.id}.timeUp`, timeUp);
    if (failing) out.fails = fails(`story.${s.id}`, failing);
    if (window)
      out.window = {
        ...window,
        extend: key(`story.${s.id}.window.extend`, window.extend),
        reason: key(`story.${s.id}.window.reason`, window.reason),
      };
  } else out.stages = activityStages(s);
  if (GODOT_CLOCKS[s.id] !== undefined) out.stages.find((t) => t.kind === 'scene').clock = GODOT_CLOCKS[s.id];
  if (s.id === 'E') out.outro = ['h16-oudwoude.2'];

  const cues = [];
  for (const sc of script.scenes)
    if (sc.kind === 'radio' && sc.anchor?.step === s.id) cues.push({ when: sc.anchor.at, scene: sc.id });
  for (const b of arc.BRIDGES) if (b.after === s.id) cues.push({ when: 'after', scene: b.scene });
  if (cues.length) out.cues = cues;
  const messages = apps
    .filter((a) => a.step === s.id)
    .map((a, i) => ({ when: a.at, from: speaker(a.from), text: key(`story.${s.id}.app${i}`, a.text) }));
  if (messages.length) out.messages = messages;
  godotStep(out);

  const used = [
    ...cues.map((c) => c.scene),
    ...(out.outro || []),
    ...out.stages.flatMap((t) => [
      ...(t.scenes || []),
      ...(t.cues || []),
      ...(t.scenesByTag || []).map((c) => c.scene),
    ]),
  ];
  for (const id of used) sceneIds.add(id);
  return out;
}

// No minors (owner): a line the JavaScript game gives a child is said by an adult in the crowd, without its recording.
const CHILD = 'Kind in het publiek';

// Lines: the clip is found exactly like the JavaScript game does, under "<voice>|<text>" in the line's manifest.
// An id like "M06.3:4-9" is that part of a scene.
function convertScene(id) {
  const [, base, from, to] = id.match(/^(.*?)(?::(\d+)-(\d*))?$/);
  const sc = storyScenes.get(id) ?? storyScenes.get(base);
  if (!sc) throw new Error(`scene ${id} is not in script.json`);
  const lines = sc.lines
    .slice(from ?? 0, to ? Number(to) : sc.lines.length)
    .map((l, n) => [l, n + Number(from ?? 0)])
    .filter(([l]) => l.channel !== 'app-stil');
  return {
    id,
    lines: lines.map(([l, i]) => {
      const child = l.speaker === CHILD;
      const out = {
        speaker: speaker(child ? 'Iemand in het publiek' : l.speaker),
        text: key(`story.scene.${base === id ? id : base}.${i}`, l.text),
        channel: l.channel,
      };
      // a recording of the trailer voice lives outside the banks and names its path under game/
      const clip = l.textOnly || child ? null : (manifests[l.rec]?.[`${l.voice || l.speaker}|${l.text}`] ?? l.clip);
      if (!l.textOnly && !child && !clip) unrecorded.push(`${id}: ${l.speaker}: ${l.text}`);
      if (clip) out.clip = clip === l.clip ? clip.src : `audio/voicelines/${l.rec}/${clip.src}`;
      if (l.form?.cut) out.cut = l.form.cut;
      if (l.form?.pause) out.pause = l.form.pause;
      if (l.form?.ov) out.overlap = l.form.ov;
      out.seconds = +(clip?.dur ?? storytext.readingTime(l.text)).toFixed(2);
      return out;
    }),
  };
}

const write = (path, data) => fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
const unrecorded = [];
for (const [act, part] of Object.entries(ACTS)) {
  const sceneIds = new Set();
  const steps = godotOrder(arc.STEPS)
    .map((s, order) => [s, order])
    .filter(([s]) => s.part === part)
    .map(([s, order]) => convertStep(s, order, sceneIds));
  // scenes of a step that nothing above plays (replays and in-mission chatter) stay available by id
  for (const s of arc.STEPS.filter((s) => s.part === part))
    for (const id of s.scenes || []) if (storyScenes.has(id)) sceneIds.add(id);
  if (part === 'kop') {
    for (const s of script.scenes) if (s.act === 1) sceneIds.add(s.id);
    for (const id of GODOT_SCENES) sceneIds.add(id);
  }
  const scenes = [...sceneIds]
    .filter((id) => !emitted.has(id))
    .map(convertScene)
    .filter((s) => s.lines.length);
  for (const s of scenes) emitted.add(s.id);
  if (part === 'kop') {
    openingSteps(steps);
    addOpening(scenes, text);
  }
  write(`data-src/story/act${act}.json`, { format: 1, act: Number(act), steps });
  write(`data-src/story/dialogue.act${act}.json`, { format: 1, scenes });
  console.log(`act ${act}: ${steps.length} steps, ${scenes.length} scenes`);
}
for (const [id, value] of Object.entries(GODOT_TEXTS)) key(id, value);
// capitals that were put right by hand (Stad, the city) stay when the JavaScript text only differs in case
const previous = json('../godot/text/story.nl.json');
for (const [k, v] of Object.entries(text))
  if (previous[k] && previous[k] !== v && previous[k].toLowerCase() === v.toLowerCase()) text[k] = previous[k];
write('text/story.nl.json', Object.fromEntries(Object.entries(text).sort(([a], [b]) => a.localeCompare(b))));
console.log(`${Object.keys(text).length} texts, ${unrecorded.length} lines without a recording`);
for (const l of unrecorded) console.log('  ' + l);
