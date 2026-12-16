// De reisscènes van H1 tot en met H3 (regie 28-11, #1404, #1406):  node scripts/cutscenes_h1h3_test.mjs
// Zuiver, zonder spel en zonder kaart. Wat dit bewaakt: elke stap uit H1 tot H3 die een reisscène had zonder regie heeft nu een spec; de spec
// bouwt, valideert en samplet op de echte regels; elke beat en elke forced shot vindt zijn regel; elke spreker staat in beeld (de radio van
// Rikus is een prop); alle props bestaan in het register; de scène heeft een eigen plek die op het doel van de stap ligt; een bewerkte
// tekst breekt de scène niet. Wat het niet ziet: hoe het eruitziet (Electron) en of de plek op de echte kaart op land ligt
// (scripts/regie_plekken_test.mjs toetst dat met de tegels).
import { readFileSync } from 'node:fs';
import { compileScene, validateScene, PROP_KINDS } from '../game/js/cutscript.js';
import { sceneSpec, missionScene } from '../game/js/cutscenes_akte1.js';
import { H1H3_SCENES } from '../game/js/cutscenes_h1h3.js';
import { propKindIssue } from '../game/js/cutscenemodels.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';
import { wgsToWorld } from '../game/js/rdnew.js';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const data = JSON.parse(read('game/storydata/script.json'));
const scene = (id) => data.scenes.find((s) => s.id === id);
const srcMission = read('game/js/missionstory.js');

const looks = {};
for (const m of srcMission.matchAll(/^ {2}(\w+): \{.*?name: '([^']+)'/gm)) looks[m[1]] = { name: m[2], shirt: 0x808080, skin: 0xd0a080 };
const NAME = { T: 'Tammo', A: 'Anita' };
function linesOf(id) {
  const out = [];
  let t = 0.6;
  for (const l of scene(id).lines) {
    if (l.channel === 'app-stil') continue;
    const dur = Math.max(2.2, Math.min(8, 1.3 + l.text.length * 0.058));
    out.push({ speaker: NAME[l.key] || (looks[l.key] && looks[l.key].name) || l.key, text: l.text, at: t, dur });
    t += dur + 0.1;
  }
  return { lines: out, total: t + 0.3 };
}
// een stem zonder lichaam
const RADIO_VOICES = new Set(['Rikus', 'Jelle Terpstra']); // een radio in beeld (Rikus) en een telefoonstem (Jelle in N4: Tessa neemt op)

ok(H1H3_SCENES.length === 18, 'achttien scènes in H1 tot H3 (elf van de hoofdlijn, vijf van het gebied stad, twee van de stad vervolg)', String(H1H3_SCENES.length));
for (const id of H1H3_SCENES) {
  const spec = sceneSpec(id);
  ok(spec, id + ' heeft een regie (cutscenes_h1h3.js)');
  if (!spec) continue;
  const step = STEPS.find((s) => s.id === id);
  ok(step && step.goal.type === 'reis' && step.goal.scene === id, id + ' is een reisstap die zijn eigen scène speelt');
  ok(scene(id) && scene(id).lines.length >= 7, id + ' heeft zijn regels in script.json');
  const { lines, total } = linesOf(id);

  // beats en shots vinden hun regel (een nummer of het begin van de tekst)
  for (const b of spec.beats) {
    if (typeof b.on === 'string') ok(lines.some((l) => l.text.startsWith(b.on)), id + ' beat vindt zijn regel', b.on);
    else if (typeof b.on === 'number') ok(b.on >= 0 && b.on < lines.length, id + ' beat-regel bestaat', String(b.on));
  }
  for (const s of spec.shots || []) {
    if (typeof s.on === 'string') ok(lines.some((l) => l.text.startsWith(s.on)), id + ' shot vindt zijn regel', s.on);
    else ok(s.on >= 0 && s.on < lines.length, id + ' shot-regel bestaat', String(s.on));
  }
  for (const [pid, p] of Object.entries(spec.props || {})) ok(!propKindIssue(p.kind) && PROP_KINDS.includes(p.kind), id + ' prop ' + pid + ' bestaat (' + p.kind + ')');

  // geregisseerd: wie spreekt staat in beeld, de rest van het script ook (de anderen eruit: geen cast zonder reden)
  const onStage = new Set(['Tammo', 'Anita', 'Tessa', ...Object.values(spec.cast || {}).filter((c) => !c.bg).map((c) => (looks[c.key] || {}).name)]);
  for (const sp of new Set(lines.map((l) => l.speaker))) ok(onStage.has(sp) || RADIO_VOICES.has(sp), id + ' sprekers staan in beeld', sp);
  for (const [cid, c] of Object.entries(spec.cast || {})) ok(looks[c.key], id + ' cast ' + cid + ' heeft een uiterlijk', c.key);
  ok(spec.coverage === 'ots', id + ' filmt de spreker over de schouder (geen achterhoofd)');
  ok(spec.fit && spec.fit.radii && spec.fit.radii.length, id + ' zoekt vrije grond');
  ok(spec.wide && spec.wide.from && spec.wide.to, id + ' opent met een wijd beeld');

  // een eigen plek op het doel van de stap
  const pl = spec.place && Array.isArray(spec.place.at) ? (([x, y]) => ({ at: { x, y } }))(wgsToWorld(spec.place.at[0], spec.place.at[1])) : null;
  ok(pl && typeof spec.place.facing === 'number', id + ' heeft een plek en een richting (place: { at, facing })');
  if (pl && step) {
    const [gx, gy] = wgsToWorld(step.goal.at[0], step.goal.at[1]);
    ok(Math.hypot(pl.at.x - gx, pl.at.y - gy) <= 40, id + ' de scèneplek ligt op het doel van de stap', Math.round(Math.hypot(pl.at.x - gx, pl.at.y - gy)) + ' m');
    ok(step.goal.r >= 200, id + ' de aankomststraal blijft ruim (geen vastloper)', String(step.goal.r));
  }

  const def = missionScene(id, lines, { looks });
  ok(def, id + ' bouwt');
  if (!def) continue;
  const issues = validateScene(def, { lines, duration: total });
  ok(issues.length === 0, id + ' valideert', issues.join(' | '));
  if (issues.length) continue;
  const sc = compileScene(def, { lines, duration: total });
  const anchor = { x: 500, y: -300, facing: 1.1, z: 0 };
  let finite = true, near = true, maxStep = 0, prev = null;
  const shotsSeen = new Set();
  let shown = 0, samples = 0;
  for (let t = 0; t <= total; t += 0.1) {
    const s = sc.sample(t, anchor), c = s.camera;
    for (const v of [c.position.x, c.position.y, c.position.z, c.lookAt.x, c.lookAt.y, c.lookAt.z, c.fov]) if (!Number.isFinite(v)) finite = false;
    if (Math.hypot(c.position.x - anchor.x, c.position.y - anchor.y) > 45) near = false;
    for (const a of Object.values(s.actors)) for (const v of [a.x, a.y, a.a, a.gaze]) if (!Number.isFinite(v)) finite = false;
    if (prev) for (const [aid, a] of Object.entries(s.actors)) maxStep = Math.max(maxStep, Math.hypot(a.x - prev.actors[aid].x, a.y - prev.actors[aid].y));
    shotsSeen.add(c.shotIndex);
    samples++;
    prev = s;
  }
  ok(finite, id + ' samplet eindig');
  ok(near, id + ' camera blijft bij de set');
  ok(maxStep < 0.45, id + ' niemand springt', String(maxStep));
  ok(shotsSeen.size >= 3, id + ' de camera varieert', String(shotsSeen.size));
  // elke spreker in de scène wordt gefilmd: op het moment van een regel staat hij in het kader (spreker van het kader = de spreker)
  for (const l of lines) {
    const s = sc.sample(l.at + 0.5, anchor);
    if (l.speaker === 'Tammo') ok(s.speakerActor === 'tammo', id + ' Tammo spreekt', l.text);
    else if (l.speaker === 'Anita') ok(s.speakerActor === 'tessa', id + ' Tessa spreekt', l.text);
    else if (!RADIO_VOICES.has(l.speaker)) ok(s.speakerActor && s.speakerActor !== 'tammo' && s.speakerActor !== 'tessa', id + ' ' + l.speaker + ' spreekt zelf in beeld', l.text);
  }
  // een bewerkte tekst breekt de scène niet
  const edited = lines.map((l, i) => ({ ...l, text: 'Bewerkte regel ' + i }));
  const d2 = missionScene(id, edited, { looks });
  ok(d2 && validateScene(d2, { lines: edited, duration: total }).length === 0, id + ' valideert ook met bewerkte regels');
  void shown;
}

console.log(`cutscenes_h1h3_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
