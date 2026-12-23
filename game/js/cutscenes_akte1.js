// Akte 1 of the new story, staged (#147): the intros and outros of the missions
// as cutscript scenes (cutscript.js, played by cutscenehost.js) instead of two
// people and an NPC standing still while subtitles run.
//
// Only staging lives here; the spoken lines come from the story (script.json,
// missionstory.js timeline()). A scene is a SPEC:
//   cast    { <id>: { key: <NPC key>, at: [f, s], face: deg, anim, gest: [...], walk... } }  people besides Tammo and Tessa
//   props   as in cutscript (kind, at, face, hidden)
//   duo     { tammo | tessa: { at, face, anim } }   override the default places of the pair
//   open    cues at t = 0 (cutscript cue objects without t)
//   beats   [{ on: <line index | start of the line's text | 'end'>, dt, ...cue }]   story actions on a line
//   shots   [{ on, ...shot }]   hand-made camera shots on a line (the rest is covered automatically)
//   fx      [{ on, dt, fx: 'sfx', kind: 'splash' }]   host effects on a line (cutscenehost.js)
//   wide    a first establishing shot { from, to, look, fov, until: <line index> }
//   earlyTurn seconds before a line the listeners already turn to its speaker (an over-the-shoulder camera stands behind the listener's facing: no drift over the axis)
//   closeGap seconds the shot before the closing frame lasts at least (standard 1.0; 1.25 keeps it above the 1.2 s of CS-C14)
//   solo    true: Tessa on her own (Tammo is elsewhere): he is hidden and gets no coverage (M21); 'tammo': Tammo on his own, Tessa hidden (h16-bankje)
//   manual  true: no automatic coverage after the forced `shots` (a camera that follows a moving car)
//   otsSplit true: a long line of a voice that is not in the scene is split in a tight and a wide over-the-shoulder of the same pair (no cut in front of the pair)
//   noEnd   true: no closing crane shot on the last line (a short last line would leave the shot before it 1 s in view, CS-C14)
//   place   { at: [lat, lon], facing }: ONE fixed scene place on the real map (road, square, quay) where a travel step plays (storyfun.js playStepScene);
//           facing in degrees, the world angle of the scene (0 = +x, 90 = +y which is south); the scene plays there while the player is within 700 m, otherwise where the player stands
//   lift    metres: the whole scene hangs that high above the ground (a scene in a balloon, L2)
//   stemmen speakers that are heard but not in the scene on purpose (a voice from far away): the test of cutscenes_h7h10.js lets them be
//   free    [{ t: <seconds | 'L0-2.2'>, shot: ..., }]   hand-made shots at their own time (cutscenes_h11h16.js h14-perron: action before the first line)
//   lead, tail   (storyfun.js playStepScene) silent seconds before the first and after the last line of a travel step's scene
//   direct  { lines: [{ on, emotion, kind, to, humor }], wide? }   OPT-IN: the camera coverage comes from the direction engine (cutdirector.js) instead of the automatic coverage
//   align   'road': the scene stands on the nearest road, +f along it (a car that drives through the scene, missionstory.js alignToRoad)
//   light   the light of the whole scene (#1323, shotlight.js): a preset name ('gouden-uur', 'avond-binnen', 'warm-intiem', 'spanning',
//           'ochtend', 'avond-buiten', 'bewolkt-zacht', 'tl-binnen', 'nacht-straat', 'dag') or { preset, key: { kelvin, intensity,
//           azimuth, elevation }, fill: { kelvin, intensity }, rim: { kelvin, intensity }, exposure, saturation, mix }; none = the world's light
//   coverage 'ots'   OPT-IN (#1325): the automatic coverage films each speaker from the front over the shoulder of the one he talks to,
//           always on one side of the line between them (otsDist, otsSide tune it); forced `shots`, `cuts` and `shotFix` still win
//   otsPartner { speaker: actor }  with coverage 'ots': that speaker is always filmed over the shoulder of that actor (a barrier between the pairs, M03)
//   coverage 'front' OPT-IN (#1325): people side by side looking the same way; every camera on their front (front: { f, h, lookH, fov })
//   lights  [{ on, dt, light }]   the light from that line on: every shot that cuts in at or after that moment, until the next entry
//           (a shot in `shots`, `shotFix` or `cuts` with its own `light` keeps it)
// A key with '#from-to' ('M26.4#7-14') is a slice of a script scene: a stage scene that plays lines 7 to 13 of M26.4.
// A beat whose line is not found (an edited text) is skipped, so a text edit never breaks a scene.
// Coordinates are local to the player's spot: f forward, s left, h up (m). The pair stands at f 0,
// Tammo on the left (s +0.6), Tessa on the right (s -0.6).
//
// missionScene(key, lines, { looks }) -> a cutscript scene def, or null when the key has no spec.
// looks: the NPC table of missionstory.js ({ name, shirt, skin, ... } per key).

import { SPECS_AKTE2 } from './cutscenes_akte2.js';
import { placeTemplate, expandTemplate, applyShotFix } from './cineshots.js';
import { directDialogue } from './cutdirector.js';
import { autoClip } from './cuegestures.js';
import { isHoldClip } from './poseclips.js';
import { pasRecepten } from './cutrecepten.js'; // camerarecepten per scène (#1659)

const DUO = {
  tammo: { look: 'tammo', at: [0, 0.6], face: 0, anim: 'idle', speaker: 'Tammo', gaze: 'speaker' },
  tessa: { look: 'anita', at: [0, -0.6], face: 0, anim: 'idle', speaker: ['Anita', 'Tessa'], gaze: 'speaker' },
};
const DUO_GEST = { tammo: ['talk', 'shrug', 'hips', 'talk', 'point'], tessa: ['talk', 'point', 'hips', 'talk', 'shrug'] };
const NPC_GEST = ['talk', 'point', 'shrug', 'talk', 'hips'];

// street life that crosses behind the scene (a cyclist, someone with a phone). #863: de fiets en
// de fietser volgen samen de echte weg (roadPathDef in cutscript.js) en verdwijnen na hun rit.
const cyclist = (id, look, from, to, t = 0, speed = 4.5) => ({
  cast: { [id]: { key: look, at: [from[0], from[1]], face: Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI, anim: 'ride', bg: true, road: id + 'f' } },
  props: { [id + 'f']: { kind: 'fiets', at: [from[0], from[1], 0], face: Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI, road: 'cycle' } },
  cues: [
    { t, actor: id, walk: [to], speed, ride: true },
    { t, prop: id + 'f', path: [from, to], speed },
  ],
});
const passer = (id, look, from, to, t = 0, speed = 1.2, anim = 'idle') => ({
  cast: { [id]: { key: look, at: from, face: Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI, anim, bg: true } },
  cues: [{ t, actor: id, walk: [to], speed }],
});
const merge = (...parts) => ({
  cast: Object.assign({}, ...parts.map((p) => p.cast || {})),
  props: Object.assign({}, ...parts.map((p) => p.props || {})),
  cues: parts.flatMap((p) => p.cues || []),
});

export const SPECS = {};
export const sceneSpec = (key) => SPECS[key] || MORE_SPECS[key] || null;

// The heading of a road (pts: [[x, y], ...]) at the point `rp` ({ x, y }) on it, turned to the direction closest to `facing`: { x, y, facing },
// or null for a road without two points (a spec with `align: 'road'`, missionstory.js).
export function roadAlignment(pts, rp, facing) {
  if (!pts || pts.length < 2 || !rp) return null;
  let best = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((rp.x - ax) * dx + (rp.y - ay) * dy) / l2));
    const d = Math.hypot(ax + dx * t - rp.x, ay + dy * t - rp.y);
    if (!best || d < best.d) best = { d, a: Math.atan2(dy, dx) };
  }
  let a = best.a;
  if (Math.abs(Math.atan2(Math.sin(a - facing), Math.cos(a - facing))) > Math.PI / 2) a += Math.PI;
  return { x: rp.x, y: rp.y, facing: a };
}
// more stagings (cutscenes_akte3.js ...): read by missionScene as well, so act 1's own test keeps its list
export const MORE_SPECS = {};
// act 2 (M08-M11) is staged in its own file
Object.assign(SPECS, SPECS_AKTE2);

// --- M01 Nul krassen: Berend and his pickup at the Martinikerkhof ---------------------------
{
  const life = merge(cyclist('fietser', 'harm', [-14, -6.5], [40, -6.5], 0.5), passer('toerist', 'toerist', [6, -7], [-6, -7.5], 2, 1.1, 'phone'));
  SPECS['M01.intro'] = {
    // as-sprongen hersteld (180-gradenregel): deze shots vervangen de gegenereerde (missionScene, spec.shotFix)
    shotFix: [
      { t: 'L6', shot: 'ots', from: 'berend', target: 'tammo', dist: 1.7, side: -0.5, fov: 34 },
      { t: 'L8', shot: 'ots', from: 'berend', target: 'tessa', dist: 1.7, side: -0.5, fov: 34 },
      { t: 'L12', shot: 'dolly', from: [3.87, -0.08, 1.5], to: [2.6, -0.27, 1.55], look: 'speaker', fov: 34 },
      { t: 'L13', shot: 'cut', at: [1.85, -1.42, 1.55], look: 'speaker', fov: 38 },
      // akte 1 op eindniveau (23-11, cutscene-lint CS-C06): Berends antwoord aan Tessa blijft aan haar kant van de as, en de terrasgast
      // (Jelmer) wordt gefilmd van dezelfde kant als Tammo en Tessa (de oude L18/L21 vielen na het nieuwe script buiten de regels)
      { t: 'L9', shot: 'ots', from: 'tessa', target: 'berend', dist: 1.7, side: 0.5, fov: 34 },
      // #1426: de reactieshots op Jelmers stem (hij is een telefoonbel, geen figuur) hingen als vaste standpunten tegen de gevel van het Martinikerkhof
      // (cut op [3.6, 2.9] stond voor een grijze muur); als schouderbeeld van Tammo over Tessa volgen ze het paar, waar de scène ook staat, aan dezelfde kant van de as
      { t: 'L15', shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.4, side: 0.5, fov: 36 },
      { t: 'L15+4.05', shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.5, side: 0.5, fov: 30 },
      { t: 'L16', shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.4, side: 0.5, fov: 36 },
      { t: 'L19', shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.4, side: 0.5, fov: 36 },
    ],
    // #1426: het Martinikerkhof is smal (gevel op 4 m): de scène draait of schuift naar vrije grond als een camera tegen een gevel zou staan
    fit: { radii: [3, 5, 8], margin: 0.6 },
    // R-13: Berend krijgt een naamkaart bij zijn eerste verschijning (#1124, #1138)
    fx: [{ t: 1.0, fx: 'naam', text: 'Berend Bos, Bommen Berend', dur: 2.8 }],
    cast: {
      berend: { key: 'berend', at: [2.5, 0.5], face: 180, anim: 'idle', gest: ['hips', 'talk', 'point', 'shake', 'hips'], carry: 'kladblok' },
      ...life.cast,
    },
    props: {
      kladblok: { kind: 'klembord', at: [2.5, 0.5, 1] },
      // aaa30: de bakkie staat verder weg (was 5,4 / 2,6, midden tussen de camera's: de camera stond erin en hij vulde tot 72% van het kader)
      bakkie: { kind: 'bakkie', at: [9.2, 5.2, 0], face: 215 },
      escapade: { kind: 'auto', at: [-3.8, -4.2, 0], face: 70 },
      ...life.props,
    },
    open: [{ actor: 'berend', carry: 'kladblok' }, { actor: 'tessa', face: 'actor:berend' }, { actor: 'tammo', face: 'actor:berend' }, ...life.cues],
    beats: [
      // he checks the paintwork while they walk up
      { on: 0, actor: 'berend', walk: [[2.5, 1.3], [2.5, 0.5]], speed: 0.9 },
      { on: 'Ik heb gisteren', dt: 4.1, actor: 'berend', face: 'prop:bakkie' },
      { on: 'Ik heb gisteren', dt: 0.8, actor: 'berend', anim: 'point' },
      { on: 'Jij bent toch', actor: 'berend', face: 'actor:tammo' },
      { on: 'Niet zo hard', actor: 'berend', anim: 'shake' },
      { on: 'Niet zo hard', dt: 2.4, actor: 'berend', anim: 'shrug' },
      { on: 'Wij brengen hem', dt: 0.3, actor: 'tessa', face: 'prop:bakkie' },
      { on: 'Wij brengen hem', dt: 0.8, actor: 'tessa', anim: 'point' },
      { on: 'Nul krassen. Of ik tel', actor: 'berend', face: 'prop:bakkie' },
      // hij controleert de lak langs de flank van de bakkie, niet erin (4,0 / 1,9 lag midden in de bakkie: 46 s binnen de romp)
      { on: 'Nul krassen. Of ik tel', dt: 0.4, actor: 'berend', walk: [[7.4, 2.2]], speed: 1.3 },
      { on: 'Nul krassen. Of ik tel', dt: 0.4, actor: 'berend', drop: 'kladblok' },
      { on: 'Jij rijdt als', actor: 'tessa', anim: 'laugh' },
      { on: 'Vijftig euro van Berend', dt: 2.5, actor: 'tessa', face: 'actor:tammo' },
      { on: 'En jij als', actor: 'tessa', face: 'actor:berend' },
      { on: 'En jij als', dt: 0.5, actor: 'tessa', anim: 'point' },
      { on: 'En jij als', dt: 1.2, actor: 'berend', anim: 'shrug' },
      { on: 'Vijftig euro van Berend', actor: 'tessa', walk: [[3.2, 1.4]], speed: 1.8 },
      { on: 'Vijftig euro van Berend', dt: 0.3, actor: 'tammo', walk: [[1.8, 1.6]], speed: 1.6 },
      { on: 'Vijftig euro van Berend', dt: 1.0, actor: 'tessa', anim: 'cheer' },
    ],
    shots: [{ on: 14, shot: 'ots', from: 'berend', target: 'tessa', dist: 2.4, side: 0.5, fov: 36 }, { on: 18, shot: 'ots', from: 'berend', target: 'tessa', dist: 2.4, side: 0.5, fov: 36 }, { on: 17, shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.6, side: 0.5, fov: 32 }],
    // direction templates (cineshots.js, #955)
    cuts: [{ on: 2, tpl: 'trackIn', target: 'berend', angle: -75, hold: 5 }, { on: 3, tpl: 'shotReverse', a: 'tammo', b: 'berend', beats: [0] }, { on: 6, tpl: 'shotReverse', a: 'tammo', b: 'berend', beats: [0] }, { on: 7, tpl: 'shotReverse', a: 'berend', b: 'tammo', beats: [0, 4.2] }, { on: 8, tpl: 'shotReverse', a: 'tessa', b: 'berend', beats: [0] }, { on: 11, tpl: 'langzameZoom', target: 'berend', fov0: 34, fov1: 22, hold: 2 }],
    wide: { from: [-5.5, 4.5, 3.4], to: [-3.2, 3.3, 2.6], look: 'mid:berend,bakkie@1', fov: 48, until: 1 },
  };

  SPECS['M01.outro'] = {
    cast: {
      berend: { key: 'berend', at: [2.8, -0.3], face: 190, anim: 'hips', gest: ['hips', 'talk', 'point', 'shrug'] },
      ...cyclist('fietser', 'harm', [-20, -7], [40, -7], 0.2, 4).cast,
    },
    props: {
      bakkie: { kind: 'bakkie', at: [8.0, 4.4, 0], face: 160 }, // aaa30: verder van de camera's (was 4,8 / 3,2: 59% van het kader)
      ...cyclist('fietser', 'harm', [-20, -7], [40, -7]).props,
    },
    open: [{ actor: 'berend', face: 'prop:bakkie' }, { actor: 'tessa', anim: 'cheer' }, ...cyclist('fietser', 'harm', [-20, -7], [40, -7], 0.2, 4).cues],
    beats: [
      // he walks round the pickup, inspecting it, and comes back to them
      // de ronde loopt langs de bumpers en flanken (1,45 m naast de bakkie, 2,95 m voorbij de neus en de staart); het oude pad ging dwars door de bakkie
      { on: 0, dt: 0.4, actor: 'berend', walk: [[4.5, 3.8], [5.5, 6.8], [11.1, 5.2], [10.1, 2.0], [2.6, 0.2]], speed: 1.9 },
      { on: 0, dt: 0.4, actor: 'berend', gaze: 'prop:bakkie' },
      { on: '…Goud.', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Goud, Tammo', actor: 'tessa', anim: 'point' },
      { on: 'Goud, Tammo', dt: 0.1, actor: 'berend', gaze: 'actor:tessa' },
      { on: 'Overdrijf niet', actor: 'berend', face: 'actor:tammo' },
      { on: 'Overdrijf niet', dt: 3.5, actor: 'berend', anim: 'shrug' },
      { on: 'Wat moet een Fries', actor: 'tammo', anim: 'shrug' },
      { on: 'Wat moet een Fries met ons', dt: 2.0, actor: 'berend', anim: 'point' },
      // "Hier, vijftig euro. …Moi." and he goes inside
      { on: 'Wat moet een Fries met ons', dt: 3.4, actor: 'berend', walk: [[10.6, 1.8], [11.5, 6.0]], speed: 1.4 },
      { on: 'Hij zei moi', actor: 'tammo', face: 'actor:tessa' },
      { on: 'Hij zei moi', dt: 0.2, actor: 'tammo', anim: 'shake' },
      { on: 'Tegen mij', actor: 'tessa', anim: 'hips' },
      { on: 'Vijftig euro. Dat', actor: 'tessa', anim: 'cheer' },
      { on: 'Dan hebben we', actor: 'tammo', anim: 'nod' },
    ],
    shots: [{ on: 'Wat moet een Fries met ons', dt: 2.6, shot: 'follow', target: 'berend', dist: 3.2, side: 0.8, h: 1.55, fov: 42 }],
    wide: { from: [-4.5, 5, 3.2], to: [-2.5, 3.6, 2.5], look: 'mid:berend,bakkie@1', fov: 50, until: 1 },
  };
}

// --- M02 Even pinnen: the tractor takes the machine, the trailer snaps loose -------------------
{
  const life = merge(passer('student', 'student', [-2, -9], [14, -9], 1.5, 1.2, 'phone'));
  SPECS['M02.intro'] = {
    // akte 1 op eindniveau (23-11, CS-C06): het eerste beeld van Tammo en Tessa samen hangt boven de straat, zodat de schouder-shots
    // daarna aan één kant van het duo blijven
    shotFix: [{ t: 'L5', shot: 'dolly', look: 'speaker', fov: 44, from: [4.6, 2.6, 3.4], to: [4.13, 2.33, 3.35] },
      // #1514: tijdens het gesprek op ooghoogte (de gegenereerde snee hing op 2,8 m), het openingsshot zakt binnen 5 s onder de 3 m
      { t: 0, shot: 'dolly', from: [-6, 6, 3.0], to: [-3, 4.4, 2.2], look: 'mid:tessa,automaat@1', fov: 50 },
      { t: 'L7', shot: 'cut', at: [5.2, 0.4, 1.7], look: 'speaker', fov: 44 }, // aan dezelfde kant van de as als L8 en L10 (CS-C06); 1 m naast het bord, de audit toetst de zichtlijn
      { t: 'L8+5.17', shot: 'cut', at: [3.7, -1.1, 1.7], look: 'speaker', fov: 44 }],
    // #955: de intro staat waar de speler vandaan komt (na M01 vaak onder de bomen langs het
    // Boterdiep). De scène zoekt vrije grond als een camera in een kroon of tegen een stam
    // zou beginnen; de camera's stappen zelf ook uit de boom (cutscript.js, greenery.js).
    fit: { radii: [4, 7, 10] },
    duo: { tammo: { at: [-7.5, 2.4], face: 0, anim: 'idle' }, tessa: { at: [0.4, -0.2], face: 60, anim: 'shake' } },
    cast: {
      // Durk and Douwe sit in the cab (hidden, but they move with it, so the camera finds the voices)
      durk: { key: 'durk', at: [8.4, 3.4], face: 0, anim: 'idle', hidden: true, noauto: true, road: 'trekker' },
      douwe: { key: 'douwe', at: [8.4, 3.4], face: 0, anim: 'idle', hidden: true, noauto: true, road: 'trekker' },
      ...life.cast,
    },
    props: {
      // #862: de trekker en de politieauto volgen de weg (roadPathDef in cutscenehost.js), ook al
      // staat hun pad hier als rechte lijn in het ankerframe.
      trekker: { kind: 'trekker', at: [8.4, 3.4, 0], face: 0, road: true },
      automaat: { kind: 'pinautomaat', at: [5.2, 3.4, 0], face: 90 },
      paal: { kind: 'bord', at: [6.2, 0.7, 0], face: 0 }, // #1514: van 5,9 / 2,2: stond in de zichtlijn naar de wegrijdende trekker
      escapade: { kind: 'auto', at: [-3.2, -4.4, 0], face: 80 },
      politie: { kind: 'politie', at: [-60, -7.6, 0], face: 0, road: true }, // #1514: een baan verder (was -6: dwars door de Escapade)
      ...life.props,
    },
    open: [
      { actor: 'durk', hide: true }, { actor: 'douwe', hide: true },
      // the tractor pulls away, the machine stays behind at the post
      { t: 'L1+0.2', prop: 'trekker', path: [[8.4, 3.4], [90, 3.4]], speed: 3.2 },
      { t: 'L1+0.2', actor: 'durk', walk: [[90, 3.4]], speed: 3.2 },
      { t: 'L1+0.2', actor: 'douwe', walk: [[90, 3.4]], speed: 3.2 },
      ...life.cues,
    ],
    beats: [
      { on: 0, dt: 0.1, actor: 'tessa', walk: [[2.4, 0.8]], speed: 2.4 },
      { on: 'Douwe. Hij is los', actor: 'tessa', face: 'prop:automaat' },
      { on: 'Moi. Wat is er', dt: -0.6, actor: 'tammo', walk: [[0.2, 1.0]], speed: 3 },
      { on: 'Moi. Wat is er', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Mijn pas zit', actor: 'tessa', anim: 'point' },
      { on: 'Mijn pas zit', dt: 6.2, actor: 'tessa', face: 'prop:automaat' },
      { on: 'Twee reuzen met', dt: 5.2, actor: 'tessa', face: 'prop:automaat' },
      { on: 'In die pas', actor: 'tessa', face: 'actor:tammo' },
      { on: 'In die pas', dt: 0.2, actor: 'tessa', anim: 'hips' },
      { on: 'Dus we pinnen', actor: 'tammo', face: 'prop:automaat' },
      { on: 'Dus we pinnen', dt: 0.4, actor: 'tammo', walk: [[4.2, 1.9]], speed: 1.6 },
      { on: 'Ik ken iemand', actor: 'tessa', walk: [[3.4, 0.6]], speed: 1.6 },
      { on: 'Ik ken iemand', dt: 1.5, actor: 'tessa', anim: 'point' },
      { on: 'Ik ken Sjabbe', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Ze trokken hem', actor: 'tessa', face: 'actor:tammo' },
      // the police car comes round the corner: get in
      { on: 'Er komt een politie', dt: -1.4, prop: 'politie', path: [[-60, -7.6], [-3, -7.6], [-3, -7.6]], speed: 11 },
      { on: 'Er komt een politie', actor: 'tammo', face: 'prop:politie' },
      { on: 'Er komt een politie', dt: 0.3, actor: 'tammo', anim: 'point' },
      { on: 'Ik rij', actor: 'tammo', walk: [[-3.0, -3.0]], speed: 3.2 },
      { on: 'Ik rij', dt: 0.1, actor: 'tessa', walk: [[-3.6, -3.4]], speed: 3 },
      { on: 'Ik rij', dt: 1.6, actor: 'tammo', hide: true },
      { on: 'Ik rij', dt: 1.7, actor: 'tessa', hide: true },
    ],
    shots: [{ on: 10, shot: 'cut', at: [4.2,-0.2,1.6], look: 'tessa@1.4', fov: 34 }, { on: 5, shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.5, side: -0.5, fov: 30 }, { on: 5, shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.9, side: -0.5, fov: 30, dt: 3.6 }, { on: 6, shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.2, side: 0.6, fov: 34 }, { on: 6, shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.9, side: 0.6, fov: 30, dt: 3 }, { on: 11, shot: 'ots', from: 'tessa', target: 'tammo', dist: 1.5, side: 0.5, fov: 30 }, 
      { on: 'Douwe. Hij is los', shot: 'dolly', from: [1.6, 6.4, 2.1], to: [2.6, 5.8, 1.9], look: 'trekker@1.5', fov: 40 },
      { on: 'In die pas', dt: 0.1, shot: 'dolly', from: [-2.2, -2.2, 1.6], to: [-0.6, -1.0, 1.55], look: 'automaat@1', fov: 38 },
      { on: 'Ik ken iemand', dt: 0.1, shot: 'dolly', from: [-3.4, -4.6, 2.2], to: [-1.2, -3.4, 1.9], look: 'mid:tessa,tammo@1', fov: 44 },
    ],
    cuts: [{ on: 1, tpl: 'trackIn', target: 'tessa', hold: 4 }],
    wide: { from: [-6, 6, 3.4], to: [-3, 4.4, 2.6], look: 'mid:tessa,automaat@1', fov: 50, until: 1 },
  };

  SPECS['M02.outro'] = {
    // aaa30 (28-11): de spreker van voren, over de schouder van wie hij aanspreekt, aan één kant van de as (geen achterhoofd, geen as-sprong)
    coverage: 'ots',
    // #955: ook de outro (achter Pand & Poen, bomen langs de straat) zoekt vrije grond.
    fit: { radii: [4, 7, 11] },
    cast: {
      sjabbe: { key: 'sjabbe', at: [2.4, 0.2], face: 185, anim: 'idle', gest: ['talk', 'hips', 'point', 'shrug'] },
    },
    props: {
      automaat: { kind: 'pinautomaat', at: [4.2, 2.2, 0], face: 90 },
      pinpas: { kind: 'pinpas', at: [2.4, 0.2, 1.1] },
    },
    open: [{ actor: 'sjabbe', face: 'actor:tessa' }, { actor: 'sjabbe', carry: 'pinpas' }, { actor: 'tessa', anim: 'idle' }],
    beats: [
      // he pries the hatch open and hands her the card, she checks the balance at the machine next door
      { on: 0, actor: 'sjabbe', drop: 'pinpas' },
      { on: 0, actor: 'sjabbe', anim: 'shrug' },
      { on: 'Daar koop je', actor: 'tessa', anim: 'hips' },
      { on: 'Dan moet je groter', actor: 'sjabbe', anim: 'point' },
      { on: 'Dan moet je groter', dt: 1.6, actor: 'sjabbe', face: 'actor:tammo' },
      { on: 'Het museum', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Het museum', dt: 0.3, actor: 'tessa', anim: 'look' },
      { on: 'Achttien karaat', actor: 'sjabbe', anim: 'hips' },
      { on: 'Achttien karaat', dt: 1.2, actor: 'sjabbe', anim: 'shrug' },
      { on: 'Contant. Het Loket', actor: 'tessa', walk: [[3.2, -1.2]], speed: 1.5 },
      { on: 'Contant. Het Loket', dt: 1.5, actor: 'tessa', anim: 'cheer' },
    ],
    shots: [],
    wide: { from: [-3.5, 4, 3], to: [-2.2, 3.5, 2.8], look: 'mid:sjabbe,automaat@1', fov: 48, until: 1 },
  };
}

// --- M03 Het Loket: a waiting room, the number screen, a clerk ---------------------------------
{
  const queue = (id, look, at, face, anim) => ({ cast: { [id]: { key: look, at, face, anim, bg: true } } });
  // the queue stands IN the hall, in front of the counter and facing it (face 0 = towards the windows); it used to stand at and
  // behind the desk, among the clerks
  const q = merge(queue('wachter1', 'femke', [1.6, -0.9], 5, 'phone'), queue('wachter2', 'harm', [2.7, 0.7], 355, 'lean'), queue('wachter3', 'geert', [0.9, 2.5], 350, 'idle'));
  SPECS['M03.intro'] = {
    set: 'loket',
    // #1447: Tessa en Tammo over elkaars schouder; de loketbediende van opzij in het vlak van het glas (niet door een paal of schuin langs het glas)
    coverage: 'ots',
    otsPartner: { tessa: 'tammo', tammo: 'tessa' },
    shotFix: [
      { t: 'L4', shot: 'cut', at: [1.2, -1.8, 1.6], look: 'loketbediende@1.55', fov: 26 },
      { t: 'L7', shot: 'cut', at: [1.6, -1.8, 1.6], look: 'loketbediende@1.55', fov: 26 },
      // CS-R04: de eerste regel is lang en de ondertitel is groter (1-12); Tessa verder weg en breder, dan staat haar onderlijf boven de ondertitel
      { t: 'L0+3.33', shot: 'ots', from: 'tammo', target: 'tessa', dist: 3.4, side: -1, fov: 46 },
    ],
    // R-13: de loketbediende krijgt een naamkaart (#1138)
    fx: [{ t: 1.0, fx: 'naam', text: 'Loketbediende, Loket C', dur: 2.6 }],
    cast: {
      loketbediende: { key: 'loketbediende', at: [4.6, 0], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'talk'] },
      ...q.cast,
    },
    props: {
      zuil: { kind: 'zuil', at: [1.8, 2.4, 0], face: 270 },
      scherm: { kind: 'scherm', at: [2.4, -3.4, 0], face: 160 },
      bord: { kind: 'bord', at: [3.0, 3.8, 0], face: 250 },
    },
    open: [{ actor: 'wachter1', gaze: 'actor:tammo' }, { actor: 'wachter3', gaze: 'actor:loketbediende' }, { actor: 'loketbediende', gaze: 'actor:wachter2' }, { prop: 'scherm', bob: 0.005 }],
    beats: [
      // Tessa explains the plan, Tammo stares at the sign, then they split up
      { on: 0, actor: 'tessa', anim: 'point' },
      { on: 0, dt: 0.1, actor: 'tessa', face: 'prop:scherm' },
      { on: 'We staan bij', actor: 'tammo', face: 'prop:scherm' },
      { on: 'We staan bij', dt: 0.2, actor: 'tammo', anim: 'shake' },
      { on: 'Nummer 4117', actor: 'wachter2', anim: 'shrug' },
      { on: 'Vierentwintig mensen', actor: 'tammo', face: 'prop:zuil' },
      { on: 'Vierentwintig mensen', dt: 0.3, actor: 'tammo', walk: [[1.9, 1.6]], speed: 1.5 },
      { on: 'Ik haal het formulier', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Ik haal het formulier', dt: 0.3, actor: 'tessa', anim: 'hips' },
      { on: 'Formulier 14-B', actor: 'tessa', face: 'actor:loketbediende' },
      { on: 'Wie vouwt', actor: 'tammo', anim: 'shrug' },
      { on: 'Wie vouwt', dt: 0.1, actor: 'tammo', face: 'actor:tessa' },
      { on: 'Iedereen, Tammo', actor: 'tessa', anim: 'laugh' },
      { on: 'Loket C is vandaag', actor: 'tammo', face: 'prop:bord' },
      { on: 'Loket C is vandaag', dt: 0.3, actor: 'tammo', anim: 'point' },
      { on: 'Dat gezicht', actor: 'tessa', anim: 'look' },
      { on: 'Klopt.', actor: 'tammo', anim: 'shrug' },
      // Sjabbe rings: Tessa takes the call
      { on: 'Tessa. Sjabbe', dt: -0.5, actor: 'tessa', anim: 'phone' },
      { on: 'Tessa. Sjabbe', actor: 'tammo', face: 'actor:tessa' },
    ],
    shots: [{ on: 1, shot: 'cut', at: [-1.2, 1.4, 1.6], look: 'loketbediende@1.5', fov: 40 }, { on: 'Nummer 4117', shot: 'cut', at: [-0.4, -1.6, 1.7], look: 'mid:scherm,loketbediende@1.6', fov: 46 }],
    cuts: [{ on: 9, tpl: 'closeGezicht', target: 'tammo', hold: 1.5 }],
    wide: { from: [-3.6, 3.0, 3.0], to: [-2.4, 2.7, 2.8], look: 'mid:tessa,loketbediende@1.2', fov: 52, until: 1 },
  };

  SPECS['M03.outro'] = {
    // aaa30 (28-11): de spreker van voren, over de schouder van wie hij aanspreekt, aan één kant van de as (geen achterhoofd, geen as-sprong)
    coverage: 'ots',
    // releasecheck 28-11: de tegenshot van L12 aan dezelfde kant van de as als L11 (de loketbediende staat voor Jelle, de as sprong)
    // #1447: de camera filmt de balie van opzij, vanaf v -1,8 ruim voor het glas, tussen de palen (v -1,8 kijkt door het raam op v -0,9 tot 0,9):
    // glas, palen en monitors staan dan niet tussen lens en spreker; Tessa en Tammo staan naast elkaar en kijken naar de balie, dus over elkaars schouder
    otsPartner: { tessa: 'tammo', tammo: 'tessa' },
    shotFix: [
      { t: 'L0', shot: 'cut', at: [1.2, -1.8, 1.6], look: 'loketbediende@1.55', fov: 26 },
      { t: 'L1', shot: 'cut', at: [1.5, -1.8, 1.6], look: 'jelle@1.55', fov: 24 },
      { t: 'L3', shot: 'cut', at: [1.0, 1.8, 1.7], look: 'jelle@1.55', fov: 28 },
      { t: 'L4', shot: 'cut', at: [1.8, -1.8, 1.6], look: 'jelle@1.55', fov: 24 },
      { t: 'L5', shot: 'cut', at: [1.2, -1.8, 1.6], look: 'tammo@1.55', fov: 34 },
      { t: 'L6', shot: 'cut', at: [1.4, -1.8, 1.6], look: 'jelle@1.55', fov: 22 },
      { t: 'L7', shot: 'cut', at: [1.2, -1.8, 1.6], look: 'loketbediende@1.55', fov: 26 },
      { t: 'L11', shot: 'cut', at: [1.6, 1.8, 1.6], look: 'loketbediende@1.55', fov: 26 },
    ],
    set: 'loket',
    cast: {
      loketbediende: { key: 'loketbediende', at: [4.8, 0], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips'] },
      // H2 (28-11): Jelle stempelt het werkbewijs zelf (zijn eerste korte ontmoeting, zonnebril op)
      jelle: { key: 'jelle', at: [5.4, 0], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips'] },
      ...q.cast,
    },
    props: { bord: { kind: 'bord', at: [2.0, -3.3, 0], face: 110 }, stempelblad: { kind: 'stempel', at: [4.2, 0.9, 1.1] } },
    open: [{ actor: 'loketbediende', carry: 'stempelblad' }, { actor: 'tessa', anim: 'cheer' }],
    beats: [
      { on: 0, dt: 1.5, actor: 'loketbediende', drop: 'stempelblad' },
      { on: 0, dt: 2.5, actor: 'wachter3', walk: [[2.4, 5.0]], speed: 0.8 },
      { on: 'Werkbewijs. In drievoud', actor: 'jelle', anim: 'point' },
      { on: 'U staat aan onze kant', actor: 'tessa', anim: 'point' },
      { on: 'Ik sta aan alle kanten', actor: 'jelle', anim: 'hips' },
      { on: 'Bezwaar: zes weken', actor: 'jelle', anim: 'talk' },
      { on: 'Zes weken of drie', actor: 'tammo', anim: 'shrug' },
      { on: 'Gefeliciteerd', actor: 'loketbediende', face: 'actor:tessa' },
      { on: 'Wij mogen officieel', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Wij mogen officieel', dt: 0.4, actor: 'tessa', anim: 'cheer' },
      { on: 'Dat voelt vreemd', actor: 'tammo', anim: 'shrug' },
      { on: 'Nu de Grote Markt', actor: 'tessa', anim: 'point' },
    ],
    shots: [{ on: 9, shot: 'ots', from: 'tessa', target: 'tammo', dist: 1.6, side: 0.5, fov: 32 }],
    // akte 1 op eindniveau (23-11, cutscene-lint CS-R03): het slotbeeld komt nog tijdens Tessa's lange regel; het kijkt op haar
    wide: { from: [-3.4, 3.0, 2.9], to: [-1.8, 2.4, 2.4], look: 'mid:loketbediende,tessa@1.3', endLook: 'tessa@1.4', fov: 50, until: 1 },
  };
}

// --- M04 Kieken van boven: Bert's loft at the station ----------------------------------------------
{
  const life = merge(passer('reiziger', 'student', [8, -7], [-6, -6], 0.5, 1.5, 'carry'), passer('reiziger2', 'boer', [-8, 7], [10, 6], 3, 1.3));
  SPECS['M04.intro'] = {
    cast: {
      bert: { key: 'bert', at: [2.6, 0.4], face: 180, anim: 'idle', gest: ['talk', 'point', 'hips', 'shrug', 'talk'] },
      ...life.cast,
    },
    props: {
      duiventil: { kind: 'duiventil', at: [4.6, 2.6, 0], face: 200 },
      duif: { kind: 'duif', at: [4.4, 2.6, 2.3], face: 200 },
      ...life.props,
    },
    open: [{ prop: 'duif', bob: 0.03 }, ...life.cues],
    beats: [
      { on: 0, actor: 'bert', face: 'prop:duiventil' },
      { on: 0, dt: 0.3, actor: 'bert', walk: [[3.4, 1.5]], speed: 0.9 },
      { on: 'Niemand kijkt', dt: 0.2, actor: 'bert', face: 'actor:tammo' },
      { on: 'Hoe stuur je', actor: 'tammo', anim: 'shrug' },
      { on: 'Diep in de ogen', actor: 'bert', anim: 'point' },
      { on: 'Kiek. Hij', dt: 3.0, actor: 'bert', face: 'prop:duif' },
      { on: 'Kiek. Hij', dt: 0.3, actor: 'bert', anim: 'point' },
      { on: 'Kiek. Hij', dt: 0.4, prop: 'duif', path: [[4.4, 2.6, 2.3], [3.2, 0.9, 1.9], [0.5, 0.6, 1.55]], speed: 2.2 },
      { on: 'Duiven luisteren', actor: 'tammo', anim: 'shake' },
      { on: 'Mijn vriend', actor: 'tessa', anim: 'laugh' },
      { on: 'Vriend.', actor: 'tammo', anim: 'shrug' },
      { on: 'Wat?', actor: 'tessa', anim: 'hips' },
      { on: 'Ow.', actor: 'tammo', anim: 'look' },
      { on: 'Dit is het plan', actor: 'tessa', anim: 'point' },
      { on: 'En wat Jelle', actor: 'tammo', anim: 'nod' },
      // "Tammo fluit. Een duif landt op zijn pet." (the pigeon is back on his shoulder)
      { on: 'En wat Jelle', dt: 1.4, actor: 'tammo', anim: 'wave' },
    ],
    shots: [{ on: 'Kiek. Hij', dt: 0.3, shot: 'follow', target: 'bert', dist: 2.2, side: -0.9, h: 1.7, fov: 36 }, { on: 4, shot: 'ots', from: 'tammo', target: 'bert', dist: 1.5, side: 0.5, fov: 30 }],
    wide: { from: [-4.4, 4.8, 3.4], to: [-2.2, 3.4, 2.7], look: 'mid:tammo,bert@1.4', fov: 50, until: 1 },
  };

  SPECS['M04.outro'] = {
    // aaa30 (28-11): de spreker van voren, over de schouder van wie hij aanspreekt, aan één kant van de as (geen achterhoofd, geen as-sprong)
    coverage: 'ots',
    // releasecheck 28-11: bij de twee lange regels bedekte de ondertitel een kwart van de spreker (CS-R04); iets verder weg en breder
    shotFix: [{ t: 'L2+3.66', shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.4, side: -0.8, fov: 38 }, { t: 'L9+3.98', shot: 'ots', from: 'tessa', target: 'tammo', dist: 2.4, side: 0.8, fov: 38 }],
    cast: {
      bert: { key: 'bert', at: [3.8, 0.9], face: 190, anim: 'idle', gest: ['hips', 'talk'] },
      ...life.cast,
    },
    props: { duiventil: { kind: 'duiventil', at: [5.4, 3.0, 0], face: 200 }, duif: { kind: 'duif', at: [0.4, 0.6, 1.7], face: 20 }, ...life.props },
    open: [{ prop: 'duif', bob: 0.02 }, { actor: 'bert', gaze: 'prop:duif' }, ...life.cues],
    beats: [
      { on: 0, dt: 0.5, prop: 'duif', path: [[0.4, 0.6, 1.7], [2.6, 1.8, 2.4], [5.2, 3.0, 2.3]], speed: 2.6 },
      { on: 'Drie camera', actor: 'tessa', anim: 'point' },
      { on: 'En die trekker-limo', actor: 'tammo', anim: 'talk' },
      { on: 'Pompeblêden', actor: 'tessa', anim: 'hips' },
      { on: 'Hoe weet jij', actor: 'tammo', anim: 'shrug' },
      { on: 'Dat weet je', actor: 'tessa', anim: 'shrug' },
      { on: 'Dat weet niemand', actor: 'tammo', anim: 'point' },
      { on: 'Dat weet niemand', dt: 1.4, actor: 'bert', anim: 'laugh' },
      { on: 'Bewaker twee is', actor: 'tessa', anim: 'point' },
      { on: 'En de camera', actor: 'tammo', anim: 'look' },
      { on: 'Daar hebben we', actor: 'tessa', anim: 'hips' },
      { on: 'Sjoerd zei het', actor: 'tammo', anim: 'talk' },
      { on: 'Dan hebben wij', actor: 'tessa', anim: 'cheer' },
    ],
    shots: [],
    wide: { from: [-3.6, 4.2, 3.2], to: [-2, 3.2, 2.6], look: 'mid:tessa,tammo@1.5', fov: 50, until: 1 },
  };
}

// --- M05 Wind tegen: the Academiegebouw steps, a clipboard and a row of freshers --------------------
{
  const freshers = merge(
    { cast: { eerstejaar1: { key: 'student', at: [3.6, -2.6], face: 175, anim: 'phone', bg: true }, eerstejaar2: { key: 'femke', at: [4.2, 3.0], face: 185, anim: 'idle', bg: true }, eerstejaar3: { key: 'harm', at: [5.2, 1.4], face: 180, anim: 'lean', bg: true } } },
    cyclist('fietser', 'geert', [-18, -8], [40, -8], 0.4, 3.6),
  );
  SPECS['M05.intro'] = {
    cast: {
      sjoerd: { key: 'sjoerd', at: [2.5, 0.2], face: 180, anim: 'idle', gest: ['point', 'talk', 'hips', 'talk'], carry: 'klembord' },
      ...freshers.cast,
    },
    props: { klembord: { kind: 'klembord', at: [2.5, 0.2, 1] }, fiets1: { kind: 'fiets', at: [-2.8, -2.8, 0], face: 20 }, fiets2: { kind: 'fiets', at: [-2.8, 2.6, 0], face: 340 }, ...freshers.props },
    open: [{ actor: 'sjoerd', carry: 'klembord' }, { actor: 'eerstejaar1', gaze: 'actor:sjoerd' }, { actor: 'eerstejaar2', gaze: 'actor:sjoerd' }, ...freshers.cues],
    beats: [
      { on: 0, actor: 'eerstejaar3', anim: 'shrug' },
      { on: 'Altijd tegenwind', actor: 'sjoerd', anim: 'point' },
      { on: 'Altijd tegenwind', dt: 0.2, actor: 'sjoerd', face: 'prop:fiets1' },
      { on: 'Op de kruispunten', actor: 'sjoerd', face: 'actor:tessa' },
      { on: 'Op de kruispunten', dt: 0.8, actor: 'sjoerd', anim: 'hips' },
      { on: 'Maak oogcontact', actor: 'sjoerd', walk: [[1.6, 0.2]], speed: 1.0 },
      { on: 'Maak oogcontact', dt: 0.4, actor: 'sjoerd', anim: 'look' },
      { on: 'Tammo heeft hier', actor: 'tessa', anim: 'laugh' },
      { on: 'Drie. De derde', actor: 'tammo', anim: 'shrug' },
      { on: 'Van het studeren', actor: 'tessa', anim: 'look' },
      { on: 'Van de mensa', actor: 'tammo', anim: 'hips' },
      { on: 'Van de mensa', dt: 0.6, actor: 'eerstejaar2', anim: 'laugh' },
      { on: 'Wij willen weten', actor: 'tessa', face: 'actor:sjoerd' },
      { on: 'Wij willen weten', dt: 0.3, actor: 'tessa', anim: 'point' },
      { on: 'Regels zijn regels', actor: 'sjoerd', anim: 'shrug' },
      { on: 'Dat is een ja', actor: 'tammo', anim: 'nod' },
      { on: 'Dat is een ja', dt: 0.8, actor: 'tessa', walk: [[-2.4, -2.4]], speed: 2.0 },
      { on: 'Dat is een ja', dt: 1.0, actor: 'tammo', walk: [[-2.4, 2.0]], speed: 2.0 },
    ],
    shots: [],
    wide: { from: [-4.6, 5.2, 3.6], to: [-2.2, 3.6, 2.8], look: 'mid:sjoerd,tammo@1.2', fov: 52, until: 1 },
  };

  const cafe = merge(
    { cast: { gast1: { key: 'terras', at: [4.8, -3.0], face: 200, anim: 'idle', bg: true }, gast2: { key: 'geert', at: [5.4, 2.8], face: 160, anim: 'laugh', bg: true } } },
    passer('ober', 'snackbar', [6, -6], [-3, -5.5], 1, 1.2, 'carry'),
  );
  SPECS['M05.outro'] = {
    // #1659, in beeld beoordeeld: Tessa mee in beeld bij het geheim van Sjoerd en bij Tammo's grap, en het terras als totaalshot
    recepten: [
      { soort: 'samen', on: 'Om twaalf uur', met: 'tessa', dt: 4.2 },
      { soort: 'samen', on: 'Ik heb in drie', met: 'tessa' },
      { soort: 'totaal', on: 'Drie minuten zonder', from: [-4.8, 5.0, 3.4], to: [-4.2, 4.4, 3.2], look: 'mid:tessa,sjoerd@1.1' },
    ],
    // aaa30 (28-11): de spreker van voren, over de schouder van wie hij aanspreekt, aan één kant van de as (geen achterhoofd, geen as-sprong)
    coverage: 'ots',
    cast: { sjoerd: { key: 'sjoerd', at: [2.3, 0.3], face: 185, anim: 'cheer', gest: ['talk', 'hips', 'point', 'cheer'] }, ...cafe.cast },
    props: { bierviltje: { kind: 'bierviltje', at: [1.6, -0.1, 0.95] } },
    open: [{ actor: 'gast1', gaze: 'actor:sjoerd' }, ...cafe.cues],
    beats: [
      { on: 'Record.', actor: 'sjoerd', anim: 'cheer' },
      { on: 'Je neef werkt', actor: 'tessa', anim: 'point' },
      { on: 'Om twaalf uur', actor: 'sjoerd', anim: 'point' },
      { on: 'Om twaalf uur', dt: 2.2, actor: 'sjoerd', anim: 'shrug' },
      { on: 'Je zei het ook niet', actor: 'tammo', anim: 'hips' },
      { on: 'Precies. Proost', actor: 'sjoerd', anim: 'cheer' },
      { on: 'Precies. Proost', dt: 0.3, actor: 'tessa', anim: 'cheer' },
      { on: 'Drie minuten.', actor: 'tessa', anim: 'look' },
      { on: 'Ik heb in drie', actor: 'tammo', anim: 'shrug' },
      { on: 'Dan wordt het tijd', actor: 'tessa', anim: 'hips' },
      { on: 'Drie minuten zonder', actor: 'tessa', anim: 'point' },
      { on: 'Eerst wachten', actor: 'tammo', anim: 'shrug' },
    ],
    shots: [],
    wide: { from: [-3.6, 4.4, 3.2], to: [-2, 3.2, 2.5], look: 'mid:sjoerd,tessa@1.3', fov: 50, until: 1 },
  };
}

// --- M06 Het museum: the quay at night, the plan, a held hand -------------------------------------
{
  SPECS['M06.intro'] = {
    // #1325 (S8b): de spreker van voren over de schouder van wie hij aanspreekt (cutscene_lint CS-C13/C06)
    coverage: 'ots',
    // fase 3 (akte1_regie_test): de lange regel van Tessa (het plan) gaf twee gelijke wijde ots-shots (een jump cut, CS-C07) en de
    // ondertitel over haar gezicht (CS-R04); nu eerst wat wijder (de regel ervoor is al dichtbij), dan weer dichtbij
    shotFix: [{ t: 'L2', shot: 'ots', from: 'tammo', target: 'tessa', dist: 2.4, side: -0.8, fov: 38 }, { t: 'L2+4.05', shot: 'ots', from: 'tammo', target: 'tessa', dist: 1.7, side: -0.55, fov: 34 },
      { t: 0, shot: 'dolly', from: [-5.2, 4.2, 3.0], to: [-3.4, 3, 2.3], look: 'mid:tammo,tessa@1.2', fov: 52 }], // #1514: het openingsshot blijft onder de 3 m zodra er gepraat wordt
    cast: {},
    props: { radio: { kind: 'radio', at: [-2.4, -2.6, 0.5], face: 40 }, escapade: { kind: 'auto', at: [-4.4, -4.8, 0], face: 80 } },
    open: [{ prop: 'radio', bob: 0.01 }, { actor: 'tammo', anim: 'look' }, { actor: 'tessa', anim: 'idle' }],
    beats: [
      { on: 0, actor: 'tammo', face: 'actor:tessa' },
      { on: 'Het plan.', actor: 'tessa', anim: 'point' },
      { on: 'Het plan.', dt: 6.8, actor: 'tessa', face: 'prop:radio' },
      { on: 'En daarna brengen', actor: 'tammo', anim: 'nod' },
      { on: 'Na het Ontzet', actor: 'tessa', anim: 'hips' },
      { on: 'Wat?', actor: 'tammo', anim: 'look' },
      { on: 'Geef me je hand', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Geef me je hand', dt: 0.3, actor: 'tessa', anim: 'point' },
      { on: 'Voor de grip', actor: 'tammo', anim: 'shrug' },
      { on: 'Voor de grip', dt: 1.4, actor: 'tessa', walk: [[0.7, -0.15]], speed: 0.6 }, // hand in hand zonder in elkaar te staan: de adempauze aan het slot (S10) maakt de scène 0,5 s langer
      { on: 'Voor de grip', dt: 1.4, actor: 'tammo', walk: [[0.7, 0.25]], speed: 0.6 },
    ],
    shots: [],
    wide: { from: [-5.2, 4.2, 3.8], to: [-3.4, 3.0, 3.0], look: 'mid:tammo,tessa@1.2', fov: 52, until: 1 },
  };
}

// --- stage scenes in the missions (missions.js 'scene' stages, played by playCastScene) ---------------------

{
  // M01.3: the Grote Markt on a summer evening, Jelmer films himself on the terrace
  const terras = merge(
    { cast: { gast1: { key: 'terras', at: [4.6, 3.8], face: 200, anim: 'laugh', bg: true }, gast2: { key: 'toerist', at: [5.8, -3.6], face: 170, anim: 'phone', bg: true }, gast3: { key: 'geert', at: [6.4, 0.8], face: 180, anim: 'idle', bg: true } } },
    passer('ober', 'snackbar', [8, 6], [1, 5], 1, 1.2, 'carry'),
    cyclist('fietser', 'harm', [-16, 9], [40, 9], 0.3, 3.8),
  );
  SPECS['M01.3'] = {
    // akte 1 op eindniveau (23-11, CS-C06): het beeld van het terras bij de regel van Jelmer is een hoog overzicht, geen gespreksshot
    // aan de verkeerde kant van Jelmer en Tammo
    shotFix: [{ t: 'L5+0.3', shot: 'cut', at: [1, 3.4, 3.4], look: 'mid:jelmer,gast1@1.3', fov: 46 },
      // #1514: de twee vaste snedes van 2,8 m op ooghoogte (Tammo en Tessa gaan zelf over de Grote Markt in beeld)
      { t: 'L0+3.75', shot: 'cut', at: [4.6, 2.6, 1.7], look: 'speaker', fov: 44 },
      { t: 'L4', shot: 'cut', at: [4.6, 2.6, 1.7], look: 'speaker', fov: 44 }],
    cast: { jelmer: { key: 'jelmer', at: [3.4, 1.2], face: 195, anim: 'phone', gest: ['cheer', 'point', 'talk', 'wave'] }, ...terras.cast },
    props: { statief: { kind: 'statief', at: [2.4, 0.2, 0], face: 180 }, ...terras.props },
    open: [{ actor: 'jelmer', gaze: 'camera' }, ...terras.cues],
    beats: [
      { on: 0, actor: 'jelmer', anim: 'wave' },
      { on: 'Ik ben geen content', actor: 'jelmer', gaze: 'actor:tammo' },
      { on: 'Spreek voor jezelf', actor: 'tessa', anim: 'hips' },
      { on: 'En die terrassen', actor: 'tammo', anim: 'point' },
      { on: 'En die terrassen', dt: 2.1, actor: 'tammo', face: 'actor:gast1' },
      { on: 'Die zijn het publiek', actor: 'jelmer', anim: 'point' },
      { on: 'Die zijn het publiek', dt: 4.0, actor: 'jelmer', face: 'actor:gast1' },
      { on: 'Die zijn het publiek', dt: 2.0, actor: 'jelmer', anim: 'cheer' },
      { on: 'Tammo. Torenwachter', actor: 'tammo', anim: 'phone' },
      { on: 'Tammo. Torenwachter', actor: 'tessa', face: 'actor:tammo' },
      { on: 'Het is de Grote Markt', actor: 'tammo', face: 'actor:gast1' },
      { on: 'Ik meld alleen', actor: 'tammo', anim: 'shrug' },
    ],
    shots: [{ on: 'Die zijn het publiek', dt: 0.3, shot: 'cut', at: [1.0, 3.4, 2.1], look: 'mid:jelmer,gast1@1.3', fov: 46 }],
    wide: { from: [-4.6, 5.6, 3.8], to: [-2.6, 4.0, 3.0], look: 'mid:tessa,jelmer@1.4', fov: 50, until: 1 },
  };

  // M01.5: the stunt is over, the terrace applauds
  const applaus = { cast: { gast1: { key: 'terras', at: [4.4, 3.8], face: 200, anim: 'cheer', bg: true }, gast2: { key: 'toerist', at: [5.6, -3.4], face: 170, anim: 'cheer', bg: true }, gast3: { key: 'geert', at: [6.6, 0.6], face: 180, anim: 'laugh', bg: true } } };
  SPECS['M01.5'] = {
    cast: { jelmer: { key: 'jelmer', at: [3.4, 1.2], face: 195, anim: 'cheer', gest: ['cheer', 'point', 'talk', 'wave'] }, terras: { key: 'terras', at: [4.8, -1.4], face: 185, anim: 'cheer', gest: ['cheer', 'laugh'] }, ...applaus.cast },
    props: {},
    open: [{ actor: 'jelmer', gaze: 'camera' }, { actor: 'tessa', anim: 'shake' }, { actor: 'tammo', anim: 'shake' }],
    beats: [
      { on: 'Tienduizend', actor: 'jelmer', anim: 'cheer' },
      { on: 'Dat is Fries', actor: 'tessa', anim: 'hips' },
      { on: 'En dat famke', actor: 'jelmer', anim: 'point' },
      { on: 'Wie is die man', actor: 'tammo', face: 'actor:tessa' },
      { on: 'Wie is die man', dt: 0.3, actor: 'tammo', anim: 'look' },
      { on: 'Is dat een vraag', actor: 'tessa', anim: 'point' },
      { on: 'Nee.', actor: 'tammo', anim: 'shrug' },
      { on: 'Tienduizend', dt: 1.0, actor: 'jelmer', walk: [[3.0, 2.0]], speed: 0.8 },
      { on: 'Is dat een vraag', dt: 0.2, actor: 'tessa', walk: [[1.2, -0.2]], speed: 1.2 },
      { on: 'Honderdvijftig euro', actor: 'jelmer', anim: 'wave' },
      { on: 'Op mijn pas', actor: 'tessa', anim: 'phone' },
    ],
    shots: [],
    wide: { from: [-4.6, 5.6, 3.8], to: [-2.6, 4.0, 3.0], look: 'mid:jelmer,terras@1.4', fov: 50, until: 1 },
  };

  // M03.2: Jelle buys the queue, the Bewaarder stamps
  SPECS['M03.2'] = {
    shotFix: [{ t: 'L10', shot: 'follow', target: 'jelle', dist: 3.2, side: 0.8, h: 1.9, fov: 40 }], // #1514: Jelle loopt weg op ooghoogte (h was 3,4 m)
    // aaa30 (28-11): de spreker van voren, over de schouder van wie hij aanspreekt, aan één kant van de as (geen achterhoofd, geen as-sprong)
    coverage: 'ots',
    set: 'loket',
    cast: {
      jelle: { key: 'jelle', at: [2.6, 0.7], face: 190, anim: 'idle', gest: ['talk', 'point', 'hips'] },
      bewaarder: { key: 'bewaarder', at: [2.7, -1.7], face: 175, anim: 'idle', gest: ['talk', 'point', 'hips'] },
      loketbediende: { key: 'loketbediende', at: [4.8, 0], face: 180, anim: 'idle', gest: ['point', 'talk'] },
      wachter1: { key: 'femke', at: [1.4, -1.2], face: 5, anim: 'phone', bg: true },
      wachter2: { key: 'harm', at: [1.2, 1.5], face: 350, anim: 'lean', bg: true },
    },
    props: { klomp: { kind: 'klomp', at: [2.6, 0.7, 1] }, scherm: { kind: 'scherm', at: [3.4, -5.4, 0], face: 160 }, stempel: { kind: 'stempel', at: [2.7, -1.7, 1] } },
    open: [{ actor: 'jelle', carry: 'klomp' }, { actor: 'bewaarder', carry: 'stempel' }],
    beats: [
      { on: 'Goedemorgen', actor: 'jelle', anim: 'hips' },
      { on: 'Jelle Terpstra. Meneer', actor: 'tessa', anim: 'point' },
      { on: 'Nee. Die win', actor: 'jelle', anim: 'shrug' },
      { on: 'Ik heb de rij gekocht', actor: 'jelle', anim: 'point' },
      { on: 'Ik heb de rij gekocht', dt: 2.4, prop: 'scherm', bob: 0.04 },
      { on: 'Hij kocht onze plek', actor: 'tammo', anim: 'shake' },
      { on: 'Tevens koop ik', actor: 'jelle', anim: 'talk' },
      { on: 'Artikel 9', actor: 'loketbediende', anim: 'point' },
      { on: 'Salamitactiek', actor: 'tessa', anim: 'hips' },
      { on: 'Dat noemen wij', actor: 'jelle', anim: 'shrug' },
      { on: 'Dat noemen wij', dt: 1.2, actor: 'jelle', walk: [[2.0, 2.3], [-2.0, 2.3], [-4.5, 0.8]], speed: 1.3 },
      { on: 'Foar mem', actor: 'jelle', anim: 'look' },
      { on: 'Wat zei hij', actor: 'tammo', face: 'actor:jelle' },
      { on: 'Wat zei hij', dt: 0.2, actor: 'tammo', anim: 'shrug' },
      { on: 'Mevrouw Hoving', actor: 'bewaarder', walk: [[2.3, -0.7]], speed: 1.0 },
      { on: 'Mevrouw Hoving', dt: 0.1, actor: 'bewaarder', face: 'actor:tessa' },
      { on: 'Meneer Terpstra', actor: 'bewaarder', anim: 'point' },
      { on: 'En wie let', actor: 'tessa', anim: 'shake' },
      { on: 'Het museum', actor: 'bewaarder', anim: 'hips' },
    ],
    // 23-11 (CS-C06): Jelle die wegloopt van boven gevolgd: geen gespreksshot meer dat over de as tussen hem en Tessa springt
    shots: [{ on: 'Foar mem', shot: 'follow', target: 'jelle', dist: 3.2, side: 0.8, h: 3.4, fov: 40 }, { on: 19, shot: 'ots', from: 'jelle', target: 'tammo', dist: 1.9, side: 0.5, fov: 36 }],
    // akte 1 op eindniveau (23-11, cutscene-lint CS-R03): het slotbeeld komt nog tijdens haar lange regel over het museum; het kijkt op haar
    wide: { from: [-3.2, 3.0, 3.0], to: [-1.2, 2.4, 2.5], look: 'mid:jelle,bewaarder@1.2', endLook: 'bewaarder@1.4', fov: 52, until: 1 },
  };
}

// ------------------------------------------------------------------------------------------------
// the director

function resolveOn(on, lines) {
  if (on === 'end') return null;
  if (typeof on === 'number') return lines[on] ? on : -1;
  if (typeof on === 'string') return lines.findIndex((l) => l.text.startsWith(on));
  return -1;
}
const tspec = (i, dt = 0) => {
  const d = Math.round(dt * 100) / 100;
  if (i === 0 && d < 0) return 0;
  return d ? `L${i}${d > 0 ? '+' : '-'}${Math.abs(d)}` : `L${i}`;
};

const CAMS = {
  // behind the pair, looking at the NPC (or the pair's own speaker from the front)
  cut: (side, toward) => ({ shot: 'cut', at: toward ? [3.9, side * 0.9, 1.6] : [-1.7, side * 0.8, 1.55], look: 'speaker', fov: 30 }),
  dolly: (side, toward) => ({ shot: 'dolly', from: toward ? [3.0, side * 1.9, 1.5] : [-0.8, side * 2.4, 1.5], to: toward ? [2.0, side * 1.1, 1.55] : [0.4, side * 1.5, 1.55], look: 'speaker', fov: 34 }),
  orbit: (side, toward, start) => ({ shot: 'orbit', target: 'speaker', radius: 2.6, start, sweep: 38 * -side, h0: 1.5, h1: 1.8, look: 'speaker', fov: 38 }),
  // a high, wider angle that shows the street around the talkers (the coverage looked the same in every scene, #136)
  high: (side, toward) => ({ shot: 'cut', at: toward ? [4.6, side * 2.6, 2.8] : [-2.8, side * 2.4, 2.8], look: 'speaker', fov: 44 }),
  // a slow push-in on the face: the punch line of a speech
  close: (side, toward) => ({ shot: 'dolly', from: toward ? [3.4, side * 0.6, 1.6] : [-0.4, side * 1.6, 1.6], to: toward ? [2.6, side * 0.4, 1.62] : [0.4, side * 1.3, 1.62], look: 'speaker', fov: 25 }),
};

// A gesture that contradicts the speaker's own line (a nod on "Nee", a head shake on "Ja", CS-V04) becomes the matching one.
const NO_LINE = /^\s*(nee|nooit|niet)\b/i, YES_LINE = /^\s*(ja|zeker|natuurlijk|prima)\b/i;
export function gestureForText(anim, text) {
  if (anim === 'nod' && NO_LINE.test(text || '')) return 'shake';
  if (anim === 'shake' && YES_LINE.test(text || '')) return 'nod';
  return anim;
}

export function missionScene(key, lines, { looks = {}, spec: given = null } = {}) {
  const spec = given || SPECS[key] || MORE_SPECS[key];
  if (!spec || !lines || !lines.length) return null;
  const actors = {};
  for (const id of ['tammo', 'tessa']) actors[id] = { ...DUO[id], ...((spec.duo || {})[id] || {}) };
  for (const id of ['tammo', 'tessa']) if (spec.duo && spec.duo[id] && spec.duo[id].road) actors[id].road = spec.duo[id].road;
  const meta = { tammo: { gest: DUO_GEST.tammo }, tessa: { gest: DUO_GEST.tessa } };
  for (const [id, c] of Object.entries(spec.cast || {})) {
    const look = looks[c.key];
    if (!look) return null;
    actors[id] = { look, at: c.at, face: c.face ?? 180, anim: c.anim || 'idle', speaker: c.key === 'jelmer' ? [look.name, 'Streamer'] : [look.name], gaze: 'speaker' };
    // #862: een verborgen inzittende met `road: '<prop>'` rijdt mee met het wegvolgende voertuig
    if (c.road) actors[id].road = c.road;
    meta[id] = { gest: c.gest || NPC_GEST, bg: !!c.bg, noauto: !!c.noauto };
  }
  const props = spec.props || {};
  const cues = [];
  if (spec.solo) { const away = spec.solo === 'tammo' ? 'tessa' : 'tammo'; cues.push({ t: 0, actor: away, hide: true }); meta[away].noauto = true; }
  for (const o of spec.open || []) cues.push({ t: 0, ...o });
  for (const [id, c] of Object.entries(spec.cast || {})) if (c.carry) cues.push({ t: 0, actor: id, carry: c.carry });

  const speakerActor = (name) => {
    for (const [id, a] of Object.entries(actors)) if ([].concat(a.speaker || []).includes(name)) return id;
    return null;
  };
  const primary = Object.keys(actors).filter((id) => !meta[id].bg && !meta[id].noauto);
  const gi = {};
  const turned = {};
  const beats = (spec.beats || []).map((b) => ({ ...b, idx: resolveOn(b.on, lines) })).filter((b) => b.idx !== -1);
  const shotAt = new Map();
  for (const s of spec.shots || []) { const i = resolveOn(s.on, lines); if (i != null && i >= 0) shotAt.set(i, s); }

  // gestures and reactions, line by line
  lines.forEach((l, i) => {
    const me = speakerActor(l.speaker);
    if (!me || meta[me].noauto) return;
    const g = meta[me].gest;
    gi[me] = gi[me] || 0;
    let anim = g[gi[me]++ % g.length];
    if (l.text.length < 22 && anim !== 'talk') anim = 'talk';
    cues.push({ t: tspec(i), actor: me, anim: gestureForText(anim, l.text) });
    // #1146 (R-21): the speaker turns to the one he answers (the last other speaker), so nobody talks with his back to the listener
    const answers = lines.slice(0, i).reverse().map((q) => speakerActor(q.speaker)).find((a) => a && a !== me) || lines.slice(i + 1).map((q) => speakerActor(q.speaker)).find((a) => a && a !== me);
    // spec.earlyTurn (s): listeners turn to the next speaker that long before his line, so the over-the-shoulder camera (which stands behind
    // the listener's facing) is already where it stays and does not drift over the axis while the body turns
    const early = i > 0 ? -(spec.earlyTurn || 0) : 0;
    if (answers && turned[me] !== answers) { turned[me] = answers; cues.push({ t: tspec(i, early + 0.05), actor: me, face: 'actor:' + answers }); }
    for (const o of primary) {
      if (o === me) continue;
      cues.push({ t: tspec(i, early), actor: o, face: 'actor:' + me });
      cues.push({ t: tspec(i, 0.15), actor: o, anim: i % 2 ? 'nod' : 'idle' });
    }
  });
  for (const b of beats) {
    const { on, dt, idx, ...cue } = b;
    // CS-V04: the speaker never nods on his own "Nee" (or shakes his head on his own "Ja")
    if (idx != null && lines[idx] && cue.actor && cue.actor === speakerActor(lines[idx].speaker)) cue.anim = gestureForText(cue.anim, lines[idx].text);
    cues.push({ t: idx == null ? 'end' : tspec(idx, dt || 0), ...cue });
  }

  // pose clips (cuegestures.js, #955): the speaker and the listeners get a gesture that fits the line instead of a plain nod; a beat the
  // author wrote for that actor around that line wins (nothing is added within 2 s of it)
  if (!spec.noClips) {
    const authored = {};
    for (const b of beats) if (b.actor && (b.anim || b.walk || b.sit !== undefined) && b.idx != null && lines[b.idx]) (authored[b.actor] = authored[b.actor] || []).push(lines[b.idx].at + (b.dt || 0));
    // a held clip (kneeling, crouching) that a beat started stays until that actor's next 'stop' or walk: nothing is laid over it
    const held = {};
    const bt = beats.filter((b) => b.actor && b.idx != null && lines[b.idx]).map((b) => ({ ...b, tt: lines[b.idx].at + (b.dt || 0) })).sort((x, y) => x.tt - y.tt);
    bt.forEach((b, k) => {
      if (!isHoldClip(b.anim)) return;
      const end = bt.slice(k + 1).find((q) => q.actor === b.actor && (q.anim === 'stop' || q.walk));
      (held[b.actor] = held[b.actor] || []).push([b.tt, end ? end.tt : Infinity]);
    });
    lines.forEach((l, i) => {
      const me = speakerActor(l.speaker);
      for (const id of primary) {
        if ((held[id] || []).some(([a, z]) => l.at + 1 >= a && l.at < z)) continue;
        const role = id === me ? 'speaker' : 'listener';
        if ((authored[id] || []).some((q) => Math.abs(q - l.at) < 2)) continue;
        const c = autoClip(l.text, role, id, i, l.dur);
        if (c) cues.push({ t: tspec(i, c.delay), actor: id, anim: c.anim, dur: c.dur, ...(c.mirror ? { mirror: true } : {}) });
      }
    });
  }

  // bystanders are never statues: now and then a glance, a shrug, a nod
  const endT = lines[lines.length - 1].at + lines[lines.length - 1].dur;
  const BG = ['look', 'shrug', 'nod', 'hips', 'idle', 'look'];
  Object.keys(actors).filter((id) => meta[id].bg).forEach((id, k) => {
    for (let t = 2.5 + k * 1.7, j = k; t < endT; t += 5.5 + (j++ % 3)) cues.push({ t: Math.round(t * 10) / 10, actor: id, anim: BG[j % BG.length] });
  });

  // #1325 (opt-in, spec.coverage 'ots'): the speaker from the front over the shoulder of the one he talks to (the last other speaker,
  // else the next), always on the same side of the line between the two (the sorted pair fixes the sign), so no axis jump and no
  // back of a head; a bystander (bg) is never the shoulder
  const otsShot = (i, me) => {
    const ander = (q) => { const a = speakerActor(q.speaker); return a && a !== me && actors[a] && !meta[a].bg ? a : null; };
    // spec.otsPartner { tessa: 'tammo' }: the shoulder of a fixed partner, for a set with a barrier (the loket glass: never film a customer from behind the clerk)
    const fixed = spec.otsPartner && spec.otsPartner[me] && actors[spec.otsPartner[me]] ? spec.otsPartner[me] : null;
    const other = fixed || lines.slice(0, i).reverse().map(ander).find(Boolean) || lines.slice(i + 1).map(ander).find(Boolean);
    if (!other) return null;
    const sign = [me, other].sort()[0] === me ? 1 : -1;
    return { shot: 'ots', from: other, target: me, dist: spec.otsDist ?? 1.7, side: sign * (spec.otsSide ?? 0.55), fov: 34 };
  };
  // #1325 (opt-in, spec.coverage 'front'): people side by side who look the same way (a bench, two crates, a counter): every camera on
  // their front side (spec.front: { f, h, lookH, fov } in the scene's local metres), the speaker in a single, now and then a two-shot
  const frontShot = (i, me, k) => {
    const fr = { f: 1.4, h: 1.6, lookH: 1.55, fov: 30, ...(spec.front || {}) };
    const s = actors[me].at[1];
    const ids = primary.filter((id) => actors[id] && actors[id].at);
    const mid = ids.reduce((m, id) => m + actors[id].at[1], 0) / (ids.length || 1);
    if (k % 3 === 2 && ids.length >= 2) return { shot: 'cut', at: [fr.f - 0.5, mid + (s - mid) * 0.3, fr.h + 0.1], look: `mid:${ids.slice(0, 2).join(',')}@${fr.lookH}`, fov: fr.fov + 12 };
    return { shot: 'cut', at: [fr.f, s + (s - mid) * 0.8, fr.h], look: `${me}@${fr.lookH}`, fov: fr.fov };
  };
  // camera: an establishing shot over the set, then coverage that follows the speaker
  const shots = [];
  const w = spec.wide;
  const first = w ? Math.min(w.until ?? 1, lines.length - 1) : 0;
  if (w) shots.push({ t: 0, shot: 'dolly', from: w.from, to: w.to, look: w.look, fov: w.fov || 48 });
  else shots.push({ t: 0, shot: 'orbit', target: 'mid:tammo,tessa@1.2', radius: 6.5, start: 200, sweep: 50, h0: 3, h1: 2.2, look: 'mid:tammo,tessa@1.2', fov: 46 });
  let lastT = -9, lastSpeaker = null, variant = 0, lastIdx = -1;
  lines.forEach((l, i) => {
    if (i < first && !shotAt.has(i)) return;
    if (spec.manual && !shotAt.has(i)) return;
    const me = speakerActor(l.speaker);
    const forced = shotAt.get(i);
    if (!forced && i === first && w && first === 0) return;
    // short exchanges stay in the shot; a new speaker or a long speech gets a new frame
    const same = me === lastSpeaker && me != null;
    if (!forced && l.at - lastT < (me != null && me !== lastSpeaker ? (spec.coverage === 'ots' ? 0.7 : 1.0) : 2.0) && i > 0) return; // a new speaker gets a frame at once (cutscenes_audit)
    if (!forced && same && l.dur < 4.5 && i - lastIdx < 3) return;
    const duoSide = 1; // one side of the axis for the whole scene (#1146: the camera does not jump over the line between the speakers)
    let shot;
    if (forced) { const { on, dt, ...rest } = forced; shot = { ...rest }; if (dt) shot.dt = dt; }
    else if (me == null) shot = { shot: 'cut', at: [[3.6, 0.6, 1.7], [3.2, -0.7, 1.6], [4.0, 0.1, 2.0]][i % 3], look: 'mid:tammo,tessa@1.3', fov: 40 };
    else if (spec.coverage === 'ots' && otsShot(i, me)) {
      shot = otsShot(i, me);
      // the same speaker over the same shoulder again: the wider variant, so the cut is not a jump cut
      const prev = shots[shots.length - 1];
      if (prev && prev.shot === 'ots' && prev.from === shot.from && prev.target === shot.target && prev.dist === shot.dist) shot = { ...shot, dist: 2.7, side: Math.sign(shot.side) * 1.0, fov: 42 };
    }
    else if (spec.coverage === 'front' && actors[me]) shot = frontShot(i, me, variant++);
    else {
      const k = variant++ % 5;
      const farSide = me === 'tammo' || me === 'tessa';
      shot = k === 0 ? CAMS.cut(duoSide, farSide) : k === 1 ? CAMS.dolly(duoSide, farSide) : k === 2 ? CAMS.orbit(duoSide, farSide, farSide ? -40 + (i % 4) * 25 : 150 + (i % 3) * 30) : k === 3 ? CAMS.high(duoSide, farSide) : CAMS.close(duoSide, farSide);
    }
    let dt = shot.dt || 0;
    delete shot.dt;
    // #1146 (R-12): the establishing shot lasts at least 0.9 s: the first frame of the coverage never starts earlier (no flicker)
    if (i === 0 && l.at + dt > 0.05 && l.at + dt < 1.25) dt = Math.round((1.25 - l.at) * 100) / 100;
    const t = tspec(i, dt);
    shots.push({ t, ...shot });
    lastT = l.at + dt; lastSpeaker = me; lastIdx = i;
  });
  // direction templates (cineshots.js, #955): { on, dt, tpl, hold, ...params } lays the shots of a template on that line; they replace the
  // automatic coverage inside their range (hold s, standard: the template plus 2.5 s), so a scene can cut shot-reverse-shot, push in on a
  // face or rush at a startled one without a camera that fights it
  for (const c of spec.cuts || []) {
    const idx = resolveOn(c.on, lines);
    if (idx == null || idx < 0) continue;
    const { on, dt, tpl, hold, ...params } = c;
    const t0 = lines[idx].at + (dt || 0);
    const subs = expandTemplate(tpl, params);
    const owned = hold ?? Math.max(...subs.map((q) => q.dt)) + 2.5;
    const num = (t) => (typeof t === 'number' ? t : (m => (m && lines[+m[1]] ? lines[+m[1]].at + (m[2] ? +m[2] : 0) : 0))(/^L(\d+)([+-][\d.]+)?$/.exec(t)));
    for (let i = shots.length - 1; i >= 0; i--) { const n = num(shots[i].t); if (n > 0.01 && n >= t0 - 0.05 && n < t0 + owned) shots.splice(i, 1); }
    shots.push(...placeTemplate(tpl, params, tspec(idx, dt || 0)));
  }
  // `free`: hand-made shots with their own time ('L0-2.2' = 2.2 s before line 0, or seconds), for a scene whose action runs outside the lines
  // (h14-perron: a long silent run-up before the first line; `shots` holds one shot per line, so it cannot say this)
  for (const q of spec.free || []) shots.push({ ...q });
  {
    const num2 = (t) => { if (typeof t === 'number') return t; const m = /^L(\d+)([+-][\d.]+)?$/.exec(t); return m && lines[+m[1]] ? lines[+m[1]].at + (m[2] ? +m[2] : 0) : 0; };
    shots.sort((a, b) => num2(a.t) - num2(b.t));
  }
  // the closing frame: back out to the street
  // the closing frame keeps the last speaker in view: the middle of the wide's look moves to the first subject and the last speaker (a mid: look takes two)
  const lastMe = spec.wide && speakerActor(lines[lines.length - 1].speaker);
  const wendLook = spec.wide && spec.wide.endLook ? spec.wide.endLook : (() => { const m = spec.wide && typeof spec.wide.look === 'string' ? /^mid:([^@]+)(@.+)?$/.exec(spec.wide.look) : null; return m && lastMe && !m[1].split(',').includes(lastMe) ? `mid:${m[1].split(',')[0]},${lastMe}${m[2] || ''}` : spec.wide && spec.wide.look; })();
  // het kijkpunt van het hogere slotbeeld 0,35 m lager: de mensen staan dan boven de ondertitel (CS-R04), niet erachter
  const zakKijk = (look) => (typeof look === 'string' ? look.replace(/@([\d.]+)$/,(m, h) => '@' + Math.max(0.6, +h - 0.35).toFixed(2)) : look);
  // 23-11 (akte 1 op eindniveau, cutscene-lint CS-C06): het slotbeeld begint als een echt wijd beeld boven de hoofden (minstens 3,3 m) en
  // klimt naar 4 m: een terugtrekkende kraan over de straat, geen gespreksshot op ooghoogte. Op ooghoogte stond hij in 7 van de 10
  // akte-1-scènes met een assprong aan de verkeerde kant van het duo.
  const wend = spec.wide ? { shot: 'dolly', from: [spec.wide.to[0] + 0.5, spec.wide.to[1], Math.max(spec.wide.to[2] + 0.3, 3.3)], to: [spec.wide.to[0] + 2.2, spec.wide.to[1] * 0.9, Math.max(spec.wide.to[2] + 1.2, 4.0)], look: zakKijk(wendLook), fov: spec.wide.fov || 48 } : null;
  const lastLine = lines[lines.length - 1];
  if (wend && !spec.manual && !spec.noEnd && lastLine.dur > 1.6) {
    // the closing frame comes at least a second (spec.closeGap: 1.25 keeps the shot before it above the 1.2 s of CS-C14) after the shot before it (#1146: no flicker on the last line)
    const prevAt = shots.reduce((m, q) => Math.max(m, typeof q.t === 'number' ? q.t : (m2 => (m2 && lines[+m2[1]] ? lines[+m2[1]].at + (m2[2] ? +m2[2] : 0) : 0))(/^L([0-9]+)([+-][0-9.]+)?$/.exec(q.t))), 0);
    shots.push({ t: tspec(lines.length - 1, Math.max(1.0, lastLine.dur - 1.4, Math.round((prevAt + (spec.closeGap ?? 1.25) - lastLine.at) * 100) / 100)), ...wend });
  }
  if (spec.cuts && spec.cuts.length) { const tn = (t) => { if (typeof t === 'number') return t; const m = /^L(\d+)([+-][\d.]+)?$/.exec(t); return m && lines[+m[1]] ? lines[+m[1]].at + (m[2] ? +m[2] : 0) : 0; }; shots.sort((x, y) => tn(x.t) - tn(y.t)); for (let i = shots.length - 1; i > 0; i--) if (tn(shots[i].t) - tn(shots[i - 1].t) < 0.05) shots.splice(i - 1, 1); }
  if (spec.recepten) {
    const tijd = (t) => { if (typeof t === 'number') return t; const m = /^L(\d+)([+-][\d.]+)?$/.exec(t); return m && lines[+m[1]] ? lines[+m[1]].at + (m[2] ? +m[2] : 0) : 0; };
    pasRecepten(spec.recepten, shots, cues, { lines, tspec, tijd, resolveOn: (on) => resolveOn(on, lines), speakerActor, actors });
  }
  splitLongShots(shots, lines, endT, (i, near) => {
    const me = speakerActor(lines[i].speaker);
    const pos = (q) => (q && (q.at || q.from)) || null;
    const apart = (c) => near.every((q) => { const a = pos(q), b = pos(c); return !a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.6; });
    // otsSplit (opt-in): a long line of a voice that is not in the scene (radio, phone) keeps the shot's own pair and side, tight then wide
    if (me == null && spec.otsSplit && near[0] && near[0].shot === 'ots') { const { t, on, dt, ...o } = near[0]; return o.dist >= 2.5 ? { ...o, dist: 1.7, side: Math.sign(o.side) * 0.55, fov: 34 } : { ...o, dist: 2.7, side: Math.sign(o.side) * 1.0, fov: 42 }; }
    if (me == null) { const offs = [[3.6, 0.6, 1.7], [3.2, -0.7, 1.6], [4.0, 0.1, 2.0], [4.4, -1.2, 2.3]].map((at) => ({ shot: 'cut', at, look: 'mid:tammo,tessa@1.3', fov: 40 })); return offs.find(apart) || offs[3]; }
    // #1325: in ots-coverage a long line gets a wider over-the-shoulder on the same side (no axis jump, no jump cut)
    if (spec.coverage === 'ots') { const o = otsShot(i, me); if (o) return { ...o, dist: 2.7, side: Math.sign(o.side) * 1.0, fov: 42 }; }
    if (spec.coverage === 'front' && actors[me]) return frontShot(i, me, 2);
    const duoSide = 1; // one side of the axis for the whole scene (#1146: the camera does not jump over the line between the speakers)
    const far = me === 'tammo' || me === 'tessa';
    // a pose that differs from the shots around it (no jump cut): the first candidate that stands more than 0.6 m from both
    const cands = [CAMS.high(duoSide, far), CAMS.cut(duoSide, far), CAMS.high(-duoSide, far), CAMS.cut(-duoSide, far), CAMS.orbit(duoSide, far, far ? -40 + (i % 4) * 25 : 150 + (i % 3) * 30)];
    return cands.find(apart) || cands[cands.length - 1];
  });
  drift(shots, lines, endT + 1);
  // OPT-IN direction engine (cutdirector.js): only a spec with `direct` gets its coverage from semantic data (who speaks to whom, emotion, kind
  // of line); no existing scene has it. `direct: { lines: [{ on, emotion, kind, to, humor }], wide? }`; `wide` falls back to the spec's own wide.
  let humor = null;
  if (spec.direct) {
    const dl = lines.map((l) => ({ speaker: speakerActor(l.speaker), to: null, emotion: 'neutral', kind: 'line', at: l.at, dur: l.dur, text: l.text, humor: false }));
    for (const h of spec.direct.lines || []) {
      const idx = resolveOn(h.on, lines);
      if (idx != null && idx >= 0) { const { on, ...rest } = h; Object.assign(dl[idx], rest); }
    }
    const d = directDialogue({ lines: dl, actors: primary, wide: spec.direct.wide || spec.wide || null });
    if (d.shots.length) { shots.length = 0; shots.push(...d.shots); }
    humor = d.humor;
  }
  // as-sprongen hersteld (shotFix, cineshots.js): vervangt de gegenereerde shots met dezelfde t
  if (spec.shotFix) applyShotFix(shots, spec.shotFix);
  // licht per shot (#1323, shotlight.js): `lights: [{ on, dt, light }]` geldt vanaf de eerste snee op of na dat moment tot de volgende
  // ingang; een shot met een eigen `light` (shotFix, shots) houdt dat. `spec.light` is het licht van de hele scène (def.light).
  if (spec.lights && spec.lights.length) {
    const tn = (t) => { if (typeof t === 'number') return t; const m = /^L(\d+)([+-][\d.]+)?$/.exec(t); return m && lines[+m[1]] ? lines[+m[1]].at + (m[2] ? +m[2] : 0) : 0; };
    const keys = spec.lights.map((q) => { const idx = q.on === 0 || q.t === 0 ? 0 : resolveOn(q.on, lines); return { at: q.t !== undefined ? q.t : idx == null || idx < 0 ? null : lines[idx].at + (q.dt || 0), light: q.light }; })
      .filter((q) => q.at != null).sort((a, b) => a.at - b.at);
    for (const s of shots) {
      if (s.light !== undefined) continue;
      const t = tn(s.t);
      let cur;
      for (const q of keys) if (q.at <= t + 0.05) cur = q.light;
      if (cur !== undefined) s.light = cur;
    }
  }
  // an effect is placed on a line (`on`, with `dt`) or at a scene time (`t`, e.g. a name card at 1.0 s; before #1138 such an fx was dropped)
  const fx = (spec.fx || []).flatMap((f) => {
    if (f.on === undefined && f.t !== undefined) return [{ ...f }];
    const idx = resolveOn(f.on, lines);
    if (idx === -1) return [];
    const { on, dt, ...rest } = f;
    return [{ t: idx == null ? 'end' : tspec(idx, dt || 0), ...rest }];
  });
  return { id: 'story-' + key, actors, props, cues, shots, ...(spec.light ? { light: spec.light } : {}), ...(humor && humor.length ? { humor } : {}), ...(spec.set ? { set: spec.set } : {}), ...(spec.crowd ? { crowd: spec.crowd } : {}), ...(fx.length ? { fx } : {}) };
}

// Het paar praat op de bank van de rondvaartboot (boatdeck.js): zittend onder het glazen dak, de camera op zithoogte aan de boegkant.
// Het anker (f = naar de boeg, s = bakboord) ligt op de bank en z op de vloer van de romp. Staan zou het hoofd door het dak steken (1,6 m).
// Een vaste cameralijn per regel (manual), alle camera's aan één kant van de as tussen de twee, onder het dak (hoogste punt 1,15 m boven de vloer).
const BENCH_SIT = 0.27; // het zitvlak van de bank boven de vloer (boatdeck.js benchPlan().seat)
export function benchSpec(lines) {
  // regel 0 hoort bij de brede opening; daarna wisselt een korte opname met een zachte dolly
  const shots = lines.map((l, i) => (i % 2
    ? { on: i, shot: 'dolly', from: [3.0, 0.9, 1.05], to: [2.3, 0.55, 1.0], look: 'speaker', fov: 32 }
    : { on: i, shot: 'cut', at: [2.2, 0.15 - (i % 4 ? 0.2 : 0), 1.0], look: 'speaker', fov: 30 })).slice(1);
  return {
    cast: {},
    props: {},
    duo: { tammo: { at: [0, 0.5], face: 0, sit: BENCH_SIT, anim: 'idle' }, tessa: { at: [0, -0.5], face: 0, sit: BENCH_SIT, anim: 'idle' } },
    open: [],
    beats: [],
    manual: true,
    shots,
    wide: { from: [4.6, 1.6, 1.5], to: [3.0, 0.6, 1.1], look: 'mid:tammo,tessa@0.9', fov: 46, until: 0 },
  };
}

// Het paar op de zitplaatsen van een kleine boot (boatdeck.js deckPlan 'seats': kano, kajak, SUP, skiff, acht, roeiboot, dinghy): iedereen op
// zijn eigen plek (boatSeats), de camera langs de zijkant op zithoogte, de lijven blijven naar voren of achter (alleen het hoofd draait).
export function seatsSpec(lines, plan) {
  const [a, b] = plan.seats;
  const deg = (r) => Math.round(((r || 0) * 180) / Math.PI);
  const sitOf = (st) => Math.max(0.08, Math.round((st.y - plan.floor) * 100) / 100);
  const mx = (a.x + b.x) / 2, mz = -(a.z + b.z) / 2;
  const d = Math.max(2.6, Math.hypot(a.x - b.x, a.z - b.z) * 1.1 + 1.8);
  const shots = lines.map((l, i) => ({ on: i, shot: 'cut', at: [mx + (i % 2 ? 0.6 : -0.4), mz + d * (i % 3 ? 0.9 : 1.05), 1.1], look: 'speaker', fov: 32 })).slice(1);
  return {
    cast: {},
    props: {},
    duo: { tammo: { at: [a.x, -a.z], face: deg(a.face), sit: sitOf(a), anim: 'idle' }, tessa: { at: [b.x, -b.z], face: deg(b.face), sit: sitOf(b), anim: 'idle' } },
    open: [],
    beats: [],
    manual: true,
    shots,
    wide: { from: [mx + d * 0.5, mz + d * 1.3, 1.7], to: [mx + 0.3, mz + d * 1.0, 1.2], look: 'mid:tammo,tessa@0.7', fov: 46, until: 0 },
  };
}

// A scene for lines that have no spec of their own (#352): the repeat of a mission's question (the `short` intro), the one line of
// a replay and the pair on a boat's deck. The NPC (when there is one) stands where the mission's NPCs do, the pair turns to
// whoever speaks, every line gets a gesture and a new frame. npc: { key, look } or null (the pair alone: a deck).
export function quickScene(lines, { npc = null, looks = {}, deck = false, plan = null } = {}) {
  const look = npc && (npc.look || looks[npc.key]);
  if (npc && !look) return null;
  if (deck === 'bench' || (deck === 'seats' && plan && plan.seats && plan.seats.length > 1)) {
    const def = missionScene(deck === 'bench' ? 'dek-bank' : 'dek-zitplaatsen', lines, { looks, spec: deck === 'bench' ? benchSpec(lines) : seatsSpec(lines, plan) });
    // de lijven blijven naar de boeg: wie op de bank zit draait alleen zijn hoofd (gaze: speaker). Met de romp naar elkaar toe raakten
    // hun knieën en handen elkaar en las de scène als hand in hand: een romantiek die het verhaal hier nog niet heeft.
    if (def) def.cues = def.cues.filter((c) => c.face === undefined);
    return def;
  }
  const spec = {
    cast: npc ? { npc: { key: npc.key, at: [2.8, 0.2], face: 190, anim: 'idle', gest: ['point', 'hips', 'talk', 'shrug'] } } : {},
    props: {},
    open: [{ actor: 'tessa', face: npc ? 'actor:npc' : 'actor:tammo' }, { actor: 'tammo', face: npc ? 'actor:npc' : 'actor:tessa' }],
    beats: npc ? [{ on: 0, dt: 0.2, actor: 'npc', walk: [[2.1, 0.2]], speed: 0.7 }] : [{ on: 0, dt: 0.3, actor: 'tessa', walk: [[0.5, -0.9]], speed: 0.5 }, { on: 0, dt: 0.3, actor: 'tammo', walk: [[0.5, 0.9]], speed: 0.5 }],
    shots: [],
    wide: deck
      ? { from: [-4.2, 3.4, 2.6], to: [-2.6, 2.6, 2.0], look: 'mid:tammo,tessa@1.2', fov: 46, until: 1 }
      : { from: [-3.6, 3.6, 2.9], to: [-1.8, 2.6, 2.2], look: npc ? 'mid:npc,tessa@1.2' : 'mid:tammo,tessa@1.2', fov: 48, until: 1 },
  };
  return missionScene(deck ? 'dek' : 'kort', lines, { looks: npc ? { [npc.key]: look } : looks, spec });
}

// #1146 (R-12): a shot never runs longer than HOLD_MAX seconds: a long speech or a long establishing dolly gets a second angle in the
// middle (the lint caps a close at 8 s and a medium at 10 s). `pick(i)` gives the extra shot for line i, the line playing at that moment.
const HOLD_MAX = 7.2;
function splitLongShots(shots, lines, total, pick) {
  const at = (t) => {
    if (typeof t === 'number') return t;
    const m = /^L([0-9]+)(?:([+-])([0-9.]+))?$/.exec(t);
    if (!m || !lines[+m[1]]) return null;
    return lines[+m[1]].at + (m[2] ? (m[2] === '-' ? -1 : 1) * parseFloat(m[3]) : 0);
  };
  const extra = [];
  shots.forEach((s, k) => {
    const a = at(s.t);
    const b = k + 1 < shots.length ? at(shots[k + 1].t) : null;
    if (a == null || b == null || b - a <= HOLD_MAX) return;
    const parts = Math.ceil((b - a) / HOLD_MAX);
    for (let q = 1; q < parts; q++) {
      const mid = a + ((b - a) * q) / parts;
      let li = -1;
      lines.forEach((l, i) => { if (l.at <= mid) li = i; });
      if (li < 0) continue;
      extra.push({ t: tspec(li, Math.round((mid - lines[li].at) * 100) / 100), ...pick(li, [s, shots[k + 1]]) });
    }
  });
  if (!extra.length) return;
  shots.push(...extra);
  shots.sort((x, y) => at(x.t) - at(y.t));
}

// Rhythm rule (#136): a camera never holds still longer than ~6 s. A fixed cut that runs long gets a slow push-in
// (0.4 m toward the middle and a touch lower), so the shot keeps its frame but is never a still photo.
const DRIFT_AFTER = 6;
function drift(shots, lines, total) {
  const at = (t) => {
    if (typeof t === 'number') return t;
    const m = /^L(\d+)(?:([+-])([\d.]+))?$/.exec(t);
    if (!m || !lines[+m[1]]) return null;
    return lines[+m[1]].at + (m[2] ? (m[2] === '-' ? -1 : 1) * parseFloat(m[3]) : 0);
  };
  shots.forEach((s, i) => {
    if (s.shot !== 'cut' || !Array.isArray(s.at) || s.at.length !== 3) return;
    const a = at(s.t), b = i + 1 < shots.length ? at(shots[i + 1].t) : total;
    if (a == null || b == null || b - a <= DRIFT_AFTER) return;
    const [f, l, h] = s.at;
    const k = Math.max(0.4, (b - a) * 0.075) / Math.max(0.5, Math.hypot(f, l)); // a longer shot pushes in further, so the eased start and end do not read as still
    const { at: _at, ...rest } = s;
    shots[i] = { ...rest, shot: 'dolly', from: [f, l, h], to: [f - f * k, l - l * k, h - 0.08] };
  });
}
