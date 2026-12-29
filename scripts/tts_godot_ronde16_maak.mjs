// Voice round 16: the lines of the Godot port that somebody says but nobody recorded.
// Writes scripts/tts_jobs_godot_ronde16.json for scripts/tts_lines.py. Calls no TTS service and reads no key.
//   node scripts/tts_godot_ronde16_maak.mjs          write the job list and print the counts
//   node scripts/tts_godot_ronde16_maak.mjs --list   also print every job
// Once clips exist, `node godot/tools/story/talk.mjs` links the ones of the line banks.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { langOf, styleOf, TAMMO_ACCENT as STANDAARD } from './tts_cast.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = 'scripts/tts_jobs_godot_ronde16.json';
const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
const list = (dir) => fs.readdirSync(path.join(REPO, dir));

const texts = {};
for (const f of list('godot/text').filter((f) => f.endsWith('.nl.json'))) Object.assign(texts, read(`godot/text/${f}`));

// ---- what is recorded already, and how every speaker sounds

const recorded = new Set();
const recordedText = new Set();
const takes = {};
const VOICES = 'game/audio/voicelines';
for (const bank of list(VOICES)) {
  const manifest = `${VOICES}/${bank}/manifest.json`;
  const log = `${VOICES}/${bank}/tts.json`;
  // a run of this list adds to the manifests: its own takes stay in the list, tts_lines.py skips them
  if (fs.existsSync(path.join(REPO, manifest)))
    for (const [key, entry] of Object.entries(read(manifest))) {
      if (entry.src?.includes('/r16_')) continue;
      recorded.add(key);
      if (!key.startsWith('~')) recordedText.add(key.slice(key.indexOf('|') + 1));
    }
  if (fs.existsSync(path.join(REPO, log)))
    for (const [key, take] of Object.entries(read(log))) {
      if (!take.voice || take.src?.includes('/r16_')) continue;
      const name = key.slice(0, key.indexOf('|'));
      takes[name] ??= [];
      takes[name].push(take);
    }
}

const ALIAS = { Tessa: 'Anita', Berend: 'Berend Bos', Jelle: 'Jelle Terpstra' };
const HERO = ['Tammo', 'Anita'];
// the same person under another name: cast as before, the key keeps the name the game asks for
const SAME = {
  Klaas: 'Kapitein Klaas',
  Bert: 'Duivenmelker Bert',
  Aaltje: 'Koe Aaltje',
  Grietje: 'Koe Grietje',
};
// cast by the JavaScript game, which shows these lines without a recording (funlines.js)
const CANON = {
  Hilje: ['Despina', 'old farmer woman from Groningen, quick-witted'],
  Jan: ['Zubenelgenubi', 'loud, jovial fairground boss behind the microphone of the bumper cars'],
};
const CANON_BANK = { Roelf: ['Charon', 'old farmer from Groningen on his yard, sober and dry'] };
// briefing moments that describe what happens instead of being said, or mix two speakers
const NARRATION = new Set(
  [
    'M04.moment0',
    'M05.moment0',
    'M07.moment0',
    'M07.verdict',
    'M08.moment0',
    'M09.verdict',
    'M10.moment0',
    'M10.verdict',
    'M11.moment0',
  ].map((k) => `brief.${k}`),
);
const BUBBLES = ['~m', '~f'];
// Orus is Tammo and Callirrhoe is Tessa: new characters never get those
const MALE = ['Sadaltager', 'Iapetus', 'Charon', 'Rasalgethi', 'Sadachbia', 'Achird', 'Alnilam', 'Umbriel'];
const FEMALE = ['Despina', 'Sulafat', 'Vindemiatrix', 'Erinome', 'Autonoe', 'Kore', 'Achernar', 'Laomedeia'];
const WOMEN =
  /Roos|Yara|Janna|Annelies|Marijke|Hilje|Hillie|Sien\b|Siena|Aukje|studente|Nienke|Annemiek|Lieke|Fenna|Roelina|Iris|Hanneke|Mirjam|Wilma|Noor|Boerin|Mevrouw|juf|Lotte|Femke|Anje|Aafke|Truus|Gerbrich|Hiltje|Fenneke|Sanne|Marit|Tineke|Ria|Griet|Geesje|Mam\b|Oma|Tante|Sofie|Lisa|Emma|Anna|Els|Jantje|Wietske|Froukje|Marloes|Ineke|Joke|Karin|Linda|Nynke|Renske|Saskia|Ymke/;
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');
const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
const mode = (values) => {
  const n = new Map();
  for (const v of values) n.set(v, (n.get(v) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
};
const pick = (pool, key) => pool[parseInt(hash(key).slice(0, 8), 16) % pool.length];

const casting = new Map();
function cast(speaker, key) {
  if (speaker.startsWith('~')) {
    const f = speaker === '~f';
    return {
      voice: pick(f ? FEMALE : MALE, key),
      who: `${f ? 'woman' : 'man'} from Groningen in the street`,
      accent: STANDAARD,
    };
  }
  if (casting.has(speaker)) return casting.get(speaker);
  if (CANON[speaker]) return { voice: CANON[speaker][0], who: CANON[speaker][1], accent: STANDAARD };
  const own = takes[speaker] ?? takes[SAME[speaker]];
  let c;
  if (own) {
    const voice = mode(own.map((t) => t.voice));
    const style = mode(own.filter((t) => t.voice === voice && t.style).map((t) => t.style.replace(/\s*Tone:.*$/s, '')));
    const at = style?.indexOf('; ') ?? -1;
    const who = at < 0 ? speaker : style.slice(at + 2).replace(/\.$/, '');
    // a Frisian keeps the accent of the earlier takes, everyone else reads the standard Dutch text as written
    const accent = at >= 0 && /Frisian|Fries/i.test(style.slice(0, at)) ? style.slice(0, at) : STANDAARD;
    c = { voice, who, accent };
  } else {
    const f = WOMEN.test(speaker);
    c = {
      voice: pick(f ? FEMALE : MALE, speaker),
      who: `${f ? 'woman' : 'man'} from Groningen (${speaker})`,
      accent: STANDAARD,
      isNew: true,
    };
  }
  casting.set(speaker, c);
  return c;
}

// ---- collect

const jobs = new Map();
const stats = { templated: new Set(), unused: new Set(), silent: new Set(), mixed: new Set(), covered: 0 };

// every speaker the text tables or an earlier round know, for "Name: sentence"
const names = new Set([
  ...Object.keys(takes),
  ...Object.keys(ALIAS),
  'Toren',
  'Instructeur Wolkje',
  'Eigenaar',
  'Agent',
]);
for (const [key, value] of Object.entries(texts))
  if (/^speaker\.[a-z0-9-]+$/.test(key) || /\.who$/.test(key)) names.add(value);
for (const skip of ['Chat', 'Doel', 'Omroep', 'Systeem']) names.delete(skip);

const unquote = (s) => s.replace(/^["“‘](.*)["”’]$/s, '$1');
function split(value) {
  const m = value.match(/^([^:"]{2,30}): +(.+)$/s);
  return m && names.has(m[1]) ? { speaker: m[1], text: unquote(m[2]) } : { speaker: null, text: unquote(value) };
}

function add(group, speakers, id, spoken, tag = 'natuurlijk, in het moment', casted) {
  const raw = texts[id] ?? id;
  const parts = split(raw);
  if ([...NARRATION].some((k) => texts[k] && split(texts[k]).text === parts.text)) return void stats.mixed.add(id);
  const text = spoken ?? parts.text;
  if (text.startsWith('Chat:')) return;
  if (/\{[^}]*\}/.test(text)) return void stats.templated.add(id);
  for (const name of [parts.speaker ?? speakers].flat().flatMap((s) => s?.split(',') ?? [])) {
    if (!name) continue;
    const speaker = ALIAS[name] ?? name;
    const key = `${speaker}|${text}`;
    if (jobs.has(key)) continue;
    if (
      recorded.has(key) ||
      (!casted && !speaker.startsWith('~') && !HERO.includes(speaker) && recordedText.has(text))
    ) {
      stats.covered++;
      continue;
    }
    const c = casted ?? cast(speaker, key);
    const dir = speaker.startsWith('~') ? `bubbles/${speaker[1]}` : slug(speaker);
    jobs.set(key, {
      key,
      speaker,
      text,
      group,
      textKey: id,
      newVoice: c.isNew || undefined,
      out: 'lines',
      lang: langOf(c.accent),
      say: text,
      file: `${dir}/r16_${slug(text).slice(0, 32)}_${hash(key).slice(0, 8)}.mp3`,
      voice: c.voice,
      who: c.who,
      tag,
      style: styleOf(c.who, tag, c.accent),
    });
  }
}

const speakerName = (id) => texts[id];
const keys = (re) => Object.keys(texts).filter((k) => re.test(k));

// 1. line banks (the context lines of the JavaScript game); only the banks the Godot game asks for
const PLAYED =
  /^(minigamelines\d?\.|funlines\.(carbid-lines\.roelf|kermis-lines\.jan)|padellines\.padel-pair\.hinderk|loopbaanbarks\.|cardlines\.card-lines|streetbarks\.cop-lines)/;
for (const [bank, lines] of Object.entries(read('godot/data-src/talk/lines.json').banks))
  for (const line of lines) {
    if (!PLAYED.test(bank)) {
      if (!line.clip && !line.clipTessa && !recordedText.has(texts[line.text])) stats.unused.add(line.text);
      continue;
    }
    // the export lost who talks in a few banks: the bank name says it
    const named = bank.match(/^(?:funlines\.(?:carbid|kermis)-lines|padellines\.padel-pair)\.([a-z]+)/)?.[1];
    const fallback = named
      ? named[0].toUpperCase() + named.slice(1)
      : bank === 'streetbarks.cop-lines'
        ? 'Agent'
        : HERO;
    const who = line.speaker ? speakerName(line.speaker) : fallback;
    const canon = bank.startsWith('funlines.carbid') && CANON_BANK[named?.[0].toUpperCase() + named?.slice(1)];
    add(
      `lines.${bank.split('.')[0]}`,
      who,
      line.text,
      undefined,
      undefined,
      canon ? { voice: canon[0], who: canon[1], accent: STANDAARD } : undefined,
    );
  }

// 2. every {speaker, text} pair of the data files (dialogue, briefing, scenes, layers)
function walk(value, group) {
  if (!value || typeof value !== 'object') return;
  if (typeof value.speaker === 'string' && typeof value.text === 'string') {
    const id = value.text;
    if (/^sidestory\./.test(id)) stats.silent.add(id);
    else if (texts[id] && speakerName(value.speaker)) add(group, speakerName(value.speaker), id);
  }
  for (const v of Object.values(value)) walk(v, group);
}
for (const dir of list('godot/data-src').filter((d) => !d.includes('.'))) {
  if (dir === 'talk') continue;
  for (const f of list(`godot/data-src/${dir}`).filter((f) => f.endsWith('.json')))
    walk(read(`godot/data-src/${dir}/${f}`), `data.${dir}`);
}
walk(read('godot/data-src/talk/briefing.json'), 'brief');

// 3. the pools and talks of the voice catalogue
const voice = read('godot/data-src/audio/voice.json');
const poolLines = [
  ...Object.values(voice.pools).flat(),
  ...voice.banter.flatMap((b) => b.lines),
  ...Object.values(voice.reactions).flat(),
  ...[...voice.routine.days, ...voice.routine.flashbacks].flatMap((f) => f.lines),
];
for (const l of poolLines) if (texts[l.t] && l.w) add('voice.pools', l.w, l.t);

// 4. text that a named character says
for (const id of keys(/^activities\.banter\.[a-z0-9-]+\.(?!who$)/))
  add('activities.banter', texts[`${id.split('.').slice(0, 3).join('.')}.who`], id);
for (const id of keys(/^activities\.etiquette\./)) add('activities.etiquette', null, id);
for (const side of read('godot/data-src/story/sides.json').sides)
  add('sidefollow.call', speakerName(side.from), `sidefollow.${side.id}.call`, undefined, 'aan de telefoon');
for (const id of keys(/^sidejobs\.first\./))
  add('sidejobs.first', texts[`sidejobs.flavor.${id.split('.')[2]}.boss`], id);
const RADIO = read('godot/data-src/audio/radio.json');
(function channels(v) {
  if (!v || typeof v !== 'object') return;
  if (typeof v.speaker === 'string' && Array.isArray(v.lines))
    for (const id of v.lines) add('audio.radio', speakerName(v.speaker), id, undefined, 'op de radio');
  for (const child of Object.values(v)) channels(child);
})(RADIO);
for (const id of keys(/^interiors\.voice\./)) add('interiors.voice', id.includes('.sjabbe.') ? 'Sjabbe' : BUBBLES, id);
for (const id of keys(/^phone\.call\.|^phone\.react\./)) {
  const who = {
    mam: 'Mam',
    buddy: 'Sjoerd',
    berend: 'Berend',
    garage: 'Henk',
    jelle: 'Jelle',
    invite: 'Jelle',
    taxi: 'Centrale Grunn Taxi',
    wacht: 'Buurtwacht',
  }[id.split('.').find((p, i) => i > 1 && !/^\d+$/.test(p) && p !== 'heat')];
  add('phone.calls', who, id, undefined, 'aan de telefoon');
}
for (const id of keys(/^worldend\.[a-z]+\.text$/)) add('worldend', texts[`worldend.who.${id.split('.')[1]}`], id);
add('worldend', HERO, 'worldend.final');
for (const id of keys(/^beppe\.memory\./)) add('beppe.memory', 'Beppe', id, undefined, 'zacht en warm');
for (const id of keys(/^folk\.bernhard\.\d/)) add('folk', 'Bernhard', id);
for (const id of keys(/^business\.rival\.quote\./))
  add('business.rival', 'Jelle', id, texts[id].match(/["“](.+?)[,.]?["”]/)?.[1]);

// 5. passers-by: a man and a woman take, like the bubbles of the earlier rounds
const BUBBLE_KEYS = [
  [/^ped\./, 'ped'],
  [/^echo\..*\.\d+$/, 'echo'],
  [/^folk\.(party|parade|carrier|driver)\..*\d$|^folk\.party\.cheer$/, 'folk'],
  [/^outfit\.(set|look)\.|^wardrobe\.compliment\./, 'outfit.compliment'],
  [/^services\.deed\.[a-z]+\.(answer|tip|echo)|^services\.(quake\.bark|tourist\.line)/, 'services'],
  [/^living\.(talk|clerk|known)\./, 'living'],
  [/^rage\.(out|armed|yield|back)/, 'rage'],
  [/^street\.victim\./, 'street.victim'],
];
for (const [re, group] of BUBBLE_KEYS) for (const id of keys(re)) add(group, BUBBLES, id);
for (const id of keys(/^living\.resident\.\d+$/))
  add('living', /Moi! (\S+) hier/.test(texts[id]) && WOMEN.test(RegExp.$1) ? '~f' : '~m', id);

// 6. whatever is left with "Name: sentence" in front of it
// journal and menu text, and labels that only look like "Name: sentence"
const NOT_SPEECH =
  /^(sidestory|story\.[^.]+\.app|diary|sidejobs\.q|activities\.item|wardrobe\.set|bark)\b|\.(lead|name|label|title|goal)$/;
for (const [id, value] of Object.entries(texts)) {
  const { speaker, text } = split(value);
  if (!speaker || NOT_SPEECH.test(id)) continue;
  // a quote followed by narration, or narration about the speaker, is read and not said
  if (/^["“‘]/.test(text) || text.startsWith(speaker)) stats.mixed.add(id);
  else add(`prefixed.${id.split('.')[0]}`, null, id);
}

// ---- write and report

const out = [...jobs.values()].sort(
  (a, b) => a.group.localeCompare(b.group) || a.textKey.localeCompare(b.textKey) || a.speaker.localeCompare(b.speaker),
);
fs.writeFileSync(path.join(REPO, OUT), `${JSON.stringify(out, null, 1)}\n`);

const cost = (j) => (0.6 + j.text.length / 14) * 0.00015;
const table = {};
for (const j of out) {
  table[j.group] ??= { clips: 0, texts: new Set(), chars: 0, usd: 0, voices: new Map(), fresh: new Set() };
  const g = table[j.group];
  g.clips++;
  g.texts.add(j.text);
  g.chars += j.text.length;
  g.usd += cost(j);
  const speaker = j.speaker.startsWith('~') ? j.speaker : `${j.speaker} (${j.voice})`;
  g.voices.set(speaker, (g.voices.get(speaker) ?? 0) + 1);
  if (j.newVoice) g.fresh.add(j.speaker);
}
for (const [name, g] of Object.entries(table)) {
  const voices = [...g.voices].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  console.log(
    `${name}: ${g.clips} clips, ${g.texts.size} texts, ${g.chars} chars, $${g.usd.toFixed(3)}; ${voices.slice(0, 6).join(', ')}${voices.length > 6 ? ` +${voices.length - 6}` : ''}`,
  );
}
const chars = out.reduce((n, j) => n + j.text.length, 0);
console.log(
  `total: ${out.length} clips, ${new Set(out.map((j) => j.text)).size} texts, ${chars} chars, $${out.reduce((n, j) => n + cost(j), 0).toFixed(2)}`,
);
const fresh = [...new Map(out.filter((j) => j.newVoice).map((j) => [j.speaker, j.voice]))];
console.log(`new voices to check (${fresh.length}): ${fresh.map(([s, v]) => `${s}=${v}`).join(', ')}`);
const size = (set) => `${set.size} texts, ${[...set].reduce((n, id) => n + (texts[id]?.length ?? 0), 0)} chars`;
console.log(
  `left out: templated ${size(stats.templated)}; line banks the game does not ask for ${size(stats.unused)}; side stories ${size(stats.silent)}; quote plus narration ${size(stats.mixed)}`,
);
if (process.argv.includes('--list'))
  for (const j of out) console.log(`${j.group}\t${j.speaker}\t${j.voice}\t${j.text}`);
