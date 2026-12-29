// Writes radio.json, sfx.json and ../../text/audio.nl.json from the JavaScript game, which stays the source.
// Run from anywhere: node godot/data-src/audio/export.mjs
import { writeFileSync, existsSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const js = (f) => import(new URL('game/js/' + f, root));
const { CHANNELS, STYLES } = await js('radiochannels.js');
const { PROGRAMMES, MIN_POOL } = await js('musicpick.js');
const { NEWS_LINES, NEWS_PROFILES } = await js('radionewsdata.js');
const { SPOTS, FIRMS, TONE_BY_PROFILE } = await js('radiospotsdata.js');
const { RADIO_HOST, RADIO_GRUNN } = await js('funlines.js');
const { NACHTSTREEK, KROLBRUG_FAULTS, COW_FEED } = await js('flavourlines.js');
const { GRONINGS_PHRASES, STRAAT_PHRASES, AMBIENT_LINES } = await js('streetbarks.js');
const { MISSIE_EIGEN_MUZIEK, BIJBAAN_EIGEN_MUZIEK, BESCHIKBARE_SFEREN, SFEER_BESTAND } = await js('missiesfeer.js');
const { SAMPLE_INFO } = await js('sfx/samples.js');
const { FOOTBALL_TRACKS } = await js('footballmusic.js');
// Stadion FM plays the football loops (not the stings), relative to game/audio/gmusic
const football = Object.values(FOOTBALL_TRACKS)
  .filter((t) => !t.oneShot && existsSync(new URL('game/audio/voetbal/' + t.file.split('/').pop(), root)))
  .map((t) => '../voetbal/' + t.file.split('/').pop());

const text = {};
const speakers = new Map();
const speaker = (name) => {
  if (!speakers.has(name)) {
    const key = 'audio.speaker.' + (speakers.size + 1);
    speakers.set(name, key);
    text[key] = name;
  }
  return speakers.get(name);
};

const channels = CHANNELS.map((z) => {
  const base = 'audio.channel.' + z.id;
  text[base + '.name'] = z.name;
  text[base + '.sub'] = z.sub;
  text[base + '.ident'] = z.ident;
  const lines = (z.lines || []).map((line, i) => {
    const key = `${base}.line.${i + 1}`;
    text[key] = line;
    return key;
  });
  return {
    id: z.id,
    frequency: z.frequency,
    speaker: speaker(z.dj === 'Geesje' ? RADIO_HOST : z.dj),
    lines,
    schedule: !!z.schedule,
    manifestStation: z.pool.manifest || null,
    styles: z.pool.styles || null,
    files: z.pool.scenario ? football : null,
    minPool: z.minPool,
    minMinutes: z.minMinutes,
    secret: z.unlock ? z.unlock.secret : null,
    programme: z.programme || null,
  };
});
const programmes = PROGRAMMES.map((p) => {
  text[`audio.programme.${p.id}.name`] = p.name;
  return { id: p.id, from: p.from, to: p.to, music: p.music, jingles: p.jingles, every: p.every, talk: p.talk };
});
const news = NEWS_LINES.map((l) => {
  text['audio.news.' + l.id] = l.text;
  return { id: l.id, profile: l.profile };
});
const profiles = Object.fromEntries(
  Object.entries(NEWS_PROFILES).map(([id, p]) => [id, { speaker: speaker(p.reader), channels: p.channels }]),
);
const spots = SPOTS.map((s) => {
  text['audio.spot.' + s.id] = s.text;
  text['audio.firm.' + s.firm] = FIRMS[s.firm].name;
  return { id: s.id, firm: s.firm, speaker: speaker(s.voice), tone: s.tone };
});

const sfx = Object.fromEntries(
  Object.entries(SAMPLE_INFO)
    .filter(([key]) => existsSync(new URL(`game/audio/sfx/${key}.ogg`, root)))
    .map(([key, i]) => [
      key,
      { category: i.cat, gain: Math.round(i.gain * 1000) / 1000, reference: i.ref, range: i.range, gap: i.gap || 0 },
    ]),
);

// Geesje's talk and what runs between her bits (radio.js segment); the headlines are recorded clips without a voice bank entry
const pool = (name, lines, who) =>
  lines.map((line, i) => {
    const [speakerName, spoken] = who ? [who, line] : line;
    const key = `audio.talk.${name}.${i + 1}`;
    text[key] = spoken;
    return { speaker: speaker(speakerName), line: key };
  });
const talk = Object.fromEntries(
  ['ident', 'news', 'traffic', 'cows', 'rikus', 'weatherSun', 'weatherRain', 'ads'].map((k) => [
    k,
    pool(k, RADIO_GRUNN[k], RADIO_HOST),
  ]),
);
talk.faults = pool('faults', KROLBRUG_FAULTS, 'Verkeersinformatie');
talk.cowSays = pool(
  'cowSays',
  Object.values(COW_FEED)
    .flat()
    .map(([cow, line]) => ['Koe ' + cow, line]),
);
talk.night = pool('night', NACHTSTREEK, 'Rikus');
const headlines = [
  ['mission_up', 'Mysterieuze klusjesman weer aan het werk in Groningen.'],
  ['wanted_up_1', 'Onrust in Grunn, politie massaal op pad.'],
  ['wanted_up_2', 'Gierende sirenes in het centrum, politie zit iemand op de hielen.'],
  ['kill_up', 'Opnieuw onrust in de straten, politie tast in het duister.'],
  ['wrecked_up_1', 'Auto afgeschreven in het centrum, buurtbewoners verbijsterd.'],
  ['wrecked_up_2', 'Wéér een auto afgeschreven in Groningen, garages wrijven in hun handen.'],
];
talk.headlines = pool(
  'headlines',
  headlines.map((h) => h[1]),
  'Kiekdoar-redactie',
).map((l, i) => ({ ...l, clip: headlines[i][0] }));

// passers-by: the recorded street phrases, in the order of audio/npc/phrase_<i>_v<n>.ogg
const when = new Map(AMBIENT_LINES.filter((l) => l.npc !== undefined).map((l) => [l.npc, l.when || null]));
const barks = [...GRONINGS_PHRASES, ...STRAAT_PHRASES].map((line, i) => {
  text[`audio.bark.${i}`] = line;
  return { id: i, when: when.get(i) };
});

// music: which story moments have their own loop (missiesfeer.js)
const moods = MISSIE_EIGEN_MUZIEK.filter((m) => BESCHIKBARE_SFEREN.includes(m.sfeer)).map((m) => ({
  step: m.code,
  mood: m.sfeer,
  from: m.stap ? m.stap[0] : 0,
  to: m.stap ? m.stap[1] : 999,
}));
const jobs = BIJBAAN_EIGEN_MUZIEK;
const moodFiles = Object.fromEntries(BESCHIKBARE_SFEREN.map((k) => [k, 'scenario/' + SFEER_BESTAND[k]]));

const write = (path, value) => writeFileSync(new URL(path, import.meta.url), JSON.stringify(value, null, 1) + '\n');
write('radio.json', {
  minPool: MIN_POOL,
  styles: STYLES,
  channels,
  programmes,
  news,
  profiles,
  spots,
  tones: TONE_BY_PROFILE,
});
write('sfx.json', sfx);
write('talk.json', talk);
write('barks.json', barks);
write('score.json', { moods, jobs, files: moodFiles });
write('../../text/audio.nl.json', text);
console.log(
  `${channels.length} channels, ${news.length} news, ${spots.length} spots, ${Object.keys(sfx).length} sfx, ${Object.keys(text).length} texts`,
);
