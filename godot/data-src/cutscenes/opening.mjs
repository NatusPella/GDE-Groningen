// The opening of a new story (owner 30-12): Tammo flies home, sees the Wad, the Ommeland and the Martinitoren, lands
// at Eelde, takes a taxi to the city and finds Tessa at the flat. Writes cutscenes.act0.json from the lines of the
// story data and the road of taxi-route.json.  node godot/data-src/cutscenes/opening.mjs
import fs from 'node:fs';

const here = (p) => new URL(p, import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(here(p)));
const talk = read('../story/dialogue.act1.json').scenes;
// the road as mapped is the middle of the street: every car keeps its own side of it (keep: metres right of the middle
// per segment, as the traffic keeps it; a one way street has its own lane in the middle)
const road = read('taxi-route.json');
const route = road.points.map(([x, y], i) => {
  const unit = (a, b) => {
    const [dx, dy] = [road.points[b][0] - road.points[a][0], road.points[b][1] - road.points[a][1]];
    const d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  const before = i > 0 ? unit(i - 1, i) : unit(i, i + 1);
  const after = i + 1 < road.points.length ? unit(i, i + 1) : before;
  const keep = (road.keep[Math.max(0, i - 1)] + road.keep[Math.min(road.keep.length - 1, i)]) / 2;
  // right of the way we drive, and far enough out in a corner to stay as far from both arms
  const [nx, ny] = [-before[1] - after[1], before[0] + after[0]];
  const length = Math.hypot(nx, ny) || 1;
  const out = keep / Math.max(0.6, length / 2);
  return [Math.round((x + (nx / length) * out) * 100) / 100, Math.round((y + (ny / length) * out) * 100) / 100];
});

const round = (n) => Math.round(n * 100) / 100;
const ACTOR = {
  'speaker.tammo': 'tammo',
  'speaker.tessa': 'tessa',
  'speaker.evert': 'evert',
  'speaker.mevrouw': 'mevrouw-sikkema',
  'speaker.man-blauw': 'jelle',
};

// lines one after the other: before line i the silence of waits[i], else what the story asks, else a quick answer.
// A voice on the phone or a message belongs to nobody in the picture
function speak(scene, from, waits = {}) {
  let t = from;
  const lines = talk
    .find((s) => s.id === scene)
    .lines.map((l, i) => {
      t += waits[i] ?? l.gap ?? 0.25;
      const away = l.channel === 'telefoon' || l.channel === 'bericht';
      const out = { scene, line: i, at: round(t), dur: l.seconds, actor: away ? null : (ACTOR[l.speaker] ?? null) };
      t += l.seconds;
      return out;
    });
  return { lines, end: t };
}

const cut = (t, at, look, fov) => ({ t: round(t), shot: 'cut', at, look, fov });
const dolly = (t, from, to, look, fov) => ({ t: round(t), shot: 'dolly', from, to, look, fov });
const seat = (t, prop, at, look, fov, h) => ({
  t: round(t),
  shot: 'seat',
  target: `prop:${prop}`,
  at,
  ...(look ? { look } : {}),
  ...(h ? { h } : {}),
  fov,
});
const crane = (t, from, to, look, fov) => ({ ...dolly(t, from, to, look, fov), shot: 'crane' });
const sfx = (t, kind, gain = 1) => ({ t: round(t), fx: 'sfx', kind, gain });
const card = (t, n, dur = 3.5) => ({ t: round(t), fx: 'name', text: `cutscenes.card.${n}`, dur });
const creator = (t, hero) => ({ t: round(t), fx: 'creator', kind: hero });
const actor = (id, at, face, more = {}) => ({
  id,
  at,
  face,
  anim: 'idle',
  sit: 0,
  gaze: null,
  shirt: '#5a6270',
  hidden: false,
  female: false,
  ...more,
});
const prop = (id, kind, at, face = 0, more = {}) => ({
  id,
  kind,
  at,
  face,
  hidden: false,
  foot: null,
  low: false,
  ...more,
});
const credit = (t, n, dur = 4) => ({ t: round(t), fx: 'credit', text: `cutscenes.credit.${n}`, dur });
const music = (t, file) => ({ t: round(t), fx: 'music', kind: file });
const ask = (t, kind, dur) => ({ t: round(t), fx: 'prompt', kind, dur });
const THEME = 'theme/moi_grunn_thema.mp3';
const WARM = 'scenario/missie_warm.mp3';
// the film reads its effects in order: one listed late would hold back everything before it
const film = (id, scene, more) => ({ id, scenes: [scene], ...more, fx: [...(more.fx ?? [])].sort((a, b) => a.t - b.t) });

// ---- in the plane, high over the Ommeland, heading south. The player has not made him yet: until the reflection
// he is seen from behind, from the side of the lady, or as a hand with a shell
function plane() {
  const { lines, end } = speak('C00.1', 8.2, { 7: 1.2, 8: 1.4, 9: 1.2 });
  const [snore, , forWhom, which, , , , captain, who, me] = lines;
  const duration = round(end + 1.2);
  const on = 'cabine';
  const fly = (f, r, h) => [
    [f, r, h],
    [round(f + duration * 45), r, h],
  ];
  return film('opening-1', 'C00.1', {
    duration,
    place: { x: -5140, y: -9400, facing: round(Math.PI / 2) },
    travels: true,
    terrain: true,
    music: 'zacht',
    lines,
    actors: [
      actor('tammo', [-0.8, 0.62, 0], 0, { on, sit: 0.48, gaze: null }),
      actor('mevrouw-sikkema', [-0.8, 0.12, 0], 0, { on, sit: 0.48, shirt: '#7a4a6a', female: true }),
      // the reflection: the same man the other side of the pane, only while the camera looks past him at it
      actor('tammo-spiegel', [-0.88, 1.74, 0], -90, { on, sit: 0.48, gaze: null, hidden: true }),
      // a few others on their way home, each in a seat of the cabin
      ...[
        [0.1, -0.74, '#b8433a', true],
        [-1.7, -0.74, '#3f6b4a', false],
        [-1.7, 0.74, '#c9a23a', true],
        [-2.6, -0.74, '#6a5a8a', false],
        [1.9, 0.74, '#e4e0d4', false],
      ].map(([forward, right, shirt, female], i) =>
        actor(`passagier${i + 1}`, [forward, right, 0], 0, { on, sit: 0.48, shirt, female }),
      ),
    ],
    props: [
      prop('cabine', 'vliegtuigcabine', [0, 0, 600]),
      prop('toestel', 'lijnvliegtuig_vlucht', [0, 0, 700]),
      prop('schelp', 'schelp', [-0.48, 0.56, 600.74]),
      prop('breitas', 'breitas', [-0.35, 0.05, 600.45]),
    ],
    cues: [
      { t: 0, prop: 'cabine', path: fly(0, 0, 600), dur: duration },
      { t: 0, prop: 'toestel', path: fly(0, 0, 700), dur: duration },
      { t: 5, prop: 'toestel', hide: true },
      { t: 0, prop: 'schelp', path: fly(-0.48, 0.56, 600.74), dur: duration },
      { t: 0, prop: 'breitas', path: fly(-0.35, 0.05, 600.45), dur: duration },
      { t: round(snore.at - 0.2), actor: 'mevrouw-sikkema', face: 70 },
      { t: round(captain.at), actor: 'mevrouw-sikkema', face: 0 },
      // he turns to the window: what he sees in it is himself
      { t: round(who.at - 1.3), actor: 'tammo', face: 90 },
      { t: round(who.at - 0.1), actor: 'tammo-spiegel', show: true },
      { t: round(me.at + me.dur + 0.3), actor: 'tammo-spiegel', hide: true },
      { t: round(me.at + me.dur + 0.3), actor: 'tammo', face: 0 },
    ],
    shots: [
      // where and when first: the little plane in the summer sky, from outside
      cut(0, [38, 30, 712], 'prop:toestel', 30),
      cut(2.6, [-46, 22, 690], 'prop:toestel', 34),
      // the shell in his hand, then the two of them from the front
      seat(5, 'cabine', [0.35, -0.05, 1.46], [-0.65, 0.55, 1.14], 48),
      seat(snore.at - 1, 'cabine', [0.25, -0.05, 1.5], [-0.8, 0.4, 1.05], 48),
      seat(forWhom.at - 0.15, 'cabine', [0, -0.42, 1.34], [-0.8, 0.22, 1.17], 44),
      seat(which.at - 0.1, 'cabine', [-0.22, 0.34, 1.12], [-0.5, 0.58, 0.74], 36),
      seat(which.at + which.dur + 0.1, 'cabine', [0.2, 0.9, 1.5], [-0.8, 0.3, 1.08], 50),
      // she has her doubts about that house mate
      { t: round(captain.at - 1.15), shot: 'reaction', target: 'mevrouw-sikkema', dist: 1.1, fov: 38 },
      // the Wad under the wing while the captain talks
      seat(captain.at - 0.3, 'cabine', [-0.86, 1.04, 1.3], [-0.5, 6, -0.9], 68),
      seat(captain.at + captain.dur * 0.6, 'cabine', [-1.45, 0.25, 1.5], [0.2, 0.9, 1.15], 56),
      // over his shoulder towards the window, then past him into the pane: what he sees in it
      seat(who.at - 1.3, 'cabine', [-1.3, 0.2, 1.45], [-0.6, 1.1, 1.18], 46),
      seat(who.at - 0.1, 'cabine', [-1.2, 0, 1.36], [-0.88, 1.5, 1.16], 40),
      // taking in who that is
      seat(me.at - 1, 'cabine', [-1.14, 0.12, 1.32], [-0.9, 1.6, 1.16], 32),
    ],
    fx: [
      music(0.1, 'scenario/vlucht_loop.mp3'),
      sfx(0.1, 'vliegtuig_wind', 0.3),
      credit(1.5, 1),
      credit(snore.at + 7, 2),
      sfx(snore.at - 0.6, 'bell', 0.4),
      sfx(captain.at - 0.4, 'bell', 0.4),
      sfx(who.at - 0.8, 'vliegtuig_stationair', 0.2),
      creator(who.at + who.dur + 0.2, 'tammo'),
    ],
  });
}

// ---- the flight: the Wad, the fields, the Martinitoren with the title, and down at Eelde
function flight() {
  const { lines, end } = speak('C00.1b', 0.4, { 0: 1.5, 1: 0.7, 2: 0.7, 3: 2.4, 4: 0.5, 5: 1.2, 6: 0.8, 7: 8, 10: 2.6 });
  const [, fields, tower, message, , welcome, thursday, mine, his, , home] = lines;
  // after the last line: the wait at an empty rank, and the next taxi
  const waiting = round(end + 0.4);
  const duration = round(end + 21);
  const down = round(thursday.at - 1);
  const starts = [0, round(fields.at - 0.4), round(tower.at - 0.4), round(message.at - 1.6), down];
  // a plane per shot, each along its own stretch
  const runway = { x: -78.08, y: 12069.45, dx: Math.cos(-0.68208), dy: Math.sin(-0.68208) };
  const along = (d, h) => [round(runway.x + runway.dx * d), round(runway.y + runway.dy * d), h];
  // the height on the way down to Eelde: over the Wad, the fields and the city; then three degrees to the runway
  const [WAD, FIELDS, CITY] = [520, 410, 320];
  const legs = [
    [
      [758, -24100, WAD],
      [758, -23560, WAD - 14],
    ],
    [
      [-5300, -8600, FIELDS],
      [-5080, -8180, FIELDS - 12],
    ],
    [
      [760, 520, CITY],
      [828, 469, CITY - 5],
    ],
    [along(-420, 22.6), along(-20, 1.6), along(120, 0.2), along(420, 0.2)],
  ];
  // the wheels only come out for Eelde
  const props = legs.map((path, i) => prop(`kist${i}`, i < 3 ? 'lijnvliegtuig_vlucht' : 'lijnvliegtuig', path[0], 0));
  const cues = legs.map((path, i) => ({ t: starts[i], prop: `kist${i}`, path, dur: round(starts[i + 1] - starts[i]) }));

  // on the ground, beside the far end of the landing: the little terminal, the belt under its roof and the kerb.
  // Metres along the runway and to its side
  const beside = (d, side) => [round(runway.x + runway.dx * d - runway.dy * side), round(runway.y + runway.dy * d + runway.dx * side)];
  const at = (d, side, h = 0) => [...beside(d, side), h];
  const bearing = Math.round((Math.atan2(runway.dy, runway.dx) * 180) / Math.PI);
  const ground = (id, kind, d, side, face = 0, more = {}) => prop(id, kind, at(d, side), bearing + face, more);
  const person = (id, d, side, face, more = {}) => actor(id, at(d, side), bearing + face, { gaze: null, ...more });
  const walk = (t, id, points, speed = 1.3) => ({ t: round(t), actor: id, walk: points.map(([d, side]) => beside(d, side)), speed });
  const inCab = round(his.at + his.dur + 0.3);
  const taxiAway = round(inCab + 1.1);
  const next = round(waiting + 9.5);
  // the Wad at low water under the first leg, potato country with its cows under the second
  props.push(
    prop('wad', 'wadplaat', [758, -26700, 30], 90),
    prop('akkers', 'akkers', [-5190, -8400, 0], 0),
    prop('piepers', 'aardappels', [-5139, -8360, 0], -127),
    ...[0, 1, 2, 3].map((i) => prop(`koe${i}`, 'koe', [-5146 + i * 3.4, -8368 + (i % 2) * 4, 0], 38 + i * 11)),
  );
  props.push(
    ground('plein', 'eeldeplein', 520, 68),
    ground('terminal', 'terminal', 516, 89),
    ground('hal', 'aankomsthal', 512, 77.5, 180),
    ground('band', 'bagageband', 512, 78.1),
    ground('windzak', 'windzak', 470, 38),
    ...[0, 1, 2, 3, 4, 5].map((i) => ground(`hek${i}`, 'hek', 478 + i * 4.2, 62)),
    ground('koffer1', 'koffer', 515.4, 75.9, 30),
    ground('taxi2', 'taxi', 527, 68.9),
    ground('koekdoos', 'koekdoos', 524.9, 71.2, 0, { low: true }),
    ground('taxi3', 'taxi', 575, 66.7, 180, { hidden: true }),
    ground('standplaats', 'standplaatsbord', 537.6, 71.2),
    ground('bushok', 'bushokje', 498, 74.5, 90),
    ground('wachtbank', 'wachtbank', 531, 71.6, -90),
    ground('afval', 'afvalbak', 532.8, 71.4),
    ground('rek', 'fietsenrek', 501, 72, 90),
    ground('fietsje', 'fiets', 501.4, 71.6),
    ground('toren', 'verkeerstoren', 548, 92),
    ground('vlag', 'windzak', 536, 61),
    ground('kar', 'bagagekar', 468, 30, 20),
    ground('kar2', 'bagagekar', 471, 32, 35),
    ...[500, 502.6, 505.2, 536, 538.8, 541].map((d, i) => ground(`paal${i}`, 'paaltje', d, 70.7)),
    ...['auto', 'bestelbus', 'bakkie', 'auto', 'kantoorwagen', 'auto'].map((kind, i) => ground(`park${i}`, kind, 533 + i * 3 + (i > 2 ? 6 : 0), 57, -90, { foot: [4.6, 1.9, 1.7] })),
    ground('vertrek', 'lijnvliegtuig', 420, 0, 0, { hidden: true }),
    // where an aircraft stands and taxies: a platform beside the runway, with its way onto it
    ground('platformeelde', 'platform', 470, 34),
    // green before the terminal and along the rank
    ...[
      [494, 74],
      [488, 58],
      [500, 60],
      [534.5, 73.5],
      [541, 61],
      [541, 74],
      [556, 61],
      [556, 86],
      [430, 58],
      [418, 76],
      [448, 82],
      [462, 74],
      [575, 74],
      [590, 60],
      [604, 82],
      [626, 75],
      [660, 60],
      [690, 78],
    ].map(([d, side], i) => ground(`boompje${i}`, 'boompje', d, side, i * 50)),
  );
  cues.push(
    // the one taxi at the rank: Tammo walks to it, the man in blue is quicker
    walk(thursday.at - 0.6, 'tammo', [[514, 73]], 1.1),
    walk(thursday.at + thursday.dur + 0.2, 'tammo', [[519, 71.6], [522.6, 70.6]], 1.4),
    walk(mine.at - 2.8, 'jelle', [[525.2, 73], [526.4, 70.6]], 2),
    { t: round(mine.at), actor: 'tammo', anim: 'point' },
    { t: inCab, actor: 'jelle', hide: true },
    { t: inCab, prop: 'koekdoos', hide: true },
    { t: inCab, actor: 'jelle-terpstra', show: true },
    { t: taxiAway, prop: 'taxi2', path: [at(527, 68.9), at(549, 69.2), at(590, 69.2)], dur: 6 },
    { t: round(taxiAway + 6), actor: 'jelle-terpstra', hide: true },
    { t: round(taxiAway + 6), prop: 'taxi2', hide: true },
    { t: round(taxiAway + 6), actor: 'chauffeur2', hide: true },
    { t: round(home.at - 0.4), actor: 'tammo', anim: 'shrug' },
    // nothing left but to sit down and wait
    walk(waiting, 'tammo', [[531, 71]], 2),
    { t: round(waiting + 3.2), actor: 'tammo', hide: true },
    { t: round(waiting + 3.2), actor: 'tammo-bank', show: true },
    { t: round(waiting + 4.4), prop: 'kist3', hide: true },
    { t: round(waiting + 4.4), prop: 'vertrek', show: true },
    { t: round(waiting + 4.5), prop: 'vertrek', path: [at(420, 0, 0.2), at(700, 0, 0.3), at(1060, 0, 40)], dur: 7 },
    { t: next, prop: 'taxi3', show: true },
    { t: next, actor: 'evert', show: true },
    { t: next, prop: 'taxi3', path: [at(575, 66.7), at(545, 66.7), at(527, 66.7)], dur: 5 },
    { t: round(next + 4.4), actor: 'tammo-bank', hide: true },
    { t: round(next + 4.4), actor: 'tammo', show: true },
    walk(next + 5, 'tammo', [[528.5, 69], [527.2, 67.6]], 1.6),
    { t: round(next + 9), actor: 'tammo', hide: true },
    // each stops short of the bike rack and the bus shelter
    walk(down + 0.2, 'reiziger1', [[506, 73.6]]),
    walk(down + 1.5, 'reiziger2', [[528, 74], [532, 72], [540, 72]], 1.5),
    walk(down + 0.5, 'reiziger4', [[560, 72]], 1.2),
    walk(down + 3, 'reiziger5', [[508, 74.6], [504, 74.8]], 1.1),
    { t: down, actor: 'zwaaier1', anim: 'wave' },
    { t: round(down + 0.7), actor: 'zwaaier2', anim: 'wave' },
  );
  const people = [
    actor('chauffeur2', [-0.17, -0.38, 0], 0, { on: 'taxi2', sit: 0.37, shirt: '#3a4450', gaze: null }),
    actor('evert', [-0.17, -0.38, 0], 0, { on: 'taxi3', sit: 0.37, gaze: null, hidden: true }),
    person('tammo', 509.5, 75.6, 0),
    person('jelle', 519, 75, 0, { shirt: '#1f4fb0' }),
    // the same man once he sits in the cab, and Tammo once he sits on the bench
    actor('jelle-terpstra', [-0.17, 0.38, 0], 0, { on: 'taxi2', sit: 0.37, shirt: '#1f4fb0', gaze: null, hidden: true }),
    person('tammo-bank', 531, 71.45, -90, { sit: 0.45, hidden: true }),
    person('reiziger1', 515, 76.8, 180, { shirt: '#b8433a', female: true }),
    person('reiziger2', 518.5, 73.2, 0, { shirt: '#3f6b4a' }),
    person('reiziger3', 510.5, 76.8, -90, { shirt: '#c9a23a', female: true }),
    person('reiziger4', 538, 73, 0, { shirt: '#2f6f8a', female: true }),
    person('reiziger5', 524, 74.5, 180, { shirt: '#8a4a2f' }),
    person('zwaaier1', 483, 63.5, -90, { shirt: '#e4e0d4' }),
    person('zwaaier2', 489, 63.5, -90, { shirt: '#6a5a8a', female: true }),
  ];
  const view = (d, side, h) => at(d, side, h);
  return film('opening-2', 'C00.1b', {
    duration,
    place: { x: 0, y: 0, facing: 0 },
    travels: true,
    terrain: true,
    music: 'vol',
    lines,
    actors: people,
    props,
    cues,
    shots: [
      // beside and a little ahead of the plane, so that it stays large with the land behind it
      dolly(starts[0], [800, -24030, WAD + 52], [800, -23490, WAD + 34], 'prop:kist0', 50),
      // straight down on the flats: sand, gullies, the shine of the last water
      dolly(starts[0] + 4.6, [760, -23700, WAD + 50], [760, -23500, WAD + 36], [740, -24060, 0], 52),
      dolly(starts[1], [-5240, -8616, FIELDS + 14], [-5020, -8196, FIELDS], 'prop:kist1', 50),
      // ...and somewhere a cow that looks up at you
      dolly(fields.at + 3.8, [-5135, -8354, 2.6], [-5137.5, -8357.5, 2.2], [-5144, -8367, 1.1], 46),
      dolly(starts[2], [470, 330, 190], [445, 326, 176], [213.81, 9.9, 62], 48),
      cut(starts[3], [...beside(95, -44), 3], 'prop:kist3', 30),
      // the belt, going round with one thing left on it
      dolly(down, view(505, 67, 2.2), view(509, 67.5, 1.9), view(513, 77, 0.9), 46),
      cut(thursday.at - 0.2, view(512.6, 70.2, 1.65), 'tammo', 34),
      // past his shoulder: the rank with its one taxi
      dolly(thursday.at + thursday.dur + 0.3, view(511.5, 64, 1.9), view(517, 64.4, 1.8), view(525, 68.6, 1), 46),
      cut(mine.at - 1.6, view(532.4, 70.6, 1.9), view(524.6, 69.2, 1), 44),
      cut(his.at - 0.1, view(529, 66.2, 1.6), 'jelle', 36),
      // he gets in, the door shuts and the taxi is gone with him
      cut(inCab - 0.1, view(521, 62, 2.2), 'prop:taxi2', 44),
      // a breath on his face after the car is gone
      cut(home.at - 1.2, view(525.6, 74, 1.6), 'tammo', 32),
      dolly(home.at - 0.1, view(530.5, 70.5, 1.7), view(533, 72, 2.4), 'tammo', 40),
      // the wait: the empty rank, him on the bench, a plane leaving, and at last a taxi
      dolly(waiting + 1.6, view(512, 58, 5), view(515, 60, 3.6), view(526, 70, 0.8), 50),
      dolly(waiting + 4.5, view(527, 65.5, 1.5), view(528, 66.5, 1.4), view(531, 71.4, 0.9), 40),
      dolly(waiting + 6.8, view(524, 78, 6), view(524, 76, 6.5), 'prop:vertrek', 42),
      dolly(next, view(520.5, 64, 1.4), view(522, 64.5, 1.3), 'prop:taxi3', 44),
      cut(next + 5.4, view(533.5, 63, 2), view(528, 69.6, 1), 42),
      dolly(next + 9.4, view(514, 60, 3), view(512, 56, 5), view(528, 68, 0.6), 48),
    ],
    fx: [
      sfx(0.1, 'vliegtuig_toeren', 0.5),
      credit(1, 3),
      music(starts[2] + 0.4, THEME),
      sfx(starts[3] - 0.2, 'vliegtuig_gestel', 0.6),
      sfx(starts[3] + 1.2, 'vliegtuig_rol_asfalt', 0.6),
      sfx(message.at - 0.2, 'bell', 0.5),
      sfx(down + 0.1, 'bell', 0.3),
      sfx(mine.at - 0.6, 'auto_deur_open', 0.8),
      sfx(inCab + 0.2, 'auto_deur_dicht_1', 0.9),
      sfx(taxiAway, 'motor_auto_stationair', 0.6),
      music(waiting + 1, WARM),
      credit(waiting + 2, 5, 4.4),
      credit(waiting + 6.8, 6, 3),
      sfx(waiting + 4.5, 'vliegtuig_toeren', 0.35),
      sfx(next + 2, 'motor_auto_stationair', 0.6),
      sfx(next + 9.1, 'auto_deur_dicht_1', 0.8),
    ],
  });
}

// ---- the taxi: from the seat beside the driver along the real road, one stretch for every thing he says
function taxi() {
  const { lines: all, end } = speak('C00.2', 2.2, { 0: 0.3, 9: 3.5, 14: 7, 29: 1.6, 46: 2.6, 50: 4 });
  // the lines the ride was built around, by what they say; the others have shots of their own (cityShots)
  const lines = [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 14, 15, 16, 17, 18, 19, 20, 25, 26, 27, 28, 29, 30, 31, 33, 34, 46, 47, 48, 50, 51, 52].map((i) => all[i]);
  // past the last line the title, high over the last bit of road
  const duration = round(end + 9);
  const nearest = ([x, y]) =>
    route.reduce(
      (best, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(route[best][0] - x, route[best][1] - y) ? i : best),
      0,
    );
  const heading = (i) =>
    Math.atan2(
      route[Math.min(route.length - 1, i + 3)][1] - route[i][1],
      route[Math.min(route.length - 1, i + 3)][0] - route[i][0],
    );
  const turn = (i, [x, y]) =>
    Math.atan2(
      Math.sin(Math.atan2(y - route[i][1], x - route[i][0]) - heading(i)),
      Math.cos(Math.atan2(y - route[i][1], x - route[i][0]) - heading(i)),
    );
  // the first stretch of road that drives towards a place from this near; else the point nearest to it
  const towards = (place, from, to) => {
    for (let i = 0; i < route.length - 3; i++) {
      const d = Math.hypot(route[i][0] - place[0], route[i][1] - place[1]);
      if (d >= from && d <= to && Math.abs(turn(i, place)) < 0.35) return i;
    }
    return nearest(place);
  };
  const water = [900, 6370],
    tower = [213.81, 9.9],
    market = [37, 230];
  // [first line of the stretch, where on the road it begins, what to look at]: the drive in, the water, the call,
  // the tower, the market, the man at the light and home
  const stretches = [
    // the road right beside the airfield has no surface in the built world: the ride starts in Eelde village
    [0, nearest([194, 9770])],
    [7, nearest([522, 6585]), water],
    [10, nearest([420, 2740])],
    [24, towards(tower, 180, 800), tower, 2.5],
    [26, towards(market, 40, 220), market],
    [29, nearest([-1150, -950])],
  ];
  const starts = stretches.map(([n]) => (n === 0 ? 0 : round(lines[n].at - (n === 10 ? 5 : 1.3))));
  const RED = 4;
  const speed = 9;
  const stretch = (from, metres) => {
    const path = [route[from]];
    let left = metres;
    for (let i = from + 1; i < route.length && left > 0; i++) {
      const [ax, ay] = route[i - 1];
      const [bx, by] = route[i];
      const d = Math.hypot(bx - ax, by - ay);
      path.push(d <= left ? route[i] : [round(ax + ((bx - ax) * left) / d), round(ay + ((by - ay) * left) / d)]);
      left -= d;
    }
    return path.map(([x, y]) => [x, y, 0]);
  };
  const cues = [];
  const shots = [];
  // the man in blue stands at the light, on the pavement ahead on Tammo's side
  let light = null;
  let other = null;
  stretches.forEach(([, where, target, height = 1.05], i) => {
    const dur = round((starts[i + 1] ?? duration) - starts[i]);
    let from = where;
    // the last stretch ends where the road ends
    if (i === stretches.length - 1)
      for (let left = dur * speed; from > 0 && left > 0; from--)
        left -= Math.hypot(route[from][0] - route[from - 1][0], route[from][1] - route[from - 1][1]);
    const red = i === RED;
    // at the red light the taxi only rolls up
    const path = stretch(from, red ? 9 : dur * speed);
    cues.push({ t: starts[i], prop: 'taxi', path, dur: red ? 2.5 : dur });
    // a thing that has arrived turns back to its own facing: so it creeps on for as long as it waits
    if (red) {
      const [[ax, ay], [bx, by]] = path.slice(-2);
      const d = Math.hypot(bx - ax, by - ay) || 1;
      cues.push({ t: round(starts[i] + 2.5), prop: 'taxi', path: [[bx, by, 0], [round(bx + ((bx - ax) / d) * 0.05), round(by + ((by - ay) / d) * 0.05), 0]], dur: round(dur - 2.5) });
    }
    // turned towards the thing he talks about, never further than over one's shoulder
    let yaw = target ? Math.max(-1, Math.min(1, turn(from, target))) : -0.2;
    if (red) {
      const ahead = stretch(from, 22);
      const [[ax, ay], [bx, by]] = ahead.slice(-2);
      const d = Math.hypot(bx - ax, by - ay) || 1;
      light = [round(bx - ((by - ay) / d) * 3.3), round(by + ((bx - ax) / d) * 3.3)];
      yaw = turn(from, light) * 0.9;
      // the other taxi waits in this lane, a little short of him
      other = [round(bx - ((bx - ax) / d) * 3.2), round(by - ((by - ay) / d) * 3.2)];
    }
    // in turn: ahead of the two heads with the road to itself, and from the back with both of them small in the frame
    const [eye, fov] = i % 4 === 1 ? [[0.62, 0, 1.3], 66] : [[1.3, 0.02, 1.52], 64];
    // from the mirror one looks back at the two
    if (i % 4 === 1) {
      shots.push(seat(starts[i], 'taxi', eye, [-0.2, 0, 1.06], fov));
      return;
    }
    // down the road and not out to the side: in a narrow street a side window is one wall
    if (i % 4 === 3) yaw = Math.max(-0.2, Math.min(0.2, yaw));
    shots.push(
      seat(starts[i], 'taxi', eye, [round(eye[0] + 6 * Math.cos(yaw)), round(eye[1] + 6 * Math.sin(yaw)), eye[0] > 1 ? 1.3 : 0.7], fov),
    );
  });
  // he names the tower: up over the roof of the cab, where it stands clear of the houses
  {
    const named = lines[24];
    const cab = cues[3];
    const metres = (named.at - cab.t) * speed;
    const i = cab.path.findIndex(
      (point, n) =>
        n > 0 &&
        cab.path
          .slice(1, n + 1)
          .reduce((sum, p, k) => sum + Math.hypot(p[0] - cab.path[k][0], p[1] - cab.path[k][1]), 0) >= metres,
    );
    const [x, y] = cab.path[Math.max(1, i)];
    const [ux, uy] = [
      (tower[0] - x) / Math.hypot(tower[0] - x, tower[1] - y),
      (tower[1] - y) / Math.hypot(tower[0] - x, tower[1] - y),
    ];
    const from = (back, h) => [round(x - ux * back), round(y - uy * back), h];
    shots.push(crane(named.at - 0.2, from(14, 28), from(8, 40), [tower[0], tower[1], 55], 26));
    shots.push({ ...shots[3], t: round(named.at + named.dur + 0.3) });
    shots.sort((a, b) => a.t - b.t);
  }
  const { actors, props, moves } = street(stretches, starts, duration, stretch, RED, road.oneway);
  const city = cityShots(all);
  const told = tellingShots(lines, cues, shots, light, other, duration, city);
  actors.push(...city.actors);
  props.push(...city.props);
  moves.push(...city.moves);
  actors.push(actor('tessa-lift', [-0.15, 0.2, 0], 0, { on: 'liftje', gaze: null, female: true, hidden: true }));
  actors.push(actor('jelle', light, 0, { shirt: '#1f4fb0', gaze: null, hidden: true }));
  props.push(prop('koeken', 'koekdoos', [light[0] + 0.35, light[1], 1], 0, { hidden: true }));
  moves.push(
    { t: starts[RED], actor: 'jelle', show: true },
    { t: starts[RED], prop: 'koeken', show: true },
    { t: round(lines[26].at + 2), actor: 'jelle', anim: 'wave' },
    { t: starts[RED + 1], actor: 'jelle', hide: true },
    { t: starts[RED + 1], prop: 'koeken', hide: true },
  );
  actors.push(...told.actors);
  props.push(...told.props);
  moves.push(...told.moves);
  // after its show in the list: the choreography reads the cues of a thing in order
  moves.push({ t: starts[RED + 1], prop: 'andere', hide: true });
  // the model of the cab is an empty shell: dashboard, wheel and the driver's hands ride along on the same path
  props.push(prop('stuur', 'cockpit', [cues[0].path[0][0], cues[0].path[0][1], 0]));
  moves.push(...cues.filter((c) => c.prop === 'taxi').map((c) => ({ ...c, prop: 'stuur' })));
  return film('opening-3', 'C00.2', {
    duration,
    place: { x: 0, y: 0, facing: 0 },
    travels: true,
    terrain: true,
    interactive: true,
    music: 'uit',
    lines: all,
    actors: [
      actor('evert', [-0.17, -0.38, 0], 0, { on: 'taxi', sit: 0.37 }),
      actor('tammo', [-0.17, 0.38, 0], 0, { on: 'taxi', sit: 0.37 }),
      ...actors,
    ],
    props: [prop('taxi', 'taxi', [cues[0].path[0][0], cues[0].path[0][1], 0]), ...props],
    cues: [...cues, ...moves],
    shots: told.shots,
    fx: [
      sfx(0.1, 'auto_deur_dicht_1', 0.8),
      sfx(0.5, 'motor_auto_stationair', 0.5),
      // her call: it can be answered, else he does so himself
      ...[4.6, 3.4, 2.2, 1].map((before) => sfx(lines[10].at - before, 'bell', 0.7)),
      ask(lines[10].at - 4.6, 'answer', 4.6),
      ask(lines[27].at - 1.5, 'horn', 7),
      ...told.fx,
      // over the friends at football: everything here can be done together
      card(city.together, 133, 4.5),
      sfx(duration - 1.2, 'auto_deur_open', 0.8),
    ],
  });
}

// ---- the city on the way: he shows his own places, the driver plays deaf, the radio and his beppe
function cityShots(all) {
  const at = (n) => all[n].at;
  const end = (n) => all[n].at + all[n].dur;
  const actors = [];
  const props = [];
  const moves = [];
  const shows = [];
  const show = (from, to, ...list) => shows.push([round(from), round(to), ...list]);
  const face = (who, n, lead = 0.2, tail = 0.15) => show(at(n) - lead, end(n) + tail, [who]);
  const shirts = ['#b8433a', '#3f6b4a', '#c9a23a', '#2f6f8a', '#e4e0d4', '#6a5a8a'];
  const crowd = (name, cx, cy, n, spread, anims = ['idle', 'talk', 'look']) =>
    actors.push(
      ...Array.from({ length: n }, (_, i) =>
        actor(
          `${name}${i}`,
          [round(cx + Math.sin(i * 2.4) * spread * (0.3 + (i % 5) / 5)), round(cy + Math.cos(i * 1.7) * spread * (0.3 + (i % 3) / 3)), 0],
          (i * 67) % 360,
          { shirt: shirts[i % 6], female: i % 2 === 0, anim: anims[i % anims.length], gaze: null },
        ),
      ),
    );
  const put = (id, kind, x, y, facing = 0) => props.push(prop(id, kind, [x, y, 0], facing));

  // "I am from here" and the driver who cannot hear that
  face('tammo', 7, 0.4);
  face('evert', 8, 0.15);
  face('tammo', 10);
  face('evert', 11, 0.1);
  // where he grew up
  show(at(12) - 0.4, end(12) + 0.1, ['travel', [1215, -690, 34], [1235, -705, 24], [1292, -766, 4]]);
  face('evert', 13, 0.1);
  // she speaks softly and he hears every word of it
  face('tammo', 21, 0.2);
  face('evert', 22, 0.1, 0.1);
  face('tammo', 23, 0.1, 0.1);
  face('evert', 24, 0.1);
  face('tammo', 32, 0.4);
  // the market of the city, alive
  // on the open square east of the buildings: the camera of it moves along, so that the framing stays
  crowd('markt', 106, 72, 24, 20);
  // three of them still stood against a wall
  for (const [id, x, y] of [['markt2', 95, 56.5], ['markt7', 95.5, 77], ['markt18', 94.4, 74.8]]) actors.find((a) => a.id === id).at = [x, y, 0];
  [[94, 62], [102, 60], [110, 59], [118, 62]].forEach(([x, y], i) => put(`kraam${i}`, 'marktkraam', x, y, 8 * i));
  show(at(35) - 3.8, at(35) - 0.4, ['travel', [156, 130, 62], [144, 114, 48], [108, 70, 0]]);
  show(at(35) - 0.4, end(35) + 0.1, ['outside', [-92, 34, 32], [-148, -36, 8], 48]);
  face('evert', 36, 0.15);
  // the news: a stand on the Vismarkt is free
  crowd('vis', 24, 218, 16, 14);
  // one of the shoppers stood in the house fronts
  actors.find((a) => a.id === 'vis2').at = [18, 212, 0];
  put('standbord', 'standplaatsbord', 20, 215, 60);
  [[14, 216], [32, 208], [6, 224]].forEach(([x, y], i) => put(`viskraam${i}`, 'marktkraam', x, y, 20 + 30 * i));
  show(at(37) - 0.4, end(37) + 0.1, ['travel', [22, 258, 7], [19, 246, 5], [20, 214, 1.4]]);
  face('tammo', 38, 0.1);
  // the boat that is still there
  put('woonboot', 'zeilboot', 48, -302, 100);
  show(at(39) - 3.4, end(40) + 0.2, ['travel', [52, -232, 70], [50, -252, 55], [48, -302, 0]]);
  // what there is to do today: football, a farm, a little plane, a snack cart
  const report = at(41) - 2.4;
  const quarter = (end(41) + 1.2 - report) / 4;
  crowd('bal', 1785, 1420, 10, 14, ['idle', 'look', 'wave']);
  put('voetbal', 'bal', 1778, 1412);
  actors.filter((a) => a.id.startsWith('bal')).forEach((a, i) => Object.assign(a, { sport: true, shirt: i % 2 ? '#c8372f' : '#2a62b8' }));
  actors.filter((a) => a.id.startsWith('bal')).forEach((a, i) =>
    moves.push({ t: round(report), actor: a.id, walk: [[round(1780 + Math.sin(i * 2.4) * 14 * (0.3 + (i % 5) / 5)), round(1414 + Math.cos(i * 1.7) * 14 * (0.3 + (i % 3) / 3))]], speed: 3 }),
  );
  // a farmer at work: the tractor crosses the potatoes while the cows look on
  props.push(prop('akker', 'aardappels', [-5139, -8360, 0]));
  props.push(prop('spuit', 'veldwerk', [-5150, -8358, 0], 90));
  [[-5146, -8372], [-5139, -8374], [-5132, -8370]].forEach(([x, y], i) => put(`boerkoe${i}`, 'koe', x, y, 70 * i));
  props.push(prop('lesvliegtuig', 'lijnvliegtuig_vlucht', [1500, -1400, 90], 0, { hidden: true }));
  put('kar', 'snackwagen', -600, -548, 120);
  crowd('klant', -594, -544, 5, 3);
  moves.push(
    { t: round(report + quarter), prop: 'spuit', path: [[-5148, -8358, 0], [-5134, -8362, 0]], dur: round(quarter) },
    { t: round(report + 2 * quarter), prop: 'lesvliegtuig', show: true },
    { t: round(report + 2 * quarter), prop: 'lesvliegtuig', path: [[1480, -1420, 85], [1580, -1370, 95]], dur: round(quarter) },
    { t: round(report + 3 * quarter), prop: 'lesvliegtuig', hide: true },
  );
  show(
    report,
    report + 4 * quarter,
    // just off the west stand of the stadium: its footprint starts at the front row
    ['outside', [1766, 1416, 5], [1786, 1416, 1], 44, report],
    ['outside', [-5122, -8340, 7], [-5142, -8364, 1], 46, report + quarter],
    ['outside', [1455, -1340, 60], [1530, -1395, 90], 30, report + 2 * quarter],
    ['outside', [-586, -532, 3], [-600, -548, 1.5], 50, report + 3 * quarter],
  );
  // a summer evening in the Noorderplantsoen
  crowd('park', -637, -550 - 26, 14, 12, ['idle', 'talk', 'look', 'talk']);
  [[-640, -574], [-632, -580], [-646, -582]].forEach(([x, y], i) => {
    put(`kleed${i}`, 'picknickkleed', x, y, 40 * i);
    put(`bbq${i}`, 'wegwerpbarbecue', x + 1.4, y + 0.6);
  });
  put('gitaar', 'gitaarkoffer', -638, -577, 30);
  show(at(42) - 2.6, end(42) + 2.2, ['travel', [-618, -556, 6], [-625, -562, 3], [-640, -578, 0.8]]);
  // his beppe on the phone
  face('tammo', 43, 0.3);
  show(at(43) + all[43].dur * 0.6, end(44) + 0.4, ['tammo']);
  // small crime
  put('friettent', 'frituuraanhanger', 34, 226, 240);
  put('wout', 'politie', 40, 233, 150);
  crowd('agent', 35, 231, 3, 2.5);
  show(at(45) - 0.4, end(45) + 0.2, ['travel', [30, 244, 5], [26, 238, 3.5], [36, 229, 1.4]]);
  face('evert', 49, 0.3);
  face('tammo', 53, 0.4, 0.05);
  face('evert', 54, 0.1, 0.4);
  return { shows, actors, props, moves, titleFrom: end(54) + 0.8, together: round(report + 0.4) };
}

// ---- the ride shows what is talked about, from outside and inside the cab, with the two looking at each other
function tellingShots(lines, cues, seats, light, other, duration, city) {
  const drive = cues.filter((c) => c.prop === 'taxi');
  const end = (n) => lines[n].at + lines[n].dur;
  // where the taxi is at a moment and which way it drives
  const pose = (t) => {
    const cue = drive.filter((c) => c.t <= t + 0.001).at(-1) ?? drive[0];
    const lengths = cue.path.slice(1).map(([x, y], i) => Math.hypot(x - cue.path[i][0], y - cue.path[i][1]));
    let left = lengths.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, (t - cue.t) / cue.dur));
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
    const [ax, ay] = cue.path[i];
    const [bx, by] = cue.path[i + 1];
    const d = lengths[i] || 1;
    return { x: ax + ((bx - ax) * left) / d, y: ay + ((by - ay) * left) / d, ux: (bx - ax) / d, uy: (by - ay) / d };
  };
  // so many metres ahead of and right of the taxi, so high
  const near = (t, forward, right, h) => {
    const p = pose(t);
    return [round(p.x + p.ux * forward - p.uy * right), round(p.y + p.uy * forward + p.ux * right), h];
  };
  const over = [];
  // [from, to, shots]: in between the seat shot gives way
  const show = (from, to, ...list) => over.push([round(from), round(to), list.map((s) => ({ ...s, t: round(s.t ?? from) }))]);
  const inside = (at, look, fov, t) => ({ ...seat(0, 'taxi', at, look, fov), t });
  const outside = (at, look, fov, t) => ({ ...cut(0, at, look, fov), t });
  const travel = (from, to, look, fov, t) => ({ ...dolly(0, from, to, look, fov), t });
  // the driver to the player, the player to the driver, and the two of them as the mirror has them
  // past the shoulder of the one at the other who looks back at him
  const atEvert = (t) => inside([-0.5, 0.62, 1.3], [-0.1, -0.3, 1.14], 46, t);
  const atTammo = (t) => inside([-0.5, -0.62, 1.3], [-0.1, 0.3, 1.14], 46, t);
  const mirror = (t) => inside([0.62, 0, 1.3], [-0.2, 0, 1.06], 66, t);
  const moves = [];
  const look = (from, to) =>
    moves.push(
      { t: round(from), actor: 'evert', gaze: 'tammo' },
      { t: round(from), actor: 'evert', face: 35 },
      { t: round(from + 0.3), actor: 'tammo', gaze: 'evert' },
      { t: round(from + 0.3), actor: 'tammo', face: -35 },
      { t: round(to), actor: 'evert', gaze: null },
      { t: round(to), actor: 'tammo', gaze: null },
      { t: round(to), actor: 'evert', face: 0 },
      { t: round(to), actor: 'tammo', face: 0 },
    );

  // leaving the village, seen from behind and above
  show(0, end(0) - 0.4, travel(near(0, -13, 4, 7), near(end(0), -13, 3, 4), 'prop:taxi', 46));
  // no suitcase, and there goes the airline
  const planeAt = lines[2].at + 0.6;
  show(planeAt, end(3) + 0.2, outside(near(end(3), 6, 6.5, 1.3), near(planeAt, 500, -160, 100), 34));
  look(lines[3].at, end(4));
  show(end(3) + 0.2, end(4) + 0.1, atEvert());
  // the radio is for the passenger: the two of them listening, as the mirror has them
  const radioAt = end(5) - 1.6;
  show(radioAt, end(6) + 0.2, mirror(radioAt));
  // "see that water": the lake with its boats and swimmers
  show(lines[7].at - 0.4, end(7) - 0.1, travel([634, 6500, 8], [624, 6488, 10], [590, 6370, 0], 52));
  look(lines[8].at - 0.2, end(9) + 1.2);
  show(lines[8].at - 0.2, end(8) + 0.1, atTammo());
  show(end(8) + 0.1, end(9) + 0.2, atEvert());
  show(end(9) + 0.2, end(9) + 1.2, mirror());
  // out on the motorway, before she calls
  show(lines[10].at - 4.6, lines[10].at - 2.2, outside(near(lines[10].at - 2.2, 5, 6, 1.4), 'prop:taxi', 50));
  look(lines[13].at - 0.3, end(14));
  show(lines[13].at - 0.2, end(14) - 0.2, mirror());
  // her mattress and the lift she swears is there now: a lift high over the road, out of everything's way
  const liftFrom = lines[18].at + 1.4;
  const [lx, ly] = near(liftFrom + 3, 0, 0, 0);
  const shaft = [lx, ly, 90];
  const lift = (at, to, fov, t) => ({ ...seat(0, 'lift', at, to, fov), t });
  show(
    liftFrom,
    end(20) + 0.2,
    lift([0.96, -0.35, 1.5], [-0.5, 0.2, 1.25], 66),
    lift([0.92, 0.6, 1.45], [-0.5, -0.1, 1.24], 66, lines[20].at + 0.8),
  );
  // "the bank said no": a bank by the road, shutter half down
  const bankAt = lines[21].at - 0.1;
  show(bankAt, end(21) + 0.5, atEvert(bankAt));
  look(lines[22].at - 0.2, end(23) * 0.5 + lines[23].at * 0.5 + 1);
  show(end(21) + 0.5, end(22) + 0.1, atTammo());
  show(end(22) + 0.1, lines[23].at + lines[23].dur * 0.55, atEvert());
  // the man in blue the radio speaks of, at the light with his biscuits and a taxi that is not his
  const radioJelle = lines[26].at + 3.2;
  const kerb = near(radioJelle, 0, 0, 0);
  const toRoad = [kerb[0] - light[0], kerb[1] - light[1]];
  const gap = Math.hypot(...toRoad) || 1;
  const fromRoad = (metres, along, h) => [
    round(light[0] + (toRoad[0] / gap) * metres - (toRoad[1] / gap) * along),
    round(light[1] + (toRoad[1] / gap) * metres + (toRoad[0] / gap) * along),
    h,
  ];
  show(radioJelle, end(26) - 0.3, travel(fromRoad(7.5, 1.2, 1.9), fromRoad(6.2, 0.8, 1.7), 'jelle', 46));
  show(lines[28].at - 0.2, end(28) + 0.6, atEvert());
  look(lines[28].at - 0.3, end(28) + 0.8);
  // "Paddepoel, eleven floors up": the flat itself
  show(lines[29].at + 1.2, end(29) + 0.4, travel([-1252, -1062, 2.4], [-1248, -1052, 16], [-1308, -1116, 18], 52));
  look(lines[30].at + lines[30].dur * 0.7, end(31) + 0.3);
  show(lines[30].at + lines[30].dur * 0.7, end(31) + 0.3, mirror());
  // and the title, over the city they drive into
  const titleAt = city.titleFrom;
  show(titleAt, duration, travel(near(titleAt, -16, 2, 9), near(duration - 0.5, -26, 3, 30), near(duration, 40, 0, 4), 52));

  // the talk and the places of the lines the ride was not built around: a face in the cab, or the place itself
  for (const [from, to, ...list] of city.shows)
    show(from, to, ...list.map(([kind, a, b, c, t]) => (kind === 'evert' ? atEvert(t) : kind === 'tammo' ? atTammo(t) : kind === 'travel' ? travel(a, b, c, 46, t) : outside(a, b, c, t))));

  // the seat shot of the stretch comes back after every cutaway
  over.sort((a, b) => a[0] - b[0]);
  const hidden = (t) => over.some(([from, to]) => t >= from && t < to);
  const shots = [
    ...seats.filter((s) => !hidden(s.t)),
    ...over.flatMap(([, , list]) => list),
    ...over
      .filter(([, to]) => to < duration && !hidden(to))
      .map(([, to]) => ({ ...seats.filter((s) => s.t <= to).at(-1), t: to })),
  ]
    .sort((a, b) => a.t - b.t)
    // a seat shot that comes back for a blink between two cutaways is a flash: the one before it holds
    .filter((s, i, all) => i === 0 || (all[i + 1]?.t ?? duration) - s.t >= 1);

  // what rides along in the cab: a path beside the taxi's own
  const aboard = (from, forward, right, h) => {
    const cue = drive.filter((c) => c.t <= from).at(-1);
    // short of the jump to the next stretch, and close enough together to follow the bends
    const to = cue.t + cue.dur - 0.3;
    const n = Math.max(8, Math.ceil((to - from) * 8));
    const path = [];
    for (let k = 0; k <= n; k++) path.push(near(from + ((to - from) * k) / n, forward, right, h));
    return { t: round(from), path, dur: round(to - from) };
  };
  const water = [
    [570, 6370], [640, 6320], [545, 6300],
  ];
  const props = [
    prop('schelp', 'schelp', near(lines[30].at, 0.04, 0.4, 0.8), 0, { hidden: true }),
    prop('toestel', 'lijnvliegtuig_vlucht', near(planeAt, 500, -190, 200), 0, { hidden: true }),
    ...water.map(([x, y], i) => prop(`boot${i}`, 'zeilboot', [x, y, 0.2], 40 + i * 70)),
    ...[0, 1, 2, 3].map((i) => prop(`zwem${i}`, 'zwemmer', [588 + i * 8, 6443 - i * 6, 0.15], 100 * i)),
    prop('liftje', 'lift', shaft, 0, { hidden: true }),
    prop('matrasje', 'matrasstaand', [lx - 0.55, ly - 0.45, 90], 0, { hidden: true }),
    prop('valdoos', 'doos', [lx - 0.45, ly + 0.45, 90.4], 15, { hidden: true }),
    prop('valdoos2', 'doos', [lx - 0.4, ly + 0.45, 90], 0, { hidden: true }),
    prop('andere', 'taxi', [...other, 0], Math.round((Math.atan2(pose(radioJelle).uy, pose(radioJelle).ux) * 180) / Math.PI), { hidden: true }),
  ];
  // the lift of the vignette is called "liftje" and its shots look at it
  for (const s of shots) if (s.target === 'prop:lift') s.target = 'prop:liftje';
  const on = (id, from, to) => moves.push({ t: round(from), prop: id, show: true }, { t: round(to), prop: id, hide: true });
  moves.push(
    { t: round(lines[30].at - 0.1), prop: 'schelp', show: true },
    { ...aboard(lines[30].at - 0.1, 0.04, 0.4, 0.8), prop: 'schelp' },
    { t: round(lines[30].at + lines[30].dur * 0.7), prop: 'schelp', hide: true },
    { t: round(planeAt), prop: 'toestel', path: [near(planeAt, 500, -190, 200), near(end(3), 600, -80, 215)], dur: round(end(3) - planeAt) },
  );
  on('toestel', planeAt, end(3) + 0.3);
  moves.push({ t: round(liftFrom - 0.1), actor: 'tessa-lift', show: true }, { t: round(end(20) + 0.3), actor: 'tessa-lift', hide: true });
  for (const id of ['liftje', 'matrasje', 'valdoos', 'valdoos2']) on(id, liftFrom - 0.1, end(20) + 0.3);
  moves.push({ t: round(lines[20].at + 1.6), prop: 'valdoos', path: [[lx - 0.45, ly + 0.45, 90.4], [lx - 0.66, ly + 0.62, 90.5], [lx - 0.82, ly + 0.74, 90]], dur: 0.6 });
  // it waits as long as he does (taken away with the man at the light): gone earlier, one saw it vanish
  moves.push({ t: round(radioJelle - 0.1), prop: 'andere', show: true });
  return {
    shots,
    props,
    actors: [],
    moves,
    fx: [
      credit(0.8, 4),
      sfx(planeAt, 'vliegtuig_toeren', 0.4),
      sfx(lines[20].at + 2.1, 'auto_deur_dicht_2', 0.7),
      music(titleAt, THEME),
      card(titleAt + 1, 1, 5),
    ],
  };
}

// ---- who else is on the road: in every stretch a van to follow, two cars coming the other way and two people on a
// bike on the right, a handful of models that move along with the taxi (cheap enough for a phone)
function street(stretches, starts, duration, stretch, red, oneway) {
  const speed = 9;
  const length = (path) => path.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - path[i][0], y - path[i][1]), 0);
  // the part of a path between so many metres
  const slice = (path, from, to) => {
    const at = (metres) => {
      let left = metres;
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1];
        const [bx, by] = path[i];
        const d = Math.hypot(bx - ax, by - ay);
        if (left <= d) return { i, point: [round(ax + ((bx - ax) * left) / (d || 1)), round(ay + ((by - ay) * left) / (d || 1)), 0] };
        left -= d;
      }
      return { i: path.length, point: path.at(-1) };
    };
    const [a, b] = [at(from), at(to)];
    return [a.point, ...path.slice(a.i, b.i), b.point];
  };
  // a path at so many metres left of this one
  const aside = (path, metres) =>
    path.map(([x, y], i) => {
      const [ax, ay] = path[Math.max(0, i - 1)];
      const [bx, by] = path[Math.min(path.length - 1, i + 1)];
      const d = Math.hypot(bx - ax, by - ay) || 1;
      return [round(x - ((by - ay) / d) * metres), round(y + ((bx - ax) / d) * metres), 0];
    });
  const props = [
    ['voor', 'bestelbus'],
    ['voor2', 'auto'],
    ['tegen1', 'auto'],
    ['tegen2', 'streekbus'],
    ['fiets1', 'fiets'],
    ['fiets2', 'fiets'],
  ].map(([id, kind]) => prop(id, kind, [route[0][0], route[0][1], 0], 0, { hidden: true }));
  const actors = [
    ['fiets1', '#b8433a', true],
    ['fiets2', '#c9a23a', false],
  ].map(([id, shirt, female]) => actor(`${id}-rijder`, [-0.2, 0, 0], 0, { on: id, sit: 0.85, shirt, female, gaze: null }));
  const moves = [];
  stretches.forEach(([, where], i) => {
    const t = starts[i];
    const dur = round((starts[i + 1] ?? duration) - t);
    const road = stretch(where, dur * speed + 80);
    // is the road so many metres on one way? Then nothing comes the other way there
    const single = (metres) => {
      let k = where;
      for (let left = metres; k < oneway.length - 1 && left > 0; k++) left -= Math.hypot(route[k + 1][0] - route[k][0], route[k + 1][1] - route[k][1]);
      return oneway[k] === 1;
    };
    const all = length(road);
    const drive = (id, path, from = t, over = dur) =>
      moves.push({ t: round(from), prop: id, show: true }, { t: round(from), prop: id, path, dur: round(over) });
    if (i === red) {
      // crossing traffic of the light: the van ahead has stopped, the others wait with it
      drive('voor', slice(road, 30, 31));
    }
    // ahead of him: the van at first, another car once, and mostly nothing
    const ahead = i === 0 ? 'voor' : i === 3 ? 'voor2' : null;
    if (ahead) drive(ahead, slice(road, 17, Math.min(all, 17 + dur * speed)));
    for (const id of ['voor', 'voor2']) if (id !== ahead && !(i === red && id === 'voor')) moves.push({ t: round(t), prop: id, hide: true });
    // coming this way: each passes at its own moment, from well ahead to well behind
    for (const [id, share] of [
      ['tegen1', 0.3],
      ['tegen2', 0.7],
    ]) {
      const meet = dur * share;
      const s = i === red ? 9 : meet * speed;
      if (single(s)) {
        moves.push({ t: round(t), prop: id, hide: true });
        continue;
      }
      drive(id, aside(slice(road, Math.max(0, s - 36), Math.min(all, s + 36)), -3.2).reverse(), t + Math.max(0, meet - 4), 8);
      // where the road ends they would all come to rest inside each other
      if (i === stretches.length - 1) moves.push({ t: round(t + Math.max(0, meet - 4) + 8), prop: id, hide: true });
    }
    for (const [id, ahead] of [
      ['fiets1', 11],
      ['fiets2', 34],
    ]) {
      if (i === stretches.length - 1) moves.push({ t: round(t), prop: id, hide: true });
      else drive(id, aside(slice(road, ahead, Math.min(all, ahead + dur * 6.5)), 2.6));
      // at the light he stands for long: the one far ahead is out of sight by then, and would end in a house
      if (i === red && id === 'fiets2') moves.push({ t: round(t + 17), prop: id, hide: true });
    }
  });
  return { actors, props, moves };
}

// ---- at the flat in Paddepoel: Tessa under a mattress, the punch and the hug, and the boxes
function arrival() {
  // At the flat door, where play goes on (HomeStart): the film's own metres run out from the lobby door (F) and along
  // the wall of the tower (S). The access road passes in front of it; the cab keeps to the door side of that road
  const facing = 1.0584;
  const kerb = (s) => [round((s < -19.2 ? 9.6 + (s + 31.3) * 0.099 : 10.8 - (s + 19.2) * 0.206) - 0.2), s];
  // where the game takes over, in the same metres: before the door, facing it, Tessa a step to the east
  const [stand, beside] = [
    [1.65, 1.69],
    [2.29, 0.56],
  ];
  // the pile of boxes of the game (Main.Boxes)
  const pile = [-0.5, -2.5];
  const { lines, end } = speak('C00.3', 5.6, { 1: 4.2, 2: 3.6, 4: 1.4 });
  const [smothered, there, feather, friends, work] = lines;
  const duration = round(end + 5);
  const lift = round(smothered.at + smothered.dur + 1.2);
  const [punch, hug] = [round(there.at + there.dur + 0.2), round(there.at + there.dur + 1.5)];
  return film('opening-4', 'C00.3', {
    duration,
    place: { x: -1285.8, y: -1067.5, facing },
    travels: true,
    music: 'zacht',
    lines,
    actors: [
      actor('tammo', [5.6, -3.6], 135, { gaze: 'speaker' }),
      actor('tessa', [2.6, -0.6], 'tammo', { gaze: 'speaker', female: true, hidden: true }),
      // the street goes on around them
      actor('buur', [0.2, 6], -100, { shirt: '#3f6b4a' }),
      actor('wandelaar', [11, 10], -90, { shirt: '#c9a23a', female: true }),
      actor('fietser', [-0.2, 0, 0], 0, { on: 'fiets', sit: 0.85, shirt: '#b8433a' }),
    ],
    props: [
      prop('taxi', 'taxi', [...kerb(-30), 0], 96, { foot: [4.7, 1.95, 1.75] }),
      prop('matras', 'matras', [2.6, -0.6, 0.12], 30),
      prop('doos1', 'doos', [...pile, 0], 0, { low: true }),
      prop('doos2', 'doos', [pile[0] + 0.3, pile[1] - 0.6, 0], 25, { low: true }),
      prop('doos3', 'doos', [...pile, 0.42], 10, { low: true }),
      prop('duif', 'duif', [...pile, 0.84], 100),
      prop('schelp', 'schelp', [5.6, -3.6, 0.9], 0, { hidden: true }),
      prop('fiets', 'fiets', [...kerb(-30), 0], 96),
    ],
    cues: [
      { t: 0, prop: 'taxi', path: [[...kerb(-25), 0], [...kerb(-19.2), 0], [...kerb(-4), 0]], dur: 2.4 },
      { t: 0, actor: 'tammo', hide: true },
      { t: 2.6, actor: 'tammo', show: true },
      { t: 3.0, actor: 'tammo', walk: [[4.8, -2], [4.1, 0]], speed: 1.6 },
      // he lifts the mattress off her
      {
        t: lift,
        prop: 'matras',
        path: [
          [2.6, -0.6, 0.12],
          [2.4, -1.7, 1.1],
          [0.9, -4.4, 0],
        ],
        dur: 1.6,
      },
      { t: round(lift + 0.3), actor: 'tessa', show: true },
      { t: punch, actor: 'tessa', anim: 'punch' },
      { t: hug, actor: 'tessa', walk: [[3.65, -0.15]], speed: 1.1 },
      { t: round(hug + 0.5), actor: 'tessa', anim: 'hug' },
      { t: round(hug + 0.5), actor: 'tammo', anim: 'behind' },
      { t: round(feather.at - 0.3), actor: 'tessa', walk: [[2.6, -0.6]], speed: 0.9 },
      { t: round(feather.at - 0.3), actor: 'tammo', anim: 'idle' },
      { t: round(friends.at), actor: 'tessa', anim: 'point' },
      { t: round(friends.at + friends.dur + 0.4), actor: 'tessa', anim: 'hips' },
      { t: round(work.at - 1), prop: 'taxi', path: [[...kerb(-4), 0], [...kerb(4), 0], [5.2, 8.8, 0], [4.6, 13, 0]], dur: 5 },
      { t: round(work.at), prop: 'fiets', path: [[...kerb(-30), 0], [...kerb(-19.2), 0], [...kerb(6), 0]], dur: 12 },
      { t: round(work.at), actor: 'wandelaar', walk: [[11, -14]], speed: 1.3 },
      // the last steps to the door: each ends where the game takes over, coming from behind so that they face it
      { t: round(end + 0.2), actor: 'tessa', walk: [[beside[0] + 0.95, beside[1] + 1.01], beside], speed: 1.1 },
      { t: round(end + 0.2), actor: 'tammo', walk: [[stand[0] + 0.95, stand[1] + 1.01], stand], speed: 1.2 },
    ],
    shots: [
      // the taxi pulls up at the door and he gets out on the pavement side
      dolly(0, [1.2, 4.4, 1.75], [2.0, 3.6, 1.7], 'prop:taxi', 55),
      // the mattress, with her voice from under it
      dolly(smothered.at - 1, [8.2, 2.8, 1.8], [7.3, 2.2, 1.65], [2.8, -0.6, 1], 46),
      cut(lift, [5.6, -2.8, 1.7], [2.6, -0.6, 1.1], 40),
      cut(there.at - 0.2, [4.9, 1.3, 1.65], 'tessa', 34),
      dolly(punch - 0.2, [5.0, 2.8, 1.7], [4.4, 2.1, 1.65], 'mid:tammo,tessa', 40),
      cut(feather.at - 0.2, [1.0, 0.9, 1.65], 'tammo', 34),
      cut(friends.at - 0.15, [4.9, 1.3, 1.65], 'tessa', 34),
      cut(work.at - 0.2, [6.6, -2.6, 2], 'mid:tammo,tessa', 46),
      // behind them to the door, into the very view the game goes on with (FollowRig.Foot)
      dolly(end + 0.3, [6.6, 6.8, 2.6], [4.49, 4.61, 1.5], [0.49, 0.49, 1.3], 70),
    ],
    fx: [
      sfx(2.3, 'auto_deur_dicht_2', 0.9),
      sfx(3.0, 'stap_klinkers', 0.6),
      sfx(3.5, 'stap_klinkers', 0.6),
      sfx(4.0, 'stap_klinkers', 0.6),
      creator(lift + 0.8, 'anita'),
      music(hug + 0.3, WARM),
      card(hug + 0.6, 3, 2.4),
    ],
  });
}

const cutscenes = [plane(), flight(), taxi(), arrival()];
fs.writeFileSync(
  here('cutscenes.act0.json'),
  '{"format":1,"cutscenes":[\n' + cutscenes.map((c) => JSON.stringify(c)).join(',\n') + '\n]}\n',
);
for (const c of cutscenes)
  console.log(
    c.id,
    c.duration,
    c.fx
      .filter((f) => f.fx === 'creator')
      .map((f) => `${f.kind}@${f.t}`)
      .join(' '),
  );
