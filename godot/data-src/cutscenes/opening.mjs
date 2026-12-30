// The opening of a new story (owner 30-12): Tammo flies home, sees the Wad, the Ommeland and the Martinitoren, lands
// at Eelde, takes a taxi to the city and finds Tessa at the flat. Writes cutscenes.act0.json from the lines of the
// story data and the road of taxi-route.json.  node godot/data-src/cutscenes/opening.mjs
import fs from 'node:fs';

const here = (p) => new URL(p, import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(here(p)));
const talk = read('../story/dialogue.act1.json').scenes;
const route = read('taxi-route.json').points;

const round = (n) => Math.round(n * 100) / 100;
const ACTOR = { 'speaker.tammo': 'tammo', 'speaker.tessa': 'tessa', 'speaker.evert': 'evert' };

// lines one after the other; gaps[i] is the silence kept before line i
function speak(scene, from, gaps = {}, actors = ACTOR) {
  let t = from;
  const lines = talk
    .find((s) => s.id === scene)
    .lines.map((l, i) => {
      t += gaps[i] ?? 0.35;
      const out = { scene, line: i, at: round(t), dur: l.seconds, actor: actors[l.speaker] ?? null };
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
const film = (id, scene, more) => ({ id, scenes: [scene], ...more });

// ---- in the plane, high over the Ommeland, heading south
function plane() {
  // the reflection asks for its owner after the third line
  const { lines, end } = speak('C00.1', 1, { 0: 0.2, 2: 1.4, 3: 1.2 });
  const [, sun, who, me] = lines;
  const duration = round(end + 1.2);
  const on = 'cabine';
  return film('opening-1', 'C00.1', {
    duration,
    place: { x: -5140, y: -9400, facing: round(Math.PI / 2) },
    travels: true,
    terrain: true,
    music: 'zacht',
    lines,
    actors: [
      actor('tammo', [-0.8, 0.62, 0], 0, { on, sit: 0.48, gaze: null }),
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
    props: [prop('cabine', 'vliegtuigcabine', [0, 0, 190])],
    cues: [
      {
        t: 0,
        prop: 'cabine',
        path: [
          [0, 0, 190],
          [duration * 45, 0, 190],
        ],
        dur: duration,
      },
      { t: round(who.at - 0.6), actor: 'tammo', face: 75 },
      { t: round(me.at + me.dur), actor: 'tammo', face: 0 },
    ],
    shots: [
      // out of the window first: the land he comes home to
      seat(0, 'cabine', [-0.86, 1.04, 1.3], [-0.5, 6, -0.9], 68),
      seat(sun.at - 2.6, 'cabine', [0.9, -0.35, 1.45], [-0.8, 0.62, 1.0], 46),
      seat(sun.at - 0.2, 'cabine', [0.3, -0.2, 1.3], [-0.8, 0.62, 1.1], 34),
      // from where the window is: what he sees in it
      seat(who.at - 0.5, 'cabine', [-0.4, 1.12, 1.24], [-0.82, 0.55, 1.14], 48),
    ],
    fx: [
      sfx(0.1, 'vliegtuig_wind', 0.3),
      sfx(0.6, 'bell', 0.4),
      sfx(sun.at - 0.3, 'vliegtuig_stationair', 0.2),
      creator(who.at + who.dur + 0.2, 'tammo'),
      card(me.at, 2, 2.6),
    ],
  });
}

// ---- the flight: the Wad, the fields, the Martinitoren with the title, and down at Eelde
function flight() {
  const { lines, end } = speak('C00.1b', 0.4, { 0: 0.5, 1: 0.7, 2: 0.7, 3: 1.6 });
  const [, fields, tower, welcome] = lines;
  const duration = round(end + 0.8);
  const starts = [0, round(fields.at - 0.4), round(tower.at - 0.4), round(welcome.at - 1.3), duration];
  // a plane per shot, each along its own stretch
  const runway = { x: -78.08, y: 12069.45, dx: Math.cos(-0.68208), dy: Math.sin(-0.68208) };
  const along = (d, h) => [round(runway.x + runway.dx * d), round(runway.y + runway.dy * d), h];
  const legs = [
    [
      [758, -24100, 80],
      [758, -23560, 80],
    ],
    [
      [-5300, -8600, 90],
      [-5080, -8180, 90],
    ],
    [
      [362, 275, 96],
      [430, 224, 96],
    ],
    [along(-200, 24), along(20, 3), along(120, 0.2), along(420, 0.2)],
  ];
  // the wheels only come out for Eelde
  const props = legs.map((path, i) => prop(`kist${i}`, i < 3 ? 'lijnvliegtuig_vlucht' : 'lijnvliegtuig', path[0], 0));
  const cues = legs.map((path, i) => ({ t: starts[i], prop: `kist${i}`, path, dur: round(starts[i + 1] - starts[i]) }));
  return film('opening-2', 'C00.1b', {
    duration,
    place: { x: 0, y: 0, facing: 0 },
    travels: true,
    terrain: true,
    music: 'vol',
    lines,
    actors: [],
    props,
    cues,
    shots: [
      // beside and a little ahead of the plane, so that it stays large with the land behind it
      dolly(starts[0], [782, -24038, 93], [782, -23498, 91], 'prop:kist0', 50),
      dolly(starts[1], [-5240, -8616, 104], [-5020, -8196, 102], 'prop:kist1', 50),
      dolly(starts[2], [430, 300, 105], [414, 300, 108], [213.81, 9.9, 62], 46),
      cut(
        starts[3],
        along(150, 3.5).map((v, i) => round(v + [runway.dy * -52, runway.dx * 52, 0][i])),
        'prop:kist3',
        36,
      ),
    ],
    fx: [
      sfx(0.1, 'vliegtuig_toeren', 0.5),
      card(starts[2] + 0.5, 1, 4.6),
      sfx(starts[3] - 0.2, 'vliegtuig_gestel', 0.6),
      sfx(welcome.at - 0.4, 'vliegtuig_rol_asfalt', 0.6),
    ],
  });
}

// ---- the taxi: from the seat beside the driver along the real road, one stretch for every thing he says
function taxi() {
  const { lines, end } = speak('C00.2', 1, { 0: 0.3, 3: 0.8, 4: 2.2, 5: 2.4, 6: 2.4, 7: 2.4, 8: 1.2, 9: 2.4 });
  const duration = round(end + 2);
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
  // [first line of the stretch, where on the road it begins, what to look at]
  const stretches = [
    [0, 0],
    [4, nearest([522, 6585]), water],
    [5, nearest([900, 3300])],
    [6, towards(tower, 180, 800), tower, 2.5],
    [7, towards(market, 40, 220), market],
    [9, nearest([-1150, -950])],
  ];
  const starts = stretches.map(([n]) => (n === 0 ? 0 : round(lines[n].at - 1.3)));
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
  stretches.forEach(([, where, target, height = 1.05], i) => {
    const dur = round((starts[i + 1] ?? duration) - starts[i]);
    let from = where;
    // the last stretch ends where the road ends
    if (i === stretches.length - 1)
      for (let left = dur * speed; from > 0 && left > 0; from--)
        left -= Math.hypot(route[from][0] - route[from - 1][0], route[from][1] - route[from - 1][1]);
    const path = stretch(from, dur * speed);
    cues.push({ t: starts[i], prop: 'taxi', path, dur });
    // turned towards the thing he talks about, never further than over one's shoulder
    const yaw = target ? Math.max(-1, Math.min(1, turn(from, target))) : -0.2;
    // from just behind the front seats, between them and low: the road, little roof, and both of them at the edges
    const eye = [-0.34, 0.04, 1.17];
    shots.push(
      seat(starts[i], 'taxi', eye, [round(eye[0] + 6 * Math.cos(yaw)), round(eye[1] + 6 * Math.sin(yaw)), 0.55], 66),
    );
  });
  // he names the tower: up over the roof of the cab, where it stands clear of the houses
  {
    const named = lines[6];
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
    ],
    props: [prop('taxi', 'taxi', [route[0][0], route[0][1], 0])],
    cues,
    shots,
    fx: [
      sfx(0.1, 'auto_deur_dicht_1', 0.8),
      sfx(0.5, 'motor_auto_stationair', 0.5),
      sfx(duration - 1.2, 'auto_deur_open', 0.8),
    ],
  });
}

// ---- at the flat in Paddepoel, where Tessa waits with the moving boxes
function arrival() {
  // the kerb lane of the street beside the flat, in the film's own metres: t runs the way the taxi drives
  const kerb = (t) => [round(-0.77 - 0.858 * t), round(1.29 - 0.514 * t)];
  const { lines, end } = speak('C00.3', 5.4, { 0: 0.4, 1: 1.6, 2: 0.8 });
  const duration = round(end + 4.5);
  const at = (n) => lines[n].at;
  // the two stand a step apart on the pavement: a camera beside the other one's shoulder, never behind a head
  const who = (t, n) =>
    lines[n].actor === 'tammo' ? cut(t, [3.0, -0.9, 1.65], 'tammo', 34) : cut(t, [5.9, -0.8, 1.65], 'tessa', 34);
  const talkShots = [];
  for (let i = 2; i < lines.length; i++) {
    talkShots.push(i % 5 === 4 ? cut(at(i) - 0.15, [0.6, -3.4, 2], 'mid:tammo,tessa', 46) : who(at(i) - 0.15, i));
    // a long speech gets a second look: the two of them among the boxes
    if (lines[i].dur > 5) talkShots.push(cut(at(i) + lines[i].dur * 0.55, [0.6, -3.4, 2], 'mid:tammo,tessa', 44));
  }
  return film('opening-4', 'C00.3', {
    duration,
    place: { x: -1297.969, y: -1103.961, facing: 2.094 },
    travels: true,
    music: 'zacht',
    lines,
    actors: [
      actor('tammo', [9.1, 5.2], 180, { gaze: 'speaker' }),
      actor('tessa', [3.6, 1.2], 'tammo', { gaze: 'speaker', female: true, anim: 'hips' }),
    ],
    props: [
      prop('taxi', 'taxi', [...kerb(-10.5), 0], 211, { foot: [4.7, 1.95, 1.75] }),
      prop('matras', 'matras', [2.6, 3.0, 0], 30),
      prop('doos1', 'doos', [3.4, 2.6, 0], 0, { low: true }),
      prop('doos2', 'doos', [2.8, 2.2, 0], 25, { low: true }),
      prop('doos3', 'doos', [3.4, 2.6, 0.42], 10, { low: true }),
    ],
    cues: [
      {
        t: 0,
        prop: 'taxi',
        path: [
          [...kerb(-25), 0],
          [...kerb(-10.5), 0],
        ],
        dur: 2.4,
      },
      { t: 0, actor: 'tammo', hide: true },
      { t: 2.6, actor: 'tammo', show: true },
      {
        t: 5.9,
        actor: 'tammo',
        walk: [
          [7.2, 3.1],
          [5.2, 0.6],
        ],
        speed: 1.7,
      },
      { t: round(at(0)), actor: 'tessa', anim: 'wave' },
      {
        t: round(at(2) - 1),
        prop: 'taxi',
        path: [
          [...kerb(-10.5), 0],
          [...kerb(10), 0],
        ],
        dur: 5,
      },
      { t: round(at(4)), actor: 'tessa', anim: 'hips' },
      { t: round(at(lines.length - 1)), actor: 'tessa', anim: 'point' },
    ],
    shots: [
      // the taxi pulls up and he gets out on the pavement side
      dolly(0, [4.2, 1.5, 1.75], [5.0, 1.9, 1.7], 'prop:taxi', 55),
      cut(at(0) - 0.2, [6.4, 2.4, 1.7], 'tessa', 34),
      cut(at(1) - 0.2, [5.9, -0.8, 1.65], 'tessa', 34),
      ...talkShots,
      dolly(end + 0.3, [10, 6, 3], [13, 8, 7], [-2, 0, 5], 52),
    ],
    fx: [
      card(0.5, 4, 2.6),
      sfx(2.3, 'auto_deur_dicht_2', 0.9),
      sfx(3.0, 'stap_klinkers', 0.6),
      sfx(3.5, 'stap_klinkers', 0.6),
      sfx(4.0, 'stap_klinkers', 0.6),
      card(at(0) + 0.2, 3, 2.8),
      creator(at(1) + lines[1].dur + 0.2, 'anita'),
      card(end + 0.6, 5, 3.4),
      sfx(end + 1.2, 'bell', 0.6),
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
