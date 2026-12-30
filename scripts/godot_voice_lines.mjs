// Every line of the Godot port that is meant to be heard, with the speaker the game looks it up under, and the
// lookup of godot/src/Gde.Game/Audio/Pure/VoiceIndex.cs. Used by voice_coverage.mjs (a gap fails) and by
// tts_jobs_godot_gaten_maak.mjs (what still has to be recorded). Reads files only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
const list = (dir) =>
  fs
    .readdirSync(path.join(REPO, dir), { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.json'));

export const BANKS = ['lines', 'radio', 'atc', 'jobs', 'sms', 'hints', 'story', 'banter', 'dayroutine', 'loopbaan'];

// the same table as VoiceIndex.Aliases
export const ALIASES = {
  Tessa: 'Anita',
  Berend: 'Berend Bos',
  Jelle: 'Jelle Terpstra',
  Verteller: 'Anita',
  Bert: 'Duivenmelker Bert',
  Dries: 'Chauffeur Dries Oltmans',
  Veldkamp: 'Meneer Veldkamp',
  'Rikus (radio)': 'Rikus',
};

export function texts() {
  const all = {};
  for (const f of fs.readdirSync(path.join(REPO, 'godot/text')).filter((f) => f.endsWith('.nl.json')))
    Object.assign(all, read(`godot/text/${f}`));
  return all;
}

const bare = (s) => s.replace(/(?<!\p{L})'([tTnN])(?= )/gu, '$1');
export const unquoted = (s) => {
  const t = s.trim();
  return t.length > 2 && /^["“‘]/.test(t) && /["”’]$/.test(t) ? t.slice(1, -1) : t;
};

export function index() {
  const exact = new Set();
  const byText = new Set();
  for (const bank of BANKS) {
    const file = `game/audio/voicelines/${bank}/manifest.json`;
    if (!fs.existsSync(path.join(REPO, file))) continue;
    for (const [key, entry] of Object.entries(read(file))) {
      if (key.startsWith('Kind|') || !entry?.src) continue;
      const bar = key.indexOf('|');
      exact.add(key);
      if (bar < 0) continue;
      byText.add(key.slice(bar + 1));
      if (key[bar + 1] === '…') exact.add(key.slice(0, bar + 1) + key.slice(bar + 2).trimStart());
    }
  }
  const has = (speaker, text) => exact.has(`${speaker}|${text}`) || exact.has(bare(`${speaker}|${text}`));
  const find = (speaker, text) => has(speaker, text) || (!!ALIASES[speaker] && has(ALIASES[speaker], text));
  const findText = (text) => byText.has(text) || byText.has(bare(text));
  return { find, findText };
}

// "Name: rest" as ShownText reads it
export function split(shown) {
  const colon = shown.indexOf(': ');
  if (colon < 2 || colon > 40) return { name: '', said: unquoted(shown) };
  return { name: shown.slice(0, colon), said: unquoted(shown.slice(colon + 2)) };
}

/**
 * The lines, most heard first. `speaker` is the name in the manifest key, `said` the text of the key, `by` how the
 * game finds it: 'speaker' (speaker and text) or 'text' (any speaker).
 */
export function godotLines() {
  const T = texts();
  const out = [];
  const seen = new Set();
  function add(group, speaker, text, by = 'speaker', female = null) {
    // templates cannot be recorded; a child is never voiced
    if (!text || /\{|\}/.test(text) || speaker === 'Kind') return;
    const key = `${by === 'text' ? '' : speaker}|${text}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ group, speaker, text, by, female });
  }
  const name = (id) => T[id] ?? id;
  const known = new Set([
    ...Object.keys(T)
      .filter((k) => k.startsWith('speaker.'))
      .map((k) => T[k]),
    'Klant',
    'Reiziger',
    'Bewoner',
    'Gast',
    'Magazijnier',
    'Passagier',
    'Kustwacht hier',
    'Meeuw',
    'Eerstejaars',
    'Fatbiker',
    'Chauffeur',
    'Zeehond',
    'Museum',
    'Roelfien (radio)',
    'Jelmer',
    'Durk',
  ]);
  /** A line of a notice or balloon: the name in front is the speaker, the rest is said. */
  function shown(group, id, speaker, female = null) {
    if (!T[id]) return;
    const s = split(T[id]);
    // a colon in a sentence is not a name
    if (s.name && known.has(s.name)) add(group, s.name, s.said, 'text', female);
    else add(group, speaker, unquoted(T[id]), 'text', female);
  }
  const ids = (re) => Object.keys(T).filter((k) => re.test(k));

  const story = list('godot/data-src/story').map((f) => [f, read(`godot/data-src/story/${f}`)]);
  const steps = story.flatMap(([, d]) => d.steps ?? []);
  const sides = read('godot/data-src/story/sides.json').sides;
  const sideOf = Object.fromEntries(sides.map((s) => [s.id, name(s.from)]));

  // the buddy on the phone
  for (const s of steps) if (s.lead && s.leadSpeaker) add('lead', name(s.leadSpeaker), T[s.lead]);

  // street scenes
  for (const id of ids(/^services\.scene\..+\.\d+$/)) {
    const role = id.split('.')[3];
    add('scene', role, T[id], 'text', /vrouw|moeder|oma|dame|meid|zus|juf/.test(role) ? true : null);
  }

  // side stories
  for (const [, d] of story)
    for (const scene of d.scenes ?? [])
      for (const l of scene.lines ?? [])
        if (!l.clip) add(scene.id.includes(':') ? 'side' : 'story', name(l.speaker), T[l.text]);
  for (const id of ids(
    /^sidestory\.[a-z]+\.(stage\d+\.(question|reply\d+)|bark\d+)$|^sidefollow\.[a-z]+\.(visit|call)$|^sidestory\.[a-z]+\.message$/,
  ))
    shown('side', id, sideOf[id.split('.')[1]] ?? 'Anita');

  // side jobs
  const flavor = read('godot/data-src/sidejobs/flavor.json');
  const walk = (o, f) => {
    if (!o || typeof o !== 'object') return;
    f(o);
    for (const v of Object.values(o)) walk(v, f);
  };
  walk(flavor, (o) => {
    if (o.boss && Array.isArray(o.intro)) for (const id of o.intro) add('boss', name(o.boss), T[id]);
  });
  for (const id of ids(/^sidejobs\.flavor\.[a-z]+\.beat\.client\.\d+$|^sidejobs\.fare\..+\.board$/))
    shown('client', id, '~m');

  // messages of characters: read aloud (VoiceIndex.TryFindMessage)
  const messages = [];
  for (const [, d] of story)
    walk(d, (o) => {
      if (typeof o.from === 'string' && typeof o.text === 'string') messages.push([o.from, o.text]);
    });
  walk(read('godot/data-src/town/town.json'), (o) => {
    if (typeof o.from === 'string' && typeof o.text === 'string') messages.push([o.from, o.text]);
  });
  for (const id of ids(/^beppe\.(echo\..+|invite)$/)) messages.push(['speaker.tammo', id]);
  for (const id of ids(/^beppe\.echo\.e-m16$/)) messages.push(['speaker.tessa', id]);
  for (const id of ids(/^story\.jelle\.offer\.\d+$/)) messages.push(['speaker.jelle-terpstra', id]);
  for (const [from, id] of messages) {
    if (!T[id] || /^(diary|echo\.paper|worldend)/.test(id)) continue;
    const sender = name(from).trim().split(/[·(]/)[0].trim();
    add(
      'message',
      sender,
      T[id]
        .replace(/^KIEKDOAR( MELDT)?:[ ]*/i, '')
        .replace(/[ ]*[(][+]?€[ ]?[0-9.,]+[)]$/, '')
        .trim(),
    );
  }

  // notices, briefing, edges, rival, calls and the rest: said as they stand on screen
  for (const id of ids(/^story\.world\.beat\./)) shown('beat', id, 'Anita');
  for (const id of ids(/^brief\.[^.]+\.(moment\d+|verdict)$/)) shown('brief', id, 'Anita');
  for (const id of ids(/^story\.drachten\.(?!title|goal)/)) shown('drachten', id, 'Anita');
  for (const id of ids(/^story\.edge\./)) shown('edge', id, 'Anita');
  for (const id of ids(/^business\.rival\.quote\./)) add('rival', 'Anita', T[id], 'text');
  for (const id of ids(/^phone\.react\./)) {
    const who = id.split('.')[3];
    add(
      'react',
      { berend: 'Berend Bos', buddy: 'Anita', garage: 'Henk', jelle: 'Jelle Terpstra', mam: 'Mam' }[who] ?? 'Anita',
      T[id],
      'text',
    );
  }
  for (const id of ids(/^vervoer\.back\./)) shown('other', id, 'Anita');
  shown('other', 'folk.conductor.fine', '~m');
  shown('other', 'folk.conductor.machine', '~m');
  shown('other', 'folk.conductor.searching', '~m');
  shown('other', 'street.victim.bike.1', '~m');
  shown('other', 'street.victim.bike.2', '~f');

  // context talk: the recording comes with the line, or is found by its text
  const talk = read('godot/data-src/talk/lines.json').banks;
  for (const [bank, lines] of Object.entries(talk))
    if (/^bark\.(placelines|ovhintlines|streetbarks)/.test(bank))
      for (const l of lines) if (!l.clip) add('talk', 'Anita', T[l.text], 'text');

  // thuisdagen and the pools that name a speaker
  const voice = read('godot/data-src/audio/voice.json');
  walk(voice.routine, (o) => {
    if (typeof o.w === 'string' && typeof o.t === 'string')
      add('routine', o.w, T[o.t] ?? (o.t.includes(' ') ? o.t : undefined));
  });
  for (const id of ids(/^audio\.talk\.cowSays\./)) add('radio', 'Koe Grietje', T[id]);
  for (const id of ids(/^audio\.news\./)) add('radio', 'radio', T[id], 'text');
  const moments = read('godot/data-src/economy/moments.json');
  for (const [script, who] of Object.entries(moments))
    for (const [i, w] of who.entries()) add('career', name(w), T[`eco.career.${script}.${i}`]);
  for (const lines of Object.values(voice.pools))
    for (const l of lines) {
      const who = l.w.split(',')[0];
      if (T[l.t] && !who.startsWith('~') && who !== 'Tammo' && who !== 'Anita') add('pool', who, T[l.t]);
    }
  return out;
}

export function godotGaps() {
  const { find, findText } = index();
  return godotLines().filter(
    (l) => !(l.by === 'text' ? findText(l.text) || find(l.speaker, l.text) : find(l.speaker, l.text)),
  );
}
