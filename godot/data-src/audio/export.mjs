// Writes radio.json, sfx.json and ../../text/audio.nl.json from the JavaScript game, which stays the source.
// Run from anywhere: node godot/data-src/audio/export.mjs
import { writeFileSync, existsSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const js = (f) => import(new URL('game/js/' + f, root));
const { CHANNELS, STYLES } = await js('radiochannels.js');
const { PROGRAMMES, MIN_POOL } = await js('musicpick.js');
const { NEWS_LINES, NEWS_PROFILES } = await js('radionewsdata.js');
const { SPOTS, FIRMS, TONE_BY_PROFILE } = await js('radiospotsdata.js');
const { RADIO_HOST } = await js('funlines.js');
const { SAMPLE_INFO } = await js('sfx/samples.js');
const { FOOTBALL_TRACKS } = await js('footballmusic.js');
// Stadion FM plays the football loops (not the stings), relative to game/audio/gmusic
const football = Object.values(FOOTBALL_TRACKS).filter((t) => !t.oneShot && existsSync(new URL('game/audio/voetbal/' + t.file.split('/').pop(), root)))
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
  const lines = (z.lines || []).map((line, i) => { const key = `${base}.line.${i + 1}`; text[key] = line; return key; });
  return {
    id: z.id, frequency: z.frequency, speaker: speaker(z.dj === 'Geesje' ? RADIO_HOST : z.dj), lines,
    schedule: !!z.schedule, manifestStation: z.pool.manifest || null, styles: z.pool.styles || null, files: z.pool.scenario ? football : null,
    minPool: z.minPool, minMinutes: z.minMinutes, secret: z.unlock ? z.unlock.secret : null, programme: z.programme || null,
  };
});
const programmes = PROGRAMMES.map((p) => {
  text[`audio.programme.${p.id}.name`] = p.name;
  return { id: p.id, from: p.from, to: p.to, music: p.music, jingles: p.jingles, every: p.every, talk: p.talk };
});
const news = NEWS_LINES.map((l) => { text['audio.news.' + l.id] = l.text; return { id: l.id, profile: l.profile }; });
const profiles = Object.fromEntries(Object.entries(NEWS_PROFILES).map(([id, p]) => [id, { speaker: speaker(p.reader), channels: p.channels }]));
const spots = SPOTS.map((s) => {
  text['audio.spot.' + s.id] = s.text;
  text['audio.firm.' + s.firm] = FIRMS[s.firm].name;
  return { id: s.id, firm: s.firm, speaker: speaker(s.voice), tone: s.tone };
});

const sfx = Object.fromEntries(Object.entries(SAMPLE_INFO)
  .filter(([key]) => existsSync(new URL(`game/audio/sfx/${key}.ogg`, root)))
  .map(([key, i]) => [key, { category: i.cat, gain: Math.round(i.gain * 1000) / 1000, reference: i.ref, range: i.range, gap: i.gap || 0 }]));

const write = (path, value) => writeFileSync(new URL(path, import.meta.url), JSON.stringify(value, null, 1) + '\n');
write('radio.json', { minPool: MIN_POOL, styles: STYLES, channels, programmes, news, profiles, spots, tones: TONE_BY_PROFILE });
write('sfx.json', sfx);
write('../../text/audio.nl.json', text);
console.log(`${channels.length} channels, ${news.length} news, ${spots.length} spots, ${Object.keys(sfx).length} sfx, ${Object.keys(text).length} texts`);
