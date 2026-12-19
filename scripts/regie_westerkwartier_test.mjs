// De regie van de Westerkwartier-stappen (game/js/cutscenes_westerkwartier.js, #1384) en de stadsstappen van gebied 2 (cutscenes_stad_gebied.js, #1383):
//   node scripts/regie_westerkwartier_test.mjs
// Zuiver, zonder spel. Wat dit bewaakt: elke nieuwe of herschreven reisstap van H7 heeft een scène (geen kale
// ondertitelregels); elke beat en shot vindt zijn regel, de scène bouwt, valideert en samplet; wie in de tekst spreekt staat in beeld
// (cast of de twee hoofdpersonen) of is een stem op de telefoon, de radio of de marifoon; de props bestaan; de scène heeft een vaste plek
// (`place`) die tegen de OSM-tegels van de provincie op een weg of kade ligt, niet in een gebouw of water, en waar elke figuur, prop en
// camera van de scène (langs het hele pad) buiten gebouwen en water blijft; het doel van de stap ligt niet in een gebouw of water en de
// scèneplek ligt binnen de straal van het doel. Zonder de OSM-tegels (data/cache/province, niet in git) slaat hij de kaartchecks over.
// Wat het niet ziet: hoe het eruitziet (Electron), de plekken bij Eelde, de Dollard en de dijk (geen tegel) en de woonkamerset.
import { readFileSync } from 'node:fs';
import { compileScene, validateScene } from '../game/js/cutscript.js';
import { MORE_SPECS as SPECS, missionScene } from '../game/js/cutscenes_akte1.js';
import '../game/js/cutscenes_westerkwartier.js';
import '../game/js/cutscenes_stad_gebied.js';
import { propKindIssue } from '../game/js/cutscenemodels.js';
import { PROP_KINDS } from '../game/js/cutscript.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';
import { wgsToWorld } from '../game/js/rdnew.js';
import { laadOmgeving, meet, osmDir } from './qa/plek_zoek.mjs';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const data = JSON.parse(read('game/storydata/script.json'));
const scene = (id) => data.scenes.find((s) => s.id === id);
const srcMission = read('game/js/missionstory.js');

// de stappen van dit werk (H7 tot en met H10) die een scène met regels hebben en nieuw of herschreven zijn
export const IDS = ['h7-rotonde', 'h7-pannenkoekenschip', 'h7-houtwal', 'h7w-voortuin', 'h7w-carnaval', 'h10s-straatkrant', 'h10s-beiaard']; // gebied 2 (19-12, #1383, #1384): ook de stad (cutscenes_stad_gebied.js)
// een stap die bewust een gesprek tijdens het rijden of lopen is (geen scène nodig): geen in dit werk
export const BEWUST_PRAAT = [];

const looks = {};
for (const m of srcMission.matchAll(/^ {2}(\w+): \{.*?name: '([^']+)'/gm)) looks[m[1]] = { name: m[2], shirt: 0x808080, skin: 0xd0a080 };
const NAME = { T: 'Tammo', A: 'Anita' };
const speakerName = (key, fallback) => NAME[key] || (looks[key] && looks[key].name) || fallback || key;
function linesOf(id) {
  const out = [];
  let t = 0.6;
  for (const l of scene(id).lines) {
    if (l.channel === 'app-stil') continue;
    const dur = Math.max(2.2, Math.min(8, 1.3 + l.text.length * 0.058));
    out.push({ speaker: speakerName(l.key, l.speaker), key: l.key, channel: l.channel, text: l.text, at: t, dur });
    t += dur + 0.1;
  }
  return { lines: out, total: t + 0.3 };
}

// --- de stappen en hun scènes ---------------------------------------------------------------------------------------------------
const stepOf = (id) => STEPS.find((s) => s.id === id);
for (const id of IDS) {
  const st = stepOf(id);
  ok(st, id + ' is een stap van de verhaallijn');
  if (!st) continue;
  ok(st.goal.type === 'reis' && st.goal.scene === id, id + ' is een reisstap met zijn eigen scène', `${st.goal.type}/${st.goal.scene}`);
  ok(scene(id) && scene(id).lines.length >= 6, id + ' heeft een scène met regels in script.json');
  ok(SPECS[id], id + ' heeft een regie (cutscenes_westerkwartier.js)');
}

// --- de regie op de echte regels ------------------------------------------------------------------------------------------------
for (const id of IDS) {
  const spec = SPECS[id];
  if (!spec) continue;
  const { lines, total } = linesOf(id);
  for (const b of spec.beats || []) if (typeof b.on === 'string') ok(lines.some((l) => l.text.startsWith(b.on)), id + ' beat vindt zijn regel', b.on);
  for (const s of spec.shots || []) if (typeof s.on === 'string') ok(lines.some((l) => l.text.startsWith(s.on)), id + ' shot vindt zijn regel', s.on);
  for (const [pid, p] of Object.entries(spec.props || {})) ok(!propKindIssue(p.kind) && PROP_KINDS.includes(p.kind), id + ' prop ' + pid + ' bestaat (' + p.kind + ')');
  for (const [cid, c] of Object.entries(spec.cast || {})) ok(looks[c.key], id + ' figuur ' + cid + ' heeft een uiterlijk (' + c.key + ')');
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
  for (let t = 0; t <= total; t += 0.1) {
    const s = sc.sample(t, anchor), c = s.camera;
    for (const v of [c.position.x, c.position.y, c.position.z, c.lookAt.x, c.lookAt.y, c.lookAt.z, c.fov]) if (!Number.isFinite(v)) finite = false;
    if (Math.hypot(c.position.x - anchor.x, c.position.y - anchor.y) > 45) near = false;
    for (const a of Object.values(s.actors)) for (const v of [a.x, a.y, a.a, a.gaze]) if (!Number.isFinite(v)) finite = false;
    if (prev) for (const [aid, a] of Object.entries(s.actors)) maxStep = Math.max(maxStep, Math.hypot(a.x - prev.actors[aid].x, a.y - prev.actors[aid].y));
    shotsSeen.add(c.shotIndex);
    prev = s;
  }
  ok(finite, id + ' samplet eindig');
  ok(near, id + ' camera blijft bij de set');
  ok(maxStep < 0.45, id + ' niemand springt', String(maxStep));
  ok(shotsSeen.size >= 3, id + ' de camera varieert', String(shotsSeen.size));
  // elke spreker staat in beeld (cast of een van de twee) of is een stem op een toestel; de anderen staan er niet
  const inBeeld = new Set(['Tammo', 'Anita', ...(spec.stemmen || []), ...Object.values(spec.cast || {}).map((c) => looks[c.key] && looks[c.key].name)]);
  for (const l of lines) {
    const stem = ['radio', 'telefoon'].includes(l.channel);
    ok(inBeeld.has(l.speaker) || stem, id + ': ' + l.speaker + ' spreekt maar staat niet in beeld en is geen stem op een toestel', l.text);
    const s = sc.sample(l.at + 0.5, anchor);
    if (l.speaker === 'Tammo') ok(s.speakerActor === 'tammo', id + ' Tammo spreekt', l.text);
    else if (l.speaker === 'Anita') ok(s.speakerActor === 'tessa', id + ' Tessa spreekt', l.text);
  }
  // een bewerkte tekst breekt de scène niet
  const edited = lines.map((l, i) => ({ ...l, text: 'Bewerkte regel ' + i }));
  const d2 = missionScene(id, edited, { looks });
  ok(d2 && validateScene(d2, { lines: edited, duration: total }).length === 0, id + ' valideert ook met bewerkte regels');
}

// --- de plekken op de echte kaart -----------------------------------------------------------------------------------------------------
const dir = osmDir();
const facingRad = (deg) => (deg * Math.PI) / 180; // place.facing: graden, de wereldhoek van de scène (zelfde veld als H4-H6)
const mPerLat = 111320;
for (const id of IDS) {
  const spec = SPECS[id], st = stepOf(id);
  if (!spec || !st) continue;
  if (spec.set) { ok(!spec.place, id + ' speelt in een binnenset en heeft dus geen buitenplek'); continue; }
  const pl = spec.place;
  ok(pl && Array.isArray(pl.at) && Number.isFinite(pl.at[0]) && Number.isFinite(pl.at[1]) && Number.isFinite(pl.facing), id + ' heeft een vaste scèneplek');
  if (!pl) continue;
  const [gx, gy] = wgsToWorld(st.goal.at[0], st.goal.at[1]);
  const [px, py] = wgsToWorld(pl.at[0], pl.at[1]);
  const afstand = Math.hypot(gx - px, gy - py);
  ok(afstand <= Math.min(st.goal.r, 150) + 1, id + ': de scèneplek ligt bij het doel van de stap', `${Math.round(afstand)} m`);
  if (!dir) continue;
  const env = laadOmgeving(pl.at[0], pl.at[1], 160, dir);
  if (!env || (!env.gebouwen.length && !env.water.length && env.wegen.length < 2)) { console.log('  (geen tegel bij', id, '- kaartchecks overgeslagen)'); continue; } // alleen zonder kaartdata: een kade aan een meer heeft geen gebouwen
  const m0 = meet(env, [0, 0]);
  ok(!m0.gebouw && !m0.water, id + ': de plek ligt niet in een gebouw of water');
  ok(m0.weg <= 10, id + ': een weg of kade binnen 10 m van de plek', `${m0.weg.toFixed(0)} m`);
  ok(m0.gevel >= 6, id + ': minstens 6 m tot een gevel', `${m0.gevel.toFixed(0)} m`);
  // het doel zelf: niet in een gebouw of water
  const mg = meet(env, [gx - px, -(gy - py)]);
  ok(!mg.gebouw && !mg.water, id + ': het doel van de stap ligt niet in een gebouw of water');
  // elke figuur en prop en de camera over het hele pad: buiten gebouwen en (voor figuren) buiten water
  const { lines, total } = linesOf(id);
  const def = missionScene(id, lines, { looks });
  if (!def) continue;
  const sc = compileScene(def, { lines, duration: total });
  const anchor = { x: 0, y: 0, facing: facingRad(pl.facing), z: 0 };
  const lok = (x, y) => [x, -y]; // wereld (y zuid) -> OSM lokaal (y noord)
  let slecht = [];
  for (let t = 0; t <= total; t += 0.5) {
    const s = sc.sample(t, anchor);
    for (const [aid, a] of Object.entries(s.actors)) { if (a.visible === false) continue; const m = meet(env, lok(a.x, a.y)); if (m.gebouw || m.water) slecht.push(`${aid}@${t.toFixed(1)}${m.gebouw ? ' in gebouw' : ' in water'}`); }
    for (const [pid, p] of Object.entries(s.props || {})) { if (p.visible === false) continue; const m = meet(env, lok(p.x, p.y)); if (m.gebouw) slecht.push(`prop ${pid}@${t.toFixed(1)} in gebouw`); }
    const c = s.camera.position; const mc = meet(env, lok(c.x, c.y));
    if (mc.gebouw) slecht.push(`camera@${t.toFixed(1)} in gebouw`);
  }
  ok(slecht.length === 0, id + ': niets en niemand staat in een gebouw of water', [...new Set(slecht)].slice(0, 4).join(', '));
}
console.log(`regie_westerkwartier_test: ${n - fails}/${n} ok${dir ? '' : ' (zonder OSM-tegels: kaartchecks overgeslagen)'}`);
if (fails) process.exit(1);
