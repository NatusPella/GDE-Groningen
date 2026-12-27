// The opening film of a fresh game, after game/js/openingfilm.js (the sequence, lines, name cards and title) and the
// camera work of intromontage.js buildShots(w, film). Three films, one per scene: the city (with the facade that the
// JavaScript film shows before the kitchen scene), the attic kitchen and moving day.

const { SEQUENCE, LINES, NAME_CARDS, TITLE } = await import('../../../game/js/openingfilm.js');

// the montage's clock: a shot lasts its lead and lines and ends on the next beat of the theme (intromontage.js timeShots)
const BEAT = 60 / 111,
  BEAT0 = 0.331,
  PAD = 0.3;

/**
 * The shots of one film on a timeline. `lines` are the dialogue lines of the scene, in the order of LINES.
 * Returns where each shot starts, its lines, and a clock: at(shot, 'L1' | 'L1E' | 'L0+1.4' | seconds).
 */
function clock(ids, lines) {
  let T = 0,
    used = 0;
  const shots = {};
  for (const id of ids) {
    const s = SEQUENCE.find((q) => q.id === id);
    if (!s) throw new Error(`opening: no shot ${id}`);
    let t = s.lead ?? 0.5;
    const own = s.lines.map((key, i) => {
      t += s.gaps?.[i] || 0;
      const l = lines[used++];
      if (l.text !== LINES.find((q) => q.id === key).text)
        throw new Error(`opening: line ${key} is not the dialogue line "${l.text}"`);
      Object.assign(l, { at: T + t });
      t += l.dur + PAD + 0.06;
      return l;
    });
    const want = Math.max(s.minDur || 3, t + 0.3);
    const dur = BEAT0 + Math.ceil((T + want - BEAT0) / BEAT) * BEAT - T;
    shots[id] = { t: T, dur, lines: own, fov: s.fov };
    T += dur;
  }
  if (used !== lines.length) throw new Error(`opening: ${lines.length - used} lines are not spoken`);
  const at = (id, spec = 0) => {
    const shot = shots[id];
    if (typeof spec === 'number') return shot.t + spec;
    const m = /^L(\d+)(E)?([+-][\d.]+)?$/.exec(spec);
    const l = shot.lines[+m[1]];
    return l.at + (m[2] ? l.dur + PAD : 0) + (+m[3] || 0);
  };
  return { shots, at, duration: T };
}

const cut = (t, at, look, fov) => ({ t, shot: 'cut', at, look, fov });
const dolly = (t, from, to, look, fov) => ({ t, shot: 'dolly', from, to, look, fov });
const sounds = (kind, ...times) => times.map((t) => ({ t, fx: 'sfx', kind }));
const name = (t, who) => ({ t, fx: 'naam', text: `${NAME_CARDS[who].name}. ${NAME_CARDS[who].line}`, dur: 3.2 });

// ---- C00.1: the city at sunrise, then Tammo in his street. World coordinates, the anchor is d'Olle Grieze.
export const TOWER = { x: 213.81, y: 9.9 };

function city(lines) {
  const ids = [
    'c1-zwart',
    'c1-markt',
    'c1-daken',
    'c1-plein',
    'c1-fietsen',
    'c1-meeuw',
    'c1-titel',
    'c1-duiven',
    'c1-schouder',
    'c2-gevel',
  ];
  const c = clock(ids, lines);
  const w = (x, y, h) => [+(x - TOWER.x).toFixed(2), +(y - TOWER.y).toFixed(2), h];
  const round = (a, r, h) => w(TOWER.x + Math.cos(a) * r, TOWER.y + Math.sin(a) * r, h);
  const vismarkt = { x: 16.36, y: 255.74 };
  const home = { x: 1308.82, y: -805.45 },
    door = { x: 1309.06, y: -791.36 };
  const d = Math.hypot(door.x - home.x, door.y - home.y);
  const hn = { x: (door.x - home.x) / d, y: (door.y - home.y) / d },
    hf = { x: hn.y, y: -hn.x };
  // along the street of the attic and off its middle towards the houses
  const sd = (along, off, h) => w(home.x + hf.x * along + hn.x * off, home.y + hf.y * along + hn.y * off, h);
  const toHome = Math.atan2(home.y - TOWER.y, home.x - TOWER.x);
  const car = sd(0, 2.3, 0),
    attic = sd(0, 9.5, 8.2);
  const street = (Math.atan2(hf.y, hf.x) * 180) / Math.PI;

  const T = (id, spec) => c.at(id, spec);
  const actors = {
    tammo: { look: 'tammo', at: sd(-9, 5.2, 0).slice(0, 2), face: street, hidden: true },
  };
  const props = {
    fiets1: { kind: 'fiets', at: w(vismarkt.x - 16, vismarkt.y + 0.9, 0), face: 90, hidden: true },
    fiets2: { kind: 'fiets', at: w(vismarkt.x - 12, vismarkt.y - 0.6, 0), face: 90, hidden: true },
    meeuw: { kind: 'duif', at: w(vismarkt.x, vismarkt.y, 0.9), face: 0, hidden: true },
    auto: { kind: 'auto', at: car, face: street, hidden: true },
  };
  const cues = [];
  for (const [i, key] of ['fiets1', 'fiets2'].entries()) {
    const actor = 'fietser' + (i + 1),
      y = vismarkt.y + (i ? -0.6 : 0.9),
      from = vismarkt.x - 16 + i * 4;
    actors[actor] = { at: w(from, y, 0).slice(0, 2), face: 0, anim: 'ride', hidden: true };
    const start = T('c1-fietsen'),
      dur = c.shots['c1-fietsen'].dur;
    cues.push(
      { t: start, actor, show: true },
      { t: start, prop: key, show: true },
      { t: start, actor, walk: [w(from + dur * 4.6, y, 0).slice(0, 2)], speed: 4.6, ride: true },
      { t: start, prop: key, path: [w(from, y, 0), w(from + dur * 4.6, y, 0)], dur },
      { t: T('c1-meeuw'), actor, hide: true },
      { t: T('c1-meeuw'), prop: key, hide: true },
    );
  }
  const gullDir = Math.atan2(TOWER.y - vismarkt.y, TOWER.x - vismarkt.x);
  const away = (k) => w(vismarkt.x + Math.cos(gullDir) * k, vismarkt.y + Math.sin(gullDir) * k, 0.9 + k * 0.4);
  cues.push(
    { t: T('c1-meeuw'), prop: 'meeuw', show: true },
    { t: T('c1-meeuw', 0.4), prop: 'meeuw', path: [away(0), away(8)], dur: c.shots['c1-meeuw'].dur - 0.4, bob: 0.08 },
    { t: T('c1-titel'), prop: 'meeuw', hide: true },
  );
  // Tammo walks down his street, then stands while a pigeon lands on his shoulder
  cues.push(
    { t: T('c1-duiven'), actor: 'tammo', show: true },
    { t: T('c1-duiven'), actor: 'tammo', walk: [sd(0.5, 5.2, 0).slice(0, 2)], speed: 9.5 / c.shots['c1-duiven'].dur },
  );
  for (const [i, [back, side]] of [
    [3.2, 0.4],
    [4.0, -0.5],
    [4.8, 0.7],
    [5.4, -0.2],
    [6.3, 0.5],
  ].entries()) {
    const key = 'duif' + i,
      dur = c.shots['c1-duiven'].dur;
    props[key] = { kind: 'duif', at: sd(-9 - back, 5.2 + side, 0), face: street, hidden: true };
    cues.push(
      { t: T('c1-duiven'), prop: key, show: true },
      { t: T('c1-duiven'), prop: key, path: [sd(-9 - back, 5.2 + side, 0), sd(0.5 - back, 5.2 + side, 0)], dur },
      { t: T('c2-gevel'), prop: key, hide: true },
    );
  }
  props.schouderduif = { kind: 'duif', at: sd(-1.1, 5.8, 2.2), face: street, hidden: true };
  cues.push(
    { t: T('c1-schouder'), prop: 'schouderduif', show: true },
    { t: T('c1-schouder'), prop: 'schouderduif', path: [sd(-1.1, 5.8, 2.2), sd(0.5, 5.38, 1.42)], dur: 0.9 },
    { t: T('c2-gevel'), prop: 'schouderduif', hide: true },
    { t: T('c2-gevel'), actor: 'tammo', hide: true },
    { t: T('c2-gevel'), prop: 'auto', show: true },
  );

  const shots = [
    // the voice starts over the city at sunrise: no black at the start of a new game
    dolly(
      T('c1-zwart'),
      round(toHome + (Math.PI * 4) / 3 - Math.PI, 85, 22),
      round(toHome + (Math.PI * 4) / 3 - Math.PI, 85, 25.6),
      w(TOWER.x, TOWER.y, 49),
      50,
    ),
    dolly(
      T('c1-daken'),
      round(toHome + Math.PI - 1.0, 98, 36),
      round(toHome + Math.PI - 0.9, 98, 40),
      w(TOWER.x, TOWER.y, 50),
      54,
    ),
    dolly(T('c1-plein'), w(162, 66, 1.5), w(166, 61.6, 1.8), w(TOWER.x, TOWER.y, 40), 50),
    cut(T('c1-fietsen'), w(vismarkt.x - 2, vismarkt.y + 4.2, 1.0), w(vismarkt.x - 6, vismarkt.y, 1.0), 46),
    cut(
      T('c1-meeuw'),
      w(vismarkt.x + Math.cos(gullDir - 1.6) * 3.5, vismarkt.y + Math.sin(gullDir - 1.6) * 3.5, 1.3),
      'prop:meeuw@0.1',
      36,
    ),
    // the title over the city from high up
    dolly(
      T('c1-titel'),
      round(toHome + Math.PI + 0.5, 150, 62),
      round(toHome + Math.PI + 0.6, 150, 70),
      w(TOWER.x, TOWER.y, 40),
      52,
    ),
    dolly(T('c1-duiven'), sd(-11.2, 1.8, 1.55), sd(-11.2 + 9.5, 1.8, 1.55), 'tammo', 48),
    cut(T('c1-schouder'), sd(2.4, 6.4, 1.55), 'tammo', 40),
    dolly(T('c2-gevel'), sd(-11, 0, 2.2), sd(-7, 0, 3.4), attic, 50),
  ];
  const fx = [
    name(T('c1-duiven', 1.0), 'tammo'),
    {
      t: T('c1-titel'),
      fx: 'naam',
      text: `${TITLE.kicker}: ${TITLE.title}. ${TITLE.tagline}`,
      dur: c.shots['c1-titel'].dur,
    },
    ...sounds('caw', T('c1-zwart', 0.2), T('c1-daken', 1.5), T('c1-meeuw', 0.2), T('c1-meeuw', 0.9)),
    ...sounds('bell', T('c1-zwart', 1.2), T('c1-fietsen', 0.5), T('c1-fietsen', 2.0)),
    ...sounds(
      'flap',
      T('c1-meeuw', 0.5),
      T('c1-duiven', 0.4),
      T('c1-duiven', 2.6),
      T('c1-schouder', 0.2),
      T('c1-schouder', 0.8),
    ),
  ];
  return { def: { actors, props, cues, shots, fx, music: 'vol' }, lines, duration: c.duration };
}

// ---- C00.2: the attic kitchen; u and v of the JavaScript set are forward and side
function kitchen(lines) {
  const ids = ['c1-deur', 'c2-bank', 'c2-wagen', 'c2-thuis', 'c2-huur', 'c2-raam', 'c2-kom'];
  const c = clock(ids, lines);
  const T = (id, spec) => c.at(id, spec);
  const stand = [0.78, 0.72];
  const actors = {
    tessa: { look: 'anita', at: [-0.82, 0], face: 0, anim: 'idle', sit: 0.46, speaker: 'Tessa' },
    tammo: { look: 'tammo', at: [1.3, 2.45], face: -90, anim: 'idle', sit: 0, speaker: 'Tammo' },
  };
  const props = {
    tekening: { kind: 'briefje', at: [-0.28, 0.06, 0.79] },
    kop1: { kind: 'theekop', at: [-0.3, -0.2, 0.79] },
    kop2: { kind: 'theekop', at: [0.3, 0.2, 0.79] },
    telefoon: { kind: 'tablet', at: [-0.46, -0.3, 0.79], face: 40 },
    radio: { kind: 'radio', at: [-0.55, 0.38, 0.79], face: 180 },
  };
  const cues = [
    { t: T('c2-bank', 0.1), actor: 'tammo', walk: [stand], speed: 1.2 },
    { t: T('c2-bank', 1.8), actor: 'tammo', face: 'tessa' },
    { t: T('c2-wagen'), actor: 'tammo', walk: [[0.82, 0]], speed: 3 },
    { t: T('c2-wagen', 0.3), actor: 'tammo', sit: true, face: 180 },
    { t: T('c2-kom', 'L0'), actor: 'tessa', sit: false },
  ];
  cues[3].sit = 0.46;
  cues[4].sit = 0;
  const table = [0, -1.38, 1.24],
    overDrawing = [0.36, 0.12, 1.24];
  const onTessa = (t, fov = 30) => cut(t, [1.45, -0.62, 1.36], 'tessa', fov);
  const onTammo = (t, fov = 30) => cut(t, [-1.45, -0.62, 1.36], 'tammo', fov);
  const two = (t, fov = 46) => cut(t, table, 'mid:tessa,tammo', fov);
  const shots = [
    cut(T('c1-deur'), [1.25, 0.1, 1.66], 'tammo', 34),
    dolly(T('c2-bank'), [-1.85, -1.3, 1.7], [-1.7, -1.2, 1.65], 'mid:tessa,tammo', 50),
    cut(T('c2-bank', 'L1'), [0.1, 1.15, 1.6], 'tessa', 36),
    cut(T('c2-bank', 'L1E'), [-1.35, -0.5, 1.3], 'tammo', 38),
    dolly(T('c2-wagen'), [-0.15, -1.3, 1.3], [0.1, -1.3, 1.3], 'mid:tessa,tammo', 46),
    onTessa(T('c2-wagen', 'L0')),
    onTammo(T('c2-wagen', 'L1')),
    two(T('c2-wagen', 'L2')),
    onTammo(T('c2-wagen', 'L3'), 28),
    two(T('c2-thuis')),
    onTessa(T('c2-thuis', 'L1'), 32),
    onTammo(T('c2-thuis', 'L2'), 32),
    onTessa(T('c2-thuis', 'L3'), 28),
    onTammo(T('c2-thuis', 'L3E')),
    onTessa(T('c2-huur')),
    onTammo(T('c2-huur', 'L1-0.1'), 28),
    cut(T('c2-huur', 'L2-0.8'), overDrawing, 'prop:tekening@0.02', 32),
    onTessa(T('c2-huur', 'L2')),
    onTammo(T('c2-huur', 'L2E')),
    // Rikus on the radio (the window of the JavaScript film looks out on the street; the set has no street)
    dolly(T('c2-raam'), [-0.2, -1.2, 1.3], [0, -1.0, 1.2], 'prop:radio@0.12', 32),
    two(T('c2-raam', 3.4), 44),
    cut(T('c2-kom'), [0.9, -1.25, 1.5], 'prop:telefoon@0.02', 34),
    cut(T('c2-kom', 'L0'), [0.95, -1.15, 1.5], 'tessa', 34),
  ];
  const fx = [
    name(T('c2-bank', 1.0), 'tessa'),
    ...sounds('door_open', T('c1-deur', 0.2)),
    ...sounds('kopje_klink', T('c2-bank', 0.4), T('c2-wagen', 0.6), T('c2-huur', 0.2)),
    ...sounds('ui_page_turn', T('c2-huur', 'L2-0.8')),
  ];
  return { def: { set: 'keuken', music: 'laag', actors, props, cues, shots, fx }, lines, duration: c.duration };
}

// ---- C00.3: moving day in Paddepoel; the anchor is the front door, forward is out of it
function moving(lines) {
  const ids = ['c3-toren', 'c3-geld', 'c3-zweef'];
  const c = clock(ids, lines);
  const T = (id, spec) => c.at(id, spec);
  const anita = [4.2, 1.6];
  const actors = {
    tammo: { look: 'tammo', at: [5, 0], face: 180, anim: 'carry', speaker: 'Tammo' },
    tessa: { look: 'anita', at: anita, face: 'tammo', anim: 'hips', speaker: 'Tessa' },
  };
  const props = {
    auto: { kind: 'auto', at: [8.5, 0, 0], face: 90 },
    matras: { kind: 'matras', at: [8.5, 0, 1.55], face: 90 },
    doos: { kind: 'doos', at: [5, 0, 0.9] },
    doos1: { kind: 'doos', at: [7, -3, 0] },
    doos2: { kind: 'doos', at: [7.2, -2.4, 0] },
    doos3: { kind: 'doos', at: [7, -3, 0.42] },
  };
  const cues = [
    { t: 0, actor: 'tammo', carry: 'doos' },
    { t: 0, actor: 'tammo', walk: [[1.6, 0]], speed: 1.7 },
    { t: 2.2, actor: 'tammo', face: 'tessa' },
  ];
  const onTammo = (t) => cut(t, [6.6, -1.2, 1.75], 'tammo', 38);
  const wide = (t, fov = 44) => cut(t, [0.9, -2.4, 2.1], 'mid:tammo,tessa', fov);
  const shots = [
    dolly(T('c3-toren'), [16, 7, 2], [16, 7, 3.2], [-6, 0, 8], 58),
    onTammo(T('c3-toren', 'L0')),
    cut(T('c3-toren', 'L1'), [4.6, -1.6, 1.6], 'tessa', 32),
    wide(T('c3-geld')),
    onTammo(T('c3-geld', 'L1')),
    wide(T('c3-geld', 'L2'), 46),
    onTammo(T('c3-geld', 'L3E')),
    dolly(T('c3-zweef'), [10, 6, 4], [34, 16, 30], [0, 0, 6], 50),
  ];
  const fx = [
    { t: T('c3-toren', 0.6), fx: 'naam', text: 'Paddepoel. House of Groningen. Elf hoog, de huur door twee.', dur: 3 },
    { t: T('c3-zweef', 0.5), fx: 'naam', text: 'Welkom in Grunn.', dur: 3.5 },
    ...sounds('door_interior_open', T('c3-toren', 1.8)),
    ...sounds('caw', T('c3-toren', 0.5), T('c3-zweef', 0.8)),
    ...sounds('bell', T('c3-zweef', 2.0)),
  ];
  return { def: { actors, props, cues, shots, fx, music: 'vol' }, lines, duration: c.duration };
}

/** `lines` of the three scenes as export.mjs times them (scene, line, speaker, text, dur). */
export const openingFilms = (lines) =>
  [city, kitchen, moving].map((build, i) => build(lines.filter((l) => l.scene === 'C00.' + (i + 1))));
