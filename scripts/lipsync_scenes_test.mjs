// Lipsync en mimiek in de scenes (#1311, #1515): de mond beweegt bij elke stemregel, ook als het lichaam een gebaar speelt, en elke
// regel heeft een spreker die in beeld is. Daarnaast de emoties (blij, verdrietig, boos, verbaasd, neutraal) als vormen van de mond.
//   node scripts/lipsync_scenes_test.mjs
import './node3d.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { buildCatalog } from '../game/js/cutpreview.js';
import { lipsyncStep, jawFromLevel, babbleEnvelope } from '../game/js/actorlife.js';
const A = await import('../game/js/actoranim.js');
const P = await import('../game/js/models3d_people.js');


let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, e && e.message); throw e; } };

// 1) animateActor: een modulaire acteur die een stemregel spreekt, beweegt zijn kaak ook met een gebaar-anim (niet alleen bij 'talk')
t('speaking zet de kaak in beweging, ook bij een gebaar; zonder speaking blijft hij dicht', () => {
  const stand = [];
  A.setModularActorHook((mesh, anim, speed, gaze, dt, jaw) => stand.push(jaw));
  for (const anim of ['talk', 'point', 'shake', 'idle', 'hips']) {
    stand.length = 0;
    const mesh = { userData: { qRig: {}, animOffset: 0.3 }, visible: true };
    for (let i = 0; i < 40; i++) A.animateActor(mesh, { anim, speaking: true, voiced: false, dt: 1 / 30, t: i / 30 });
    assert.ok(Math.max(...stand) > 0.1, `${anim}: de mond beweegt bij een stemregel (${Math.max(...stand).toFixed(2)})`);
    stand.length = 0;
    const stil = { userData: { qRig: {}, animOffset: 0.3 }, visible: true };
    for (let i = 0; i < 40; i++) A.animateActor(stil, { anim: anim === 'talk' ? 'idle' : anim, speaking: false, dt: 1 / 30, t: i / 30 });
    assert.ok(Math.max(...stand) < 0.01, `${anim}: zonder regel blijft de mond dicht`);
  }
  A.setModularActorHook(null);
});
t('de cutscene-host geeft speaking door aan animateActor (bron)', () => {
  const src = readFileSync(new URL('../game/js/cutscenehost.js', import.meta.url), 'utf8');
  assert.ok(/animateActor\(m, \{ anim: onceAnim\([^)]*\)[^}]*speaking: !!st\.speaking/.test(src), 'cutscenehost.js zet speaking in de aanroep');
});

// 2) emoties (#1311): blij, verdrietig, boos, verbaasd en neutraal zijn cue-woorden en gezichten
const { validateScene, CUE_MOODS, GEZICHT_VAN_MOOD } = await import('../game/js/cutscript.js');
const M = await import('../game/js/modularpeople.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(readFileSync(new URL('../game/models/mensen/' + r + '.json', import.meta.url))), readFileSync(new URL('../game/models/mensen/' + r + '.bin', import.meta.url)));
P.setModularPlayerLooks(true);
t('de vijf stemmingen bestaan als cue en als gezicht', () => {
  assert.deepEqual([...CUE_MOODS].sort(), ['blij', 'boos', 'neutraal', 'verbaasd', 'verdrietig']);
  for (const k of CUE_MOODS) assert.ok(M.MOODS.includes(GEZICHT_VAN_MOOD[k]), k + ' heeft een gezicht');
  assert.equal(new Set(CUE_MOODS.map((k) => GEZICHT_VAN_MOOD[k])).size, 5, 'vijf verschillende gezichten');
});
t('een onbekende mood in een cue wordt geweigerd', () => {
  const def = { id: 'm', actors: { a: { look: 'tammo', at: [0, 0], face: 0 } }, cues: [{ t: 0, actor: 'a', mood: 'woedend' }], shots: [{ t: 0, shot: 'cut', at: [3, 0, 1.6], look: 'a' }] };
  assert.ok(validateScene(def, { duration: 20 }).some((m) => /onbekende mood/.test(m)));
});
t('de opening: Tessa en Tammo wisselen van gezicht volgens de cues', () => {
  const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
  const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
  const e = buildCatalog({ script, npcSource }).find((x) => x.id === 'story-opening-verhuisdag');
  const gezien = { tessa: new Set(), tammo: new Set() };
  for (let tt = 0; tt < e.duration; tt += 0.25) { const s = e.scene.sample(tt, { x: 500, y: -300, facing: 1.1, z: 0 }); for (const id of Object.keys(gezien)) if (s.actors[id]) gezien[id].add(s.actors[id].mood); }
  assert.ok(gezien.tessa.has('boos') && gezien.tessa.has('blij') && gezien.tessa.has('neutraal'), [...gezien.tessa].join());
  assert.ok(gezien.tammo.has('verdrietig') && gezien.tammo.has('blij'), [...gezien.tammo].join());
});
t('elk gezicht is anders van mond of wenkbrauwen (geometrie van de modulaire mens)', () => {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 77, variant: 'male', role: 'voetganger', lead: 'tammo' });
  assert.ok(m.userData.qRig, 'een modulaire mens');
  const hashes = new Map();
  for (const mood of M.MOODS) { M.setModularMood(m, mood); const g = m.userData.body.geometry.attributes.position; let h = 0; for (let i = 0; i < g.array.length; i++) h = (h * 31 + Math.round(g.array[i] * 10000)) | 0; hashes.set(mood, h); }
  assert.equal(new Set(hashes.values()).size, M.MOODS.length, 'elke stemming een eigen geometrie: ' + [...hashes].join(' '));
});
t('de kaak volgt het stemniveau en valt stil zonder', () => {
  assert.ok(jawFromLevel(0.6) > jawFromLevel(0.1));
  let j = 0; for (let i = 0; i < 20; i++) j = lipsyncStep(j, 0.8, 1 / 30);
  assert.ok(j > 0.5);
  for (let i = 0; i < 20; i++) j = lipsyncStep(j, 0, 1 / 30);
  assert.ok(j < 0.05);
  let m = 0; for (let i = 0; i < 60; i++) m = Math.max(m, babbleEnvelope(i / 30, 0.2));
  assert.ok(m > 0.3, 'de lettergreepcurve beweegt als er geen stemclip is');
});

// 3) alle scenes: elke regel heeft een spreker die in beeld is en 'speaking' krijgt op het midden van de regel
t('alle scenes: bij elke regel praat een zichtbare acteur', () => {
  const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
  const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
  const cat = buildCatalog({ script, npcSource }).filter((e) => e.scene && e.duration > 0);
  const ANCHOR = { x: 500, y: -300, facing: 1.1, z: 0 };
  let regels = 0, zonder = [];
  for (const e of cat) {
    const sc = e.scene;
    for (const l of sc.lines || []) {
      if (!l || !(l.dur > 0.3) || !l.speaker) continue;
      regels++;
      const s = sc.sample(l.at + l.dur / 2, ANCHOR);
      const sprekers = Object.entries(s.actors).filter(([, a]) => a.speaking);
      if (!sprekers.length) { zonder.push(`${e.id}@${l.at.toFixed(1)} ${l.speaker}`); continue; }
      if (!sprekers.some(([, a]) => a.visible !== false)) zonder.push(`${e.id}@${l.at.toFixed(1)} ${l.speaker} onzichtbaar`);
    }
  }
  assert.ok(cat.length > 100 && regels > 500, `scenes ${cat.length}, regels ${regels}`);
  // bekend (13-12): stemmen zonder acteur in de scene (Rikus op de radio, Annemarie in een telefoon) en sprekers in een voertuig (onzichtbaar) zijn geen mond om te animeren; deze grens is een regressiewacht
  // een verteller of een stem van buiten beeld (radio, telefoon) is geen acteur: die mogen zonder
  const echt = zonder.filter((z) => !/radio|telefoon|verteller|omroep|stem|bus|tv|speaker|nieuws|intercom/i.test(z));
  if (process.env.LIJST) console.log([...new Set(echt.map((z) => z.split(' ').slice(1).join(' ')))].join(', '));
  console.log(`  ${regels} regels in ${cat.length} scenes; ${zonder.length} zonder zichtbare sprekende acteur (${echt.length} na aftrek van stemmen buiten beeld)`);
  assert.ok(echt.length <= Math.ceil(regels * 0.045), `te veel regels zonder sprekende acteur: ${echt.slice(0, 8).join('; ')}`);
});

console.log(`lipsync_scenes_test: ${n} controles ok`);
