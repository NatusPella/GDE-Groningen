// H11 tot en met H16 en de nazomer (28-11): elke stap speelt als geregisseerde scène, als flatavond of heeft een bewuste reden.
//   node scripts/cutscenes_h11h16_test.mjs
// Zuiver, zonder spel en zonder kaart (de kaartcontrole staat in scripts/h11h16_plekken_test.mjs). Bewaakt: elke reisstap of avond van de
// slotlijn heeft een regie of een uitzondering met reden; elke beat en elk shot vindt zijn regel; elke prop en elke figuur bestaat; de scène bouwt,
// valideert en samplet eindig; de camera blijft binnen de maat; `place` is geldig; de stille seconden (lead, tail) zijn kort.
import { compileScene, validateScene, PROP_KINDS } from '../game/js/cutscript.js';
import { SPECS, MORE_SPECS } from '../game/js/cutscenes_akte1.js';
import '../game/js/cutscenes_akte5.js';
import { flatScene } from '../game/js/cutscenes.js';
import { propKindIssue } from '../game/js/cutscenemodels.js';
import { sceneIdsFor } from '../game/js/cutpreview.js';
import { scenePlace, headingToFacing } from '../game/js/scenespot.js';
import { STORY_STEPS } from '../game/js/storysteps.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';
import { H11H16_SCENES, THUISAVONDEN, RIT_OF_STIL, bouwScene, scriptEnLooks } from './lib/h11h16_scenes.mjs';

let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const { data, looks } = scriptEnLooks();
const scene = (id) => data.scenes.find((s) => s.id === id);
const spec = (k) => SPECS[k] || MORE_SPECS[k];

// --- elke stap van de slotlijn heeft een regie, een avond in de flat of een bewuste reden ------------------------------------------
const gedekt = new Set([...H11H16_SCENES.map((x) => x.stap), ...THUISAVONDEN.map((x) => x.stap), ...Object.keys(RIT_OF_STIL)]);
const sceneGedekt = new Set();
for (const k of new Set([...Object.keys(SPECS), ...Object.keys(MORE_SPECS)])) for (const id of sceneIdsFor(k)) sceneGedekt.add(id);
const stappen = STORY_STEPS.filter((s) => (typeof s.ch === 'number' && s.ch >= 11) || s.ch === 'nazomer');
for (const s of stappen) {
  const st = STEPS.find((q) => q.id === s.id);
  ok(st, `stap ${s.id} bestaat in de story`);
  if (!st) continue;
  if (st.kind === 'mission') {
    // een missie: minstens één van zijn scènes heeft regie (intro, outro of een scène erbinnen); de rest zijn gesprekken tijdens het spel (talk)
    const ids = (st.scenes || []).filter((id) => scene(id) && !['radio', 'telefoon'].includes(scene(id).vehicle));
    ok(ids.some((id) => sceneGedekt.has(id)), `missie ${s.id} heeft regie in minstens één scène`, ids.join(' '));
    continue;
  }
  ok(gedekt.has(s.id) || sceneGedekt.has((st.goal && st.goal.scene) || s.id), `stap ${s.id} heeft een regie of een bewuste reden`);
}
for (const [k, v] of Object.entries(RIT_OF_STIL)) ok(typeof v === 'string' && v.length > 30, `uitzondering ${k} heeft een reden`);

// --- de reisscènes ----------------------------------------------------------------------------------------------------------------
for (const { stap, key, scene: sc, from = 0 } of H11H16_SCENES) {
  const sp = spec(key);
  ok(sp, `${stap}: regie ${key} bestaat`);
  if (!sp) continue;
  ok(scene(sc), `${stap}: scène ${sc} bestaat in het script`);
  if (!scene(sc)) continue;
  const st = STEPS.find((q) => q.id === stap);
  ok(st && st.goal && (st.goal.scene === sc || (st.scenes || []).includes(sc)), `${stap}: de stap speelt scène ${sc}`);
  const b = bouwScene(key, sc, from, { lead: sp.lead != null ? sp.lead : 0.6, tail: sp.tail || 0 });
  for (const be of sp.beats || []) if (typeof be.on === 'string') ok(b.lines.some((l) => l.text.startsWith(be.on)), `${key} beat vindt zijn regel`, be.on);
  for (const sh of sp.shots || []) if (typeof sh.on === 'string') ok(b.lines.some((l) => l.text.startsWith(sh.on)), `${key} shot vindt zijn regel`, sh.on);
  for (const [pid, p] of Object.entries(sp.props || {})) ok(!propKindIssue(p.kind) && PROP_KINDS.includes(p.kind), `${key} prop ${pid} bestaat (${p.kind})`);
  for (const [cid, c] of Object.entries(sp.cast || {})) ok(looks[c.key], `${key} figuur ${cid} (${c.key}) staat in de rolkaart`);
  // elke spreker van de scène staat erin (de duo is er altijd)
  const sprekers = new Set(scene(sc).lines.filter((l) => l.channel !== 'app-stil').map((l) => l.key).filter((k) => k && !['T', 'A'].includes(k)));
  for (const k of sprekers) ok(Object.values(sp.cast || {}).some((c) => c.key === k), `${key}: spreker ${k} staat in de scène`);
  ok(b.def, `${key} bouwt`);
  if (!b.def) continue;
  const issues = validateScene(b.def, { lines: b.lines, duration: b.total });
  ok(issues.length === 0, `${key} valideert`, issues.join(' | '));
  if (issues.length) continue;
  const anchor = { x: 500, y: -300, facing: 1.1, z: 0 };
  let finite = true, near = true, ver = 0;
  for (let t = 0; t <= b.total; t += 0.25) {
    const s = b.comp.sample(t, anchor), c = s.camera;
    for (const v of [c.position.x, c.position.y, c.position.z, c.lookAt.x, c.lookAt.y, c.lookAt.z, c.fov]) if (!Number.isFinite(v)) finite = false;
    if (Math.hypot(c.position.x - anchor.x, c.position.y - anchor.y) > 45) near = false;
    for (const a of Object.values(s.actors)) { if (!Number.isFinite(a.x + a.y + a.a)) finite = false; ver = Math.max(ver, Math.hypot(a.x - anchor.x, a.y - anchor.y)); }
  }
  ok(finite, `${key} samplet eindig`);
  ok(near, `${key} houdt de camera binnen de maat`);
  ok(ver < 45, `${key}: niemand staat verder dan 45 m van het anker`, ver.toFixed(1));
  ok((sp.lead == null || (sp.lead >= 0 && sp.lead <= 8)) && (sp.tail == null || (sp.tail >= 0 && sp.tail <= 8)), `${key}: lead en tail zijn korte stiltes`);
  // de vaste plek: zonder `place` speelt de scène waar de speler staat
  const pl = scenePlace(sp, { tuinbankje: { x: 10, y: 20, a: 1 } });
  ok(pl && Number.isFinite(pl.x + pl.y), `${key} heeft een geldige plek (place)`);
  if (sp.place && sp.place.spot) ok(sp.place.fallback && scenePlace({ place: sp.place.fallback }), `${key}: een plek van het spel heeft een terugval op de kaart`);
}

// --- de plek: kompaskoers en spot -----------------------------------------------------------------------------------------------
ok(Math.abs(headingToFacing(90)) < 1e-9, 'oost is wereldhoek 0');
ok(Math.abs(headingToFacing(180) - Math.PI / 2) < 1e-9, 'zuid is wereldhoek +90 graden (y wijst naar het zuiden)');
ok(Math.abs(headingToFacing(0) + Math.PI / 2) < 1e-9, 'noord is wereldhoek -90 graden');
ok(scenePlace({ place: { spot: 'tuinbankje', fallback: { lat: 53.2, lon: 6.5 } } }, { tuinbankje: { x: 1, y: 2, a: 0.5 } }).x === 1, 'een spot van het spel wint van de terugval');
ok(scenePlace({ place: { spot: 'tuinbankje', fallback: { lat: 53.2, lon: 6.5 } } }, {}).x !== 1, 'zonder spot geldt de terugval');
ok(scenePlace({}) === null, 'zonder place geen vaste plek');

// --- de avonden in de flat --------------------------------------------------------------------------------------------------------
for (const { stap, variant, scene: sc } of THUISAVONDEN) {
  const st = STEPS.find((q) => q.id === stap);
  ok(st && st.homeScene && st.homeScene.variant === variant && st.homeScene.id === sc, `${stap}: de thuisavond kiest flatvariant ${variant}`);
  let t = 2.2;
  const NAME = { T: 'Tammo', A: 'Anita' };
  const lines = scene(sc).lines.filter((l) => l.channel !== 'app-stil').map((l) => { const dur = Math.max(1.6, Math.min(5, 0.8 + l.text.length * 0.055)); const o = { speaker: NAME[l.key] || l.speaker, text: l.text, at: t, dur }; t += dur + 0.25; return o; });
  const def = flatScene(variant, lines);
  const issues = validateScene(def, { lines, duration: t + 0.4 });
  ok(issues.length === 0, `${stap}: de flatavond valideert`, issues.join(' | '));
  if (issues.length) continue;
  const c = compileScene(def, { lines, duration: t + 0.4 });
  let fin = true, binnen = true;
  for (let x = 0; x < t; x += 0.2) {
    const s = c.sample(x, { x: 0, y: 0, facing: 0, z: 0 });
    if (![s.camera.position.x, s.camera.position.y, s.camera.position.z].every(Number.isFinite)) fin = false;
    // in de flat (11 x 9 m, het anker op 3,4 / 2,8) blijft iedereen binnen de plattegrond: f van -3,4 tot 7,6 en s van -2,8 tot 6,2
    for (const a of Object.values(s.actors)) { if (!Number.isFinite(a.x + a.y)) fin = false; if (a.x < -3.4 || a.x > 7.6 || a.y < -2.8 || a.y > 6.2) binnen = false; }
  }
  ok(fin, `${stap}: de flatavond samplet eindig`);
  ok(binnen, `${stap}: niemand verlaat de flat`);
}

console.log(`cutscenes_h11h16_test: ${n} controles${fails ? `, ${fails} MISLUKT` : ' ok'}`);
process.exit(fails ? 1 : 0);
