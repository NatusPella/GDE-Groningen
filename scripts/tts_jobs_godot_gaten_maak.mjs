// Records what scripts/godot_voice_lines.mjs finds missing (tts-gaten 0.75): writes
// scripts/tts_jobs_godot_gaten.json for scripts/tts_lines.py. A line that differs only in capitals from an
// existing take of the same speaker gets that take in the manifest. Calls no TTS service and reads no key.
//   node scripts/tts_jobs_godot_gaten_maak.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ALIASES, BANKS, REPO, godotGaps } from './godot_voice_lines.mjs';
import { styleOf, TAMMO_ACCENT as ACCENT } from './tts_cast.mjs';

const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
const gaps = godotGaps();

// the voice every speaker already has, from the logs of the takes
const cast = {};
for (const bank of fs.readdirSync(path.join(REPO, 'game/audio/voicelines'))) {
  const log = `game/audio/voicelines/${bank}/tts.json`;
  if (bank === 'test' || bank === 'trailer' || !fs.existsSync(path.join(REPO, log))) continue;
  for (const [key, e] of Object.entries(read(log))) {
    const who = key.split('|')[0];
    if (!e.voice || who.startsWith('~')) continue;
    cast[who] ??= {};
    cast[who][e.voice] ??= { n: 0, style: e.style };
    cast[who][e.voice].n++;
  }
}
const known = (who) => {
  const best = Object.entries(cast[who] ?? {}).sort((a, b) => b[1].n - a[1].n)[0];
  return best && { voice: best[0], style: best[1].style };
};
const SAME = {
  Mem: 'Mem Terpstra',
  OMA: 'Oma Trijntje',
  'Visboer Teun': 'Teun',
  'Snackbarhouder Rinus': 'Rinus',
  'Jutter Aukje': 'Aukje',
};

const FEMALE =
  /^(~f|Lieke|Fenna|De Natte Sok|De studente.*|Annechien.*|Gerbrich.*|Hiltje.*|Siena.*|Aafke.*|Roelina.*|Truus.*|Fenneke.*|Mevrouw.*|Boerin.*|Frituurbaas Ria|Feestcommissaris Lotte|Femke|Koe Grietje|OMA|buurvrouw|moeder|bruid|passant|snuffelaar|lezer|voerder|docent|Reiziger|Bewoner|Keukenchef Zoep|Planner Hunze Vrachtvervoer)$/;
const MEN = [
  'Achird',
  'Charon',
  'Sadachbia',
  'Umbriel',
  'Sadaltager',
  'Iapetus',
  'Algieba',
  'Zubenelgenubi',
  'Alnilam',
  'Schedar',
  'Puck',
  'Rasalgethi',
];
const WOMEN = [
  'Sulafat',
  'Vindemiatrix',
  'Autonoe',
  'Kore',
  'Laomedeia',
  'Despina',
  'Leda',
  'Erinome',
  'Aoede',
  'Gacrux',
];
const hashOf = (s) => crypto.createHash('sha1').update(s).digest();

function voiceOf(l) {
  const speaker = ALIASES[l.speaker] ?? l.speaker;
  const found =
    known(speaker) ??
    known(SAME[speaker]) ??
    // "Reinder Smeenge" is the Reinder that already has a voice
    speaker
      .split(' ')
      .map((w) => (w.length > 3 && !/^(Boer|Boerin|Meneer|Mevrouw|Visboer|Planner|Gids)$/.test(w) ? known(w) : null))
      .find(Boolean);
  if (found) return { ...found, who: speaker };
  if (speaker === 'radio')
    return {
      voice: 'Achernar',
      who: speaker,
      style: styleOf('Nederlandse radionieuwslezeres', 'zakelijk, zomers', ACCENT),
    };
  const female = l.female ?? FEMALE.test(speaker);
  const pool = female ? WOMEN : MEN;
  const voice = pool[hashOf(speaker)[0] % pool.length];
  return {
    voice,
    who: speaker,
    style: styleOf(`${female ? 'woman' : 'man'} from Groningen (${speaker})`, 'natuurlijk, in het moment', ACCENT),
  };
}

const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const lower = new Map();
for (const bank of BANKS) {
  const file = path.join(REPO, `game/audio/voicelines/${bank}/manifest.json`);
  if (!fs.existsSync(file)) continue;
  for (const [key, e] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8'))))
    lower.set(key.toLowerCase(), { ...e, bank });
}

const jobs = new Map();
const aliases = [];
for (const l of gaps) {
  const speaker = ALIASES[l.speaker] ?? l.speaker;
  const key = `${speaker}|${l.text}`;
  const same = lower.get(key.toLowerCase());
  if (same?.bank === 'lines') {
    aliases.push([key, same]);
    continue;
  }
  if (jobs.has(key)) continue;
  const v = voiceOf(l);
  // written Dutch is said as written: no dialect accent on a new take (owner 29-11)
  const style = v.style.replace(/^spoken in Gronings dialect[^;]*;/, `${ACCENT};`);
  jobs.set(key, {
    key,
    speaker,
    text: l.text,
    group: l.group,
    out: 'lines',
    lang: 'own',
    // a signature is read on screen, not aloud
    say: l.text.replace(/\s*–\s*[A-Z]\.$/, ''),
    file: `godot/${slug(speaker).slice(0, 24) || 'stem'}/${slug(l.text).slice(0, 32)}_${hashOf(key).toString('hex').slice(0, 8)}.mp3`,
    voice: v.voice,
    who: v.who,
    tag: '',
    style,
  });
}

if (aliases.length) {
  const file = path.join(REPO, 'game/audio/voicelines/lines/manifest.json');
  const man = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [key, e] of aliases) man[key] = { src: e.src, dur: e.dur };
  fs.writeFileSync(file, JSON.stringify(man, null, 0));
}
const out = [...jobs.values()];
if (out.length)
  fs.writeFileSync(path.join(REPO, 'scripts/tts_jobs_godot_gaten.json'), `${JSON.stringify(out, null, 1)}\n`);
const chars = out.reduce((n, j) => n + j.text.length, 0);
const usd = out.reduce((n, j) => n + (0.6 + j.text.length / 14) * 0.00015, 0);
console.log(`${out.length} clips, ${chars} chars, ${aliases.length} aliases, estimate $${usd.toFixed(3)}`);
