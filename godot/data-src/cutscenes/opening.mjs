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
const film = (id, scene, more) => ({ id, scenes: [scene], ...more });

// ---- in the plane, high over the Ommeland, heading south. The player has not made him yet: until the reflection
// he is seen from behind, from the side of the lady, or as a hand with a shell
function plane() {
  const { lines, end } = speak('C00.1', 3.2, { 7: 1.2, 8: 1.4, 9: 1.2 });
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
      prop('cabine', 'vliegtuigcabine', [0, 0, 190]),
      prop('schelp', 'schelp', [-0.48, 0.56, 190.74]),
      prop('breitas', 'breitas', [-0.35, 0.05, 190.45]),
    ],
    cues: [
      { t: 0, prop: 'cabine', path: fly(0, 0, 190), dur: duration },
      { t: 0, prop: 'schelp', path: fly(-0.48, 0.56, 190.74), dur: duration },
      { t: 0, prop: 'breitas', path: fly(-0.35, 0.05, 190.45), dur: duration },
      { t: round(snore.at - 0.2), actor: 'mevrouw-sikkema', face: 70 },
      { t: round(captain.at), actor: 'mevrouw-sikkema', face: 0 },
      // he turns to the window: what he sees in it is himself
      { t: round(who.at - 1.3), actor: 'tammo', face: 65 },
      { t: round(me.at + me.dur), actor: 'tammo', face: 0 },
    ],
    shots: [
      // the shell in his hand, then up and back to the two of them from behind
      seat(0, 'cabine', [-0.22, 0.34, 1.12], [-0.5, 0.58, 0.72], 34),
      seat(snore.at - 1, 'cabine', [-1.45, 0.3, 1.55], [-0.6, 0.45, 1.0], 52),
      seat(forWhom.at - 0.15, 'cabine', [-0.15, -0.3, 1.3], [-0.8, 0.2, 1.15], 40),
      seat(which.at - 0.1, 'cabine', [-0.22, 0.34, 1.12], [-0.5, 0.58, 0.74], 36),
      seat(which.at + which.dur + 0.1, 'cabine', [-1.5, -0.25, 1.5], [-0.5, 0.4, 1.05], 50),
      // she has her doubts about that house mate
      { t: round(captain.at - 1.15), shot: 'reaction', target: 'mevrouw-sikkema', dist: 1.1, fov: 38 },
      // the Wad under the wing while the captain talks
      seat(captain.at - 0.3, 'cabine', [-0.86, 1.04, 1.3], [-0.5, 6, -0.9], 68),
      seat(captain.at + captain.dur * 0.6, 'cabine', [-1.45, 0.25, 1.5], [0.2, 0.9, 1.15], 56),
      // over his shoulder towards the window, then from where the window is: what he sees in it
      seat(who.at - 1.3, 'cabine', [-1.3, 0.2, 1.45], [-0.6, 1.1, 1.18], 46),
      seat(who.at - 0.1, 'cabine', [-0.05, 1.1, 1.32], [-0.82, 0.52, 1.08], 46),
      // taking in who that is
      seat(me.at - 1, 'cabine', [-0.12, 0.98, 1.36], [-0.82, 0.55, 1.1], 40),
      seat(me.at - 0.05, 'cabine', [0.1, 0.92, 1.38], [-0.82, 0.55, 1.05], 44),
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
      [362, 275, CITY],
      [430, 224, CITY - 5],
    ],
    [along(-420, 22.6), along(-20, 1.6), along(120, 0.2), along(420, 0.2)],
  ];
  // small low-poly clouds well under the plane: how high we are is read off them
  const clouds = [
    // ahead of the view of each plane shot, so that they pass under it
    [520, -24600, WAD - 90],
    [920, -24750, WAD - 130],
    [650, -25050, WAD - 60],
    [-5700, -8480, FIELDS - 80],
    [-5880, -8800, FIELDS - 110],
    [-5550, -8250, FIELDS - 140],
    [-80, 330, CITY - 70],
    [430, -230, CITY - 90],
  ];
  // the wheels only come out for Eelde
  const props = legs.map((path, i) => prop(`kist${i}`, i < 3 ? 'lijnvliegtuig_vlucht' : 'lijnvliegtuig', path[0], 0));
  const cues = legs.map((path, i) => ({ t: starts[i], prop: `kist${i}`, path, dur: round(starts[i + 1] - starts[i]) }));
  props.push(...clouds.map((at, i) => prop(`wolk${i}`, 'wolk', at, (i * 70) % 360)));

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
    prop('wad', 'wadplaat', [758, -26700, 9], 90),
    prop('akkers', 'akkers', [-5190, -8400, 0.3], 0),
    ...[0, 1, 2, 3].map((i) => prop(`koe${i}`, 'koe', [-5146 + i * 3.4, -8368 + (i % 2) * 4, 0.5], 225 + i * 18)),
  );
  props.push(
    ground('plein', 'eeldeplein', 520, 68),
    ground('terminal', 'terminal', 520, 78, -90),
    ground('hal', 'aankomsthal', 512, 72, 180),
    ground('band', 'bagageband', 512, 72.6),
    ground('windzak', 'windzak', 470, 38),
    ...[0, 1, 2, 3, 4, 5].map((i) => ground(`hek${i}`, 'hek', 478 + i * 4.2, 62)),
    ground('koffer1', 'koffer', 515.4, 70.4, 30),
    ground('taxi2', 'taxi', 527, 68.9),
    ground('koekdoos', 'koekdoos', 524.9, 70.2, 0, { low: true }),
    ground('taxi3', 'taxi', 575, 66.7, 180, { hidden: true }),
    ground('standplaats', 'standplaatsbord', 529.8, 66.2),
    ground('bushok', 'bushokje', 505, 67, 90),
    ground('wachtbank', 'wachtbank', 531, 71.6, -90),
    ground('afval', 'afvalbak', 532.8, 71.4),
    ground('rek', 'fietsenrek', 501, 72, 90),
    ground('fietsje', 'fiets', 501.4, 71.6),
    ground('toren', 'verkeerstoren', 548, 92),
    ground('vlag', 'windzak', 536, 61),
    ground('kar', 'bagagekar', 468, 30, 20),
    ground('kar2', 'bagagekar', 471, 32, 35),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ground(`paal${i}`, 'paaltje', 508 + i * 2.6, 66.4)),
    ...[0, 1, 2].map((i) => ground(`park${i}`, 'auto', 533 + i * 3, 80, -90, { foot: [4.6, 1.9, 1.7] })),
    ground('vertrek', 'lijnvliegtuig', 250, 0),
  );
  cues.push(
    // the one taxi at the rank: Tammo walks to it, the man in blue is quicker
    walk(thursday.at - 0.6, 'tammo', [[514, 70]], 1.1),
    walk(thursday.at + thursday.dur + 0.2, 'tammo', [[519, 69.8], [522.6, 69.4]], 1.4),
    walk(mine.at - 2.8, 'jelle', [[525.2, 72], [526.4, 70.2]], 2),
    { t: round(mine.at), actor: 'tammo', anim: 'point' },
    { t: inCab, actor: 'jelle', hide: true },
    { t: inCab, prop: 'koekdoos', hide: true },
    { t: inCab, actor: 'jelle-terpstra', show: true },
    { t: taxiAway, prop: 'taxi2', path: [at(527, 68.9), at(549, 69.2), at(590, 69.2)], dur: 6 },
    { t: round(taxiAway + 6), actor: 'jelle-terpstra', hide: true },
    { t: round(taxiAway + 6), prop: 'taxi2', hide: true },
    { t: round(home.at - 0.4), actor: 'tammo', anim: 'shrug' },
    // nothing left but to sit down and wait
    walk(waiting, 'tammo', [[531, 71]], 2),
    { t: round(waiting + 3.2), actor: 'tammo', hide: true },
    { t: round(waiting + 3.2), actor: 'tammo-bank', show: true },
    { t: round(waiting + 4.5), prop: 'vertrek', path: [at(250, 0, 0.2), at(620, 0, 0.3), at(980, 0, 40)], dur: 7 },
    { t: next, prop: 'taxi3', show: true },
    { t: next, prop: 'taxi3', path: [at(575, 66.7), at(545, 66.7), at(527, 66.7)], dur: 5 },
    { t: round(next + 4.4), actor: 'tammo-bank', hide: true },
    { t: round(next + 4.4), actor: 'tammo', show: true },
    walk(next + 5, 'tammo', [[528.5, 69], [527.2, 67.6]], 1.6),
    { t: round(next + 9), actor: 'tammo', hide: true },
    walk(down + 0.2, 'reiziger1', [[506, 73], [496, 68]]),
    walk(down + 1.5, 'reiziger2', [[528, 74], [540, 73]], 1.5),
    { t: down, actor: 'zwaaier1', anim: 'wave' },
    { t: round(down + 0.7), actor: 'zwaaier2', anim: 'wave' },
  );
  const people = [
    person('tammo', 509.5, 70.2, 0),
    person('jelle', 517, 74.5, 0, { shirt: '#1f4fb0' }),
    // the same man once he sits in the cab, and Tammo once he sits on the bench
    actor('jelle-terpstra', [-0.17, 0.38, 0], 0, { on: 'taxi2', sit: 0.46, shirt: '#1f4fb0', gaze: null, hidden: true }),
    person('tammo-bank', 531, 71.45, -90, { sit: 0.45, hidden: true }),
    person('reiziger1', 515, 72.5, 180, { shirt: '#b8433a', female: true }),
    person('reiziger2', 518.5, 72.8, 0, { shirt: '#3f6b4a' }),
    person('reiziger3', 510.5, 72.4, -90, { shirt: '#c9a23a', female: true }),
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
      dolly(starts[0], [782, -24038, WAD + 13], [782, -23498, WAD - 3], 'prop:kist0', 50),
      // straight down on the flats: sand, gullies, the shine of the last water
      dolly(starts[0] + 4.6, [760, -23700, WAD + 50], [760, -23500, WAD + 36], [740, -24060, 0], 52),
      dolly(starts[1], [-5240, -8616, FIELDS + 14], [-5020, -8196, FIELDS], 'prop:kist1', 50),
      // ...and somewhere a cow that looks up at you
      dolly(fields.at + 3.8, [-5136, -8356, 2.1], [-5137, -8357, 1.9], [-5145, -8368, 1.6], 52),
      dolly(starts[2], [430, 300, CITY + 9], [414, 300, CITY + 7], [213.81, 9.9, 62], 46),
      cut(starts[3], [...beside(150, -52), 3.5], 'prop:kist3', 36),
      // the belt, going round with one thing left on it
      dolly(down, view(505, 64, 2.2), view(509, 63, 1.9), view(513, 71, 0.9), 46),
      cut(thursday.at - 0.2, view(512.6, 66.8, 1.65), 'tammo', 34),
      // past his shoulder: the rank with its one taxi
      dolly(thursday.at + thursday.dur + 0.3, view(511.5, 64, 1.9), view(517, 64.4, 1.8), view(525, 68.6, 1), 46),
      cut(mine.at - 1.6, view(532.4, 70.6, 1.9), view(524.6, 69.2, 1), 44),
      cut(his.at - 0.1, view(529, 66.2, 1.6), 'jelle', 36),
      // he gets in, the door shuts and the taxi is gone with him
      cut(inCab - 0.1, view(521, 62, 2.2), 'prop:taxi2', 44),
      // a breath on his face after the car is gone
      { t: round(home.at - 1.2), shot: 'reaction', target: 'tammo', dist: 1.8, fov: 36 },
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
  const { lines, end } = speak('C00.2', 2.2, { 0: 0.3, 7: 5.5, 10: 8, 21: 1.6, 24: 2.6, 26: 2.6, 29: 4 });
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
    [10, nearest([900, 3300])],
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
    }
    // three ways to sit in the cab, in turn: ahead of the two heads with the road to itself, from the back with both
    // of them small in the frame, and past one shoulder by the side window
    const [eye, fov] = [
      [[0.2, 0.02, 1.34], 68],
      [[-0.6, 0.04, 1.3], 62],
      [[0.2, 0.02, 1.34], 68],
      [[-0.5, 0.4, 1.28], 60],
    ][i % 4];
    shots.push(
      seat(starts[i], 'taxi', eye, [round(eye[0] + 6 * Math.cos(yaw)), round(eye[1] + 6 * Math.sin(yaw)), 0.7], fov),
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
  const told = tellingShots(lines, cues, shots, light, duration);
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
  return film('opening-3', 'C00.2', {
    duration,
    place: { x: 0, y: 0, facing: 0 },
    travels: true,
    terrain: true,
    interactive: true,
    music: 'uit',
    lines,
    actors: [
      actor('evert', [-0.17, -0.38, 0], 0, { on: 'taxi', sit: 0.46 }),
      actor('tammo', [-0.17, 0.38, 0], 0, { on: 'taxi', sit: 0.46 }),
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
      sfx(duration - 1.2, 'auto_deur_open', 0.8),
    ],
  });
}

// ---- the ride shows what is talked about, from outside and inside the cab, with the two looking at each other
function tellingShots(lines, cues, seats, light, duration) {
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
  const atEvert = (t) => inside([0.5, 0.55, 1.28], [-0.17, -0.38, 1.12], 40, t);
  const atTammo = (t) => inside([0.5, -0.55, 1.28], [-0.17, 0.38, 1.12], 40, t);
  const mirror = (t) => inside([0.82, 0, 1.4], [-0.2, 0, 1.06], 60, t);
  const moves = [];
  const look = (from, to) =>
    moves.push(
      { t: round(from), actor: 'evert', gaze: 'tammo' },
      { t: round(from + 0.3), actor: 'tammo', gaze: 'evert' },
      { t: round(to), actor: 'evert', gaze: null },
      { t: round(to), actor: 'tammo', gaze: null },
    );

  // leaving the village, seen from behind and above
  show(0, end(0) - 0.4, travel(near(0, -13, 4, 7), near(end(0), -13, 3, 4), 'prop:taxi', 46));
  // no suitcase, and there goes the airline
  const planeAt = lines[2].at + 0.6;
  show(planeAt, end(3) + 0.2, outside(near(end(3), 6, 6.5, 1.3), near(planeAt + 2, 0, 0, 7), 55));
  look(lines[3].at, end(4));
  show(end(3) + 0.2, end(4) + 0.1, atEvert());
  // the radio is for the passenger: the two of them listening, as the mirror has them
  const radioAt = end(5) - 1.6;
  show(radioAt, end(6) + 0.2, mirror(radioAt));
  // "see that water": the lake with its boats and swimmers
  show(lines[7].at - 4.5, end(7) - 0.1, travel([634, 6500, 8], [624, 6488, 10], [590, 6370, 0], 52));
  look(lines[8].at - 0.2, end(9) + 1.2);
  show(lines[8].at - 0.2, end(8) + 0.1, atTammo());
  show(end(8) + 0.1, end(9) + 0.2, atEvert());
  show(end(9) + 0.2, end(9) + 1.6, mirror());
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
    lift([0.96, 0.62, 1.72], [-0.6, -0.3, 0.95], 74),
    lift([0.96, -0.5, 1.66], [-0.6, 0.15, 0.85], 70, lines[20].at + 0.8),
  );
  // "the bank said no": a bank by the road, shutter half down
  const bankAt = lines[21].at - 0.1;
  const front = near(bankAt + 1.5, 22, 13, 0);
  const eye = near(bankAt + 1.5, 10, 5, 2.2);
  const facing = Math.round((Math.atan2(eye[1] - front[1], eye[0] - front[0]) * 180) / Math.PI);
  show(bankAt, end(21) + 0.5, travel(eye, near(bankAt + 1.5, 13, 7, 2.2), [front[0], front[1], 2.6], 44));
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
  // the shell in his hand
  show(lines[30].at - 0.1, lines[30].at + lines[30].dur * 0.7, inside([0.42, 0.68, 1.22], [0.02, 0.4, 0.82], 34));
  look(lines[30].at + lines[30].dur * 0.7, end(31) + 0.3);
  show(lines[30].at + lines[30].dur * 0.7, end(31) + 0.3, mirror());
  // and the title, over the city they drive into
  const titleAt = end(31) + 0.8;
  show(titleAt, duration, travel(near(titleAt, -16, 2, 9), near(duration - 0.5, -26, 3, 30), near(duration, 40, 0, 4), 52));

  // the seat shot of the stretch comes back after every cutaway
  over.sort((a, b) => a[0] - b[0]);
  const hidden = (t) => over.some(([from, to]) => t >= from && t < to);
  const shots = [
    ...seats.filter((s) => !hidden(s.t)),
    ...over.flatMap(([, , list]) => list),
    ...over
      .filter(([, to]) => to < duration && !hidden(to))
      .map(([, to]) => ({ ...seats.filter((s) => s.t <= to).at(-1), t: to })),
  ].sort((a, b) => a.t - b.t);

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
    prop('toestel', 'lijnvliegtuig_vlucht', near(planeAt, -40, -6, 22), 0, { hidden: true }),
    ...water.map(([x, y], i) => prop(`boot${i}`, 'zeilboot', [x, y, 0.2], 40 + i * 70)),
    ...[0, 1, 2, 3].map((i) => prop(`zwem${i}`, 'zwemmer', [588 + i * 8, 6443 - i * 6, 0.15], 100 * i)),
    prop('liftje', 'lift', shaft, 0, { hidden: true }),
    prop('matrasje', 'matrasstaand', [lx - 0.55, ly - 0.45, 90], 0, { hidden: true }),
    prop('valdoos', 'doos', [lx - 0.45, ly + 0.45, 90.4], 15, { hidden: true }),
    prop('valdoos2', 'doos', [lx - 0.4, ly + 0.45, 90], 0, { hidden: true }),
    prop('bankhuis', 'bankgevel', front, facing, { hidden: true }),
    prop('andere', 'taxi', [...fromRoad(1.7, -3.2, 0).slice(0, 2), 0], Math.round((Math.atan2(pose(radioJelle).uy, pose(radioJelle).ux) * 180) / Math.PI), { hidden: true }),
  ];
  // the lift of the vignette is called "liftje" and its shots look at it
  for (const s of shots) if (s.target === 'prop:lift') s.target = 'prop:liftje';
  const on = (id, from, to) => moves.push({ t: round(from), prop: id, show: true }, { t: round(to), prop: id, hide: true });
  moves.push(
    { t: round(lines[30].at - 0.1), prop: 'schelp', show: true },
    { ...aboard(lines[30].at - 0.1, 0.04, 0.4, 0.8), prop: 'schelp' },
    { t: round(lines[30].at + lines[30].dur * 0.7), prop: 'schelp', hide: true },
    { t: round(planeAt), prop: 'toestel', path: [near(planeAt, -60, -9, 16), near(end(3), 40, -9, 34)], dur: round(end(3) - planeAt) },
  );
  on('toestel', planeAt, end(3) + 0.3);
  moves.push({ t: round(liftFrom - 0.1), actor: 'tessa-lift', show: true }, { t: round(end(20) + 0.3), actor: 'tessa-lift', hide: true });
  for (const id of ['liftje', 'matrasje', 'valdoos', 'valdoos2']) on(id, liftFrom - 0.1, end(20) + 0.3);
  moves.push({ t: round(lines[20].at + 1.6), prop: 'valdoos', path: [[lx - 0.45, ly + 0.45, 90.4], [lx - 0.1, ly + 0.2, 90.55], [lx + 0.1, ly + 0.05, 90]], dur: 0.6 });
  on('bankhuis', bankAt - 0.1, end(21) + 0.7);
  on('andere', radioJelle - 0.1, end(28) + 0.5);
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
    } else if (i < stretches.length - 1) drive('voor', slice(road, 17, Math.min(all, 17 + dur * speed)));
    else moves.push({ t: round(t), prop: 'voor', hide: true });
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
    }
    for (const [id, ahead] of [
      ['fiets1', 11],
      ['fiets2', 34],
    ]) {
      drive(id, aside(slice(road, ahead, Math.min(all, ahead + dur * 6.5)), 2.6));
    }
  });
  return { actors, props, moves };
}

// ---- at the flat in Paddepoel: Tessa under a mattress, the punch and the hug, and the boxes
function arrival() {
  // At the flat door, where play goes on (HomeStart): the film's own metres run out from the lobby door (F) and along
  // the wall of the tower (S). The access road passes in front of it; the cab keeps to the door side of that road
  const facing = 1.0584;
  const kerb = (s) => [round((s < -19.2 ? 9.6 + (s + 31.3) * 0.099 : 10.8 - (s + 19.2) * 0.206) - 1.2), s];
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
      actor('wandelaar', [13, 10], -90, { shirt: '#c9a23a', female: true }),
      actor('fietser', [-0.2, 0, 0], 0, { on: 'fiets', sit: 0.85, shirt: '#b8433a' }),
    ],
    props: [
      prop('taxi', 'taxi', [...kerb(-30), 0], 96, { foot: [4.7, 1.95, 1.75] }),
      prop('matras', 'matras', [2.6, -0.6, 0.55], 30),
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
          [2.6, -0.6, 0.55],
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
      { t: round(work.at), actor: 'wandelaar', walk: [[13, -14]], speed: 1.3 },
      // the last steps to the door: each ends where the game takes over, coming from behind so that they face it
      { t: round(end + 0.2), actor: 'tessa', walk: [[beside[0] + 0.95, beside[1] + 1.01], beside], speed: 1.1 },
      { t: round(end + 0.2), actor: 'tammo', walk: [[stand[0] + 0.95, stand[1] + 1.01], stand], speed: 1.2 },
    ],
    shots: [
      // the taxi pulls up at the door and he gets out on the pavement side
      dolly(0, [1.2, 4.4, 1.75], [2.0, 3.6, 1.7], 'prop:taxi', 55),
      // the mattress, with her voice from under it
      dolly(smothered.at - 1, [6.4, 1.8, 1.5], [5.4, 1.2, 1.2], [2.6, -0.6, 0.5], 44),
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

// ---- the lift with the mattress, and the empty room eleven floors up with the city in the window
function home() {
  const { lines, end } = speak('h1x-flat', 1.6, { 1: 2.6, 5: 3.2 });
  const [first, , , rich, , inventory] = lines;
  const card1 = lines[9];
  const last = lines.at(-1);
  const room = round(inventory.at - 1.2);
  const duration = round(end + 4.5);
  const high = 34;
  const lamps = Array.from({ length: 11 }, (_, i) => i);
  const rise = (room - 1.6) / 12;
  return film('h1x-flat', 'h1x-flat', {
    duration,
    // forward looks from Paddepoel towards the tower of the city
    place: { x: -1297.969, y: -1103.961, facing: round(Math.atan2(1103.961, 1297.969)) },
    travels: true,
    music: 'uit',
    lines,
    actors: [
      actor('tammo', [-0.25, 0.42, 0], 0, { on: 'lift', gaze: 'speaker' }),
      actor('tessa', [-0.25, -0.42, 0], 0, { on: 'lift', gaze: 'speaker', female: true }),
    ],
    props: [
      prop('lift', 'lift', [0, 0, high]),
      prop('matraslift', 'matrasstaand', [-0.55, -0.85, high]),
      ...lamps.map((i) => prop(`lamp${i}`, 'lampje', [-0.93, round((i - 5) * 0.15), high + 1.9], 0, { hidden: true })),
      prop('kamer', 'kamer', [0, 0, high], 0, { hidden: true }),
      ...[
        ['doosa', 'doos', [2.2, -0.9, high]],
        ['doosb', 'doos', [1.9, -1.25, high]],
        ['doosc', 'doos', [2.2, -0.9, high + 0.42]],
        ['matraskamer', 'matras', [0.4, 1.3, high]],
        ['mosterd', 'mosterdpot', [0.6, 2.12, high + 0.93]],
      ].map(([id, kind, at]) => prop(id, kind, at, 0, { hidden: true })),
      prop('kaartje', 'kaartje', [1.38, -1.69, high + 1.45], 0, { hidden: true }),
      prop('schelp', 'schelp', [1.17, -1.68, high + 1.35], 0, { hidden: true }),
    ],
    cues: [
      ...lamps.map((i) => ({ t: round(1 + i * rise), prop: `lamp${i}`, show: true })),
      { t: room, prop: 'lift', hide: true },
      { t: room, prop: 'matraslift', hide: true },
      ...lamps.map((i) => ({ t: room, prop: `lamp${i}`, hide: true })),
      ...['kamer', 'doosa', 'doosb', 'doosc', 'matraskamer', 'mosterd'].map((id) => ({ t: room, prop: id, show: true })),
      { t: round(card1.at + 2), prop: 'kaartje', show: true },
      { t: round(last.at + last.dur + 0.8), prop: 'schelp', show: true },
      { t: round(rich.at - 0.3), actor: 'tammo', anim: 'gesture' },
      { t: round(card1.at + 1.6), actor: 'tessa', anim: 'point' },
      { t: round(card1.at + 4), actor: 'tessa', anim: 'idle' },
      // he goes to the window, she to the fridge to put her shell on it
      { t: round(lines[8].at), actor: 'tammo', walk: [[0.8, 0.9]] },
      { t: round(last.at + last.dur + 0.2), actor: 'tessa', walk: [[0.5, -1.2]] },
    ],
    shots: [
      // from the doors, pushing in very slowly
      seat(0, 'lift', [0.92, 0, 1.6], [-0.9, 0, 1.55], 62),
      seat(first.at + first.dur, 'lift', [0.7, 0, 1.55], [-0.9, 0, 1.5], 56),
      seat(rich.at - 0.2, 'lift', [0.95, 0.55, 1.9], [-0.4, -0.35, 1.1], 62),
      // nearly there: down to the floor and the mattress
      seat(room - 1.1, 'lift', [0.95, 0.2, 2.1], [-0.3, -0.4, 0.45], 62),
      // the room, from the door towards the window
      seat(room, 'lift', [-2.3, -0.2, 1.75], [2.4, 0, 1.25], 66),
      seat(lines[7].at - 0.2, 'lift', [1.9, -1.4, 1.65], [-0.2, 0.2, 1.3], 56),
      seat(card1.at - 0.2, 'lift', [1.6, 0.3, 1.6], [-0.3, -0.6, 1.35], 46),
      seat(lines[10].at - 0.2, 'lift', [1.9, -1.4, 1.65], [-0.2, 0.2, 1.3], 56),
      // the fridge: the card, and then the shell beside it
      seat(last.at + last.dur + 0.4, 'lift', [1.25, -0.95, 1.47], [1.27, -1.75, 1.42], 42),
      seat(last.at + last.dur + 2.4, 'lift', [-2.3, 0.3, 1.7], [2.4, -0.2, 1.3], 58),
    ],
    fx: [
      sfx(0.2, 'door_open', 0.6),
      sfx(1 + 10 * rise, 'bell', 0.8),
      sfx(room, 'door_open', 0.6),
      music(last.at + last.dur + 0.4, WARM),
      card(last.at + last.dur + 2.6, 5, 1.8),
    ],
  });
}

const cutscenes = [plane(), flight(), taxi(), arrival(), home()];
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
