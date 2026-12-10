// Een zenderwissel geeft meteen andere muziek (29-11): pure wisselregel en een gemockte audiolaag.
//   a. pickChannelTrack: altijd uit de pool van de zender, nooit het nummer dat net speelde, eigen geschiedenis per zender;
//   b. createSwitchFade: het oude nummer wacht op het nieuwe, dan een korte crossfade, en gaat anders toch weg;
//   c. audio/radio.js met nepelementen: de nieuwe bron start meteen, de oude stopt binnen de grens, ook als de radio uit stond,
//      vastgehouden werd of midden in een praatblok zat; nooit hetzelfde nummer.
//   node scripts/radioswitch_test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

// --- nepomgeving (vóór de import van de audiomodule) ----------------------------------------------------------------------
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.document = { hidden: false, body: { classList: { contains: () => false, toggle() {}, add() {}, remove() {} }, style: {} }, addEventListener() {} };
globalThis.window = globalThis;
let seed = 12345;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
Math.random = rng;

let now = 100; // seconden
const timers = [];
const later = (s, fn) => timers.push({ at: now + s, fn });
const LOAD_S = 0.06; // zo lang duurt het laden van een nummer in de proef
class FakeAudio {
  constructor(src) {
    this.src = src; this.paused = true; this.ended = false; this.readyState = 4; this.duration = 180; this.currentTime = 0;
    this.preload = 'none'; this.error = null; this.l = {}; this.plays = 0; this.pauses = 0;
  }
  addEventListener(t, fn, o) { (this.l[t] = this.l[t] || []).push({ fn, once: !!(o && o.once) }); }
  emit(t) { for (const h of [...(this.l[t] || [])]) { if (h.once) this.l[t].splice(this.l[t].indexOf(h), 1); h.fn({ target: this }); } }
  play() { this.plays++; this.paused = false; this.ended = false; later(LOAD_S, () => { if (!this.paused) this.emit('playing'); }); return Promise.resolve(); }
  pause() { this.pauses++; this.paused = true; }
  load() {}
  removeAttribute() {}
}
globalThis.Audio = FakeAudio;
const manifestPath = new URL('../game/audio/gmusic/manifest.json', import.meta.url);
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(manifestPath, 'utf8')) });

const { pickChannelTrack, createSwitchFade, liveStart, SWITCH_FADE_S, SWITCH_WAIT_MAX_S, SWITCH_BUDGET_S, SWITCH_DUCK, SWITCH_DUCK_S, LIVE_MIN_S } = await import('../game/js/radioswitch.js');
const { CHANNELS, channelById, channelTracks } = await import('../game/js/radiochannels.js');
const { tracksFromManifest } = await import('../game/js/radiomanifest.js');
const radio = await import('../game/js/audio/radio.js');

let n = 0;
const ok = (c, name, extra) => { n++; assert.ok(c, name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };

const tracks = tracksFromManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
const open = CHANNELS.filter((c) => c.schedule || channelTracks(c, tracks).length >= c.minPool);
ok(open.length >= 4, 'er zijn meerdere open zenders in het manifest', open.map((c) => c.id));

// --- a. de wisselregel --------------------------------------------------------------------------------------------------
for (const z of open) {
  const own = z.schedule ? null : new Set(channelTracks(z, tracks).map((t) => t.id));
  const hist = [];
  let cur = null;
  for (let i = 0; i < 300; i++) {
    const t = pickChannelTrack({ channelId: z.id, tracks, history: hist, excludeId: cur, station: z.schedule ? 'gmusic' : z.programme.music, rng });
    ok(!!t, z.id + ': er komt een nummer');
    ok(t.id !== cur, z.id + ': nooit hetzelfde nummer als net speelde', t.id);
    if (own) ok(own.has(t.id), z.id + ': het nummer hoort bij de pool van de zender', t.id);
    hist.push(t.id); cur = t.id;
  }
}
// de eigen geschiedenis: nummers van een andere zender tellen niet mee voor het venster
{
  const z = channelById('tokkie');
  const pool = channelTracks(z, tracks).map((t) => t.id);
  const andere = tracks.filter((t) => !pool.includes(t.id)).map((t) => t.id);
  const t1 = pickChannelTrack({ channelId: 'tokkie', tracks, history: [...andere, pool[0], pool[1]], excludeId: pool[1], rng });
  ok(t1.id !== pool[0] && t1.id !== pool[1], 'de laatste nummers van de zender zelf komen niet meteen terug', t1.id);
}
// een pool van één nummer geeft dat nummer: er is niets anders (geen crash)
ok(pickChannelTrack({ channelId: 'gmusic', tracks: [tracks[0]], excludeId: tracks[0].id, rng }).id === tracks[0].id, 'enig nummer blijft mogelijk');
ok(pickChannelTrack({ channelId: 'gmusic', tracks: [], rng }) === null, 'geen nummers geeft null');

// --- b. de crossfade --------------------------------------------------------------------------------------------------
{
  const f = createSwitchFade();
  ok(f.step(0) === null && !f.active(), 'zonder wissel geen fade');
  f.begin(10);
  let r = f.step(10);
  ok(r.old === 1 && r.next === 0 && !r.done, 'op het moment van de wissel speelt het oude nummer nog vol');
  r = f.step(10 + SWITCH_DUCK_S / 2);
  ok(r.old < 1 && r.old > SWITCH_DUCK && r.next === 0, 'het oude nummer zakt meteen weg (geen harde knip)', r);
  r = f.step(10.5);
  ok(Math.abs(r.old - SWITCH_DUCK) < 1e-9 && r.next === 0 && !r.done, 'het oude nummer wacht zacht (onder het afstemgeluid) tot het nieuwe speelt', r);
  ok(SWITCH_DUCK > 0 && SWITCH_DUCK <= 0.3 && SWITCH_DUCK_S <= 0.15, 'het zakken is kort en niet tot stilte', { SWITCH_DUCK, SWITCH_DUCK_S });
  f.newPlaying(10.6);
  r = f.step(10.6 + SWITCH_FADE_S / 2);
  ok(r.old > SWITCH_DUCK * 0.6 && r.old < SWITCH_DUCK * 0.8 && r.next > 0.6 && r.next < 0.8 && !r.done, 'halverwege komt het nieuwe op en loopt het oude verder weg (gelijk vermogen)', r);
  r = f.step(10.6 + SWITCH_FADE_S + 0.01);
  ok(r.done && r.old < 1e-9 && r.next > 0.999 && !f.active(), 'na de fade is het oude nummer weg');
  f.begin(20);
  r = f.step(20 + SWITCH_WAIT_MAX_S + 0.01);
  ok(!r.done, 'wachtgrens bereikt: de fade begint');
  r = f.step(20 + SWITCH_WAIT_MAX_S + 0.01 + SWITCH_FADE_S + 0.01);
  ok(r.done && r.old < 1e-9, 'een nieuw nummer dat niet op gang komt laat het oude niet doorspelen');
}
ok(SWITCH_FADE_S <= SWITCH_BUDGET_S, 'de crossfade past binnen de grens van 300 ms');
// het nieuwe element speelt al vóór het zakken klaar is: de crossfade begint vanaf waar het oude nummer toen stond (geen sprong omhoog)
{
  const f = createSwitchFade();
  f.begin(0); f.newPlaying(SWITCH_DUCK_S / 2);
  const r = f.step(SWITCH_DUCK_S / 2 + 1e-6);
  ok(r.old <= 1 && r.old > SWITCH_DUCK && r.next < 0.05, 'een snel nieuw nummer: het oude gaat vanaf zijn niveau verder weg', r);
}
// --- b2. een zender die al liep: het nummer begint ergens in het eerste deel (F3q) ----------------------------------------------------
{
  const t = { start: 2, end: 180 };
  ok(liveStart(t, () => 0) === 8 && liveStart(t, () => 1) <= 2 + 6 + (180 - 2) * 0.55 + 0.1, 'liveStart blijft in het eerste deel van het nummer', [liveStart(t, () => 0), liveStart(t, () => 1)]);
  const vals = Array.from({ length: 50 }, (_, i) => liveStart(t, () => i / 49));
  ok(vals.every((v) => v >= 2 && v < 180 - 60), 'nooit in de laatste minuut (dan zou het nummer meteen eindigen)', Math.max(...vals));
  ok(liveStart({ start: 1.5, end: LIVE_MIN_S - 1 }, () => 0.9) === 1.5, 'een kort nummer begint vooraan');
  ok(liveStart({ start: 0, end: 0 }, () => 0.9) === 0 && liveStart(null) === 0, 'zonder einde of nummer: vooraan, nooit een fout');
  ok(liveStart(t, () => NaN) > 2, 'een kapotte toevalsbron geeft een geldige plek');
}

// --- c. de audiolaag --------------------------------------------------------------------------------------------------
const mkGain = () => ({ gain: { value: 1 }, connect() {}, disconnect() {} });
const musicState = { gain: 0.5 };
const musicBus = { gain: { value: 1 } };
let scenario = false;
radio.setRadioDeps({
  ctx: { createMediaElementSource: () => ({ connect() {}, disconnect() {} }), createGain: mkGain },
  musicBus, musicState, stingDuckMul: () => 1, fix() {}, resumeCtx() {}, scenarioPlaying: () => scenario,
  updateScenarioMusic: () => scenario, nowSec: () => now,
});
await radio.loadGMusicManifest();
ok(radio.radioTrackEls().length === tracks.length, 'het manifest is geladen in nepelementen');
const world = { clock: 12, time: 0, paused: false, nowPlaying: null };
const frame = (s = 1 / 60) => {
  now += s;
  for (const t of timers.filter((x) => x.at <= now)) { timers.splice(timers.indexOf(t), 1); t.fn(); }
  radio.updateGMusic(s, world);
};
const run = (s) => { for (let t = 0; t < s; t += 1 / 60) frame(); };
const playingEls = () => radio.radioTrackEls().filter((e) => !e.paused);
const cur = () => radio.radioCurrentTrackEl();
const poolOf = (id) => new Set(channelTracks(channelById(id), tracks).map((t) => t.id));
const progOf = (id) => {
  const z = channelById(id);
  return z.schedule ? { id: 'dag', music: 'gmusic', jingles: false, every: 99, talk: [] } : { id: z.programme.id, music: z.programme.music, jingles: false, every: 99, talk: [] };
};

radio.setRadioProgramme(progOf('gmusic'));
run(0.5);
ok(!!cur() && !cur().paused, 'G-Music speelt');
ok(!!cur().gmusicTrack, 'het eerste is een nummer');

// wissel van zender: de nieuwe bron start meteen, de oude stopt binnen de grens
for (const id of ['tokkie', 'wierde', 'nachtstreek', 'gmusic', 'tokkie']) {
  const z = channelById(id);
  const was = cur();
  radio.setRadioProgramme(progOf(id));
  const t0 = now;
  radio.setRadioChannel(id);
  const next = cur();
  ok(next !== was, id + ': een ander element speelt', next.src);
  ok(next.plays >= 1 && !next.paused, id + ': de nieuwe bron start zonder te wachten');
  ok(next.gmusicTrack.id !== (was.gmusicTrack && was.gmusicTrack.id), id + ': niet hetzelfde nummer', next.gmusicTrack.id);
  if (!z.schedule) ok(poolOf(id).has(next.gmusicTrack.id), id + ': nummer uit de pool van de zender', next.gmusicTrack.id);
  let gone = null;
  for (let i = 0; i < 120 && gone === null; i++) { frame(); if (was.paused) gone = now - t0; }
  ok(gone !== null && gone <= LOAD_S + SWITCH_FADE_S + 0.05, id + ': de oude bron stopt binnen laadtijd plus crossfade', gone);
  run(0.3);
  ok(playingEls().length === 1 && playingEls()[0] === next, id + ': daarna speelt er precies één nummer');
  ok(next.gmusicGain.gain.value > 0.99 && was.gmusicGain.gain.value < 0.01, id + ': de nieuwe op volle sterkte, de oude stil');
}

// radio uit, andere zender gekozen, radio aan: de nieuwe zender, niet het oude nummer
{
  const was = cur();
  radio.setRadioOn(false);
  run(4); // de muziek dimt weg en de bron wordt vastgehouden
  ok(was.paused, 'bij radio uit is het nummer gepauzeerd');
  radio.setRadioProgramme(progOf('wierde'));
  radio.setRadioChannel('wierde');
  run(0.5);
  ok(playingEls().length === 0, 'de radio staat uit: er speelt niets');
  radio.setRadioOn(true);
  run(0.5);
  const now1 = cur();
  ok(now1 !== was && !now1.paused, 'radio weer aan: een ander nummer speelt');
  ok(poolOf('wierde').has(now1.gmusicTrack.id), 'uit de pool van de gekozen zender', now1.gmusicTrack.id);
  ok(was.paused, 'het oude nummer van de vorige zender blijft uit');
}
// vastgehouden door een scenario (een cutscene of een voertuigdeuntje): na afloop de nieuwe zender
{
  const was = cur();
  scenario = true; run(4);
  ok(was.paused, 'scenariomuziek houdt de radio vast');
  radio.setRadioProgramme(progOf('tokkie'));
  radio.setRadioChannel('tokkie');
  run(0.3);
  ok(playingEls().length === 0, 'tijdens het scenario speelt de radio niet');
  scenario = false; run(1);
  const c = cur();
  ok(c !== was && !c.paused && poolOf('tokkie').has(c.gmusicTrack.id), 'na het scenario speelt de nieuwe zender, niet het oude nummer');
  ok(playingEls().length === 1, 'en maar één bron');
}
// midden in een praatblok: het blok stopt en de muziek van de nieuwe zender komt
{
  radio.setRadioProgramme({ id: 'dag', music: 'gmusic', jingles: false, every: 1, talk: ['news'] });
  let started = 0;
  radio.onRadioBreak((done) => { started++; void done; });
  const c = cur();
  c.ended = true; c.paused = true; c.emit('ended');
  ok(radio.radioInBreak(), 'er loopt een praatblok');
  radio.setRadioProgramme(progOf('wierde'));
  radio.setRadioChannel('wierde');
  ok(!radio.radioInBreak(), 'een zenderwissel beëindigt het praatblok');
  run(0.3);
  ok(playingEls().length === 1 && poolOf('wierde').has(cur().gmusicTrack.id), 'de muziek van de nieuwe zender speelt');
  ok(started === 1, 'het blok is één keer begonnen');
}

console.log(`radioswitch_test: ${n} controles ok`);
