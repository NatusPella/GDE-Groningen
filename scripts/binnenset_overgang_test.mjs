// F4c (#1460): overgangen en meldingen rond scènes.
//   1. de overgang naar een binnenset (stagesets.js setFadeStep): een duik uit het spelbeeld, de set pas onder volledig zwart, kort zwart als
//      de set klaar is, nooit een duik die omkeert (flits), en de voorbereiding in de stap ervoor (missions.js prepareNextScene);
//   2. de kruitkelder (M20.3): geen nieuwe shaderprogramma's van wat niet bij de set hoort (zie de bron-controle hieronder);
//   3. meldingen die niet bij de scène horen wachten tot de scène voorbij is: de wachtrij (notifyqueue.js, hold 'binnenset' en 'cutscene'),
//      en een kaart die al stond stapt opzij (narrative.js heldBack; de prestatiekaart, de telefoon en de HUD-kaarten).
//   node scripts/binnenset_overgang_test.mjs
import fs from 'node:fs';
import './node3d.mjs';

const { setFadeStep, setFadeStart, SET_FADE, stageSetFading, stageSetShown, buildStageSet, disposeStageSet, prepareStageSet, preparedStageSet } = await import('../game/js/stagesets.js');
const { START } = await import('../game/js/cutsceneready.js');
const N = await import('../game/js/narrative.js');
const Q = await import('../game/js/notifyqueue.js');
const THREE = await import('three');

let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// --- 1. de overgang: puur ---
ok(SET_FADE.fadeOutMs === START.fadeOutMs && SET_FADE.fadeInMs === START.fadeInMs && SET_FADE.minBlackMs === START.minBlackMs, 'de overgang volgt het ritme van het begin van een cutscene (cutsceneready.js START)');
ok(SET_FADE.fadeOutMs > 0 && SET_FADE.fadeOutMs <= 300 && SET_FADE.fadeInMs > 0 && SET_FADE.fadeInMs <= 300, 'duik en terugkeer zijn zacht en kort (DS3: <= 300 ms, geen harde sprong)');
// een reeks beelden van 16 ms; ready(t): is de set klaar op dat moment
function run(ready, { dt = 16, maxMs = 8000 } = {}) {
  const f = setFadeStart(0);
  const ev = [];
  let k = 0; // de dekking zoals de CSS-overgang hem zou geven
  const ks = [];
  for (let t = 0; t <= maxMs; t += dt) {
    const r = setFadeStep(f, t, ready(t));
    if (r) ev.push([r, t]);
    if (f.phase === 'out') k = Math.min(1, t / SET_FADE.fadeOutMs);
    else if (f.phase === 'black') k = 1;
    else if (f.phase === 'in') k = Math.max(0, 1 - (t - f.inAt) / SET_FADE.fadeInMs);
    else k = 0;
    ks.push(k);
    if (f.phase === 'done') break;
  }
  return { ev, ks, f };
}
{
  const { ev, ks } = run(() => true);
  const at = Object.fromEntries(ev.map(([r, t]) => [r, t]));
  ok(ev.map((e) => e[0]).join(',') === 'show,in,done', 'voorbereid: neerzetten, terug, klaar (in die volgorde)', JSON.stringify(ev));
  ok(at.show >= SET_FADE.fadeOutMs && at.show < SET_FADE.fadeOutMs + 20, 'de set komt pas neer als de duik helemaal zwart is', String(at.show));
  ok(at.in - at.show >= SET_FADE.minBlackMs && at.in - at.show < SET_FADE.minBlackMs + 20, 'voorbereid: kort zwart (minBlackMs), niet langer', String(at.in - at.show));
  ok(at.done - at.in >= SET_FADE.fadeInMs, 'de terugkeer loopt helemaal uit');
  ok(ks[0] < 0.2, 'het begint uit het spelbeeld, niet met een harde sprong naar zwart (de oude fadeIntoSet zette meteen 1)', String(ks[0]));
  let maxStep = 0; for (let i = 1; i < ks.length; i++) maxStep = Math.max(maxStep, ks[i] - ks[i - 1]);
  ok(maxStep < 0.15, 'geen harde stap naar zwart in de duik', String(maxStep));
  // geen flits: na de eerste daling komt er geen nieuwe stijging
  let fell = false, flits = false; for (let i = 1; i < ks.length; i++) { if (ks[i] < ks[i - 1]) fell = true; else if (fell && ks[i] > ks[i - 1]) flits = true; }
  ok(!flits, 'geen duik die omkeert (flits)');
}
{
  // de set is pas 900 ms na het neerzetten klaar (shaders van een koude set): zolang zwart, dan terug
  const { ev } = run((t) => t >= SET_FADE.fadeOutMs + 900);
  const at = Object.fromEntries(ev.map(([r, t]) => [r, t]));
  ok(at.in >= SET_FADE.fadeOutMs + 900 && at.in < SET_FADE.fadeOutMs + 920, 'niet klaar: zwart tot de set klaar is', JSON.stringify(ev));
}
{
  // de bron: de allereerste duik legt eerst de begintoestand vast (anders geen overgang) en loopt lineair (geen halve sprong in een traag beeld)
  const s = src('stagesets.js');
  ok(/appendChild\(fadeEl\);\s*\n\s*void getComputedStyle\(fadeEl\)\.opacity/.test(s), 'de eerste duik begint echt bij 0 (begintoestand vastgelegd)');
  ok(/ms linear`/.test(s), 'de duik loopt lineair');
}
{
  // een programma dat nooit klaar meldt: hoogstens maxBlackMs zwart
  const { ev } = run(() => false);
  const at = Object.fromEntries(ev.map(([r, t]) => [r, t]));
  ok(at.in - at.show >= SET_FADE.maxBlackMs && at.in - at.show < SET_FADE.maxBlackMs + 20 && at.done, 'nooit klaar: na maxBlackMs toch terug (nooit zwart blijven hangen)', JSON.stringify(ev));
  ok(SET_FADE.maxBlackMs <= 3000, 'de bovengrens van het zwart is kort');
}
{
  // de CSS-laag loopt achter (een traag beeld): de set wacht tot de laag echt dicht is, hoogstens maxOutLagMs langer
  const g = setFadeStart(0);
  ok(setFadeStep(g, SET_FADE.fadeOutMs + 10, true, SET_FADE, 0.76) === null, 'bij 76 % zwart komt de set nog niet neer (gemeten in Electron)');
  ok(setFadeStep(g, SET_FADE.fadeOutMs + 60, true, SET_FADE, 0.99) === 'show', 'als de laag dicht is wel');
  const h = setFadeStart(0);
  ok(setFadeStep(h, SET_FADE.fadeOutMs + SET_FADE.maxOutLagMs, true, SET_FADE, 0.5) === 'show', 'meldt de laag nooit dicht (geen stijl), dan toch na maxOutLagMs');
  ok(SET_FADE.maxOutLagMs <= 500, 'die wacht is kort');
  // F4m: het eerste beeld na de start komt pas 1,9 s later (koude echte hal, M03 doorgespeeld) en de laag is nog niet begonnen (0 %):
  // geen set bij 0 % zwart, de duik begint pas nu en loopt dan zijn eigen tijd
  const s4 = setFadeStart(0);
  ok(setFadeStep(s4, 1875, true, SET_FADE, 0) === null && s4.phase === 'out', 'na een haper van 1,9 s bij 0 % zwart komt de set nog niet neer');
  ok(setFadeStep(s4, 1875 + 120, true, SET_FADE, 0.5) === null, 'de duik loopt vanaf het beeld waarin de laag begon');
  ok(setFadeStep(s4, 1875 + SET_FADE.fadeOutMs + 20, true, SET_FADE, 0.99) === 'show', 'en dan onder zwart');
  // beweegt de laag nooit (geen stijl), dan hoogstens maxBlackMs na de echte start de oude regel: nooit een missie die blijft hangen
  const s5 = setFadeStart(0);
  ok(setFadeStep(s5, SET_FADE.maxBlackMs + SET_FADE.fadeOutMs + SET_FADE.maxOutLagMs, true, SET_FADE, 0) === 'show', 'een laag die nooit beweegt houdt de set niet tegen');
  // ready vóór het neerzetten telt niet (er staat nog niets): de duik loopt altijd uit
  const f = setFadeStart(0);
  ok(setFadeStep(f, 100, true) === null && f.phase === 'out', 'klaar tijdens de duik: de duik loopt door (geen omkeer halverwege)');
  ok(setFadeStep(null, 100, true) === null, 'zonder overgang niets');
}

// --- 1. de set zonder DOM (test, eigen scène): staat meteen, geen overgang ---
{
  const scene = new THREE.Scene();
  const set = buildStageSet(null, 'kantoor', { x: 5, y: 5, angle: 0 }, scene);
  ok(set && stageSetShown(set) && set.group.parent === scene, 'zonder DOM staat de set meteen in de scène');
  ok(!stageSetFading(), 'zonder DOM loopt er geen overgang');
  disposeStageSet(set);
  ok(!set.group.parent, 'de set ruimt op');
  ok(stageSetShown(null) === false, 'zonder set niets');
  // voorbereiden zonder renderer: geen kopie, geen fout
  ok(prepareStageSet('kantoor', { x: 0, y: 0 }) === false && preparedStageSet() === null, 'voorbereiden zonder renderer laat niets achter');
  ok(prepareStageSet('kelder', { x: 0, y: 0 }) === false, 'een onbekende set wordt niet voorbereid');
}

// --- 1. de bron: de missie houdt de speler en de camera pas vast als de set staat, en bereidt de volgende set voor ---
{
  const m = src('missions.js');
  ok(/if \(stageSetShown\(S\.set\)\) holdStageSetCamera\(S\.set, SET_TAKES\)/.test(m), 'de kamercamera pas als de set staat (niet tijdens de duik)');
  ok(/S\.set\.hold && stageSetShown\(S\.set\)/.test(m), 'de speler pas naar zijn plek als de set staat');
  ok(/prepareStageSet\(nx\.set/.test(m), 'de stap ervoor bereidt de set van de volgende stap voor');
  ok(/onShow: \(\) => forceClearSweep\(\)/.test(m), 'de sweep ruimt de kamer leeg als de set neerkomt');
  ok(/toastSet[\s\S]{0,200}fade: false/.test(m), 'de toast van M16 (een cutscene met eigen poort) krijgt geen tweede overgang');
  const s = src('stagesets.js');
  ok(!/style\.opacity = '1';\s*\n\s*const raf/.test(s), 'de oude harde sprong naar zwart is weg');
  ok(/objectGpuReady\(set\.group\)/.test(s) && /warmProgramsOf\(set\.group\)/.test(s), 'de overgang warmt de set en wacht op zijn shaders');
}

// --- 2. de kruitkelder: geen shaders die pas bij het eerste beeld van de scène linken ---
{
  // in Electron (scripts/qa/binnenset_overgang.mjs --cases=f4b,kruit) ontstonden bij het begin van M20.3 de programma's van de boeggolf (een boot in
  // de gracht) en van de vonken van de breekbare props pas bij hun eerste beeld: synchroon gelinkt. Nu warmt de start een tweeling mee.
  const s3 = src('scene3d.js');
  const list = s3.slice(s3.indexOf('warmupQueue = ['), s3.indexOf('];', s3.indexOf('warmupQueue = [')));
  ok(/buildWakeWarmup/.test(list) && /buildBreakablesWarmup/.test(list), 'de opwarmlijst van de start bevat het bootschuim en de deeltjespools');
  const { buildBreakablesWarmup } = await import('../game/js/breakables.js');
  const g = buildBreakablesWarmup();
  const meshes = []; g.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const basic = meshes.find((m) => m.material.isMeshBasicMaterial), lambert = meshes.find((m) => m.material.isMeshLambertMaterial);
  ok(basic && basic.isInstancedMesh && basic.instanceColor && basic.material.fog === false, 'de vonkentweeling: instanced met kleur per deeltje, zonder mist (zoals de echte pool)');
  ok(lambert && lambert.isInstancedMesh && lambert.instanceColor, 'de brokstukkentweeling: instanced met kleur per deeltje');
  const b = src('breakables.js');
  ok(/debris = makePool\(debrisMaterial\(\), PART_MAX\)/.test(b) && /sparks = makePool\(sparksMaterial\(\), 120\)/.test(b), 'de echte pools gebruiken dezelfde makers als de tweeling (dezelfde programmasleutel)');
  const w = src('boatwake3d.js');
  ok(/forceSinglePass: true/.test(w.slice(w.indexOf('function foamMaterial'), w.indexOf('function buildTrailMesh'))), 'het schuim tekent in één pas (één programma, geen achterkantpas die pas bij het eerste beeld linkt)');
  ok(/export function buildWakeWarmup\(\) \{ return buildTrailMesh\(\); \}/.test(w) && (w.match(/new THREE\.Mesh\(g, foamMaterial\(\)\)/g) || []).length === 2, 'het bootschuim (kielzog en boeggolf) en zijn tweeling delen foamMaterial');
}

// --- 3. meldingen tijdens een scène ---
{
  // de wachtrij: tijdens de overgang naar binnen (hold 'binnenset') en een cutscene wacht een prestatie; daarna komt hij
  let held = ['binnenset'];
  const q = Q.createNoticeQueue({ held: (ignore = []) => held.filter((h) => !ignore.includes(h)), minGap: 0 });
  let shown = 0;
  ok(q.push('achievement', { key: 'a', text: 'Instappen, deuren sluiten', duration: 5, show: () => { shown++; } }) === 'waiting' && shown === 0, 'tijdens de overgang naar binnen wacht een prestatie');
  held = ['cutscene'];
  q.tick(1);
  ok(shown === 0, 'tijdens een cutscene wacht hij nog steeds');
  held = [];
  q.tick(0.25);
  ok(shown === 1, 'na de scène komt hij alsnog (niet verloren)');
  ok(Q.noticeHeldBy().length === 0 || !Q.noticeHeldBy().includes('binnenset'), 'zonder overgang houdt de binnenset niets vast');
}
{
  // narrative.js: een kaart die al staat stapt opzij tijdens een scène én tijdens de overgang naar binnen (kind 'set')
  let t = 1000;
  N.setNarrativeClock(() => t);
  const on = {};
  for (const k of ['scene', 'set']) N.registerNarrative(k, { active: () => !!on[k] });
  N.updateNarrative();
  ok(!N.heldBack(), 'zonder scène staat niets opzij');
  on.set = true; t += 0.1; N.updateNarrative();
  ok(N.heldBack(), 'tijdens de overgang naar een binnenset stapt een kaart opzij');
  on.set = false; on.scene = true; t += 0.1; N.updateNarrative();
  ok(N.heldBack(), 'tijdens een cutscene stapt een kaart opzij');
  on.scene = false; t += 0.1; N.updateNarrative();
  ok(!N.heldBack(), 'daarna komt hij terug');
}
{
  // elke kaart die al in beeld kan staan volgt dezelfde regel (heldBack): de prestatie, de telefoon, de HUD-kaarten
  const a = src('achievements.js');
  ok(/function toastAside\(el\)[\s\S]{0,200}heldBack\(\)/.test(a) && /staat: \(\) => toastAside\(el\)/.test(a), 'de prestatiekaart stapt opzij en zijn klok staat stil tijdens een scène');
  ok(/\.ach-toast\.ach-held \{ visibility: hidden; \}/.test(a), 'opzij is onzichtbaar, ook als de animatie van het moment de dekking vasthoudt');
  ok(/heldBack\(\)/.test(src('phonefeed.js')) && /pf-held/.test(src('phonefeed.js')), 'de telefoon stapt opzij (pf-held)');
  ok(/heldBack\(\)/.test(src('hudcards.js')) && /hc-held/.test(src('hudcards.js')), 'de HUD-kaarten (tips, hints, bijbaan) stappen opzij (hc-held)');
  const s = src('stagesets.js');
  ok(/registerNoticeHold\('binnenset', stageSetFading\)/.test(s) && /registerNarrative\('set', \{ active: stageSetFading \}\)/.test(s), 'de overgang naar binnen meldt zich bij de wachtrij en bij narrative.js');
  ok(/registerNoticeHold\('cutscene'/.test(src('cinematics.js')), 'een cutscene houdt de wachtrij vast');
}

console.log(fails ? `${fails} van ${n} mislukt` : `binnenset_overgang_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
