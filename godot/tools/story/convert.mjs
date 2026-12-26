// Converts act 1 of the JavaScript game into the Godot story data.
// Usage: node godot/tools/story/convert.mjs
// Writes godot/data-src/story/{act1,dialogue.act1}.json and godot/text/story.nl.json.
import fs from 'node:fs';
import { missions } from './missions.mjs';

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
storytext.setStoryData(script);
const manifests = Object.fromEntries(['story', 'lines', 'banter'].map((r) => [r, json(`audio/voicelines/${r}/manifest.json`)]));

const text = {};
const key = (id, value) => {
  if (text[id] !== undefined && text[id] !== value) throw new Error(`text key ${id} used twice`);
  text[id] = value;
  return id;
};
const slug = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const speaker = (name) => key('speaker.' + slug(name), name);
const at = ([lat, lon], radius) => {
  const [x, y] = wgsToWorld(lat, lon);
  return { x: +x.toFixed(2), y: +y.toFixed(2), radius };
};

const actSteps = arc.STEPS.filter((s) => s.part === 'kop');
const authored = missions(kei);

function missionStages(id, m) {
  return m.stages.map((stage, i) => {
    const k = `story.${id}.stage${i}`;
    const out = { ...stage };
    if (stage.label) out.label = key(k + '.label', stage.label);
    if (stage.reason) out.reason = key(k + '.reason', stage.reason);
    if (stage.question) out.question = key(k + '.question', stage.question);
    if (stage.options) out.options = stage.options.map(([label, reply], o) => ({ label: key(`${k}.option${o}`, label), reply: key(`${k}.reply${o}`, reply) }));
    return out;
  });
}

function activityStages(s) {
  const goal = s.goal;
  const label = (value) => key(`story.${s.id}.goal`, value);
  const scene = (id) => ({ kind: 'scene', scenes: [id] });
  switch (goal.type) {
    case 'opening': return [{ kind: 'scene', scenes: s.scenes }];
    case 'afscheid': return [{ kind: 'scene', scenes: s.scenes }];
    case 'reis': return [{ kind: 'goto', at: at(goal.at, goal.r), label: label(`Ga naar ${goal.to}`) }, ...(goal.scene ? [scene(goal.scene)] : [])];
    case 'home': return [{ kind: 'goto', at: at(FLAT_AT, 25), label: label('Ga naar de flat') }, ...(s.homeScene ? [scene(s.homeScene.id)] : [])];
    case 'landmarks': return [{ kind: 'signal', signal: 'landmark', count: goal.n, distinct: true, at: at(goal.at, goal.r), label: label(`Zoek ${goal.n} herkenningspunten: ${goal.to}`) }];
    case 'sideJob': return [{ kind: 'signal', signal: `sidejob:${goal.job}`, count: goal.rounds || 1, label: label(s.title) }];
    case 'padel': return [{ kind: 'signal', signal: 'padel', count: goal.rounds || 1, label: label(s.title) }];
    case 'egg': return [{ kind: 'signal', signal: 'egg', count: goal.n || 1, distinct: true, label: label(s.title) }];
    default: throw new Error(`step ${s.id}: unknown goal ${goal.type}`);
  }
}

const apps = storytext.appSchedule();
const sceneIds = new Set(script.scenes.filter((s) => s.act === 1).map((s) => s.id));

const steps = actSteps.map((s) => {
  const mission = s.kind === 'mission';
  const def = mission ? authored[s.id] : null;
  const out = { id: s.id, kind: s.kind, title: key(`story.${s.id}.title`, s.title) };
  if (s.lead) Object.assign(out, { lead: key(`story.${s.id}.lead`, s.lead[1]), leadSpeaker: speaker(s.lead[0] === 'T' ? 'Tammo' : 'Tessa') });
  if (s.done) out.done = key(`story.${s.id}.done`, s.done[1]);
  if (isChainStep(s.id)) out.optional = true;
  const reward = mission ? s.reward || 0 : STEP_PAY[s.id] ?? s.pay ?? 0;
  if (reward) out.reward = reward;
  if (s.minReward) out.minReward = s.minReward;
  if (mission && !def) out.built = false;
  else if (mission) {
    const { stages, outro, ...rest } = def;
    Object.assign(out, rest, { stages: missionStages(s.id, def), outro });
  } else out.stages = activityStages(s);

  const cues = [];
  for (const sc of script.scenes) if (sc.kind === 'radio' && sc.anchor?.step === s.id) cues.push({ when: sc.anchor.at, scene: sc.id });
  for (const b of arc.BRIDGES) if (b.after === s.id) cues.push({ when: 'after', scene: b.scene });
  if (cues.length) out.cues = cues;
  const messages = apps.filter((a) => a.step === s.id).map((a, i) => ({ when: a.at, from: speaker(a.from), text: key(`story.${s.id}.app${i}`, a.text) }));
  if (messages.length) out.messages = messages;

  for (const id of [...cues.map((c) => c.scene), ...(out.outro || []), ...(out.stages || []).flatMap((t) => [...(t.scenes || []), ...(t.cues || [])])]) sceneIds.add(id);
  return out;
});

// Lines: the clip is found exactly like the JavaScript game does, under "<voice>|<text>" in the line's manifest.
const scenes = [...sceneIds].map((id) => {
  const sc = script.scenes.find((s) => s.id === id);
  if (!sc) throw new Error(`scene ${id} is not in script.json`);
  const lines = sc.lines.filter((l) => l.channel !== 'app-stil').map((l, i) => {
    const out = { speaker: speaker(l.speaker), text: key(`story.scene.${id}.${i}`, l.text), channel: l.channel };
    const clip = l.textOnly ? null : manifests[l.rec]?.[`${l.voice || l.speaker}|${l.text}`];
    if (!l.textOnly && !clip) throw new Error(`${id}: no clip for ${l.speaker}: ${l.text}`);
    if (clip) out.clip = `audio/voicelines/${l.rec}/${clip.src}`;
    out.seconds = +(clip?.dur ?? storytext.readingTime(l.text)).toFixed(2);
    return out;
  });
  return { id, lines };
}).filter((s) => s.lines.length);

const write = (path, data) => fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
write('data-src/story/act1.json', { format: 1, act: 1, steps });
write('data-src/story/dialogue.act1.json', { format: 1, scenes });
write('text/story.nl.json', Object.fromEntries(Object.entries(text).sort(([a], [b]) => a.localeCompare(b))));
console.log(`${steps.length} steps (${steps.filter((s) => s.built !== false).length} built), ${scenes.length} scenes, ${Object.keys(text).length} texts`);
