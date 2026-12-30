// The lines that changed or had no recording after the review of the first half hour (#1434, #1617):
// writes scripts/tts_jobs_eerste_halfuur.json for scripts/tts_lines.py. Calls no TTS service and reads no key.
//   node scripts/tts_jobs_eerste_halfuur_maak.mjs
//   python3 scripts/tts_lines.py --jobs scripts/tts_jobs_eerste_halfuur.json --budget 0.5
import fs from 'node:fs';
import { DUO, GRO_ACCENT, langOf, styleOf, TAMMO_ACCENT as PLAIN } from './tts_cast.mjs';

const root = new URL('../', import.meta.url);
const json = (f) => JSON.parse(fs.readFileSync(new URL(f, root)));
const text = json('godot/text/story.nl.json');
const scenes = [1, 2].flatMap((n) => json(`godot/data-src/story/dialogue.act${n}.json`).scenes);

// Tammo and Tessa as everywhere; the others with their own voice, in plain Dutch (owner 29-11)
const CAST = {
  Tammo: DUO.Tammo,
  Anita: DUO.Anita,
  Jelmer: { voice: 'Puck', who: 'jonge streamer uit Groningen, hyper', accent: PLAIN },
  Sjoerd: { voice: 'Umbriel', who: 'Groningse wedstrijdleider, droog', accent: PLAIN },
  Agent: { voice: 'Sadachbia', who: 'man from Groningen (Agent)', accent: GRO_ACCENT },
  '~m': { voice: 'Alnilam', who: 'Groningse agent', accent: GRO_ACCENT },
};
const SPEAKERS = {
  'speaker.tammo': 'Tammo',
  'speaker.tessa': 'Anita',
  'speaker.streamer': 'Jelmer',
  'speaker.sjoerd': 'Sjoerd',
};

const jobs = [];
function job(speaker, line, tag, out = 'lines', extra = {}) {
  const c = CAST[speaker];
  const slug = line
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  const hash = [...`${speaker}|${line}`]
    .reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0, 2166136261)
    .toString(16)
    .padStart(8, '0');
  const folder = speaker === '~m' ? 'bubbles/m' : speaker.toLowerCase();
  jobs.push({
    key: `${speaker}|${line}`,
    speaker,
    text: line,
    group: 'eerste-halfuur',
    out,
    lang: langOf(c.accent),
    say: line,
    file: `${folder}/eh_${slug}_${hash}.mp3`,
    voice: c.voice,
    who: c.who,
    tag,
    style: styleOf(c.who, tag, c.accent),
    ...extra,
  });
}

/** The line of a scene, by its text key. */
function scene(key, tag) {
  const line = scenes.flatMap((s) => s.lines).find((l) => l.text === key);
  if (!line) throw new Error(`no line ${key}`);
  job(SPEAKERS[line.speaker], text[key], tag);
}
scene('story.scene.C00.3.12', 'praktisch, helder');
scene('story.scene.M01.1.10', 'opgewekt, snel');
scene('story.scene.M01.2.0', 'opgewonden, snel');
scene('story.scene.M01.2.2', 'warm, grinnikend');
scene('story.scene.M01.6.9', 'plagend, zelfverzekerd');
scene('story.scene.M02.5.4', 'droog');
scene('story.scene.M03.4.12', 'nuchter, vastbesloten');
scene('story.scene.M05.1.1', 'enthousiast, snel');
scene('story.scene.M05.3.10', 'droog, zachtjes');
for (const id of ['M06:stage1', 'M06:stage14']) {
  const found = scenes.find((s) => s.id === id);
  if (!found) throw new Error(`no scene ${id}`);
  for (const l of found.lines)
    job(SPEAKERS[l.speaker], text[l.text], id === 'M06:stage1' ? 'gedempt, gespannen' : 'gehaast, roepend');
}
// the goal of a stage is read by whoever is the companion
for (const key of ['story.M02.stage1.say', 'story.M03.stage6.say'])
  for (const speaker of ['Tammo', 'Anita']) job(speaker, text[key], 'natuurlijk, in het moment', 'hints');
for (const speaker of ['Agent', '~m']) job(speaker, 'Blief stoan!', 'streng, bevelend, schreeuwend');

fs.writeFileSync(new URL('scripts/tts_jobs_eerste_halfuur.json', root), `${JSON.stringify(jobs, null, 1)}\n`);
const usd = jobs.reduce((n, j) => n + (0.6 + j.text.length / 14) * 0.00015, 0);
console.log(`${jobs.length} clips, estimate $${usd.toFixed(3)}`);
