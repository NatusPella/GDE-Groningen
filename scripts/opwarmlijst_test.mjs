// F4g (#1460): de opwarmlijst bij de start bewaken. De rondrit (scripts/qa/opwarm_rondrit.mjs) telt de shaderprogramma's die na het
// laadscherm pas bij het tekenen linken; deze test houdt de oorzaken die hij vond dicht, en de lijst zelf compleet:
//   1. elke tweeling voor de opwarm (export function build...Warmup) staat in de opwarmlijst van scene3d.js (warmupQueue);
//   2. de routestrook heeft vanaf de start dezelfde attributen als de echte strook (kleur met alpha: vertexAlphas in de sleutel);
//   3. een omvergereden prop (breakables.js spawnBody) is per soort voorgewarmd: één kopie per soort naar de opwarm, met schaduw zoals de echte;
//   4. elke module die een prop met een losse kopie (makeMesh) in het raster zet, doet dat via addProp (en valt dus onder punt 3);
//   5. de schaduwdiepte-stand-ins (prewarm3d.js): zonder mist gecompileerd en getekend (de schaduwpas heeft geen scène en dus geen mist; de mist
//      staat in de programmasleutel) en in beide lichtstanden; een voorbereide set (warmProgramsOf) krijgt ook de andere lichtstand;
//   6. de meting zelf: de pagina legt het voorwerp en het materiaal van elke late link vast en de tweede ronde hoort leeg te zijn.
//   node scripts/opwarmlijst_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './node3d.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(ROOT, 'game', 'js');
let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const src = (f) => fs.readFileSync(path.join(JS, f), 'utf8');
const allJs = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) allJs.push(p); } })(JS);

// --- 1. de tweelingen staan in de lijst ---
{
  const s3 = src('scene3d.js');
  const start = s3.indexOf('warmupQueue = [');
  const list = s3.slice(start, s3.indexOf('];', start));
  ok(start > 0, 'scene3d.js heeft een opwarmlijst (warmupQueue)');
  const builders = [];
  for (const f of allJs) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/export function (build\w*Warmup)\s*\(/g)) builders.push([m[1], path.relative(JS, f)]);
  }
  ok(builders.length >= 3, 'de bekende tweelingen gevonden', builders.length);
  // de kamers en de deur-cue (eis 3) staan niet in warmupQueue maar worden bij het laden van de interieurs gequeued (interiors.js queueWarmupObject)
  const viaInteriors = src('interiors.js');
  for (const [b, f] of builders) ok(new RegExp('\\b' + b + '\\b').test(list) || new RegExp('queueWarmupObject\\(' + b + '\\)').test(viaInteriors), `${b} (${f}) staat in de opwarmlijst van de start`);
}

// --- 2. de routestrook: dezelfde sleutel als de echte strook ---
{
  const THREE = await import('three');
  const R = await import('../game/js/scene3d/routeribbon3d.js');
  const g = R.emptyRibbonGeometry();
  const at = (k) => g.getAttribute(k);
  ok(at('position') && at('position').itemSize === 3 && at('uv') && at('uv').itemSize === 2, 'de lege strook heeft positie en uv');
  ok(at('color') && at('color').itemSize === 4, 'de lege strook heeft kleur met alpha (vertexAlphas, zoals de echte strook)');
  ok(g.index && g.index.count === 3 && at('position').count === 3, 'de lege strook is één ontaarde driehoek (niets in beeld)');
  ok(g.userData.maxAlpha === 0, 'de waakhond ziet de lege strook als onzichtbaar (een route die blijft hangen op de lege strook wordt hersteld)');
  const s = src('scene3d/routeribbon3d.js');
  const body = s.slice(s.indexOf('function buildRouteRibbonGeometry'), s.indexOf('return g;', s.indexOf('function buildRouteRibbonGeometry')));
  const real = [...body.matchAll(/setAttribute\('(\w+)', new THREE\.BufferAttribute\(\w+, (\d)\)\)/g)].map((m) => m[1] + m[2]).sort().join(',');
  const empty = Object.entries(g.attributes).map(([k, a]) => k + a.itemSize).sort().join(',');
  ok(real === empty, 'de lege strook en de echte strook hebben dezelfde attributen (anders verschilt de programmasleutel)', `${real} / ${empty}`);
  ok(/new THREE\.Mesh\(emptyRibbonGeometry\(\)/.test(s), 'de strook begint met de lege strook, niet met een kale BufferGeometry');
  void THREE;
}

// --- 3. omvergereden props: per soort voorgewarmd ---
{
  const THREE = await import('three');
  const B = await import('../game/js/breakables.js');
  const warmed = [];
  B.setBodyWarmer((obj) => warmed.push(obj));
  const mat = new THREE.MeshStandardMaterial({ flatShading: true });
  const geo = new THREE.BoxGeometry(0.5, 1, 0.5);
  const mk = (kind, x) => B.makeProp(kind, x, 7, { makeMesh: () => new THREE.Mesh(geo, mat) });
  const k0 = B.bodyWarmStats().kinds;
  ok(B.addProp(mk('bin', 9001)) && B.addProp(mk('bin', 9011)) && B.addProp(mk('bench', 9021)), 'drie props in het raster');
  ok(B.bodyWarmStats().kinds === k0 + 2, 'per soort één kopie in de wachtrij (twee prullenbakken: één keer)', JSON.stringify(B.bodyWarmStats()));
  const w = { time: 0, paused: false, players: [{ x: 9001, y: 7 }], player: { x: 9001, y: 7 }, vehicles: [], pedestrians: [], map: {} };
  const scene = new THREE.Scene();
  for (let i = 0; i < 20 && B.bodyWarmStats().queued; i++) { try { B.updateBreakables(0.25, w, scene); } catch (e) { /* de rest van de update hoort hier niet bij */ } }
  ok(B.bodyWarmStats().queued === 0, 'de wachtrij loopt leeg terwijl het spel loopt (gedoseerd)', JSON.stringify(B.bodyWarmStats()));
  ok(warmed.length >= 2, 'de opwarm kreeg de kopieën', warmed.length);
  const meshes = []; for (const g of warmed) g.traverse((o) => { if (o.isMesh) meshes.push(o); });
  ok(meshes.length >= 2 && meshes.every((m) => m.castShadow), 'de kopieën werpen schaduw zoals spawnBody ze laat werpen (de schaduwdiepte hoort bij de sleutel)');
  ok(warmed.every((g) => !g.parent), 'de kopieën staan niet in de scène (alleen de stand-ins van de opwarm tekenen)');
  const g = B.buildBodyWarm(mk('bollard', 9031));
  ok(g && g.children[0].isMesh && g.children[0].material === mat, 'de kopie gebruikt het materiaal van de prop zelf (dezelfde programmasleutel)');
  ok(B.buildBodyWarm({ makeMesh: () => { throw new Error('stuk'); } }) === null && B.buildBodyWarm({ makeMesh: () => null }) === null, 'een kapotte maker breekt de opwarm niet');
  const b = src('breakables.js');
  ok(/mesh\.traverse\(\(o\) => \{ if \(o\.isMesh\) o\.castShadow = bud\.bodyShadow; \}\);/.test(b.slice(b.indexOf('function spawnBody'), b.indexOf('const inner', b.indexOf('function spawnBody')))), 'spawnBody zet de schaduw zoals de kopie (anders verschilt de sleutel)');
  const s3 = src('scene3d.js');
  ok(/setBodyWarmer\(\(obj\) => \{ obj\.updateMatrixWorld\(true\); scanForPrewarm\(obj, !isLightRigOn\(\), true\); \}\)/.test(s3), 'scene3d.js warmt de kopieën in beide lichtstanden (scanForPrewarm met hidden)');
}

// --- 4. elke prop met een losse kopie gaat via addProp ---
{
  const makers = allJs.filter((f) => /makeMesh\s*:/.test(fs.readFileSync(f, 'utf8')));
  ok(makers.length >= 5, 'modules met een omvalkopie gevonden', makers.length);
  for (const f of makers) ok(/\baddProp\(/.test(fs.readFileSync(f, 'utf8')), `${path.relative(JS, f)} zet zijn props via addProp in het raster (dan warmt breakables.js hun kopie voor)`);
}

// --- 5. schaduwdiepte en lichtstanden in de opwarm ---
{
  const THREE = await import('three');
  const P = await import('../game/js/scene3d/prewarm3d.js');
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 10, 100);
  const calls = [];
  const target = { scissor: new THREE.Vector4(), scissorTest: false, width: 4, height: 4 };
  const renderer = {
    compile(root, cam, tgt) { calls.push({ op: 'compile', fog: !!(tgt && tgt.fog), depth: root.children.map((c) => !!c.userData.depth), mats: root.children.map((c) => c.material.type), box: root.children.filter((c) => c.geometry && c.geometry.type === 'BoxGeometry').length }); },
    render(sc) { calls.push({ op: 'render', fog: !!sc.fog, depth: null }); },
    getRenderTarget: () => null, setRenderTarget() {}, setScissor() {}, setScissorTest() {},
    properties: { get: () => ({ programs: new Map() }) }, shadowMap: { autoUpdate: true },
  };
  P.bindPrewarmHost({ scene, renderer, cam: new THREE.PerspectiveCamera(), postfx: { sceneTarget: target }, sun: { castShadow: true }, gpuBusy: () => false, linked: () => true });
  P.setPrewarmBig(true);
  const caster = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial());
  caster.castShadow = true;
  const g = new THREE.Group(); g.add(caster); g.updateMatrixWorld(true);
  P.scanForPrewarm(g, true); // alleen de lichtstand 'aan' voor de kleur; de diepte in beide
  // de batch wacht een paar honderd ms op de link (performance.now): een klok die per vraag 300 ms verder loopt
  const realNow = performance.now.bind(performance);
  let clock = realNow();
  performance.now = () => (clock += 300);
  try { for (let i = 0; i < 400 && P.prewarmQueued(); i++) P.prewarmLightVariants(); } finally { performance.now = realNow; }
  ok(!P.prewarmQueued(), 'de wachtrij loopt leeg', calls.length);
  const comp = calls.filter((c) => c.op === 'compile');
  const depthBatches = comp.filter((c) => c.depth.every(Boolean)), colorBatches = comp.filter((c) => c.depth.every((d) => !d));
  ok(comp.every((c) => c.depth.every(Boolean) || c.depth.every((d) => !d)), 'een batch is helemaal diepte of helemaal kleur (de mist gaat per batch uit)');
  ok(depthBatches.length > 0 && depthBatches.every((c) => !c.fog && c.mats.every((t) => t === 'MeshDepthMaterial')), 'diepte-stand-ins compileren zonder mist (zoals de schaduwpas)');
  ok(colorBatches.length > 0 && colorBatches.every((c) => c.fog), 'kleur-stand-ins compileren met de mist van de scène');
  ok(calls.filter((c) => c.op === 'render').some((c) => !c.fog) && calls.filter((c) => c.op === 'render').some((c) => c.fog), 'en ze tekenen ook zo (de mist even uit bij diepte, daarna terug)');
  ok(!!scene.fog, 'de mist van de scène staat er na afloop weer');
  // de diepte van de werper in beide lichtstanden: twee diepte-stand-ins met de Lambert-werper (naast de vaste lijst)
  const own = depthBatches.reduce((n, c) => n + c.box, 0), ownColor = colorBatches.reduce((n, c) => n + c.box, 0);
  ok(own === 2, 'de schaduwdiepte van een werper staat in beide lichtstanden in de wachtrij (twee diepte-stand-ins)', own);
  ok(ownColor === 1, 'de kleur alleen in de gevraagde lichtstand (de huidige compileert precompile)', ownColor);
  const s3 = src('scene3d.js');
  const w = s3.slice(s3.indexOf('export function warmProgramsOf'), s3.indexOf('export function objectGpuReady'));
  ok(w.includes('precompile(obj)'), 'een voorbereide set (warmProgramsOf) gaat via precompile');
  ok(s3.includes("function precompile(obj) { compileDosed(obj); if (!perfOff('beidelicht')) scanForPrewarm(obj, !isLightRigOn()); }"), 'precompile warmt beide lichtstanden: de huidige nu (gedoseerd), de andere via de opwarm');
}

// --- 5a. nieuwe pools van de statische scene: beide lichtstanden, schaduw zonder mist ---
{
  const s3 = src('scene3d.js');
  const h = s3.slice(s3.indexOf('drawHub.onPool = (p) => {'), s3.indexOf('// Opaque canal bed under the whole map'));
  ok(h.includes('scanForPrewarm(p, !isLightRigOn())'), 'een nieuwe pool gaat ook in de andere lichtstand naar de opwarm');
  ok(h.includes('scene.fog = null') && h.includes('scene.fog = f') && h.includes('withLightRig(!isLightRigOn(), () => precompileNow(d))'), 'de schaduwvariant van een pool compileert zonder mist, in beide lichtstanden, en zet de mist terug');
}

// --- 5c. de landelijkheid (parcelambience3d.js) ontstaat na de start: haar programma's gaan meteen naar de opwarm ---
ok(src('parcelambiencelive.js').includes('warm: warmProgramsOf'), 'de landelijkheid krijgt warmProgramsOf mee');
ok(src('parcelambience3d.js').includes('if (env.warm) env.warm(group);') && src('parcelambience3d.js').includes('if (env.warm) env.warm(m);'), 'de groep en elke nieuwe plantmesh gaan naar de opwarm');

// --- 5b. de treinen: de LOD-niveaus van elke wagen in de opwarmlijst ---
{
  const R = await import('../game/js/railway3d.js');
  const { TRAIN_TYPES } = await import('../game/js/railway.js');
  for (const k of Object.keys(TRAIN_TYPES)) {
    let g = null;
    try { g = R.buildTrainWarmup(k); } catch (e) { ok(false, `buildTrainWarmup(${k}) bouwt`, e.message); continue; }
    const lod = []; g.traverse((o) => { if (o.isMesh && /^lod:train:/.test(o.name)) lod.push(o); });
    ok(g.children.length === TRAIN_TYPES[k].segments.length, `${k}: een wagen per segment`);
    ok(lod.length > 0 && lod.every((m) => m.visible === false), `${k}: de LOD-niveaus staan er onzichtbaar bij (de opwarm warmt het onzichtbare in beide lichtstanden)`, lod.length);
  }
  ok(R.buildTrainWarmup('bestaat-niet') === null, 'een onbekende treinsoort geeft niets');
  ok(/Object\.keys\(TRAIN_TYPES\)\.map\(\(k\) => \(\) => buildTrainWarmup\(k\)\)/.test(src('scene3d.js')), 'de opwarmlijst bouwt een tweeling per treinsoort');
}

// --- 6. de meting ---
{
  const page = fs.readFileSync(path.join(ROOT, 'scripts', 'qa', 'opwarm_rondrit.page.js'), 'utf8');
  ok(/Material\.prototype\.onBuild/.test(page) && /programWatch/.test(page), 'de rondrit legt per late link het voorwerp en het materiaal vast (onBuild) en volgt programwatch');
  for (const fase of ['stad-dag-auto', 'stad-nacht-auto', 'platteland-nacht', 'water-boot', 'cutscenes', 'treinrit', 'ronde2-nacht-auto']) ok(page.includes(`'${fase}'`), `de rondrit heeft de fase ${fase}`);
}

console.log(`opwarmlijst_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
