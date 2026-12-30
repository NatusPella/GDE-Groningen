// What the Godot films need on top of the JavaScript direction: sets the export lost, things the JavaScript game
// had no shape for, speakers whose name differs from the actor, and the visitor of J6. export.mjs applies it to
// every film it writes; `node godot/data-src/cutscenes/godot-fixes.mjs` applies it to the files as they are.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SETS = { 'h16-oudwoude': 'oudwoude' };

// film: { prop: kind }
const KINDS = {
  K1: { emmer: 'emmer' },
  'h7-wijziging': { emmer: 'emmer' },
  'h8-rubberboot': { touw: 'touw' },
  N12: { sokken: 'sokken' },
  'h10-bestelling': { tablet: 'tablet' },
};

// film: { speaker of a line: the actor who says it }, where the two have different names
const SPEAKERS = {
  'h3-concierge': { 'speaker.mevrouw-venema': 'boelens' },
  'h3x-balie': { 'speaker.mevrouw-venema': 'boelens' },
  'h3-plantsoen': { 'speaker.mevrouw-sikkema': 'wiersma' },
  'h3x-label': { 'speaker.mevrouw-sikkema': 'wiersma' },
  'h12d-joost': { 'speaker.joost-ensing': 'joost' },
  'h5d-joost': { 'speaker.joost-ensing': 'joost' },
  'd16x-route': { 'speaker.joost-ensing': 'joost' },
  J6: { 'speaker.beppe': 'beppe' },
};

const VISITORS = {
  J6: {
    actor: {
      id: 'beppe',
      at: [2.4, 0.1],
      face: 180,
      anim: 'idle',
      sit: 0,
      gaze: 'speaker',
      shirt: '#6a5a8a',
      hidden: false,
      female: true,
    },
    prop: { id: 'soep', kind: 'pan', at: [2.4, 0.1, 0], face: 0, hidden: false, foot: null, low: false },
    cues: [
      { t: 0, actor: 'beppe', carry: 'soep' },
      // Tessa puts her ball down before Oma Trijntje calls, so the call shows
      { t: 0.5, actor: 'tessa', drop: 'bal' },
      { t: 0, actor: 'beppe', walk: [[2, 0.1]], speed: 0.8 },
      { t: 1.4, actor: 'beppe', face: 'actor:tammo' },
      { t: 6.2, actor: 'beppe', face: 'actor:tessa' },
    ],
  },
};

// these people have a figure of their own; where the staging says the other sex, the cameras measured the wrong head
const WOMEN = ['beppe', 'mem', 'student'];

const speakers = new Map();
function speakerOf(scene, line) {
  if (!speakers.size)
    for (const n of [1, 2, 3, 4, 5, 6, 7])
      for (const s of JSON.parse(readFileSync(new URL(`../story/dialogue.act${n}.json`, import.meta.url))).scenes)
        speakers.set(
          s.id,
          s.lines.map((l) => l.speaker),
        );
  return speakers.get(scene)?.[line];
}

// The Godot story dropped the last line of M01.1 (#1434): the staging counts lines, so what comes after it moves up
// one, and what waited for that line now follows the line before it.
export function godotSpecs(specs, sfx) {
  const scene = specs['M01.intro'];
  const moved = { L15: 'L14', 'L15+4.05': 'L14+4.05', L16: 'L15', L19: 'L18' };
  for (const q of scene.shotFix) q.t = moved[q.t] ?? q.t;
  scene.shots = scene.shots.filter((q) => q.on !== 14).map((q) => ({ ...q, on: q.on - 1 }));
  for (const q of [...scene.beats, ...sfx.cues])
    if (q.on === 'Vijftig euro van Berend') Object.assign(q, { on: 'En jij als', dt: (q.dt || 0) + 1.6 });
}

export function godotFixes(film) {
  if (SETS[film.id]) film = { id: film.id, scenes: film.scenes, duration: film.duration, set: SETS[film.id], ...film };
  const kinds = KINDS[film.id];
  if (kinds) for (const p of film.props) if (kinds[p.id]) p.kind = kinds[p.id];
  const visitor = VISITORS[film.id];
  if (visitor && !film.actors.some((a) => a.id === visitor.actor.id)) {
    film.actors.push(visitor.actor);
    film.props.push(visitor.prop);
    film.cues = [...film.cues, ...visitor.cues].sort((a, b) => a.t - b.t);
  }
  for (const a of film.actors) if (WOMEN.includes(a.id)) a.female = true;
  const names = SPEAKERS[film.id];
  if (names) for (const l of film.lines) l.actor ??= names[speakerOf(l.scene, l.line)] ?? null;
  return film;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const file = new URL(`cutscenes.act${n}.json`, import.meta.url);
    const before = readFileSync(file, 'utf8');
    const nl = before.includes('\r\n') ? '\r\n' : '\n';
    const films = JSON.parse(before).cutscenes.map(godotFixes);
    const after = ['{"format":1,"cutscenes":[', films.map((f) => JSON.stringify(f)).join(',\n'), ']}', '']
      .join('\n')
      .replaceAll('\n', nl);
    if (after !== before) {
      writeFileSync(file, after);
      console.log(`cutscenes.act${n}.json`);
    }
  }
