// Voices for the lines the Godot port got after round 16: acquaintances, the hitchhiker and the farmer (#1677, #1434).
// Writes scripts/tts_jobs_godot_stemmen.json for scripts/tts_lines.py. Calls no TTS service and reads no key.
//   node scripts/tts_godot_stemmen_maak.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { langOf, styleOf, TAMMO_ACCENT as ACCENT } from './tts_cast.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
const texts = {};
for (const f of fs.readdirSync(path.join(REPO, 'godot/text')).filter((f) => f.endsWith('.nl.json')))
  Object.assign(texts, read(`godot/text/${f}`));
// lines of the farm branch (godot/boeren) that are not in these tables yet
const EXTRA = {
  'countryside.farmer.stolen': 'Hé, dat is mijn trekker! Blijf staan!',
  'living.known.familiar': 'Moi! Jij weer.',
  'living.known.friend.0': 'Daar ben je weer!',
  'living.known.friend.1': 'Moi! Lang niet gezien?',
  'living.known.friend.2': 'Alles goed met je?',
};
for (const [id, text] of Object.entries(EXTRA)) texts[id] ??= text;

const manifest = read('game/audio/voicelines/lines/manifest.json');
const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
const jobs = new Map();
function add(group, speaker, id, voice, who, text = texts[id]) {
  const key = `${speaker}|${text}`;
  // a run of this list adds to the manifest: its own takes stay in the list, tts_lines.py skips them
  if (jobs.has(key) || (manifest[key] && !manifest[key].src.includes('/st_'))) return;
  const tag = 'natuurlijk, in het moment';
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 8);
  jobs.set(key, {
    key,
    speaker,
    text,
    group,
    textKey: id,
    out: 'lines',
    lang: langOf(ACCENT),
    say: text,
    file: `bubbles/${speaker[1]}/st_${slug(text).slice(0, 32)}_${hash}.mp3`,
    voice,
    who,
    tag,
    style: styleOf(who, tag, ACCENT),
  });
}

const PERSON = {
  '~m': 'man from Groningen who knows you from the street',
  '~f': 'woman from Groningen who knows you from the street',
};
// one voice per sort for everything an acquaintance says, so they do not change voice from line to line
for (const id of Object.keys(texts).filter((k) =>
  /^acq\.(greet|react|group|favour|phone\.call)\.|^living\.known\.(familiar|friend)/.test(k),
)) {
  add('acquaintances', '~m', id, 'Iapetus', PERSON['~m']);
  add('acquaintances', '~f', id, 'Despina', PERSON['~f']);
}

// one voice per story and sort: a ride is told by one person
const HITCH_M = ['Achird', 'Charon', 'Sadachbia', 'Umbriel', 'Sadaltager'];
const HITCH_F = ['Sulafat', 'Vindemiatrix', 'Autonoe', 'Kore', 'Laomedeia'];
for (const id of Object.keys(texts).filter((k) => /^hitch\.(ask|left|story|thanks)/.test(k))) {
  const story = Number(id.split('.')[2] ?? 0);
  // a sentence with a place name in it is not recorded: the game says the rest of the line (Main.Folk.cs)
  const text = texts[id]
    .split(/(?<=[.?!]) +/)
    .filter((s) => !s.includes('{'))
    .join(' ');
  if (!text) continue;
  add('hitch', '~m', id, HITCH_M[story], 'man from Groningen who is hitching a ride', text);
  add('hitch', '~f', id, HITCH_F[story], 'woman from Groningen who is hitching a ride', text);
}
add('farmer', '~m', 'countryside.farmer.stolen', 'Alnilam', 'angry farmer from Groningen, shouting across the field');

const out = [...jobs.values()];
fs.writeFileSync(path.join(REPO, 'scripts/tts_jobs_godot_stemmen.json'), `${JSON.stringify(out, null, 1)}\n`);
const chars = out.reduce((n, j) => n + j.text.length, 0);
const usd = out.reduce((n, j) => n + (0.6 + j.text.length / 14) * 0.00015, 0);
console.log(`${out.length} clips, ${chars} chars, estimate $${usd.toFixed(3)}`);
