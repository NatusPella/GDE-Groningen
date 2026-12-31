// The opening of a new story (owner 30-12): Tammo flies home, sees the Wad, the Ommeland and the Martinitoren, lands
// at Eelde, takes a taxi to the city and finds Tessa at the flat. Writes cutscenes.act0.json from the lines of the
// story data and the road of taxi-route.json.  node godot/data-src/cutscenes/opening.mjs
import fs from 'node:fs';

const here = (p) => new URL(p, import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(here(p)));
const talk = read('../story/dialogue.act1.json').scenes;
const route = read('taxi-route.json').points;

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
      { t: round(who.at - 0.6), actor: 'tammo', face: 75 },
      { t: round(me.at + me.dur), actor: 'tammo', face: 0 },
    ],
    shots: [
      // the shell in his hand, then up and back to the two of them from behind
      seat(0, 'cabine', [-0.22, 0.34, 1.12], [-0.5, 0.58, 0.72], 34),
      seat(snore.at - 1, 'cabine', [-1.45, 0.3, 1.55], [-0.6, 0.45, 1.0], 52),
      seat(forWhom.at - 0.15, 'cabine', [-0.15, -0.3, 1.3], [-0.8, 0.2, 1.15], 40),
      seat(which.at - 0.1, 'cabine', [-0.22, 0.34, 1.12], [-0.5, 0.58, 0.74], 36),
      seat(which.at + which.dur + 0.1, 'cabine', [-1.5, -0.25, 1.5], [-0.5, 0.4, 1.05], 50),
      // the Wad under the wing while the captain talks
      seat(captain.at - 0.3, 'cabine', [-0.86, 1.04, 1.3], [-0.5, 6, -0.9], 68),
      seat(captain.at + captain.dur * 0.6, 'cabine', [-1.45, 0.25, 1.5], [0.2, 0.9, 1.15], 56),
      // from where the window is: what he sees in it
      seat(who.at - 0.5, 'cabine', [-0.4, 1.12, 1.24], [-0.82, 0.55, 1.14], 48),
      // taking in who that is
      { t: round(me.at - 1), shot: 'reaction', target: 'tammo', dist: 1.4, fov: 36 },
      seat(me.at - 0.05, 'cabine', [-0.4, 1.12, 1.24], [-0.82, 0.55, 1.14], 44),
    ],
    fx: [
      music(0.1, 'scenario/vlucht_loop.mp3'),
      sfx(0.1, 'vliegtuig_wind', 0.3),
      sfx(snore.at - 0.6, 'bell', 0.4),
      sfx(captain.at - 0.4, 'bell', 0.4),
      sfx(who.at - 0.8, 'vliegtuig_stationair', 0.2),
      creator(who.at + who.dur + 0.2, 'tammo'),
    ],
  });
}

// ---- the flight: the Wad, the fields, the Martinitoren with the title, and down at Eelde
function flight() {
  const { lines, end } = speak('C00.1b', 0.4, { 0: 0.5, 1: 0.7, 2: 0.7, 3: 2.4, 4: 0.5, 5: 1.2, 6: 0.8, 7: 4.5, 10: 2.6 });
  const [, fields, tower, message, , welcome, thursday, mine, his, , home] = lines;
  const duration = round(end + 2);
  const down = round(thursday.at - 1);
  const starts = [0, round(fields.at - 0.4), round(tower.at - 0.4), round(message.at - 1.6), down];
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

  // on the ground, beside the far end of the landing: the little terminal, the belt under its roof and the kerb.
  // Metres along the runway and to its side
  const beside = (d, side) => [round(runway.x + runway.dx * d - runway.dy * side), round(runway.y + runway.dy * d + runway.dx * side)];
  const at = (d, side, h = 0) => [...beside(d, side), h];
  const bearing = Math.round((Math.atan2(runway.dy, runway.dx) * 180) / Math.PI);
  const ground = (id, kind, d, side, face = 0, more = {}) => prop(id, kind, at(d, side), bearing + face, more);
  const person = (id, d, side, face, more = {}) => actor(id, at(d, side), bearing + face, { gaze: null, ...more });
  const walk = (t, id, points, speed = 1.3) => ({ t: round(t), actor: id, walk: points.map(([d, side]) => beside(d, side)), speed });
  const taxiAway = round(his.at + his.dur + 1.4);
  props.push(
    ground('terminal', 'terminal', 520, 78, -90),
    ground('hal', 'aankomsthal', 512, 72),
    ground('band', 'bagageband', 512, 72.6),
    ground('windzak', 'windzak', 470, 38),
    ...[0, 1, 2, 3, 4, 5].map((i) => ground(`hek${i}`, 'hek', 478 + i * 4.2, 62)),
    ground('koffer1', 'koffer', 515.4, 70.4, 30),
    ground('taxi2', 'taxi', 527, 68),
    ground('koekdoos', 'koekdoos', 524.9, 70.2, 0, { low: true }),
  );
  cues.push(
    // he takes the taxi and is gone
    walk(welcome.at, 'jelle', [[523, 70.5], [526, 69.2]], 1.4),
    { t: round(his.at + his.dur + 0.2), actor: 'jelle', hide: true },
    { t: round(his.at + his.dur + 0.2), prop: 'koekdoos', hide: true },
    { t: taxiAway, prop: 'taxi2', path: [at(527, 68), at(549, 68), at(575, 60)], dur: 4.5 },
    walk(thursday.at - 0.6, 'tammo', [[514, 70]], 1.1),
    // only once the camera is about to leave him, else he walks behind the end of the hall
    walk(mine.at - 0.35, 'tammo', [[521, 70], [524.2, 69.2]], 3),
    { t: round(mine.at), actor: 'tammo', anim: 'point' },
    { t: round(home.at - 0.4), actor: 'tammo', anim: 'shrug' },
    walk(down + 0.2, 'reiziger1', [[506, 73], [496, 68]]),
    walk(down + 1.5, 'reiziger2', [[528, 74], [540, 73]], 1.5),
    { t: down, actor: 'zwaaier1', anim: 'wave' },
    { t: round(down + 0.7), actor: 'zwaaier2', anim: 'wave' },
  );
  const people = [
    person('tammo', 509.5, 70.2, 0),
    person('jelle', 517, 74.5, 0, { shirt: '#1f4fb0' }),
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
      dolly(starts[0], [782, -24038, 93], [782, -23498, 91], 'prop:kist0', 50),
      dolly(starts[1], [-5240, -8616, 104], [-5020, -8196, 102], 'prop:kist1', 50),
      dolly(starts[2], [430, 300, 105], [414, 300, 108], [213.81, 9.9, 62], 46),
      cut(starts[3], [...beside(150, -52), 3.5], 'prop:kist3', 36),
      // the belt, going round with one thing left on it
      dolly(down, view(505, 64, 2.2), view(509, 63, 1.9), view(513, 71, 0.9), 46),
      cut(thursday.at - 0.2, view(512.6, 66.8, 1.65), 'tammo', 34),
      cut(mine.at - 0.4, view(523.5, 61.5, 1.7), view(523, 70, 1.1), 40),
      cut(his.at - 0.1, view(528.5, 71.5, 1.55), 'jelle', 34),
      cut(his.at + his.dur + 0.3, view(515, 62, 2.6), view(528, 68, 0.8), 48),
      // a breath on his face after the car is gone
      { t: round(home.at - 1.2), shot: 'reaction', target: 'tammo', dist: 1.8, fov: 36 },
      dolly(home.at - 0.1, view(530.5, 70.5, 1.7), view(533, 72, 2.4), 'tammo', 40),
    ],
    fx: [
      sfx(0.1, 'vliegtuig_toeren', 0.5),
      music(starts[2] + 0.4, THEME),
      card(starts[2] + 0.5, 1, 4.6),
      sfx(starts[3] - 0.2, 'vliegtuig_gestel', 0.6),
      sfx(starts[3] + 1.2, 'vliegtuig_rol_asfalt', 0.6),
      sfx(message.at - 0.2, 'bell', 0.5),
      sfx(down + 0.1, 'bell', 0.3),
      sfx(his.at + his.dur + 0.3, 'auto_deur_dicht_1', 0.9),
      sfx(taxiAway, 'motor_auto_stationair', 0.6),
    ],
  });
}

// ---- the taxi: from the seat beside the driver along the real road, one stretch for every thing he says
function taxi() {
  const { lines, end } = speak('C00.2', 1, { 0: 0.3, 10: 5.2, 26: 2.6 });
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
  // [first line of the stretch, where on the road it begins, what to look at]: the drive in, the water, the call,
  // the tower, the market, the man at the light and home
  const stretches = [
    [0, 0],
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
    // from just behind the front seats, between them and low: the road, little roof, and both of them at the edges
    const eye = [-0.34, 0.04, 1.17];
    shots.push(
      seat(starts[i], 'taxi', eye, [round(eye[0] + 6 * Math.cos(yaw)), round(eye[1] + 6 * Math.sin(yaw)), 0.55], 66),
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
  const { actors, props, moves } = street(stretches, starts, duration, stretch, RED);
  actors.push(actor('jelle', light, 0, { shirt: '#1f4fb0', gaze: null, hidden: true }));
  props.push(prop('koeken', 'koekdoos', [light[0] + 0.35, light[1], 1], 0, { hidden: true }));
  moves.push(
    { t: starts[RED], actor: 'jelle', show: true },
    { t: starts[RED], prop: 'koeken', show: true },
    { t: round(lines[26].at + 2), actor: 'jelle', anim: 'wave' },
    { t: starts[RED + 1], actor: 'jelle', hide: true },
    { t: starts[RED + 1], prop: 'koeken', hide: true },
  );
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
    props: [prop('taxi', 'taxi', [route[0][0], route[0][1], 0]), ...props],
    cues: [...cues, ...moves],
    shots,
    fx: [
      sfx(0.1, 'auto_deur_dicht_1', 0.8),
      sfx(0.5, 'motor_auto_stationair', 0.5),
      // her call: it can be answered, else he does so himself
      ...[4.6, 3.4, 2.2, 1].map((before) => sfx(lines[10].at - before, 'bell', 0.7)),
      ask(lines[10].at - 4.6, 'answer', 4.6),
      ask(lines[27].at - 1.5, 'horn', 7),
      sfx(duration - 1.2, 'auto_deur_open', 0.8),
    ],
  });
}

// ---- who else is on the road: in every stretch a van to follow, two cars coming the other way and two people on a
// bike on the right, a handful of models that move along with the taxi (cheap enough for a phone)
function street(stretches, starts, duration, stretch, red) {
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
  // the kerb lane of the street beside the flat, in the film's own metres: t runs the way the taxi drives
  const kerb = (t) => [round(-0.77 - 0.858 * t), round(1.29 - 0.514 * t)];
  const { lines, end } = speak('C00.3', 5.6, { 1: 4.2, 2: 3.6, 4: 1.4 });
  const [smothered, there, feather, friends, work] = lines;
  const duration = round(end + 4.5);
  const lift = round(smothered.at + smothered.dur + 1.2);
  const [punch, hug] = [round(there.at + there.dur + 0.2), round(there.at + there.dur + 1.5)];
  // the two stand a step apart on the pavement: a camera beside the other one's shoulder, never behind a head
  return film('opening-4', 'C00.3', {
    duration,
    place: { x: -1297.969, y: -1103.961, facing: 2.094 },
    travels: true,
    music: 'zacht',
    lines,
    actors: [
      actor('tammo', [9.1, 5.2], 180, { gaze: 'speaker' }),
      actor('tessa', [3.6, 1.2], 'tammo', { gaze: 'speaker', female: true, hidden: true }),
      // the street goes on around them
      actor('buur', [-1.5, 6.5], 100, { shirt: '#3f6b4a' }),
      actor('wandelaar', [16, -2.5], 180, { shirt: '#c9a23a', female: true }),
      actor('fietser', [-0.2, 0, 0], 0, { on: 'fiets', sit: 0.85, shirt: '#b8433a' }),
    ],
    props: [
      prop('taxi', 'taxi', [...kerb(-10.5), 0], 211, { foot: [4.7, 1.95, 1.75] }),
      prop('matras', 'matras', [3.6, 1.2, 0.55], 30),
      prop('doos1', 'doos', [3.4, 2.6, 0], 0, { low: true }),
      prop('doos2', 'doos', [2.8, 2.2, 0], 25, { low: true }),
      prop('doos3', 'doos', [3.4, 2.6, 0.42], 10, { low: true }),
      prop('duif', 'duif', [3.4, 2.6, 0.84], 200),
      prop('schelp', 'schelp', [9.1, 5.2, 0.9], 0, { hidden: true }),
      prop('fiets', 'fiets', [...kerb(-30), 0], 211),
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
      { t: 3.0, actor: 'tammo', walk: [[7.2, 3.1], [5.6, 0.2]], speed: 1.6 },
      // he lifts the mattress off her
      {
        t: lift,
        prop: 'matras',
        path: [
          [3.6, 1.2, 0.55],
          [3.3, 2.1, 1.1],
          [1.9, 3.4, 0],
        ],
        dur: 1.6,
      },
      { t: round(lift + 0.3), actor: 'tessa', show: true },
      { t: punch, actor: 'tessa', anim: 'punch' },
      { t: hug, actor: 'tessa', walk: [[4.9, 0.55]], speed: 1.1 },
      { t: round(hug + 0.5), actor: 'tessa', anim: 'hug' },
      { t: round(hug + 0.5), actor: 'tammo', anim: 'behind' },
      { t: round(feather.at - 0.3), actor: 'tessa', walk: [[3.6, 1.2]], speed: 0.9 },
      { t: round(feather.at - 0.3), actor: 'tammo', anim: 'idle' },
      { t: round(friends.at), actor: 'tessa', anim: 'point' },
      { t: round(friends.at + friends.dur + 0.4), actor: 'tessa', anim: 'hips' },
      { t: round(work.at - 1), prop: 'taxi', path: [[...kerb(-10.5), 0], [...kerb(10), 0]], dur: 5 },
      { t: round(work.at), prop: 'fiets', path: [[...kerb(-30), 0], [...kerb(35), 0]], dur: 16 },
      { t: round(work.at), actor: 'wandelaar', walk: [[-6, -2.5]], speed: 1.3 },
      { t: round(end + 0.2), actor: 'tessa', walk: [[0.6, 3.4], [-2, 4.5]], speed: 1.1 },
      { t: round(end + 0.8), actor: 'tammo', walk: [[0.8, 2.6], [-2, 3.9]], speed: 1.1 },
    ],
    shots: [
      // the taxi pulls up and he gets out on the pavement side
      dolly(0, [4.2, 1.5, 1.75], [5.0, 1.9, 1.7], 'prop:taxi', 55),
      // the mattress, with her voice from under it
      dolly(smothered.at - 1, [7.4, -1.6, 1.5], [6.4, -1.0, 1.2], [3.6, 1.2, 0.5], 44),
      cut(lift, [6.8, 3.4, 1.7], [3.6, 1.2, 1.1], 40),
      cut(there.at - 0.2, [5.9, -0.8, 1.65], 'tessa', 34),
      dolly(punch - 0.2, [5.2, -2.6, 1.7], [4.6, -1.9, 1.65], 'mid:tammo,tessa', 40),
      cut(feather.at - 0.2, [3.0, -0.9, 1.65], 'tammo', 34),
      cut(friends.at - 0.15, [5.9, -0.8, 1.65], 'tessa', 34),
      cut(work.at - 0.2, [0.6, -3.4, 2], 'mid:tammo,tessa', 46),
      dolly(end + 0.3, [10, 6, 3], [13, 8, 7], [-2, 0, 5], 52),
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
