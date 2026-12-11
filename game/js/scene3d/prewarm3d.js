// Licht-variant-warmup: elk lit materiaal heeft twee programmavarianten (met en zonder
// het nachtlichtrig); hier staan de stand-ins en de scan die ze vooraf compileren.
// Afgesplitst uit scene3d.js (#497), zonder inhoudelijke wijziging: dezelfde namen,
// dezelfde volgorde, dezelfde commentaren.
//
// De naad naar scene3d.js loopt via bindPrewarmHost() in plaats van een import terug
// (zoals routeribbon3d.js): scene, renderer, camera, postfx en zon komen na init3D
// binnen, dus er is geen modulecyclus.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { isLightRigOn, setLightRigVisible } from '../nightlights3d.js';
import { perfOff } from '../devflags.js';
import { catalogProxies } from './variantcatalog3d.js';

const host = { scene: null, renderer: null, cam: null, postfx: null, sun: null, gpuBusy: () => false, linked: null };
export function bindPrewarmHost(h) { Object.assign(host, h); }

// Every lit material has two program variants: with the night-light rig and
// without it (nightlights3d dark rig). Each material + mesh layout that shows
// up gets a stand-in on its own layer, compiled for the variant not in use.
// The scene is scanned a slice per frame, compiling goes through
// KHR_parallel_shader_compile (renderer.compile only starts the link), and
// once the programs are linked the stand-ins are drawn once into a 1x1
// scissor of the scene target so the GPU pipeline exists before the rig
// ever switches over. Nothing here blocks on the driver.
const PREWARM_LAYER = 31;
const PREWARM_SLICE = 120;
// once two passes over the scene have found nothing new for this rig variant only a few top-level groups are scanned per frame:
// the full-speed pass walked every node of the scene every ~3 frames (~0.9 ms per frame)
const PREWARM_SLICE_QUIET = 12;
let prewarmFound = 0, prewarmQuiet = 0, prewarmLastVariant = null;
const PREWARM_WAIT_MS = 20000;
const PREWARM_POLL_MS = 250;
// perf-r3 (24-11): hoogstens zoveel stand-ins per batch (was 64): een batch van 44 nieuwe programma's in één beeld liet het
// GPU-proces seconden vastlopen; samen met de compiledosering van scene3d.js (COMPILES_PER_FRAME)
const PREWARM_BATCH_BOOT = 64;
let prewarmBig = false; // het laadscherm wacht op de vaste lijst: dan de grote batch (setPrewarmBig)
export const setPrewarmBig = (on) => { prewarmBig = !!on; };
const prewarmBatchSize = () => (prewarmBig || perfOff('compiledosis') || (typeof document !== 'undefined' && !!document.getElementById('load-screen')) ? PREWARM_BATCH_BOOT : 8); // achter het laadscherm (#load-screen) de oude 64 (de boot wacht erop), daarna 8
const prewarmed = { true: new Set(), false: new Set() };
const prewarmRoot = new THREE.Group();
const prewarmQueue = [];
let prewarmCursor = 0;
let prewarmBatch = null;
let prewarmCam = null;

// G21 (#1460): the queue holds a stand-in per material (m.id), but many materials share one program (a clone per car, per
// building, per pool copy): after the load screen the queue grew to 2500-3800 stand-ins, eight per batch of at least half a
// second, and never ran empty (prewarmQueued() stayed true; whatever waited on it waited out its time-out). Now each stand-in
// is first looked up on its own: a compile of one object against a scene of just the lights, a cache hit for a known program
// (only the parameters, no link). A stand-in whose program and mesh layout are covered already (drawn, in the running batch
// or waiting in the queue) is dropped; only the new ones go into a batch. ?perfoff=opwarmrij = the old behaviour (every stand-in in a batch).
const PREWARM_EXAMINE = 48; // stand-ins looked up per frame at most
const PREWARM_EXAMINE_MS = 1.5; // and for this long at most (after the first eight)
const PREWARM_LIGHTS_MS = 500; // the light list for the lookups is refreshed this often
// The links were started by the lookups (at most two new programs per frame), so a batch is only a draw of what is mostly linked
// already: after the load screen three times the old batch of 8, and the first completion query after one poll instead of two.
const PREWARM_WAITING = 4; // looked-up stand-ins waiting in the queue, in batches
const dedupeBatchSize = () => { const n = prewarmBatchSize(); return n >= PREWARM_BATCH_BOOT ? n : 3 * n; };
const prewarmCovered = new Set(); // `${program.id}|${kind}`: drawn, in the running batch, or looked up and waiting in the queue
const prewarmDrawn = new WeakSet(); // programs a batch has drawn (linked for sure: no completion query for them)
const prewarmCount = { queued: 0, examined: 0, duplicate: 0, dead: 0, revived: 0, drawn: 0, batches: 0 };
let prewarmLights = null, prewarmLightsAt = -1e9;
let prewarmWaiting = 0; // looked-up stand-ins in the queue (examinePrewarm), not yet in a batch
let prewarmUnknown = 0;
const dedupeOn = () => !perfOff('opwarmrij');

function prewarmKind(o) {
  const g = o.geometry;
  let k = g.userData._pwKind;
  if (k === undefined) {
    k = Object.keys(g.attributes).join(',') + (g.morphAttributes.position ? 'M' : '');
    g.userData._pwKind = k;
  }
  return (o.isInstancedMesh ? 'i' : o.isSkinnedMesh ? 'k' : o.isBatchedMesh ? 'b' : o.isSprite ? 's' : o.isPoints ? 'p' : o.isLineSegments ? 'ls' : o.isLine ? 'l' : 'm')
    + (o.instanceColor ? 'c' : '') + k;
}

// A stand-in draws its source's own geometry and material. Once either is
// disposed (a despawned car, a finished spark) the stand-in is dropped:
// drawing it would upload them again with nothing left to free them.
const prewarmDisposed = new WeakSet();
const prewarmWatched = new WeakSet();
function onPrewarmSourceDispose(e) { prewarmDisposed.add(e.target); }
function watchPrewarmSource(res) {
  if (!res) return;
  prewarmDisposed.delete(res);
  if (prewarmWatched.has(res)) return;
  prewarmWatched.add(res);
  res.addEventListener('dispose', onPrewarmSourceDispose);
}
const prewarmProxyDead = (p) => prewarmDisposed.has(p.geometry) || prewarmDisposed.has(p.material);

// G21 (#1460): a pool (multidraw3d.js DrawPool) replaces its geometry when it grows (rebuildGeometry disposes the old one), and
// its stand-in then counted as dead and never came back (the scan skips an object whose material it saw already): the pool's
// program was not warmed. A stand-in whose source still draws the same material with the same mesh layout takes over the
// source's current geometry (and the pool's matrices texture) instead. A source that is gone (a despawned car) stays dead.
function reviveProxy(p) {
  const o = p.userData.src;
  if (!dedupeOn()) return !prewarmProxyDead(p);
  if (o && o.isBatchedMesh && p.isBatchedMesh && o._matricesTexture && o._matricesTexture !== p._matricesTexture) p._matricesTexture = o._matricesTexture;
  if (!prewarmProxyDead(p)) return true;
  if (!o || !o.geometry || prewarmDisposed.has(p.material) || o.geometry === p.geometry || prewarmDisposed.has(o.geometry)) return false;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  if (!mats.some((m) => m && !prewarmDisposed.has(m))) return false;
  if (!p.userData.depth && !mats.includes(p.material)) return false;
  if (prewarmKind(o) !== p.userData.kind) return false;
  p.geometry = o.geometry;
  watchPrewarmSource(o.geometry);
  prewarmCount.revived++;
  return true;
}

// a stand-in that is not drawn: free what it owns (as drawPrewarmBatch does after the draw)
function releaseProxy(p) {
  if (p.isSkinnedMesh && p.skeleton) p.skeleton.dispose();
  else if (p.isInstancedMesh) p.dispose();
}

function makePrewarmProxy(o, m) {
  const g = o.geometry;
  if (!o.isSprite) watchPrewarmSource(g);
  if (!m.userData.shared) watchPrewarmSource(m);
  const proxy = o.isInstancedMesh ? new THREE.InstancedMesh(g, m, 1)
    : o.isSkinnedMesh ? new THREE.SkinnedMesh(g, m)
      : o.isSprite ? new THREE.Sprite(m)
        : o.isPoints ? new THREE.Points(g, m)
          : o.isLineSegments ? new THREE.LineSegments(g, m)
            : o.isLine ? new THREE.Line(g, m)
              : new THREE.Mesh(g, m);
  // a pool (multidraw3d.js): the program has the batching define; one degenerate range so that the draw is made at all
  if (o.isBatchedMesh) {
    proxy.isBatchedMesh = true;
    proxy._matricesTexture = o._matricesTexture;
    proxy._multiDrawStarts = new Int32Array(1);
    proxy._multiDrawCounts = new Int32Array([3]);
    proxy._multiDrawCount = 1;
  }
  // its own colour buffer: disposing the stand-in frees its instance buffers,
  // and a shared one would leave the real mesh drawing from a deleted buffer
  // (black grass tufts, shrubs and hedges)
  if (o.instanceColor) proxy.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
  // own skeleton (and instance buffer): freed after the draw, drawPrewarmBatch
  if (o.isSkinnedMesh) proxy.bind(o.skeleton.clone(), o.bindMatrix);
  // shadow receiving is part of the program key
  proxy.receiveShadow = o.receiveShadow;
  proxy.frustumCulled = false;
  proxy.layers.set(PREWARM_LAYER);
  // G21: the source (to take over a pool's new geometry, reviveProxy) and the mesh layout (part of the dedupe key)
  proxy.userData.src = o;
  proxy.userData.kind = prewarmKind(o);
  return proxy;
}

// Queues stand-ins for every material/layout under `root` not yet warmed
// for the rig variant `variant`. Hidden objects (effects that only show up
// later, the moon and stars by day) are warmed for the current variant too,
// since their first appearance would otherwise compile in-frame. A tag per
// object and variant skips objects already seen with the same material.
export function scanForPrewarm(root, variant, hidden = false) {
  hidden = hidden || !root.visible;
  queuePrewarm(root, variant);
  if (hidden) queuePrewarm(root, !variant);
  const kids = root.children;
  for (let i = 0; i < kids.length; i++) scanForPrewarm(kids[i], variant, hidden);
}

function queuePrewarm(o, variant) {
  if (o.isLight) { o.layers.enable(PREWARM_LAYER); return; }
  const tag = variant ? '_pwOn' : '_pwOff';
  const cast = !!o.castShadow;
  if (!o.material || (o[tag] === o.material && o[tag + 'S'] === cast) || !(o.isMesh || o.isPoints || o.isLine || o.isSprite) || (o.isSkinnedMesh && !o.skeleton)) return;
  o[tag] = o.material;
  o[tag + 'S'] = cast;
  const done = prewarmed[variant];
  const kind = prewarmKind(o);
  for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    if (!m) continue;
    const key = m.id + '.' + m.version + '|' + kind + (o.receiveShadow ? 'r' : '');
    if (!done.has(key)) {
      done.add(key);
      prewarmQueue.push({ proxy: makePrewarmProxy(o, m), variant });
      prewarmFound++;
      prewarmCount.queued++;
    }
    // no depth programs while the preset has shadows off ('laag'): compiling
    // them only competes with the ones that will be drawn
    if (o.castShadow && host.sun.castShadow && (!o.customDepthMaterial || o.userData.pool) && (o.isMesh || o.isLine || o.isPoints)) {
      const dm = o.userData.pool ? o.customDepthMaterial : shadowDepthStandIn(m);
      const dkey = 'D' + dm.id + '|' + kind + (o.receiveShadow ? 'r' : '');
      // F4g (#1460): de schaduwdiepte in BEIDE lichtstanden: de huidige stand compileert niemand anders vooraf (renderer.compile en het
      // laadscherm kennen de schaduwpas niet), dus een nieuw soort schaduwwerper (geparkeerde auto's op het platteland) linkte bij zijn eerste schaduw
      for (const v of [variant, !variant]) {
        if (prewarmed[v].has(dkey)) continue;
        prewarmed[v].add(dkey);
        prewarmQueue.push({ proxy: depthProxy(makePrewarmProxy(o, dm)), variant: v });
        prewarmFound++;
        prewarmCount.queued++;
      }
    }
  }
}

// F4g (#1460): de schaduwpas tekent zonder scène (three: renderBufferDirect(shadowCamera, null, ...)), dus zonder mist, en de mist staat in de
// programmasleutel (getParameters: fog = !!scene.fog). Een diepte-stand-in die met de mist van de scène gecompileerd en getekend werd, gaf een
// programma dat de echte schaduwpas nooit gebruikt (de rondrit: elk nieuw soort schaduwwerper linkte toch bij zijn eerste schaduw, met '-fog'
// als enige verschil). Diepte-stand-ins gaan daarom in een eigen batch, gecompileerd en getekend met de mist even uit.
function depthProxy(p) { p.userData.depth = true; return p; }
function withoutFog(on, fn) {
  if (!on || !host.scene) return fn();
  const fog = host.scene.fog;
  host.scene.fog = null;
  try { return fn(); } finally { host.scene.fog = fog; }
}

// The shadow pass draws casters with three's shared depth material, whose
// program also depends on the light counts - so the night rig switching on
// at dusk used to link every depth program in-frame. A stand-in with the
// same program parameters (as WebGLShadowMap.getDepthMaterial sets them for
// PCF shadows) lets the warm-up above compile them for both rig variants.
const _shadowSides = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
const shadowDepthMats = new Map();
function shadowDepthStandIn(m) {
  const side = m.shadowSide != null ? m.shadowSide : _shadowSides[m.side];
  const map = m.map || null;
  const k = side + '|' + (map ? map.id : 0) + '|' + (m.alphaMap ? m.alphaMap.id : 0) + '|' + (m.alphaTest > 0 ? 1 : 0)
    + '|' + (m.displacementMap && m.displacementScale !== 0 ? m.displacementMap.id : 0) + '|' + (m.wireframe ? 1 : 0);
  let d = shadowDepthMats.get(k);
  if (!d) {
    d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest, wireframe: !!m.wireframe });
    if (m.displacementMap && m.displacementScale !== 0) Object.assign(d, { displacementMap: m.displacementMap, displacementScale: m.displacementScale, displacementBias: m.displacementBias });
    d.userData.shared = true;
    shadowDepthMats.set(k, d);
  }
  return d;
}

export function toggleLightRig() { setLightRigVisible(!isLightRigOn()); }
export function withLightRig(on, fn) {
  const cur = isLightRigOn();
  setLightRigVisible(on);
  try { return fn(); } finally { setLightRigVisible(cur); }
}

function prewarmCamera() {
  if (!prewarmCam) prewarmCam = new THREE.PerspectiveCamera();
  prewarmCam.copy(host.cam, false);
  prewarmCam.layers.set(PREWARM_LAYER);
  return prewarmCam;
}

// G21: the scene the lookups compile against: just the lights, the fog and the environment (the program depends on nothing
// else of the scene). renderer.compile walks the whole target for its lights, ~9000 nodes, once per call; this list is
// collected the way render() sees the lights (a hidden group hides its lights) and refreshed every PREWARM_LIGHTS_MS. A
// light's own visible flag is read at compile time: that is how withLightRig switches the night rig.
function collectLights(o, out) {
  if (o.isLight) { o.layers.enable(PREWARM_LAYER); out.push(o); }
  if (o.visible === false || o === prewarmRoot) return;
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) collectLights(kids[i], out);
}
function prewarmLightScene() {
  const now = performance.now();
  if (!prewarmLights) { prewarmLights = new THREE.Scene(); prewarmLights.matrixAutoUpdate = false; prewarmLights.children = []; }
  if (now - prewarmLightsAt > PREWARM_LIGHTS_MS) {
    prewarmLightsAt = now;
    const out = [];
    const kids = host.scene.children;
    for (let i = 0; i < kids.length; i++) collectLights(kids[i], out);
    prewarmLights.children = out; // not add(): the lights stay where they are
  }
  prewarmLights.fog = host.scene.fog; // withoutFog has already run for a depth batch
  prewarmLights.environment = host.scene.environment;
  return prewarmLights;
}

// The program one stand-in gets (renderer.compile of just this stand-in): a known program is a cache hit, a new one starts
// its link in the background (KHR_parallel_shader_compile), as in a batch.
// (its own root: prewarmRoot holds the running batch)
const prewarmLookRoot = new THREE.Group();
function programOf(p, camera) {
  prewarmLookRoot.add(p);
  try { host.renderer.compile(prewarmLookRoot, camera, prewarmLightScene()); } finally { prewarmLookRoot.remove(p); }
  const props = host.renderer.properties.get(p.material);
  return props && props.currentProgram ? props.currentProgram : null;
}

// With the render target and the light rig / fog of a group (variant, depth) set, as for a compile of that group.
function inGroup(variant, depth, fn) {
  // program keys depend on the target (tone mapping / output colour space
  // are only applied to the screen), so compile for the scene target
  const prevTarget = host.renderer.getRenderTarget();
  host.renderer.setRenderTarget(host.postfx.sceneTarget);
  try {
    return withLightRig(variant, () => withoutFog(depth, fn));
  } finally {
    host.renderer.setRenderTarget(prevTarget);
  }
}
const sameGroup = (q, variant, depth) => q.variant === variant && !!q.proxy.userData.depth === depth;

// G21: look up the program of the stand-ins not looked up yet, of one group per frame (that of the first one), within a budget.
// A stand-in whose program and layout are covered (drawn, waiting in the queue, or in the running batch) is dropped. This also
// runs while a batch waits for its link, so duplicates never pile up behind it. New programs start their link here: at most a
// per frame after the load screen (perf-r3: many new programs in one frame stall the GPU process; one in a frame in which the
// game made programs itself), and at most PREWARM_WAITING batches of looked-up stand-ins wait in the queue.
function examinePrewarm() {
  let head = null;
  for (let i = 0; i < prewarmQueue.length; i++) if (!prewarmQueue[i].proxy.userData.pwKey) { head = prewarmQueue[i]; break; }
  if (!head) return;
  const size = dedupeBatchSize();
  if (prewarmWaiting >= PREWARM_WAITING * size) return;
  const variant = head.variant, depth = !!head.proxy.userData.depth;
  const camera = prewarmCamera();
  const progs = host.renderer.info && host.renderer.info.programs;
  const n0 = progs ? progs.length : 0;
  const newCap = size >= PREWARM_BATCH_BOOT ? size : host.gpuBusy() ? 1 : 2;
  inGroup(variant, depth, () => {
    const t0 = performance.now();
    let looked = 0;
    for (let i = prewarmQueue.indexOf(head); i < prewarmQueue.length;) {
      const q = prewarmQueue[i];
      if (q.proxy.userData.pwKey || !sameGroup(q, variant, depth)) { i++; continue; }
      if (looked >= PREWARM_EXAMINE || (looked >= 8 && performance.now() - t0 > PREWARM_EXAMINE_MS)) break;
      if (prewarmWaiting >= PREWARM_WAITING * size || (progs && progs.length - n0 >= newCap)) break;
      const { proxy } = q;
      if (!reviveProxy(proxy)) { prewarmQueue.splice(i, 1); prewarmCount.dead++; releaseProxy(proxy); continue; }
      looked++;
      prewarmCount.examined++;
      const prog = programOf(proxy, camera);
      // no program to go by (a renderer that does not tell): never a duplicate
      const key = prog ? prog.id + '|' + proxy.userData.kind : 'x' + (++prewarmUnknown);
      if (prewarmCovered.has(key)) { prewarmQueue.splice(i, 1); prewarmCount.duplicate++; releaseProxy(proxy); continue; }
      prewarmCovered.add(key);
      proxy.userData.pwKey = key;
      prewarmWaiting++;
      i++;
    }
  });
}

function startPrewarmBatch() {
  const dedupe = dedupeOn();
  let head = prewarmQueue[0];
  if (dedupe) { head = null; for (let i = 0; i < prewarmQueue.length; i++) if (prewarmQueue[i].proxy.userData.pwKey) { head = prewarmQueue[i]; break; } }
  if (!head) return;
  const variant = head.variant;
  const depth = !!head.proxy.userData.depth;
  const items = [];
  const size = dedupe ? dedupeBatchSize() : prewarmBatchSize();
  inGroup(variant, depth, () => {
    for (let i = 0; i < prewarmQueue.length && items.length < size;) {
      const q = prewarmQueue[i];
      if (!sameGroup(q, variant, depth) || (dedupe && !q.proxy.userData.pwKey)) { i++; continue; }
      const { proxy } = prewarmQueue.splice(i, 1)[0];
      if (proxy.userData.pwKey) prewarmWaiting--;
      if (!reviveProxy(proxy)) {
        prewarmCount.dead++;
        releaseProxy(proxy);
        // its duplicates are gone already: the program counts as not covered again, for whatever brings it next
        if (dedupe) prewarmCovered.delete(proxy.userData.pwKey);
        continue;
      }
      items.push(proxy);
    }
    if (!items.length) return;
    for (const p of items) prewarmRoot.add(p);
    // (looked up already: the programs are compiled, examinePrewarm)
    if (!dedupe) host.renderer.compile(prewarmRoot, prewarmCamera(), host.scene);
  });
  if (!items.length) return;
  const programs = new Set();
  for (const p of items) {
    const props = host.renderer.properties.get(p.material);
    if (props.programs) for (const pr of props.programs.values()) if (!dedupe || !prewarmDrawn.has(pr)) programs.add(pr);
  }
  // nothing left to link (every program was drawn before; only a new mesh layout): draw in the next frame
  const now = performance.now();
  prewarmBatch = { variant, depth, catalog: items.some((p) => p.userData.catalog), programs, since: now, nextCheck: !dedupe ? now + 2 * PREWARM_POLL_MS : programs.size ? now + PREWARM_POLL_MS : now };
  prewarmCount.batches++;
}

function drawPrewarmBatch() {
  const camera = prewarmCamera();
  const target = host.postfx.sceneTarget;
  const prevTarget = host.renderer.getRenderTarget();
  const autoShadow = host.renderer.shadowMap.autoUpdate;
  for (const p of [...prewarmRoot.children]) if (!reviveProxy(p)) { prewarmRoot.remove(p); prewarmCount.dead++; releaseProxy(p); }
  host.scene.add(prewarmRoot);
  host.renderer.shadowMap.autoUpdate = false;
  host.renderer.setRenderTarget(target);
  if (target) { target.scissor.set(0, 0, 1, 1); target.scissorTest = true; } else { host.renderer.setScissor(0, 0, 1, 1); host.renderer.setScissorTest(true); }
  try {
    withLightRig(prewarmBatch.variant, () => withoutFog(prewarmBatch.depth, () => host.renderer.render(host.scene, camera)));
  } finally {
    if (target) { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); } else host.renderer.setScissorTest(false);
    host.renderer.setRenderTarget(prevTarget);
    host.renderer.shadowMap.autoUpdate = autoShadow;
    host.scene.remove(prewarmRoot);
    for (const p of prewarmRoot.children) {
      const props = host.renderer.properties.get(p.material);
      if (props && props.currentProgram) prewarmDrawn.add(props.currentProgram);
      prewarmCount.drawn++;
      if (p.isSkinnedMesh) p.skeleton.dispose();
      else if (p.isInstancedMesh) p.dispose();
    }
    prewarmRoot.clear();
  }
}

// De vaste lijst (variantcatalog3d.js, #1428): per lichtstand één keer in de wachtrij, onder dezelfde sleutelbewaking als de gescande objecten.
function queueCatalog(variant) {
  const done = prewarmed[variant];
  if (done.has('CATALOGUS') || perfOff('variantlijst')) return;
  done.add('CATALOGUS');
  for (const { proxy, key } of catalogProxies()) {
    if (done.has(key)) continue;
    done.add(key);
    proxy.layers.set(PREWARM_LAYER);
    proxy.userData.catalog = true;
    proxy.userData.depth = true; // de vaste lijst is schaduwdiepte: zonder mist, zoals de schaduwpas (withoutFog)
    if (proxy.geometry && proxy.userData.kind === undefined) proxy.userData.kind = prewarmKind(proxy);
    prewarmQueue.push({ proxy, variant });
    prewarmCount.queued++;
  }
}

// Staat er nog iets van de vaste lijst in de wachtrij of in de lopende batch? (het laadscherm wacht hier alleen op, niet op de hele wachtrij)
export const catalogPending = () => prewarmQueue.some((q) => q.proxy.userData.catalog) || !!(prewarmBatch && prewarmBatch.catalog);

export function prewarmLightVariants() {
  const variant = !isLightRigOn();
  if (variant !== prewarmLastVariant) { prewarmLastVariant = variant; prewarmQuiet = 0; }
  queueCatalog(variant);
  queueCatalog(!variant); // de huidige lichtstand ook: de planner van het laadscherm compileert geen schaduwdiepte-programma's
  const kids = host.scene.children;
  for (let i = 0, n = Math.min(prewarmQuiet >= 2 ? PREWARM_SLICE_QUIET : PREWARM_SLICE, kids.length); i < n; i++) {
    if (prewarmCursor >= kids.length) { prewarmCursor = 0; prewarmQuiet = prewarmFound ? 0 : prewarmQuiet + 1; prewarmFound = 0; }
    const o = kids[prewarmCursor++];
    if (o !== prewarmRoot) scanForPrewarm(o, variant);
  }
  if (dedupeOn()) examinePrewarm();
  if (prewarmBatch) {
    // A completion query is a synchronous round trip to the GPU process that
    // waits out its backlog (later ones in the same task are cheap), so ask
    // only every PREWARM_POLL_MS; ready programs are dropped from the list.
    const now = performance.now();
    const B = prewarmBatch;
    if (now - B.since < PREWARM_WAIT_MS) {
      if (now < B.nextCheck) return;
      B.nextCheck = now + PREWARM_POLL_MS;
      // perf-r3 (24-11, profiel: isReady 133 ms in één beeld): de vraag is een synchrone rondgang naar het GPU-proces die zijn
      // achterstand afwacht. Niet vragen in een beeld waarin het spel net nieuwe programma's liet compileren (dan is die achterstand
      // het grootst) of terwijl de compilewachtrij nog loopt; en via de gedeelde, gedoseerde vraag van scene3d.js (programLinked,
      // COMPLETION_STATUS, hoogstens één rondgang per 25 ms voor alles).
      if (B.programs.size && host.gpuBusy() && (B.skips = (B.skips || 0) + 1) <= 4) return; // hoogstens 4 keer (1 s) overslaan: de bootwacht hangt aan deze batch
      for (const p of B.programs) {
        if (!(host.linked ? host.linked(p) : p.isReady())) return;
        B.programs.delete(p);
      }
    }
    drawPrewarmBatch();
    prewarmBatch = null;
  }
  if (prewarmQueue.length) startPrewarmBatch(); // (niet wachten op gpuBusy: de bootwacht (prewarmQueued) liep dan nooit leeg)
}


// Wat er nog te warmen valt: een wachtrij of een lopende batch (voor prewarmBusy en de opruimstap in scene3d.js).
export const prewarmQueued = () => !!(prewarmQueue.length || prewarmBatch);

// G21 (#1460): tellers voor de metingen (rondrit, fpslaad) en de tests: hoeveel stand-ins erbij kwamen, bekeken, als dubbel of dood
// vervielen, terugkwamen (pool met nieuwe geometrie) en getekend werden; plus de rij nu en (detail) de grootste materiaalsoorten erin.
export function prewarmStats(detail = false) {
  const s = { ...prewarmCount, queue: prewarmQueue.length, waiting: prewarmWaiting, batch: !!prewarmBatch, covered: prewarmCovered.size };
  if (detail) {
    const by = {};
    for (const q of prewarmQueue) { const m = q.proxy.material; const k = (q.proxy.userData.depth ? 'D:' : '') + (m ? m.type + (m.name ? ':' + m.name : '') : '?'); by[k] = (by[k] || 0) + 1; }
    s.byMaterial = Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12));
    s.materials = new Set(prewarmQueue.map((q) => q.proxy.material)).size;
  }
  return s;
}
