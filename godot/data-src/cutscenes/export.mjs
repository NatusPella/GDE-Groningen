// Writes cutscenes.act<1-6>.json, dialogue-only.json, cameras.json and ../../text/cutscenes.nl.json from the
// JavaScript direction (game/js/cutscenes*.js), which stays the source. Run again when dialogue or staging
// changes. The world (index.json of a built game) is needed to keep the fixed scene places out of buildings:
// GDE_WORLD=<map> node godot/data-src/cutscenes/export.mjs
// Without GDE_WORLD the places of the previous export are kept (for a change that does not touch the staging).
import { readFileSync, writeFileSync, readdirSync, openSync, readSync, closeSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';

const root = new URL('../../../', import.meta.url);
const js = (f) => import(new URL('game/js/' + f, root));
const json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const akte1 = await js('cutscenes_akte1.js');
for (const f of readdirSync(new URL('game/js/', root)).filter((f) => /^cutscenes_.*\.js$/.test(f))) await js(f);
import { openingFilms, TOWER } from './opening.mjs';
import { godotFixes } from './godot-fixes.mjs';
const { flatScene, missionScene, quickScene, sceneSpec } = { ...(await js('cutscenes.js')), ...akte1 };
const { calmShots } = await js('cineshots.js');
const { SPECS, MORE_SPECS } = akte1;
const { sceneIdsFor } = await js('cutpreview.js');
const { STEPS } = await js('storyarc_nieuw.js');
const { FLAT_AT } = await js('flat_location.js');
const { compileScene, fitAnchor } = await js('cutscript.js');
const { decodeBlob, SECTION } = await js('gdt.js');
const { wgsToWorld } = await js('rdnew.js');
const { propFoot, CARRY_LOW } = await js('cutscenemodels.js');
const { isClip } = await js('poseclips.js');
const { sceneAmbience, sceneSfx, cueTime, STEP_GAIN } = await js('cutscenesfx.js');
const { sceneMusicMode } = await js('sfx/cutmix.js');
const { SCENE_MUSIC } = await js('sfx/cutmuziek.js');
const { resolveShotLight } = await js('shotlight.js');
const sfxKeys = json('godot/data-src/audio/sfx.json');

const ACTS = [1, 2, 3, 4, 5, 6];
const acts = ACTS.map((n) => ({
  n,
  steps: json(`godot/data-src/story/act${n}.json`).steps,
  scenes: json(`godot/data-src/story/dialogue.act${n}.json`).scenes,
}));
const dialogue = new Map(acts.flatMap((a) => a.scenes.map((s) => [s.id, s])));
const texts = json('godot/text/story.nl.json');

// the buildings of the world, read per tile as they are asked for
const worldDir = process.env.GDE_WORLD;
if (worldDir && !existsSync(join(worldDir, 'index.json')))
  throw new Error('GDE_WORLD must be a built world (directory with index.json)');
const kept = worldDir
  ? null
  : new Map(
      ACTS.flatMap((n) => json(`godot/data-src/cutscenes/cutscenes.act${n}.json`).cutscenes).map((c) => [
        c.id,
        c.place ?? null,
      ]),
    );
const tileRefs = new Map();
for (const name of worldDir ? ['index.json', 'index-provincie.json'] : []) {
  if (!existsSync(join(worldDir, name))) continue;
  const index = JSON.parse(readFileSync(join(worldDir, name)));
  for (const t of Object.values(index.tiles)) {
    const key = t.i + ',' + t.j;
    if (!tileRefs.has(key)) tileRefs.set(key, { ...t, file: join(worldDir, index.packs[t.pack].file) });
  }
}
const tiles = new Map();
function buildingsOf(i, j) {
  const key = i + ',' + j;
  if (tiles.has(key)) return tiles.get(key);
  const ref = tileRefs.get(key);
  let list = [];
  if (ref) {
    const bytes = Buffer.alloc(ref.len),
      fd = openSync(ref.file);
    readSync(fd, bytes, 0, ref.len, ref.off);
    closeSync(fd);
    const rows =
      Object.values(decodeBlob(new Uint8Array(inflateRawSync(bytes))).sections).find(
        (q) => q.type === SECTION.BUILDINGS,
      )?.rows || [];
    list = rows.map((b) => {
      const xs = b.pts.map((p) => p[0]),
        ys = b.pts.map((p) => p[1]);
      return {
        pts: b.pts,
        top: (b.h || 3) * 3.1 + 3.5,
        x0: Math.min(...xs),
        x1: Math.max(...xs),
        y0: Math.min(...ys),
        y1: Math.max(...ys),
      };
    });
  }
  tiles.set(key, list);
  return list;
}
function inside(x, y, pts) {
  let odd = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    if (
      pts[a][1] > y !== pts[b][1] > y &&
      x < ((pts[b][0] - pts[a][0]) * (y - pts[a][1])) / (pts[b][1] - pts[a][1]) + pts[a][0]
    )
      odd = !odd;
  }
  return odd;
}
// as roofAt (camerapath.js): the city's storeys, 3.1 m each
function solid(x, y, z) {
  const ti = Math.floor((x - 330) / 1000),
    tj = Math.floor((y - 75) / 1000);
  for (let i = ti - 1; i <= ti + 1; i++) {
    for (let j = tj - 1; j <= tj + 1; j++) {
      for (const b of buildingsOf(i, j))
        if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z - 0.2 < b.top && inside(x, y, b.pts)) return true;
    }
  }
  return false;
}

// NPC looks: missionstory.js pulls in the whole game, so only the names and colours are read from its table
const looks = {};
const missionstory = readFileSync(new URL('game/js/missionstory.js', root), 'utf8');
const table = missionstory.slice(missionstory.indexOf('export const NPC = {'));
for (const m of table.slice(0, table.indexOf('\n};')).matchAll(/^ {2}(\w+): \{.*?name: '([^']+)'(.*)\},?$/gm)) {
  const hex = /shirt: (0x[0-9a-f]+)/.exec(m[3]);
  looks[m[1]] = { name: m[2], shirt: hex ? Number(hex[1]) : undefined, female: m[3].includes("variant: 'female'") };
}
const PAIR = { tammo: 0x2f6f9f, anita: 0xb23a48 };
const colour = (n) => '#' + n.toString(16).padStart(6, '0');
const womanOf = (look) =>
  typeof look === 'string'
    ? look === 'anita' || looks[look]?.female === true
    : look?.variant === 'female' || look?.female === true;
const shirtOf = (look, id) => {
  if (typeof look === 'string') return colour(PAIR[look] ?? looks[look]?.shirt ?? 0x6a7280);
  return colour(look?.shirt ?? [0x4a5a3a, 0x7a3f8f, 0x56709e, 0x8a5a2a, 0x2e7d4f][id.length % 5]);
};

const nameKeys = {};
const cardKey = (text) => (nameKeys[text] ??= 'cutscenes.card.' + (Object.keys(nameKeys).length + 1));

// the concatenated lines of a group, as the JavaScript timeline() gives them (seconds come from the clips)
function timeline(ids, lead) {
  let at = lead;
  return ids.flatMap((id) =>
    dialogue.get(id).lines.map((l, line) => {
      const out = {
        scene: id,
        line,
        speaker: texts[l.speaker] ?? l.speaker,
        text: texts[l.text] ?? '',
        at,
        dur: l.seconds,
      };
      at += l.seconds + 0.1;
      return out;
    }),
  );
}
const round = (n) => Math.round(n * 1000) / 1000;
const speakerNames = (lines) =>
  lines.map((l) => {
    const npc = Object.values(looks).find((q) => q.name === l.speaker || q.name.split(' ')[0] === l.speaker);
    return { ...l, speaker: npc ? npc.name : l.speaker };
  });

// an id of game/js/sfx/sfxlist.js as a key of godot/data-src/audio/sfx.json (or a synthetic one)
const RENAMED = {
  'ev:applause': 'applaus_klein',
  'ev:engine_start': 'tractor_start',
  'fx:wacht_klaar': 'station_chime',
  'fx:hood_thump': 'hood_slam',
  'ev:bell': 'synth_bell',
  'ev:whistle': 'fluitje',
  'ev:door_close': 'door_interior_close',
  'ev:horn': 'car_horn_short',
  'fx:regelkaart_papier': 'ui_page_turn',
  'fx:horeca_hap': 'kopje_klink',
  'fx:bridge_clunk': 'synth_clank',
  'fx:hengel_vangst': 'haspel_draai',
};
const known = (key) => key.startsWith('synth_') || !!(sfxKeys[key] || sfxKeys[key + '_0']);
function sfxKey(id, auto) {
  const [family, name] = id.split(':');
  const key =
    id === 'ev:door_open'
      ? auto
        ? 'auto_deur_open'
        : 'door_interior_open'
      : (RENAMED[id] ?? (family === 'stap' ? 'stap_' + name : name));
  return known(key) ? key : null;
}
const lost = [];
let soundCues = 0;

function compile(id, ids, def, lines, duration, extra = {}) {
  const time = (t) => {
    if (typeof t === 'number') return t;
    if (t === 'end') return duration;
    const m = /^L(\d+)([+-]\d+(?:\.\d+)?)?$/.exec(t);
    if (!m || !lines[+m[1]]) return null;
    return lines[+m[1]].at + (m[2] ? +m[2] : 0);
  };
  const timed = (list) =>
    (list || [])
      .map((c) => ({ ...c, t: time(c.t) }))
      .filter((c) => c.t !== null)
      .map((c) => ({ ...c, t: round(Math.max(0, c.t)) }))
      .sort((a, b) => a.t - b.t);
  const actorOf = (name) =>
    Object.entries(def.actors).find(([k, a]) => k === name || [].concat(a.speaker || []).includes(name))?.[0] ?? null;
  const actors = Object.entries(def.actors).map(([key, a]) => ({
    id: key,
    at: a.at,
    face: a.face ?? 0,
    anim: a.anim || 'idle',
    sit: a.sit || 0,
    gaze: a.gaze ?? null,
    shirt: shirtOf(a.look, key),
    hidden: !!a.hidden,
    female: womanOf(a.look),
  }));
  const props = Object.entries(def.props || {}).map(([key, p]) => ({
    id: key,
    kind: p.kind,
    at: [p.at[0], p.at[1], p.at[2] ?? 0],
    face: p.face || 0,
    hidden: !!p.hidden,
    foot: propFoot(p.kind) || null,
    low: CARRY_LOW.includes(p.kind),
  }));
  // keyframe pose clips have no counterpart on the box figures: the base animation carries the scene
  const cues = timed(def.cues)
    .map(({ mood, delay, mirror, ...c }) => {
      if (c.anim && isClip(c.anim)) delete c.anim;
      if (c.sit === true) c.sit = def.actors[c.actor].sit || 0.46;
      else if (c.sit === false) c.sit = 0;
      return c;
    })
    .filter((c) => Object.keys(c).some((k) => !['t', 'actor', 'prop', 'dur', 'speed'].includes(k)));
  // the light of a shot (its own, else the scene's): only what differs from the world light
  const shots = calmShots(timed(def.shots), duration).map(({ light, offscreen, on, dt, ...s }) => {
    const { name, mix, ...parts } = resolveShotLight(def.light, light) ?? {};
    return Object.keys(parts).length ? { ...s, light: { mix, ...parts } } : s;
  });
  const fx = timed(def.fx)
    .filter((f) => ['naam', 'sfx'].includes(f.fx))
    .map((f) =>
      f.fx === 'naam'
        ? { t: f.t, fx: 'name', text: cardKey(f.text), dur: f.dur || 2.6 }
        : { t: f.t, fx: 'sfx', kind: f.kind },
    );
  if (!shots.length || shots[0].t !== 0) throw new Error(`${id}: no shot at t = 0`);
  const sceneId = def.id || 'story-' + id;
  const ambience = sceneAmbience(sceneId, def.set);
  const cueLines = lines.map((l) => ({ text: l.text, at: l.at }));
  const sounds = (sceneSfx(sceneId)?.cues || []).flatMap((q) => {
    const at = cueTime(q, cueLines, duration);
    if (at === null) {
      lost.push(`${id}: no time for ${q.id}`);
      return [];
    }
    const kind = sfxKey(q.id, q.auto);
    if (!kind) {
      lost.push(`${id}: no sound for ${q.id}`);
      return [];
    }
    const gain = q.gain ?? (q.id.startsWith('stap:') ? STEP_GAIN : undefined);
    return Array.from({ length: q.n || 1 }, (_, i) => ({
      t: round(at + i * (q.every || 0)),
      fx: 'sfx',
      kind,
      ...(gain === undefined ? {} : { gain }),
      ...(q.at ? { at: q.at } : {}),
    }));
  });
  fx.push(...sounds);
  fx.sort((a, b) => a.t - b.t);
  soundCues += sounds.length;
  return {
    id,
    scenes: ids,
    duration: round(duration),
    ...(def.set ? { set: def.set } : {}),
    ...extra,
    ...(ambience ? { ambience: ambience.amb } : {}),
    music: sceneMusicMode(
      { id: sceneId, music: def.music },
      cueLines.map((l, i) => ({ ...l, dur: lines[i].dur })),
      duration,
      SCENE_MUSIC,
    ),
    lines: lines.map((l) => ({ scene: l.scene, line: l.line, at: round(l.at), dur: l.dur, actor: actorOf(l.speaker) })),
    actors,
    props,
    cues,
    shots,
    fx,
  };
}

const colonless = (id) => id.replace(/:(\d+)-(\d*)$/, '#$1-$2');
const specFor = (key) => SPECS[key] || MORE_SPECS[key] || null;
const homes = new Map(STEPS.filter((s) => s.homeScene).map((s) => [s.homeScene.id, s.homeScene]));
const variantOf = (h) => h.variant || (h.clock != null ? 'avond' : 'wachten');
const usedSpecs = new Set();
const unfitted = [];
const cameras = {};
const films = Object.fromEntries(ACTS.map((n) => [n, []]));
const plain = new Map();
let quick = 0,
  fitted = 0;

const distinctSpeaker = (lines) =>
  Object.entries(looks).find(([, q]) =>
    lines.some((l) => l.speaker === q.name && !['Tammo', 'Tessa'].includes(q.name)),
  );
const worldPlace = ([lat, lon], facing) => {
  const [x, y] = wgsToWorld(lat, lon);
  return { x, y, facing };
};

// Turns or moves a fixed place until nobody and no camera stands in a building, as the game does when the
// scene starts (cutscript.js fitAnchor). Returns null when `strict` and no clean spot is near.
function fitPlace(def, lines, duration, place, spec, strict) {
  const scene = compileScene(def, { lines, duration });
  const clean = (a) => {
    for (let t = 0; t <= duration; t += 0.5) {
      const s = scene.sample(t, a);
      if (solid(s.camera.position.x, s.camera.position.y, s.camera.position.z)) return false;
      for (const o of Object.values(s.actors)) if (o.visible !== false && solid(o.x, o.y, 0.9)) return false;
    }
    return true;
  };
  const radii = [...new Set([...(spec?.fit?.radii || []), 3, 5, 8, 12, 18])].sort((a, b) => a - b);
  let at = fitAnchor(scene, { ...place, z: 0 }, { solid }, { margin: spec?.fit?.margin || 0, radii });
  let ok = clean(at);
  // the game's search stops at its best score; here the place is fixed for good, so look on until it is clean
  for (let r = 0; !ok && r <= 30; r += 3) {
    for (let k = 0; !ok && k < (r ? 16 : 1) * 12; k++) {
      const dir = (Math.floor(k / 12) / 16) * Math.PI * 2;
      const a = {
        x: place.x + Math.cos(dir) * r,
        y: place.y + Math.sin(dir) * r,
        z: 0,
        facing: place.facing + ((k % 12) * Math.PI) / 6,
      };
      if (clean(a)) [at, ok] = [a, true];
    }
  }
  if (!ok && strict) return null;
  if (!ok) throw new Error(`${scene.id}: no place without a building in the way`);
  if (at.x !== place.x || at.y !== place.y || at.facing !== place.facing) fitted++;
  return { x: at.x, y: at.y, facing: at.facing };
}

// the camera of a placed film in world coordinates, for the test that checks it against the buildings
function track(id, def, lines, duration, place) {
  const scene = compileScene(def, { lines, duration });
  const points = [];
  for (let t = 0; t <= duration; t += 0.5) {
    const c = scene.sample(t, { ...place, z: 0 }).camera.position;
    points.push([round(c.x), round(c.y), round(c.z)]);
  }
  cameras[id] = points;
}

// the camera of a film of opening.mjs (cut and dolly only) in world coordinates, for the same test
function trackShots(id, def, duration, place) {
  const [sin, cos] = [Math.sin(place.facing), Math.cos(place.facing)];
  const points = [];
  for (let t = 0; t <= duration; t += 0.5) {
    const i = def.shots.findLastIndex((s) => s.t <= t),
      s = def.shots[Math.max(0, i)];
    if (s.shot === 'black') continue;
    const end = def.shots[i + 1]?.t ?? duration;
    const u = Math.min(1, (t - s.t) / Math.max(0.05, end - s.t)),
      k = u * u * (3 - 2 * u);
    const [f, side, h] = s.shot === 'cut' ? s.at : s.from.map((v, n) => v + (s.to[n] - v) * k);
    points.push([round(place.x + f * cos - side * sin), round(place.y + f * sin + side * cos), round(h)]);
  }
  cameras[id] = points;
}

// the nearest spot and direction where no camera and nobody of a film of opening.mjs stands in a building
function fitDoor(def, duration, place) {
  const free = (at) => {
    trackShots('opening-3', def, duration, at);
    const [sin, cos] = [Math.sin(at.facing), Math.cos(at.facing)];
    const stood = Object.values(def.actors).map((a) => [
      at.x + a.at[0] * cos - a.at[1] * sin,
      at.y + a.at[0] * sin + a.at[1] * cos,
      0.9,
    ]);
    return ![...cameras['opening-3'], ...stood].some(([x, y, z]) => solid(x, y, z));
  };
  for (let r = 0; r <= 60; r += 3) {
    for (let k = 0; k < (r ? 16 : 1) * 12; k++) {
      const dir = (Math.floor(k / 12) / 16) * Math.PI * 2;
      const at = { x: place.x + Math.cos(dir) * r, y: place.y + Math.sin(dir) * r, facing: ((k % 12) * Math.PI) / 6 };
      if (free(at)) return at;
    }
  }
  throw new Error('opening-3: no place without a building in the way');
}

// one film: the spec's staging, the flat or the standard staging of the JavaScript game
function film(n, key, ids, { home = null, specKey = key, place = null, near = null } = {}) {
  const spec = home ? null : specFor(specKey);
  const lines = speakerNames(timeline(ids, spec?.lead ?? 0.6));
  if (!lines.length) throw new Error(`${key}: no lines`);
  const duration = lines.at(-1).at + lines.at(-1).dur + 1.5 + (spec?.tail || 0);
  let def;
  if (home) def = { ...flatScene(home, lines), set: 'flat' };
  else if (spec) {
    usedSpecs.add(specKey);
    def = missionScene(specKey, lines, { looks });
    if (!def) throw new Error(`${specKey}: the staging does not build (a cast look is missing)`);
  } else {
    const npc = distinctSpeaker(lines);
    def = quickScene(lines, { npc: npc ? { key: npc[0], look: npc[1] } : null });
    quick++;
  }
  let at = null;
  if (!def.set) {
    const fixed =
      place || (spec?.place?.at ? worldPlace(spec.place.at, ((spec.place.facing || 0) * Math.PI) / 180) : null);
    if (fixed) {
      at = kept ? kept.get(key) : fitPlace(def, lines, duration, fixed, spec, false);
    } else if (near && spec?.align !== 'road' && !spec?.lift) {
      // no fixed place in the direction: the spot the step sends the player to, when a clean one is there
      at = kept ? kept.get(key) : fitPlace(def, lines, duration, { ...near, facing: 0 }, spec, true);
      if (!at) unfitted.push(key);
    }
  }
  if (at) track(key, def, lines, duration, at);
  films[n].push(
    compile(
      key,
      ids,
      def,
      lines,
      duration,
      at ? { place: { x: round(at.x), y: round(at.y), facing: round(at.facing) } } : {},
    ),
  );
}

const spot = (at) => (at && at.radius <= 30 ? { x: at.x, y: at.y } : null);

// a stage scene or an outro; `mission` is 'intro' or 'outro' when the spec is named after the step
function group(n, step, ids, mission, near) {
  const named = mission && step.id + '.' + mission;
  if (named && specFor(named)) {
    const covered = sceneIdsFor(named);
    const from = ids.length - covered.length;
    if (from >= 0 && ids.slice(from).join() === covered.join()) {
      for (const id of ids.slice(0, from)) group(n, step, [id], null, near);
      const split = specFor(named).split;
      if (split) {
        const cut = timeline(covered, 0).find((l) => l.text.startsWith(split.at));
        if (!cut || cut.line !== 0) throw new Error(`${named}: the split is not at the start of a scene`);
        const k = covered.indexOf(cut.scene);
        film(n, named, covered.slice(0, k), { near });
        film(n, split.key, covered.slice(k), {
          specKey: split.key,
          place: worldPlace([split.lat, split.lon], split.facing),
        });
      } else film(n, named, covered, { near });
      return;
    }
  }
  const home = ids.length === 1 && homes.get(ids[0]);
  if (home && timeline(ids, 0).length > 2) return film(n, ids[0], ids, { home: variantOf(home) });
  const specKey = colonless(ids[0]);
  const spec = specFor(specKey);
  if (spec?.ambient)
    return ids.forEach((id) => {
      plain.set(id, 'ambient');
    });
  // as the JavaScript game: a mission always films its scenes, a trip or errand without direction only talks
  if (!spec && step.kind !== 'mission' && n > 1)
    return ids.forEach((id) => {
      plain.set(id, 'talk');
    });
  const key = mission === 'intro' && step.kind === 'mission' ? named : ids[0];
  film(n, key, ids, { specKey, near });
}

// the end of the story (story.js playFinale and queueNaCredits): the city from above, Rikus in his studio and
// the letter on the mat of the flat
function ending(n, key, ids, def, place = null) {
  const lines = speakerNames(timeline(ids, 1.2));
  const duration = lines.at(-1).at + lines.at(-1).dur + 2.4;
  const built = { id: 'story-' + key, ...def(lines, duration) };
  if (place) track(key, built, lines, duration, place);
  films[n].push(
    compile(
      key,
      ids,
      built,
      lines,
      duration,
      place ? { place: { x: round(place.x), y: round(place.y), facing: round(place.facing) } } : {},
    ),
  );
}
const orbit = (target, radius, start, sweep, h0, h1) => () => ({
  actors: {},
  cues: [],
  shots: [{ t: 0, shot: 'orbit', target, radius, start, sweep, h0, h1, fov: 50 }],
});
// the farewell of Beppe in its own closed set (game/js/oudwoudescene.js): the grave at the origin, the four beside each other
const mourner = (at, shirt, female) => ({ look: { shirt, female }, at, face: 0, anim: 'idle' });
const graveyard = () => ({
  set: 'oudwoude',
  actors: {
    tammo: mourner([-1.7, -0.34], 0x2f4a6a, false),
    tessa: mourner([-1.7, 0.34], 0x7a3a4a, true),
    tante_aaltje: mourner([-1.3, -2.4], 0x3a3a40, true),
    trijntje: mourner([-1.1, 2.0], 0x4a4a52, true),
  },
  cues: [],
  shots: [
    { t: 0, shot: 'dolly', from: [-8.5, 3.2, 2.6], to: [-6.2, 2.2, 2.1], look: [0.6, 0, 1.1], fov: 40 },
    { t: 11, shot: 'dolly', from: [0.9, -1.5, 1.6], to: [0.9, -0.9, 1.6], look: 'tessa@1.35', fov: 34 },
    { t: 14.5, shot: 'orbit', target: [0, 0, 1.2], radius: 11, start: 200, sweep: 40, h0: 3.5, h1: 5, fov: 48 },
  ],
});
const studio = (lines, duration) => ({
  set: 'studio',
  actors: { rikus: { look: looks.rikus, at: [0, 0], face: 180, anim: 'talk', sit: 0.46, speaker: 'Rikus' } },
  cues: [],
  shots: Array.from({ length: Math.ceil(duration / 7) }, (_, i) =>
    i % 2
      ? { t: i * 7, shot: 'dolly', from: [-1.5, -0.9, 1.35], to: [-1.3, -0.6, 1.3], look: 'rikus@1.1', fov: 34 }
      : { t: i * 7, shot: 'dolly', from: [-2.2, 0.6, 1.5], to: [-1.8, 0.4, 1.45], look: 'rikus@1.1', fov: 38 },
  ),
});

// the opening (opening.mjs): one film per scene C00.1-3. The city film stands at d'Olle Grieze and travels to the
// streets it shows; moving day stands at the flat.
{
  const ids = ['C00.1', 'C00.2', 'C00.3'];
  const [city, kitchen, moving] = openingFilms(timeline(ids, 0));
  const add = (i, part, extra = {}) =>
    films[1].push(compile('opening-' + i, [ids[i - 1]], part.def, part.lines, part.duration, extra));
  const tower = { ...TOWER, facing: 0 };
  trackShots('opening-1', city.def, city.duration, tower);
  add(1, city, { place: tower, travels: true });
  add(2, kitchen);
  const flat = worldPlace(FLAT_AT, 0);
  const door = kept ? kept.get('opening-3') : fitDoor(moving.def, moving.duration, flat);
  trackShots('opening-3', moving.def, moving.duration, door);
  add(3, moving, { place: { x: round(door.x), y: round(door.y), facing: round(door.facing) }, travels: true });
}

// which scenes the story plays as a film: the scene stages (and the scene a choice picks instead) and the
// outros; stage cues stay plain dialogue
for (const { n, steps } of acts) {
  for (const step of steps) {
    if (step.id === 'M00') continue;
    let scenes = 0,
      near = step.start ? spot(step.start) : null;
    if (step.id === 'E') {
      const [x, y] = [213.81, 9.9]; // the Martinitoren
      ending(n, 'E1', ['E1', 'E2'], (l, d) => orbit([0, 0, 40], 130, 34, Math.min(160, d * 2), 55, 80)(l, d), {
        x,
        y,
        facing: 0,
      });
      ending(n, 'E3', ['E3'], studio);
      ending(n, 'h16-oudwoude.2', ['h16-oudwoude.2'], graveyard);
      continue;
    }
    for (const stage of step.stages || []) {
      if (stage.at) near = spot(stage.at);
      if (stage.kind !== 'scene') continue;
      group(n, step, stage.scenes, step.kind === 'mission' && scenes === 0 ? 'intro' : null, near);
      for (const alt of stage.scenesByTag || [])
        if (!stage.scenes.includes(alt.scene)) group(n, step, [alt.scene], null, near);
      scenes++;
    }
    if (step.outro?.length) group(n, step, step.outro, step.kind === 'mission' ? 'outro' : null, near);
  }
}

// the two career films (game/js/careerdebut.js): not part of an act, so they get an act of their own with no steps
const careers = await js('careerdebut.js');
const careerFilms = [],
  careerScenes = [],
  careerTexts = {};
for (const d of careers.debutCatalog(looks)) {
  if (!d.def) throw new Error(`${d.id}: the staging does not build (missing ${d.missing})`);
  const lines = d.lines.map((l, line) => {
    const speaker = { anita: 'Tessa' }[l.speaker.toLowerCase()] ?? l.speaker;
    return { ...l, scene: d.id, line, speaker };
  });
  careerScenes.push({
    id: d.id,
    lines: lines.map((l) => {
      const slug = 'speaker.' + l.speaker.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (!texts[slug]) careerTexts[slug] = l.speaker;
      careerTexts[`story.scene.${d.id}.${l.line}`] = l.text;
      return { speaker: slug, text: `story.scene.${d.id}.${l.line}`, channel: 'stem', seconds: round(l.dur) };
    }),
  });
  careerFilms.push(compile(d.id, [d.id], d.def, lines, d.duration));
}

// every scene of the story data is either filmed or plain dialogue for a stated reason
const REASONS = {
  cue: 'heard while travelling or during the action: the player keeps control',
  radio: 'radio or phone talk between steps',
  talk: 'a trip or errand without direction in the JavaScript game',
  ambient: 'direction marked ambient: talk without a film',
  unplayed: 'no step plays it: replays and in-mission chatter',
};
const filmed = new Set(
  Object.values(films)
    .flat()
    .flatMap((c) => c.scenes),
);
const cued = new Set(),
  radio = new Set();
for (const step of acts.flatMap((a) => a.steps)) {
  for (const stage of step.stages || []) for (const id of stage.cues || []) cued.add(id);
  for (const c of step.cues || []) radio.add(c.scene);
}
const only = [...dialogue.keys()]
  .filter((id) => !filmed.has(id))
  .map((id) => ({ scene: id, reason: plain.get(id) || (cued.has(id) ? 'cue' : radio.has(id) ? 'radio' : 'unplayed') }));

const dir = new URL('godot/data-src/cutscenes/', root);
// no minors in the Godot game: the background figure the JavaScript direction calls 'kind' is an adult visitor here
const adult = (key, value) => ((key === 'id' || key === 'actor') && value === 'kind' ? 'bezoeker' : value);
const lineJson = (list) => list.map((c) => JSON.stringify(c.shots ? godotFixes(c) : c, adult)).join(',\n');
writeFileSync(new URL('cutscenes.act7.json', dir), '{"format":1,"cutscenes":[\n' + lineJson(careerFilms) + '\n]}\n');
const story = new URL('godot/data-src/story/', root);
writeFileSync(new URL('godot/text/story.careers.nl.json', root), JSON.stringify(careerTexts, null, 1) + '\n');
writeFileSync(new URL('act7.json', story), '{"format":1,"act":7,"steps":[]}\n');
writeFileSync(
  new URL('dialogue.act7.json', story),
  JSON.stringify({ format: 1, scenes: careerScenes }, null, 1) + '\n',
);
for (const n of ACTS)
  writeFileSync(new URL(`cutscenes.act${n}.json`, dir), '{"format":1,"cutscenes":[\n' + lineJson(films[n]) + '\n]}\n');
writeFileSync(
  new URL('dialogue-only.json', dir),
  '{"format":1,"reasons":' + JSON.stringify(REASONS, null, 1) + ',"scenes":[\n' + lineJson(only) + '\n]}\n',
);
if (!kept)
  writeFileSync(
    new URL('cameras.json', dir),
    '{"format":1,"cameras":{\n' +
      Object.entries(cameras)
        .map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v))
        .join(',\n') +
      '\n}}\n',
  );
const table_ = {
  'cutscenes.skip': '{action:dialogue_skip}: overslaan',
  ...Object.fromEntries(Object.entries(nameKeys).map(([text, key]) => [key, text])),
};
writeFileSync(new URL('godot/text/cutscenes.nl.json', root), JSON.stringify(table_, null, 1) + '\n');

const out = Object.values(films).flat();
for (const n of ACTS)
  console.log(
    `act ${n}: ${films[n].length} films, ${films[n].reduce((m, c) => m + c.scenes.length, 0)} scenes, ${films[n].filter((c) => c.place).length} placed`,
  );
console.log(
  `${out.length} cutscenes (${quick} from the standard staging), ${only.length} scenes as dialogue, ${fitted} places turned or moved`,
);
console.log('no clean spot, played at the player:', unfitted.join(' ') || '-');
console.log(
  `${out.filter((c) => c.ambience).length} films with their own ambience, ${soundCues} staged sounds, ${out.flatMap((c) => c.shots).filter((q) => q.light).length} lit shots`,
);
if (lost.length) console.log('lost sound cues:', lost.join('; '));
console.log(
  'staging not used:',
  [...Object.keys(SPECS), ...Object.keys(MORE_SPECS)].filter((k) => !usedSpecs.has(k)).join(' '),
);
const verbs = (k) =>
  [
    ...new Set(
      out.flatMap((c) => c[k].flatMap((e) => (k === 'shots' ? [e.shot] : k === 'actors' ? [e.anim] : Object.keys(e)))),
    ),
  ].join(' ');
console.log(
  'shots',
  verbs('shots'),
  '| cue fields',
  verbs('cues'),
  '| anims',
  [...new Set(out.flatMap((c) => c.cues.map((q) => q.anim).filter(Boolean)))].join(' '),
);
process.exit(0);
