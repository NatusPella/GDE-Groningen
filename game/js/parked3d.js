import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { UNLIT_LAMP } from './nightlights3d.js';
import { lookCode } from './vehiclelook.js';
import { perfOff } from './devflags.js';
import { bornTime, patchParkedFade, PARKED_ALWAYS } from './parkedfade.js'; // #1423: auto's dithert in
import { parkedSyncNeeded } from './parkedsyncguard.js'; // #1590: idle-guard
import { parkedCabinGeometry, cabinSharedMaterial, wantsNormalCabin } from './cabin3d.js'; // #1460: de cabine van een geparkeerde auto
import { zetGlasDaglicht } from './voertuigglas.js'; // #1460: het glas van de geparkeerde auto's wordt 's nachts dichter

// Sleeping parked cars (parkedcars.js) drawn as a handful of merged, static
// meshes: every 64 m chunk bakes its cars into one geometry per material
// (a few draw calls for the whole street instead of ~15 per car), with no
// per-frame matrix work. A chunk is rebaked only when a car in it spawns,
// or falls asleep, as a job sliced over frames within a small time budget; a
// car that wakes is collapsed out of its chunk's buffers straight away.

const CHUNK = 64;
const BUILD_BUDGET_MS = 0.9;
// #1548: een blok dichtbij mag niet achterlopen (de auto's daarin zijn zolang onzichtbaar): een ruimer budget
export const URGENT_R = 130; // m, tot het midden van het blok
const URGENT_BUDGET_MS = 3;
const SLICE = 1500; // vertices written between budget checks

const protos = new Map(); // model object (of een gepimpte auto: een tekstsleutel) -> { parts, shadows, glows }
const PROTO_MAX = 64; // gepimpte auto's hebben elk een eigen sleutel: de oudste vallen weg en worden zo nodig opnieuw gebouwd (leakwatch)
let glowNight = false; // epic Autotuning (#1155): de underglow van geparkeerde auto's brandt alleen 's nachts
const chunks = new Map(); // key -> { cars: Set, meshes: [], dirty }
let root = null;

// Vehicle meshes get their own (identical) material instances; the bake
// folds equivalent ones together so a chunk is ~3 draw calls, not 3 per car.
const canon = new Map();
const glasCanon = []; // de gedeelde glasmaterialen (een per variant en dekking), voor de dag-nachtwissel
const fadeNow = { value: 0 }; // uParkedNow (s): de klok van de intrede
let fadeSince = -1; // s van de eerste synchronisatie
let viewX = 0, viewY = 0, viewR = 0; // de kijker en tekenafstand van de laatste synchronisatie
function canonical(m) {
  const key = [m.type, m.color && m.color.getHex(), m.emissive && m.emissive.getHex(), m.roughness, m.metalness,
    m.vertexColors, m.map ? m.map.uuid : '', m.transparent, m.opacity, m.side].join('|');
  let c = canon.get(key);
  if (!c) { c = m.clone(); patchParkedFade(c, fadeNow); canon.set(key, c); if (c.userData && c.userData.glasVariant) glasCanon.push(c); } // een eigen kopie: de dither mag de levende voertuigen niet raken
  return c;
}

const _m = new THREE.Matrix4();
const _car = new THREE.Matrix4();
const _nm = new THREE.Matrix3();

// De sleutel van het model: de modelobjecten zelf zijn gedeeld; een gepimpte auto deelt zijn voorbeeld met elke auto met dezelfde look en lak.
const protoKey = (v) => (v.look ? 't|' + [v.model.name, v.model.len, v.model.wid, v.model.color, lookCode(v.look, 'auto')].join('|') : v.model);

// De lichtere LOD-niveaus van een voertuig (vehiclelod3d.js attachVehicleLods: meshes 'lod1' en 'lod2' onder de romp) zijn eenvoudiger kopieen
// van niveau 0. Een gebakken blok heeft geen LOD-wissel, dus ze meebakken zette bij elke geparkeerde auto het volle model, een vereenvoudigde
// romp en een silhouetblok over elkaar (#1548): ruim een derde meer driehoeken en bij het wekken van de auto (live model, niveau 0)
// een andere vorm. Alleen niveau 0 wordt gebakken, zoals de speler het dichtbij ziet.
export const lodDuplicate = (o) => o.name === 'lod1' || o.name === 'lod2';

function protoFor(v, buildActor) {
  const key = protoKey(v);
  let p = protos.get(key);
  if (p) return p;
  const actor = buildActor(v);
  actor.position.set(0, 0, 0);
  actor.rotation.set(0, 0, 0);
  actor.updateMatrixWorld(true);
  const parts = [], shadows = [], glows = [];
  const slim = wantsNormalCabin(v);
  let skippedTris = 0;
  const shadowMesh = actor.userData.shadow;
  actor.traverse((o) => {
    if (o.isMesh && o.name === 'lookGlow') { glows.push({ geo: o.geometry, matrix: o.matrixWorld.clone(), material: o.material }); return; } // de underglow: een eigen laag, alleen 's nachts
    if (!o.isMesh || !o.visible) return;
    if (slim && o.name === 'interieurSimpel') { skippedTris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; return; } // #1460: de cabine (niveau 1, per auto) vervangt het zware eenvoudige interieur
    if (lodDuplicate(o)) { skippedTris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; return; } // #1548: de lichtere niveaus (lod1, lod2) hangen onder de romp en zijn kopieen van het volle model
    // parked: lamp lenses unlit (index 2 is the vehicles' unshaded lamp material)
    const lamp = Array.isArray(o.material) && o.material[2];
    if (lamp && lamp.isMeshBasicMaterial && lamp.vertexColors) {
      const dim = lamp.clone();
      dim.color.setScalar(UNLIT_LAMP);
      o.material = o.material.slice();
      o.material[2] = dim;
    }
    if (o.parent && o.parent !== actor && !o.parent.visible) return;
    const entry = { geo: o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, matrix: o.matrixWorld.clone(), material: o.material };
    (o === shadowMesh ? shadows : parts).push(entry);
  });
  const bm = actor.userData.body ? actor.userData.body.matrixWorld.clone() : new THREE.Matrix4();
  p = { parts, shadows, glows, skippedTris, slim, bodyMatrix: bm };
  protos.set(key, p);
  if (protos.size > PROTO_MAX) protos.delete(protos.keys().next().value);
  return p;
}

// Appends the part's triangles, transformed by `mat`, to the per-material
// buckets (a geometry group maps to material[group.materialIndex]).
// Buckets hold [part, matrix, start, count] runs; meshOf writes them out.
function bake(buckets, part, mat, car) {
  const g = part.geo;
  const mats = Array.isArray(part.material) ? part.material : [part.material];
  const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
  for (const gr of groups) {
    const material = canonical(mats[gr.materialIndex] || mats[0]);
    let b = buckets.get(material);
    if (!b) buckets.set(material, b = { runs: [], n: 0 });
    const count = Math.min(gr.start + gr.count, g.attributes.position.count) - gr.start;
    if (count <= 0) continue;
    b.runs.push([g, mat.clone(), gr.start, count, car]);
    b.n += count;
  }
}

// Flattened, inlined transform of one run into the output arrays.
function writeRun(run, at, pos, nrm, col, uv) {
  const [g, m, start, count] = run;
  const e = m.elements;
  _nm.getNormalMatrix(m);
  const n = _nm.elements;
  const P = g.attributes.position.array, N = g.attributes.normal && g.attributes.normal.array;
  const C = g.attributes.color, U = g.attributes.uv && g.attributes.uv.array;
  // colours are baked as normalized bytes (the vehicle builders' own format)
  const cs = C ? C.itemSize : 0, CA = C && C.array, cm = C && !C.normalized ? 255 : 1;
  for (let k = 0; k < count; k++) {
    const i = start + k, o = at + k;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    pos[o * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
    pos[o * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    pos[o * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    if (N) {
      const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
      let nx = n[0] * a + n[3] * b + n[6] * c, ny = n[1] * a + n[4] * b + n[7] * c, nz = n[2] * a + n[5] * b + n[8] * c;
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm[o * 3] = nx / l; nrm[o * 3 + 1] = ny / l; nrm[o * 3 + 2] = nz / l;
    } else nrm[o * 3 + 1] = 1;
    if (CA) { col[o * 3] = CA[i * cs] * cm; col[o * 3 + 1] = CA[i * cs + 1] * cm; col[o * 3 + 2] = CA[i * cs + 2] * cm; }
    else { col[o * 3] = 255; col[o * 3 + 1] = 255; col[o * 3 + 2] = 255; }
    if (U) { uv[o * 2] = U[i * 2]; uv[o * 2 + 1] = U[i * 2 + 1]; }
  }
}

function newMesh(buckets, cast) {
  const mats = [...buckets.keys()];
  if (!mats.length) return null;
  let n = 0;
  for (const m of mats) n += buckets.get(m).n;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('aBorn', new THREE.BufferAttribute(new Float32Array(n), 1)); // #1423: wanneer de auto verscheen
  const runs = [];
  let at = 0;
  mats.forEach((m, i) => {
    const b = buckets.get(m);
    g.addGroup(at, b.n, i);
    for (const run of b.runs) { runs.push([run, at]); at += run[3]; }
  });
  const mesh = new THREE.Mesh(g, mats.length === 1 ? mats[0] : mats);
  mesh.castShadow = cast;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.matrixWorldAutoUpdate = false;
  mesh.updateMatrixWorld(true);
  return { mesh, runs };
}

// Generator: fills the chunk's new buffers slice by slice, then swaps them in.
function* bakeJob(chunk, buildActor) {
  const body = new Map(), shade = new Map(), glow = new Map();
  for (const v of chunk.cars) {
    if (!protos.has(protoKey(v))) yield 'proto';
    const p = protoFor(v, buildActor);
    _car.makeRotationY(-v.angle).setPosition(v.x, 0, v.y);
    for (const part of p.parts) bake(body, part, _m.multiplyMatrices(_car, part.matrix), v);
    if (p.slim) { const g = parkedCabinGeometry(v); if (g) bake(body, { geo: g, material: cabinSharedMaterial(), matrix: p.bodyMatrix }, _m.multiplyMatrices(_car, p.bodyMatrix), v); } // de cabine van deze auto (bekleding per id)
    for (const part of p.shadows) bake(shade, part, _m.multiplyMatrices(_car, part.matrix), v);
    for (const part of p.glows) bake(glow, part, _m.multiplyMatrices(_car, part.matrix), v);
  }
  chunk.baking = chunk.added; // tot hier verzameld: wat later bijkomt vraagt een volgende bak
  const built = [newMesh(body, true), newMesh(shade, false)].filter(Boolean);
  const ranges = new Map();
  for (const { mesh, runs } of built) {
    const a = mesh.geometry.attributes;
    for (const [run, at] of runs) {
      for (let k = 0; k < run[3]; k += SLICE) {
        const sub = [run[0], run[1], run[2] + k, Math.min(SLICE, run[3] - k)];
        writeRun(sub, at + k, a.position.array, a.normal.array, a.color.array, a.uv.array);
        yield 'slice';
      }
      const car = run[4];
      if (!ranges.has(car)) ranges.set(car, []);
      ranges.get(car).push([mesh, at, run[3]]);
    }
    mesh.geometry.computeBoundingSphere();
  }
  if (built[1]) built[1].mesh.renderOrder = 1;
  const glowBuilt = newMesh(glow, false);
  if (glowBuilt) { glowBuilt.mesh.renderOrder = 2; glowBuilt.mesh.name = 'parked-glow'; glowBuilt.mesh.visible = glowNight; built.push(glowBuilt); }
  // #1548: de intrede begint als het blok in beeld komt, niet bij het verzamelen: een bak van meer dan PARKED_FADE_S liet de auto
  // anders alsnog hard verschijnen. Wie al eerder in beeld stond houdt zijn geboortetijd.
  const nowS = performance.now() / 1000;
  for (const [car, list] of ranges) {
    if (car._born === undefined) car._born = bornTime(Math.hypot(car.x - viewX, car.y - viewY), nowS, fadeSince);
    for (const [mesh, at, count] of list) mesh.geometry.attributes.aBorn.array.fill(car._born, at, at + count);
  }
  for (const m of chunk.meshes) { root.remove(m); m.geometry.dispose(); }
  chunk.meshes = built.map((b) => b.mesh);
  for (const m of chunk.meshes) root.add(m);
  chunk.ranges = ranges;
  // cars that left while this job ran
  for (const car of [...ranges.keys()]) if (!chunk.cars.has(car)) collapse(chunk, car);
}

// 's nachts aan, overdag uit: de underglow van de geparkeerde auto's (een laag per blok, geen losse lichten).
export function setParkedGlowNight(night) {
  const dag = 1 - Math.max(0, Math.min(1, night || 0));
  for (const g of glasCanon) zetGlasDaglicht(g, dag, 0); // goedkoop: alleen bij een nieuwe daglichtstap
  const on = night > 0.3;
  if (on === glowNight) return;
  glowNight = on;
  for (const c of chunks.values()) for (const m of c.meshes) if (m.name === 'parked-glow') m.visible = on;
}

// Degenerates a car's triangles in place: gone this frame, no rebake needed.
function collapse(chunk, car) {
  const list = chunk.ranges && chunk.ranges.get(car);
  if (!list) return;
  for (const [mesh, at, count] of list) {
    const attr = mesh.geometry.attributes.position, p = attr.array;
    const x = p[at * 3], y = p[at * 3 + 1], z = p[at * 3 + 2];
    for (let i = at; i < at + count; i++) { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; }
    attr.needsUpdate = true;
  }
  chunk.ranges.delete(car);
}

const keyOf = (v) => Math.floor(v.x / CHUNK) + ',' + Math.floor(v.y / CHUNK);

// De driehoeken per model (perf-meting #1548): gebakken (niveau 0) en wat het weglaten van lod1 en lod2 scheelt.
export function parkedProtoTris() {
  const out = [];
  for (const p of protos.values()) {
    let baked = 0;
    for (const q of p.parts) baked += (q.geo.index ? q.geo.index.count : q.geo.attributes.position.count) / 3;
    out.push({ baked: Math.round(baked), skipped: Math.round(p.skippedTris) });
  }
  return out;
}

// #1354: hoeveel brokken geparkeerde auto's nog gebakken moeten worden (een chunk met auto's zonder gebakken mesh)
export function parkedPending() { let n = 0; for (const c of chunks.values()) if (c.dirty) n++; return n; }

const seenCars = new Set(); // #1590: hergebruikt, geen nieuwe Set per beeld
let lastSync = null;

// #1548: een auto die weer gaat slapen verdwijnt op dat moment uit world.vehicles, maar staat pas na de herbak (meerdere beelden) in zijn blok.
// Zolang dat duurt houdt scene3d het live model: elke slaper met een live model die het blok nog niet tekent komt in keep.
export function keepUntilBaked(sleeping, live, keep /* Set van ids */) {
  for (const v of sleeping) {
    if (!live.has(v.id) || Math.abs(v.x - viewX) > viewR || Math.abs(v.y - viewY) > viewR) continue;
    const c = v._chunkKey && chunks.get(v._chunkKey);
    if (!(c && c.ranges && c.ranges.has(v))) keep.add(v.id);
  }
}

export function syncParkedLayer(scene, sleeping, buildActor, player, drawDist) {
  if (!root) { root = new THREE.Group(); root.name = 'parked-cars'; root.matrixAutoUpdate = false; scene.add(root); }
  const nowS = performance.now() / 1000;
  fadeNow.value = nowS; // elk beeld, ook als de lus hieronder wordt overgeslagen: de dither loopt op deze klok
  if (fadeSince < 0) fadeSince = nowS;
  viewX = player.x; viewY = player.y; viewR = drawDist;
  if (!parkedSyncNeeded(lastSync, { x: player.x, y: player.y, size: sleeping.size, open: parkedPending() })) { lastSync.frames++; return; }
  lastSync = { x: player.x, y: player.y, size: sleeping.size, frames: 0 };
  const seen = seenCars; seen.clear();
  for (const v of sleeping) {
    if (Math.abs(v.x - player.x) > drawDist || Math.abs(v.y - player.y) > drawDist) continue;
    const key = v._chunkKey || (v._chunkKey = keyOf(v));
    seen.add(v);
    let c = chunks.get(key);
    if (!c) chunks.set(key, c = { cars: new Set(), meshes: [], ranges: null, job: null, dirty: true, added: 0, baking: 0 });
    // #1548: een lopende bak niet opnieuw beginnen; bij een stroom nieuwe auto's kwam het blok anders nooit klaar
    if (!c.cars.has(v)) { c.cars.add(v); c.added++; c.dirty = true; }
    if (perfOff('parkedfade')) v._born = PARKED_ALWAYS; // #1423: anders krijgt de auto zijn geboortetijd als het blok geplaatst wordt
  }
  for (const [key, c] of chunks) {
    for (const v of c.cars) {
      if (seen.has(v)) continue;
      c.cars.delete(v);
      v._chunkKey = null;
      if (sleeping.has(v)) v._born = undefined; // buiten de tekenafstand: bij terugkeer zet hij opnieuw in (een gewekte auto niet)
      collapse(c, v);
    }
    if (!c.cars.size) {
      for (const m of c.meshes) { root.remove(m); m.geometry.dispose(); }
      chunks.delete(key);
    }
  }
  // #1410: de dichtstbijzijnde brokken eerst (de auto's die je het eerst ziet), en met meer dan twee openstaande brokken
  // een ruimer budget (tot 2x, alleen zolang er iets openstaat): rijden op snelheid vraagt dat de straat voor je klaar is
  const open = [];
  for (const [key, c] of chunks) if (c.dirty) open.push([chunkAfstand(key, player), c]);
  open.sort((a, b) => a[0] - b[0]);
  const until = performance.now() + bakeBudget(open.length, open.length ? open[0][0] : Infinity);
  let protoBuilt = false;
  for (const [, c] of open) {
    if (!c.job) c.job = bakeJob(c, buildActor);
    while (performance.now() < until) {
      const step = c.job.next();
      if (step.done) { c.job = null; c.dirty = c.baking !== c.added; break; }
      // a fresh model prototype is a full mesh build: at most one per frame
      if (step.value === 'proto') { if (protoBuilt) break; protoBuilt = true; }
    }
    if (performance.now() >= until) break;
  }
}

// De afstand van het midden van een brok (sleutel 'x,y' van keyOf) tot de speler.
function chunkAfstand(key, player) {
  const i = key.indexOf(',');
  return Math.hypot((Number(key.slice(0, i)) + 0.5) * CHUNK - player.x, (Number(key.slice(i + 1)) + 0.5) * CHUNK - player.y);
}
export function bakeBudget(openChunks, nearest = Infinity) {
  if (openChunks && nearest < URGENT_R) return URGENT_BUDGET_MS;
  return BUILD_BUDGET_MS * (1 + Math.min(1, Math.max(0, openChunks - 2) / 4));
}
