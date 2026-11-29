// Hogeland en Veenkoloniën (29-11, #1382): elke nieuwe stap speelt als geregisseerde scène met sprekers in beeld.
//   node scripts/cutscenes_hogeland_test.mjs
// Zuiver, zonder spel en zonder kaart (de kaartcontrole staat in scripts/hogeland_plekken_test.mjs). Bewaakt: elke beat en elk shot vindt zijn regel; de scène bouwt, valideert en samplet eindig;
// elke spreker staat in de scène; elke prop bestaat; een bewerkte tekst breekt de scène niet; de vaste plek ligt binnen de aankomststraal van het reisdoel.
import { readFileSync } from 'node:fs';
import { compileScene, validateScene, PROP_KINDS } from '../game/js/cutscript.js';
import { MORE_SPECS as SPECS, SPECS as SPECS1, missionScene } from '../game/js/cutscenes_akte1.js';
import '../game/js/cutscenes_hogeland.js';
import { propKindIssue } from '../game/js/cutscenemodels.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';
import { HOGELAND_SCENES } from './lib/hogeland_scenes.mjs';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const data = JSON.parse(read('game/storydata/script.json'));
const scene = (id) => data.scenes.find((s) => s.id === id);
const src = read('game/js/missionstory.js');
const looks = {};
for (const m of src.matchAll(/^ {2}(\w+): \{.*?name: '([^']+)'/gm)) looks[m[1]] = { name: m[2], shirt: 0x808080, skin: 0xd0a080 };
const NAME = { T: 'Tammo', A: 'Anita' };
function linesOf(sceneId, from = 0) {
  const out = [];
  let t = 0.6;
  for (const l of scene(sceneId).lines.filter((q) => q.channel !== 'app-stil').slice(from)) {
    const dur = Math.max(2.2, Math.min(8, 1.3 + l.text.length * 0.058));
    out.push({ speaker: NAME[l.key] || (looks[l.key] && looks[l.key].name) || l.speaker, text: l.text, at: t, dur });
    t += dur + 0.1;
  }
  return { lines: out, total: t + 0.3 };
}

for (const { stap, key, scene: sc, from = 0 } of HOGELAND_SCENES) {
  const spec = SPECS[key] || SPECS1[key];
  ok(spec, `${stap}: regie ${key} bestaat`);
  if (!spec) continue;
  ok(scene(sc), `${stap}: scène ${sc} bestaat in het script`);
  if (!scene(sc)) continue;
  const { lines, total } = linesOf(sc, from);
  for (const b of spec.beats || []) if (typeof b.on === 'string') ok(lines.some((l) => l.text.startsWith(b.on)), `${key} beat vindt zijn regel`, b.on);
  for (const s of spec.shots || []) if (typeof s.on === 'string') ok(lines.some((l) => l.text.startsWith(s.on)), `${key} shot vindt zijn regel`, s.on);
  for (const [pid, p] of Object.entries(spec.props || {})) ok(!propKindIssue(p.kind) && PROP_KINDS.includes(p.kind), `${key} prop ${pid} bestaat (${p.kind})`);
  for (const [cid, c] of Object.entries(spec.cast || {})) ok(looks[c.key], `${key} figuur ${cid} (${c.key}) staat in de rolkaart`);
  const def = missionScene(key, lines, { looks });
  ok(def, `${key} bouwt`);
  if (!def) continue;
  const issues = validateScene(def, { lines, duration: total });
  ok(issues.length === 0, `${key} valideert`, issues.join(' | '));
  if (issues.length) continue;
  const comp = compileScene(def, { lines, duration: total });
  const anchor = { x: 500, y: -300, facing: 1.1, z: 0 };
  let finite = true, near = true, maxStep = 0, prev = null;
  const shotsSeen = new Set();
  for (let t = 0; t <= total; t += 0.1) {
    const s = comp.sample(t, anchor), c = s.camera;
    for (const v of [c.position.x, c.position.y, c.position.z, c.lookAt.x, c.lookAt.y, c.lookAt.z, c.fov]) if (!Number.isFinite(v)) finite = false;
    if (Math.hypot(c.position.x - anchor.x, c.position.y - anchor.y) > 45) near = false;
    for (const a of Object.values(s.actors)) for (const v of [a.x, a.y, a.a, a.gaze]) if (!Number.isFinite(v)) finite = false;
    if (prev) for (const [aid, a] of Object.entries(s.actors)) { if (a.visible !== false && prev.actors[aid].visible !== false) maxStep = Math.max(maxStep, Math.hypot(a.x - prev.actors[aid].x, a.y - prev.actors[aid].y)); }
    shotsSeen.add(c.shotIndex);
    prev = s;
  }
  ok(finite, `${key} samplet eindig`);
  ok(near, `${key} camera blijft bij de set`);
  ok(maxStep < 0.5, `${key} niemand springt`, String(maxStep));
  ok(shotsSeen.size >= 3, `${key} de camera varieert`, String(shotsSeen.size));
  // elke spreker staat in de scène en spreekt als de regel aan de beurt is
  for (const l of lines) {
    const s = comp.sample(l.at + 0.5, anchor);
    if (l.speaker === 'Tammo') ok(s.speakerActor === 'tammo', `${key} Tammo spreekt`, l.text);
    else if (l.speaker === 'Anita' || l.speaker === 'Tessa') ok(s.speakerActor === 'tessa', `${key} Tessa spreekt`, l.text);
    else if (l.speaker) {
      const aanwezig = Object.entries(def.actors).some(([, a]) => [].concat(a.speaker || []).includes(l.speaker));
      const stem = (scene(sc).lines.find((q) => q.text === l.text) || {}).channel;
      ok(aanwezig || stem === 'telefoon' || stem === 'radio', `${key} ${l.speaker} staat in de scène (of spreekt via telefoon of radio)`, l.text);
    }
  }
  const edited = lines.map((l, i) => ({ ...l, text: 'Bewerkte regel ' + i }));
  const d2 = missionScene(key, edited, { looks });
  ok(d2 && validateScene(d2, { lines: edited, duration: total }).length === 0, `${key} valideert ook met bewerkte regels`);
}

// --- de reisstappen: de plek staat vast en de scène wordt gespeeld door de stap zelf --------------------------------------------
const byId = new Map(STEPS.map((s) => [s.id, s]));
for (const { stap, key, scene: sc0, from = 0 } of HOGELAND_SCENES) {
  const st = byId.get(stap);
  if (!st || !st.goal || st.goal.type !== 'reis' || st.goal.scene !== sc0) continue;
  const spec = SPECS[key];
  ok(spec.place && Array.isArray(spec.place.at) && spec.place.at.length === 2, `${stap}: de scène heeft een vaste plek (place.at)`);
  if (spec.place) ok(Math.hypot((spec.place.at[0] - st.goal.at[0]) * 111320, (spec.place.at[1] - st.goal.at[1]) * 66000) <= (st.goal.r || 300), `${stap}: de vaste plek ligt binnen de aankomststraal van het doel`);
}

console.log(`cutscenes_hogeland_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
