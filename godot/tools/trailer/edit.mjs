// The edit of the trailer, cut with FilmCraft on the beat of Moi Grunn, 90s Trailer Edit (100 BPM: a beat is 0.6 s, a bar 2.4 s).
// The song is entered where its beat drops (9.58 s), so its chorus lands on the road shots and its return on the end card.
// Usage: node edit.mjs --clips=<dir of record.mjs> --cards=<dir of cards.mjs> --out=<mp4> [--filmcraft=<cli>] [--music=<file>] [--no-export]
// Writes <out>.jsonl (the whole edit, replayable) and <out>.fcproj. A re-recorded shot keeps its name: run this again.
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groups } from './shots.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..', '..');
const opt = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const slash = (path) => resolve(path).replaceAll('\\', '/');
const clips = opt('clips', 'reports/trailer/clips');
const cards = opt('cards', 'reports/trailer/cards');
const out = slash(opt('out', 'reports/trailer/GDE-trailer.mp4'));
const cli = opt('filmcraft', 'C:/Program Files/ArtCraft/FilmCraft/filmcraft-cli.exe');
const TICKS = 254016000000;
const audio = (path) => slash(join(root, 'game', 'audio', path));
const voice = (path) => audio(`voicelines/${path}`);

// [shot, in point in the clip, seconds, gain of the game sound in dB]
const picture = [
  // cold: the city, wide, with the police line running over it; the chase it announces follows on the beat at 3 s
  ['martini', 2.0, 3.0, -18],
  ['chase', 1.0, 4.2, -5],
  // act one, the city: wide, closer, wide, closer
  ['grotemarkt', 1.0, 1.8, -16],
  ['fietsers', 1.5, 1.8, -12],
  ['forum', 1.5, 1.8, -16],
  ['vismarkt', 1.5, 1.8, -16],
  // act two, the story: only the arrival and the one joke, eight seconds with the films' own voices
  ['aankomst', 0.4, 3.0, 3],
  ['krentenbol', 0.3, 4.8, 3],
  // act three, on the chorus. Road and land: head-on first, then travelling to the right
  ['auto', 1.0, 2.4, -7],
  ['bus', 2.0, 1.2, -7],
  ['motor', 2.0, 1.2, -8],
  ['oogst', 1.5, 2.4, -10],
  // water: the place first (the museum on its canal), then the boats on it, both travelling to the left
  ['museum', 1.5, 1.8, -16],
  ['rondvaart', 1.5, 2.4, -12],
  ['speedboot', 1.0, 1.8, -10],
  // air
  ['heli', 1.0, 3.6, -12],
  // weather
  ['nachtrit', 1.5, 2.4, -7],
  ['onweer', 1.0, 2.4, -7],
  // together, then the police again, ending on the square of act one
  ['scooters', 1.0, 2.4, -9],
  ['chase', 5.0, 1.2, -4, 'weer-chase'],
  ['plein', 2.6, 3.0, -12],
  // the province: one place from the air and the harbour, no run of aerials
  ['bourtange', 1.0, 2.4, -18],
  ['lauwersoog', 1.0, 2.4, -18],
  // the end card, on the return of the chorus: back to the city of the first shot
  ['avond', 2.0, 4.8, -24],
];
// [card, from shot (its index in the picture), seconds after its start, seconds, moved down by pixels, pops in]
const titles = [
  ['grunn', 'martini', 0.6, 2.4, 0],
  ['hook', 'chase', 0.6, 2.4, 0, true],
  ['vrienden', 'krentenbol', 3.6, 1.2, -640],
  ['rijd', 'auto', 0.0, 2.4, 0, true],
  ['boer', 'oogst', 0.0, 2.4, 0, true],
  ['vaar', 'rondvaart', 0.0, 2.4, -620, true],
  ['vlieg', 'heli', 0.0, 2.4, 0, true],
  ['weer', 'nachtrit', 0.6, 3.6, 0],
  ['samen', 'scooters', 0.6, 1.8, -620, true],
  ['provincie', 'bourtange', 0.6, 4.2, 0],
  ['einde', 'end', 0.0, 4.8, 0],
];
// [file, shot it belongs to, seconds after its start, gain dB, part of the file {from, seconds}]
// Voices go on A3 and effects on A4; checkLines refuses an edit in which anything cuts or covers a spoken line.
const sounds = [
  [voice('lines/anita/er_komt_een_politieauto_aan_inst_4ede8b87.mp3'), 'martini', 0.15, 3],
  // on the cut to the chase, just after the police line: its last word is "Instappen"
  [audio('sfx/cutscene_hit_0.ogg'), 'chase', 0.0, -2],
  [voice('lines/rikus/grunn_tweehonderdduizend_mensen__a6911acd.mp3'), 'grotemarkt', 0.3, -1],
  [voice('banter/si-storm_0_t_2b4a77.mp3'), 'nachtrit', 0.3, 2],
  [voice('banter/si-storm_1_a_504fc5.mp3'), 'nachtrit', 2.1, 3],
  [audio('sfx/donder_dichtbij_0.ogg'), 'onweer', 1.8, -4, { from: 0.48, seconds: 2.4 }],
  [audio('sfx/cutscene_hit_0.ogg'), 'weer-chase', 0.0, -3],
  [audio('sfx/ui_endcard_whoosh_0.ogg'), 'end', -0.2, -4],
  [voice('lines/tammo/kon_minder_a00feb0f.mp3'), 'end', 2.4, 4],
];
// the level of the music, and under a voice
const MUSIC = -4,
  UNDER = -11;

let at = 0;
const shots = picture.map(([shot, from, seconds, gain, key], i) => {
  const entry = { shot, from, seconds, gain, at, key: key ?? (i === picture.length - 1 ? 'end' : shot) };
  at += seconds;
  return entry;
});
const length = at;
const startOf = (key) => {
  const found = shots.find((s) => s.key === key);
  if (!found) throw new Error(`no shot ${key}`);
  return found.at;
};

const probe = (file) =>
  Number(
    spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
      encoding: 'utf8',
    }).stdout,
  );
// footage drawn smaller and stretched looks soft; the film's own size does not tell, the sidecar of record.mjs does
const small = picture
  .map(([shot]) => {
    const file = join(clips, `${shot}.mp4`);
    const note = join(clips, `${shot}.json`);
    const [width, height] = spawnSync(
      'ffprobe',
      ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file],
      { encoding: 'utf8' },
    )
      .stdout.split(',')
      .map(Number);
    const drawn = existsSync(note) ? JSON.parse(readFileSync(note, 'utf8')) : {};
    return width >= 1920 && height >= 1080 && drawn.width >= 1920 && drawn.height >= 1080 ? null : shot;
  })
  .filter(Boolean);
if (small.length) throw new Error(`not drawn at 1920x1080 or larger, record again: ${small.join(' ')}`);

const files = [];
const item = (file) => {
  if (!existsSync(file)) throw new Error(`missing ${file}`);
  if (!files.includes(file)) files.push(file);
  return 9 + files.indexOf(file); // ids follow the sequence (8, every track takes one) in import order
};
// --music takes the original of the same song (the owner's download), with the same timing
const music = slash(opt('music', audio('trailer/trailer_gameplay.mp3')));
const cmd = (id, params) => ({ id, params });

const places = [];
for (const s of shots)
  places.push(
    cmd('timeline.place', {
      item: item(slash(join(clips, `${s.shot}.mp4`))),
      track: 'V1',
      audioTrack: 'A1',
      seconds: s.at,
      sourceIn: { seconds: s.from },
      duration: { seconds: s.seconds },
    }),
  );
for (const [card, shot, after, seconds] of titles)
  places.push(
    cmd('timeline.place', {
      item: item(slash(join(cards, `${card}.png`))),
      track: 'V3',
      seconds: startOf(shot) + after,
      duration: { seconds },
    }),
  );
// a dark green wash behind the end card
places.push(
  cmd('timeline.place', {
    item: item(slash(join(cards, 'wash.png'))),
    track: 'V2',
    seconds: startOf('end'),
    duration: { seconds: picture.at(-1)[2] },
  }),
);
places.push(
  cmd('timeline.place', {
    item: item(music),
    track: 'A2',
    seconds: 0,
    // the end card stays on the return of the chorus: 74.38 s into the song, and a whole number of bars earlier in
    sourceIn: { seconds: 74.38 - startOf('end') },
    duration: { seconds: length },
  }),
);
// from the first to the last audible sample of a file, in seconds
const speech = (file) => {
  const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], {
    maxBuffer: 1 << 26,
  }).stdout;
  let first = -1;
  let last = -1;
  for (let i = 0; i + 1 < pcm.length; i += 2)
    if (Math.abs(pcm.readInt16LE(i)) > 400) {
      if (first < 0) first = i / 2;
      last = i / 2 + 1;
    }
  if (first < 0) throw new Error(`silent voice file ${file}`);
  return [first / 8000, last / 8000];
};
// the lines the films speak themselves (they are in the sound of the film shots), mapped to trailer time
const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const cutscenes = json('godot/data-src/cutscenes/cutscenes.act0.json').cutscenes;
const texts = json('godot/text/story.nl.json');
const plain = (text) => text.replace(/["“”]/g, '');
const recorded = Object.entries(json('game/audio/voicelines/lines/manifest.json'));
const filmLines = () => {
  const found = [];
  for (const s of shots) {
    const film = groups.films.find((f) => f.id === s.shot)?.film;
    if (!film) continue;
    const first = film.from + s.from; // film time of the first frame of the shot
    const last = first + s.seconds;
    for (const line of cutscenes.find((c) => c.id === film.id).lines) {
      const text = plain(texts[`story.scene.${line.scene}.${line.line}`]);
      const entry = recorded.find(([key]) => plain(key.slice(key.indexOf('|') + 1)) === text);
      if (!entry) throw new Error(`no voice for ${line.scene} line ${line.line}`);
      const [from, to] = speech(voice(`lines/${entry[1].src}`)).map((t) => line.at + t);
      if (to <= first || from >= last) continue;
      // the game sound fades over 8 frames at both ends of a shot
      if (from < first + 8 / 60 || to > last - 8 / 60)
        throw new Error(`${s.shot} cuts a film line (${text}): film ${from.toFixed(2)}-${to.toFixed(2)}, shot ${first}-${last}`);
      const file = voice(`lines/${entry[1].src}`);
      const fileStart = s.at + line.at - first;
      found.push({ name: text, file, fileStart, voice: true, track: 'A1', start: s.at + from - first, end: s.at + to - first });
    }
  }
  return found;
};

const heard = sounds.map(([file, shot, after, , part]) => {
  const start = startOf(shot) + after;
  const isVoice = file.includes('voicelines');
  const seconds = part?.seconds ?? probe(file);
  places.push(
    cmd('timeline.place', {
      item: item(file),
      track: isVoice ? 'A3' : 'A4',
      seconds: start,
      ...(part && { sourceIn: { seconds: part.from }, duration: { seconds: part.seconds } }),
    }),
  );
  return { name: file.split('/').at(-1), file, fileStart: start, voice: isVoice, track: isVoice ? 'A3' : 'A4', start, end: start + seconds };
});
// a later item on a track overwrites what is there, and an effect on another track can still mask a word
const checkLines = (all) => {
  for (const a of all)
    for (const b of all) {
      if (a === b || a.start >= b.end - 1e-6 || b.start >= a.end - 1e-6) continue;
      if (a.voice) throw new Error(`voice line ${a.name} is overlapped by ${b.name}`);
      if (a.track === b.track) throw new Error(`${a.name} and ${b.name} overlap on track ${a.track}`);
    }
  for (const a of all)
    if (a.voice && a.end > length) throw new Error(`voice line ${a.name} runs past the end of the trailer`);
};
const lines = [...heard, ...filmLines()];
checkLines(lines);
// where the music steps back for a voice
const spoken = lines.filter((l) => l.voice).map((l) => [l.start, l.end]);
if (process.argv.includes('--print-lines'))
  console.log(JSON.stringify(lines.filter((l) => l.voice)));

const head = [
  cmd('file.newProject', { name: 'GDE trailer' }),
  cmd('file.newSequence', { name: 'trailer', width: 1920, height: 1080, fps: 60, video: 3, audio: 4 }),
];
const script = `${out}.jsonl`;
const run = (commands) => {
  writeFileSync(script, commands.map((c) => JSON.stringify(c)).join('\n') + '\n');
  const done = spawnSync(
    cli,
    ['--data-dir', `${out}.data`, '--save-as', `${out}.fcproj`, 'run', script, '--compact', '--keep-going'],
    { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 3600000 },
  );
  const results = done.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  for (const r of results) if (!r.ok) console.log('FilmCraft:', r.line, r.id, r.error);
  return results;
};

// first pass: place everything and learn the clip ids; FilmCraft numbers the same script the same way again
const base = [...head, cmd('file.import', { paths: files }), ...places];
const first = run(base).slice(head.length + 1);
const ids = first.map((r) => r.result?.clips ?? []);
const videoId = ids.slice(0, shots.length).map((c) => c[0]);
const soundOf = ids.slice(0, shots.length).map((c) => c[1]);
const titleId = ids.slice(shots.length, shots.length + titles.length).map((c) => c[0]);
const washId = ids[shots.length + titles.length][0];
const sfxId = ids.slice(shots.length + titles.length + 2).map((c) => c[0]);

const edit = [];
const gain = (clip, db) => clip && edit.push(cmd('clip.audioGain', { clips: [clip], mode: 'set', db }));
shots.forEach((s, i) => {
  gain(soundOf[i], s.gain);
  if (soundOf[i]) {
    edit.push(cmd('sequence.applyAudioTransition', { clip: soundOf[i], frames: 8, edge: 'in', align: 'start' }));
    edit.push(cmd('sequence.applyAudioTransition', { clip: soundOf[i], frames: 8, edge: 'out', align: 'end' }));
  }
});
sounds.forEach(([, , , db], i) => {
  gain(sfxId[i], db);
});
// a little warmer and richer: the picture of the game is soft
shots.forEach((s, i) => {
  if (['aankomst', 'krentenbol'].includes(s.shot)) return;
  edit.push(cmd('effects.apply', { clips: [videoId[i]], effect: 'lumetri' }));
  for (const [param, value] of [
    ['contrast', 14],
    ['saturation', 112],
    ['temperature', 4],
  ])
    edit.push(cmd('effects.setParam', { clip: videoId[i], effect: 'lumetri', param, value }));
});
shots.forEach((s, i) => {
  if (groups.films.some((f) => f.id === s.shot))
    edit.push(cmd('effects.setParam', { clip: videoId[i], effect: 'motion', param: 'scale', value: 112.5 }));
});
titles.forEach(([, shot, after, seconds, down, pops], i) => {
  const start = startOf(shot) + after;
  edit.push(
    cmd('sequence.applyVideoTransition', {
      clip: titleId[i],
      effect: 'cross_dissolve',
      frames: pops || shot === 'end' ? 4 : 14,
      edge: 'in',
      align: 'start',
    }),
  );
  if (start + seconds < length)
    edit.push(
      cmd('sequence.applyVideoTransition', {
        clip: titleId[i],
        effect: 'cross_dissolve',
        frames: 10,
        edge: 'out',
        align: 'end',
      }),
    );
  if (down)
    edit.push(
      cmd('effects.setParam', { clip: titleId[i], effect: 'motion', param: 'position', value: [960, 540 + down] }),
    );
  if (pops) {
    edit.push(cmd('effects.setParam', { clip: titleId[i], effect: 'motion', param: 'anchor', value: [420, 900] }));
    edit.push(
      cmd('effects.setParam', { clip: titleId[i], effect: 'motion', param: 'position', value: [420, 900 + down] }),
    );
    for (const [t, value] of [
      [0, 126],
      [0.12, 97],
      [0.2, 100],
    ])
      edit.push(
        cmd('effects.setParam', {
          clip: titleId[i],
          effect: 'motion',
          param: 'scale',
          value,
          time: Math.round((start + t) * TICKS),
          keyframe: true,
        }),
      );
  }
});
edit.push(
  cmd('sequence.applyVideoTransition', {
    clip: washId,
    effect: 'cross_dissolve',
    frames: 12,
    edge: 'in',
    align: 'start',
  }),
);
// from dark to the first picture is no use for a hook; the end does fade out
edit.push(
  cmd('sequence.applyVideoTransition', {
    clip: videoId.at(-1),
    effect: 'dip_to_black',
    frames: 36,
    edge: 'out',
    align: 'end',
  }),
);

// the music: full, a step back under voices, out at the end
const merged = spoken
  .sort((a, b) => a[0] - b[0])
  .reduce((all, s) => {
    const last = all.at(-1);
    if (last && s[0] - last[1] < 1) last[1] = Math.max(last[1], s[1]);
    else all.push([...s]);
    return all;
  }, []);
const keys = [[0, merged[0]?.[0] < 0.5 ? UNDER : MUSIC]];
for (const [from, to] of merged) {
  if (from >= 0.5) keys.push([from - 0.3, MUSIC], [from, UNDER]);
  keys.push([to, UNDER], [to + 0.4, MUSIC]);
}
// the song sounds to the last frame: only a short fade
keys.push([length - 0.6, merged.at(-1)?.[1] > length - 1 ? UNDER : MUSIC], [length - 0.02, -30]);
for (const [t, value] of keys)
  edit.push(cmd('mixer.setKeyframe', { strip: 'A2', lane: 'volume', time: Math.round(t * TICKS), value }));
edit.push(cmd('mixer.setStrip', { strip: 'A2', mode: 'Read' }));

if (!process.argv.includes('--no-export'))
  edit.push(
    cmd('file.exportMedia', {
      path: out,
      format: 'h264',
      width: 1920,
      height: 1080,
      fps: 60,
      bitrateMode: 'crf',
      crf: 18,
      loudnessLufs: -14.5,
    }),
  );
run([...base, ...edit]);
console.log(`${length} s -> ${out}`);
