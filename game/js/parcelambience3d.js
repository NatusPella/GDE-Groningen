// De tekenlaag van de landelijkheid (parcelambience.js, weiland-leven #1438): kavels als gekleurde stroken (een InstancedMesh, hoogstens 1 tekencall),
// de planten van het gewas dichtbij als instanced vormen uit farmcrops3d.js (dezelfde als op je eigen akker, per gewas en stadium één mesh), hooibalen,
// een struikenrij, een geparkeerde trekker en de boeren die overdag werken (hoogstens drie, binnen 800 m). Geen nieuwe shaders, geen lichten, geen
// botsing: wie er doorheen loopt merkt niets, de trekker stopt als je dichtbij komt. Gekochte percelen verdwijnen via een korte krimp (geen pop).
// Samen spelen: alles volgt uit perceel-id en speltijd; host en gast zien hetzelfde zonder bericht. De koppeling met het spel (index, bezit, wereldklok,
// tegels, vee van de generator) staat in parcelambiencelive.js, zodat een losse proefpagina dit bestand zonder het spel kan gebruiken.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { applyInteriorCut } from './interiorcut3d.js';
import * as A from './parcelambience.js';
import { plantGeometrie, plantMateriaal } from './farmcrops3d.js';
import { Vehicle, MACHINE_MODELLEN } from './vehicle.js';
import { buildVehicleMesh, updateVehicleWheelSpin } from './models3d_vehicles.js';
import { buildPersonMesh } from './models3d_people.js';
import { vehicleSeat, placeSeatedLocal } from './seating3d.js';
import { bouwWerktuig, ruimWerktuig, animeerWerktuig } from './werktuigen3d.js';
import { baleGeometry } from './countrymodels.js';
import { workerLook, slide } from './farmworkers.js';
import { createFieldLayer } from './parcelfield3d.js';

export const GROUND_R = 720;       // m: kavels als kleurvlak
export const DESIGN_R = 760;       // m: ontwerpen in het geheugen
export const PLANT_R = 85;         // m: planten
export const PLANT_CAP = 6000;     // planten in totaal
export const PROP_R = 260;         // m: balen, struiken, trekkers
export const HERD_R = 420;         // m: vee
export const QUAD_CAP = 1200;
export const ANIMAL_CAP = 150;     // dieren in totaal (nu zichtbaar): de dichtstbijzijnde kudden gaan voor
export const TROUGH_CAP = 60;
export const BALE_CAP = 300, SHRUB_CAP = 500;
const CANOPY_CAP = 2200;    // vakken staand gewas
const CANOPY_CELL = 22;     // m per vak
const CANOPY_FROM = 55;     // m: dichterbij staan de losse planten
const CANOPY_H = { mais: 1.9, graan: 0.75, koolzaad: 0.95, aardappelen: 0.45, bieten: 0.4, uien: 0.35 };
export const FADE_S = 0.9;
export const TICK_S = 2.5;         // hoe vaak de stroken en planten opnieuw bepaald worden (de speltijd loopt langzaam)

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), c3 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0), ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
const hash01 = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

// Een vlak van 1 x 1 in x (lengte, langs de rijen) en z (breedte) met acht stroken van afwisselend licht en iets donkerder: het maaipatroon, ook van ver te zien.
export function stripeGeometry(n = 8) {
  const pos = [], col = [], nor = [];
  for (let i = 0; i < n; i++) {
    const z0 = -0.5 + i / n, z1 = -0.5 + (i + 1) / n, c = i % 2 ? 0.9 : 1.0;
    for (const [x, z] of [[-0.5, z0], [-0.5, z1], [0.5, z0], [0.5, z0], [-0.5, z1], [0.5, z1]]) { pos.push(x, 0, z); nor.push(0, 1, 0); col.push(c, c, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// Een vak van 1 x 1 met zes rijen staand gewas (hoogte 1): schuine flanken, een donkere voet en een lichte, ongelijke kruin.
function canopyGeometry(rijen = 9) {
  const pos = [], col = [];
  const punt = (p, c) => { pos.push(...p); col.push(c, c, c); };
  const vlak = (a, b, c, d) => { for (const [p, k] of [a, b, c, a, c, d]) punt(p, k); };
  const br = 1 / rijen;
  for (let i = 0; i < rijen; i++) {
    const z = -0.5 + i * br, h0 = 0.86 + 0.14 * ((i * 7) % 3) / 2, h1 = 0.86 + 0.14 * ((i * 5 + 1) % 3) / 2, m = z + br / 2;
    const l0 = [[-0.5, 0, z], 0.55], l1 = [[0.5, 0, z], 0.55], r0 = [[-0.5, 0, z + br], 0.55], r1 = [[0.5, 0, z + br], 0.55], t0 = [[-0.5, h0, m], 1.12], t1 = [[0.5, h1, m], 1.12];
    vlak(l0, t0, t1, l1); vlak(r1, t1, t0, r0);
    for (const p of [l0, r0, t0, l1, t1, r1]) punt(p[0], p[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Eén plek voor het gewone materiaal met hoekpuntkleuren (contentbudget); elke laag krijgt wel zijn eigen exemplaar.
const gekleurd = () => new THREE.MeshLambertMaterial({ vertexColors: true });

function instanced(geo, mat, cap, shadow = false) {
  const m = new THREE.InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true;
  m.userData.shared = true;
  return m;
}

// env: { scene, warm(obj)?, getIndex(): { parcels } | null, isOwned(id), groundAt(x, y), blocked(x, y, margin), busy(): bool, addAnimals(list), removeAnimals(list), makeAnimal(kind, variant, x, y, rect, rng), reduced }
export function createAmbience(env) {
  const S = {
    designs: new Map(),    // id -> { d, at } | { pending: true, retry }
    fades: new Map(),      // id -> leeftijd (s)
    herds: new Map(),      // id -> dieren
    actors: new Map(),     // sleutel -> { group, v, ..., cur, target }
    tick: TICK_S, shown: new Set(), t: 0, stats: { quads: 0, troughs: 0, plants: 0, bales: 0, shrubs: 0, designs: 0, farmers: 0, animals: 0, tractors: 0 },
    viewX: 0, viewY: 0, tH: 0,
  };
  const group = new THREE.Group();
  group.name = 'parcelambience';
  env.scene.add(group);
  const quadMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const quads = instanced(stripeGeometry(), quadMat, QUAD_CAP);
  quads.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(QUAD_CAP * 3), 3);
  quads.receiveShadow = true;
  const bales = instanced(baleGeometry(), gekleurd(), BALE_CAP, true);
  bales.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BALE_CAP * 3), 3);
  const shrubGeo = new THREE.IcosahedronGeometry(0.7, 0).translate(0, 0.55, 0);
  const shrubs = instanced(shrubGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), SHRUB_CAP, true);
  shrubs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SHRUB_CAP * 3), 3);
  // waterbakken (een lage houten bak met water) bij de kudden paarden, ezels en pony's
  const troughGeo = (() => {
    const geos = [new THREE.BoxGeometry(2.2, 0.5, 0.7).translate(0, 0.25, 0), new THREE.PlaneGeometry(1.9, 0.45).rotateX(-Math.PI / 2).translate(0, 0.45, 0)];
    const col = [[0.42, 0.3, 0.2], [0.35, 0.55, 0.7]], pos = [], nor = [], cs = [];
    geos.forEach((g, gi) => { const n = g.toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); for (let i = 0; i < n.attributes.position.count; i++) cs.push(...col[gi]); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    return g;
  })();
  const troughs = instanced(troughGeo, gekleurd(), TROUGH_CAP, true);
  const canopy = instanced(canopyGeometry(), gekleurd(), CANOPY_CAP);
  canopy.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CANOPY_CAP * 3), 3);
  group.add(quads, bales, shrubs, troughs, canopy);
  for (const m of [quads, bales, shrubs, troughs, canopy]) applyInteriorCut(m.material, { street: true }); // F3s: geen maaistroken, balen of struiken door de vloer van een binnenset
  // F4g (#1460): deze laag ontstaat na de opwarm bij de start (de eerste frame van het spel): de programma's gaan meteen naar de opwarm (env.warm),
  // anders linkten ze bij het eerste weiland in beeld. Hetzelfde voor elke plantmesh die later bijkomt.
  const field = createFieldLayer(env, group);   // sloten, hekken, palen, schuilhutten, silo's, geiten, liggende dieren en vogels (parcelfield.js)
  if (env.warm) env.warm(group); if (env.warm) env.warm(canopy);
  const plantMat = plantMateriaal();
  const plantMeshes = new Map();
  const plantMesh = (crop, stadium) => {
    const k = crop + ':' + stadium;
    let m = plantMeshes.get(k);
    if (!m) { m = instanced(plantGeometrie(crop, A.LOOK[crop], stadium), plantMat, 2600); group.add(m); plantMeshes.set(k, m); if (env.warm) env.warm(m); }
    return m;
  };
  const BALE_COLORS = [0xe8e8e2, 0x2a2a2a, 0x9fb58a, 0xc9b26a, 0xc9b26a];

  const inFade = (id) => S.fades.has(id);
  const shrinkOf = (id) => { const a = S.fades.get(id); return a === undefined ? 1 : Math.max(0, 1 - a / FADE_S); };
  const ground = (x, y) => (env.groundAt ? env.groundAt(x, y) : 0);

  // ---- ontwerpen ----
  function ensureDesign(p, ix) {
    const e = S.designs.get(p.id);
    if (e && (e.d || S.t < e.retry)) return e;
    const poly = ix.parcels.shapeOf(p.id);
    if (!poly) return null;
    const raw = A.designParcel(p, poly);
    // tegels die nog niet geladen zijn tellen als geblokkeerd: dan een paar seconden later opnieuw
    const d = raw ? A.filterDesign(raw, (x, y, m) => env.blocked(x, y, m)) : null;
    const ent = d ? { d } : { d: null, retry: S.t + 4 };
    S.designs.set(p.id, ent);
    return ent;
  }

  function nearParcels(ix, x, y, r) {
    return ix.parcels.inRect(x - r, y - r, x + r, y + r).filter((p) => p.ha >= A.MIN_HA);
  }

  // ---- vee ----
  function syncHerds() {
    // de dichtstbijzijnde percelen eerst, zodat de grens (ANIMAL_CAP) altijd de verste kudden laat vallen
    const near = [];
    for (const id of S.shown) {
      const e = S.designs.get(id);
      if (!e || !e.d || inFade(id)) continue;
      let best = Infinity;
      for (const h of e.d.herds) best = Math.min(best, Math.hypot(h.x - S.viewX, h.y - S.viewY));
      if (best < HERD_R) near.push([best, id, e.d.herds.reduce((n, h) => n + h.n, 0)]);
    }
    near.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    const want = new Set();
    let budget = ANIMAL_CAP;
    for (const [, id, n] of near) { if (S.herds.has(id) || n <= budget) { want.add(id); budget -= n; } }
    for (const [id, list] of [...S.herds]) if (!want.has(id)) { env.removeAnimals(list); S.herds.delete(id); }
    for (const id of want) {
      if (S.herds.has(id)) continue;
      const list = [];
      for (const h of S.designs.get(id).d.herds) {
        const R = A.rngOf(h.seed), members = A.herdMembers(h), made = [];
        const w = h.rect[2] - h.rect[0], hgt = h.rect[3] - h.rect[1];
        for (const m of members) {
          const x = h.x + m.ox * w * 0.8, y = h.y + m.oy * hgt * 0.8;
          const a = env.makeAnimal(m.kind, m.variant, x, y, h.rect, R);
          made.push(a);
          if (!a) continue;
          a.ambient = true;   // sfeer: nooit stuk door een auto (countryside.js), ze schrikken en wijken uit
          a.hx = h.x; a.hy = h.y; a.spread = Math.max(h.kind === 'fowl' ? 3 : 6, w / 2);
          a.size = m.size;
          if (h.trough) a.trough = h.trough;
          if (m.kind === 'cow') a.gate = A.herdGate(h);   // G44: met melktijd naar het hek, de kant van de stal
          list.push(a);
        }
        members.forEach((m, i) => { if (m.mother !== null && made[i] && made[m.mother] && m.mother !== i) made[i].follow = made[m.mother]; });
      }
      if (list.length && env.addAnimals(list)) S.herds.set(id, list); else if (list.length) { /* generator nog niet klaar: volgende tik opnieuw */ }
    }
  }

  // ---- stroken, planten, balen en struiken ----
  function rebuild() {
    const tH = S.tH;
    let nq = 0, nb = 0, ns = 0, np = 0, nk = 0;
    const plantCount = new Map();
    const plantLists = [];
    const shown = [...S.shown].map((id) => S.designs.get(id)).filter((e) => e && e.d).map((e) => e.d)
      .sort((a, b) => Math.hypot(a.plots[0].cx - S.viewX, a.plots[0].cy - S.viewY) - Math.hypot(b.plots[0].cx - S.viewX, b.plots[0].cy - S.viewY));
    for (const d of shown) {
      const sh = shrinkOf(d.id);
      if (sh <= 0) continue;
      const fdx = field.fieldOf(d), exl = fdx && fdx.excl.length ? fdx.excl : null;   // erf en hooiberg: daar groeit geen gewas
      for (const q of d.plots) {
        const dist = Math.hypot(q.cx - S.viewX, q.cy - S.viewY);
        if (dist > GROUND_R) continue;
        const st = A.plotState(q, tH);
        const split = st.work && st.f > 0 && st.f < 1;
        const parts = split ? [[0, st.f, st.done], [st.f, 1, st.todo]] : [[0, 1, st.todo]];
        for (const [f0, f1, look] of parts) {
          if (nq >= QUAD_CAP) break;
          const wid = (f1 - f0) * q.wid * sh, vm = q.v0 + ((f0 + f1) / 2) * q.wid, um = (q.u0 + q.u1) / 2;
          const [x, y] = A.toWorld(d.a, um, vm);
          q4.setFromAxisAngle(UP, -d.a);
          m4.compose(p3.set(x, ground(x, y) + 0.05, y), q4, s3.set(q.len * sh, 1, Math.max(0.01, wid)));
          quads.setMatrixAt(nq, m4); quads.setColorAt(nq, c3.setHex(look.ground)); nq++;
          // staand gewas op afstand, in vakken: zo is een akker ook ver weg vol en hoog
          const hoog = look.plant && !look.plant.sparse ? (CANOPY_H[look.plant.crop] || 0) * clamp01(look.plant.growth) : 0;
          if (hoog > 0.2) {
            const nu = Math.max(1, Math.round(q.len / CANOPY_CELL)), nv = Math.max(1, Math.round(wid / CANOPY_CELL));
            const cl = q.len / nu, cw = wid / nv, gewas = A.LOOK[look.plant.crop];
            c3.setHex(look.plant.growth > 0.7 ? gewas.rijp : gewas.jong);
            for (let i = 0; i < nu && nk < CANOPY_CAP; i++) {
              for (let j = 0; j < nv && nk < CANOPY_CAP; j++) {
                const [cx, cy] = A.toWorld(d.a, q.u0 + (i + 0.5) * cl, vm - wid / 2 + (j + 0.5) * cw);
                if (Math.hypot(cx - S.viewX, cy - S.viewY) < CANOPY_FROM) continue;
                if (exl && exl.some(([ex, ey, er]) => Math.hypot(cx - ex, cy - ey) < er + Math.max(cl, cw) / 2)) continue;
                m4.compose(p3.set(cx, ground(cx, cy) + 0.05, cy), q4, s3.set(cl * sh, hoog * sh, cw * sh));
                canopy.setMatrixAt(nk, m4); canopy.setColorAt(nk, c3); nk++;
              }
            }
          }
          if (look.plant && dist < PLANT_R + q.len / 2 && np < PLANT_CAP) {
            const pl = look.plant, lay = layoutOf(pl.crop, pl.sparse);
            const vA = q.v0 + f0 * q.wid + 1, vB = q.v0 + f1 * q.wid - 1;
            let n = 0;
            for (let v = vA; v <= vB && np < PLANT_CAP; v += lay.across) {
              for (let u = q.u0 + 1.5; u <= q.u1 - 1.5 && n < 2600 && np < PLANT_CAP; u += lay.along) {
                const h = hash01(np * 7 + Math.round(u) + Math.round(v) * 3);
                const [px, py] = A.toWorld(d.a, u + (h - 0.5) * 0.6, v + (hash01(h * 91) - 0.5) * 0.5);
                if (exl && exl.some(([ex, ey, er]) => Math.hypot(px - ex, py - ey) < er)) continue;
                if (Math.hypot(px - S.viewX, py - S.viewY) > (pl.sparse ? PLANT_R * 0.5 : PLANT_R)) continue;
                const mesh = plantMesh(pl.crop, pl.stadium), k = pl.crop + ':' + pl.stadium, c = plantCount.get(k) || 0;
                if (c >= 2600) continue;
                q4.setFromAxisAngle(UP, h * 6.28);
                const sc = lay.scale * sh * (0.85 + 0.15 * pl.growth) * (0.9 + 0.2 * hash01(h * 17));
                m4.compose(p3.set(px, ground(px, py) + 0.05, py), q4, s3.set(sc, sc * (0.9 + 0.2 * hash01(h * 5)), sc));
                mesh.setMatrixAt(c, m4); plantCount.set(k, c + 1); np++; n++;
              }
            }
          }
        }
        if (dist < PROP_R && q.role === 'hay') {
          const baleHere = (st.work && st.f > 0 && st.f < 1 ? st.done : st.todo).bales;
          if (baleHere) {
            const pos = A.balePositions(q, d.a);
            const upto = st.work && st.f > 0 && st.f < 1 ? Math.floor(pos.length * st.f) : pos.length;
            for (let i = 0; i < upto && nb < BALE_CAP; i++) {
              const [bx, by, ang] = pos[i];
              q4.setFromAxisAngle(UP, -ang);
              m4.compose(p3.set(bx, ground(bx, by), by), q4, s3.set(sh, sh, sh));
              bales.setMatrixAt(nb, m4); bales.setColorAt(nb, c3.setHex(BALE_COLORS[A.hash32(q.key) % BALE_COLORS.length])); nb++;
            }
          }
        }
      }
      if (d.shrubs.length && Math.hypot(d.shrubs[0][0] - S.viewX, d.shrubs[0][1] - S.viewY) < PROP_R) {
        for (const [x, y, s] of d.shrubs) {
          if (ns >= SHRUB_CAP) break;
          q4.setFromAxisAngle(UP, hash01(x + y) * 6.28);
          m4.compose(p3.set(x, ground(x, y), y), q4, s3.set(s * sh, s * sh * 0.9, s * sh));
          shrubs.setMatrixAt(ns, m4); shrubs.setColorAt(ns, c3.setHex(hash01(x * 3 + y) < 0.5 ? 0x4f7a3a : 0x5d8a43)); ns++;
        }
      }
    }
    // waterbakken: alleen bij kudden die er zijn (de dieren staan er dan echt, de bak krimpt mee bij aankoop)
    let nt = 0;
    for (const d of shown) {
      const sh = shrinkOf(d.id);
      for (const h of d.herds) {
        if (!h.trough || nt >= TROUGH_CAP || sh <= 0 || Math.hypot(h.trough[0] - S.viewX, h.trough[1] - S.viewY) > HERD_R) continue;
        q4.setFromAxisAngle(UP, -h.trough[2]);
        m4.compose(p3.set(h.trough[0], ground(h.trough[0], h.trough[1]), h.trough[1]), q4, s3.set(sh, sh, sh));
        troughs.setMatrixAt(nt++, m4);
      }
    }
    troughs.count = nt; S.stats.troughs = nt;
    quads.count = nq; bales.count = nb; shrubs.count = ns; canopy.count = nk; S.stats.canopy = nk;
    for (const o of [quads, bales, shrubs, troughs, canopy]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    for (const [k, m] of plantMeshes) { m.count = plantCount.get(k) || 0; m.instanceMatrix.needsUpdate = true; }
    void plantLists;
    S.stats.quads = nq; S.stats.bales = nb; S.stats.shrubs = ns; S.stats.plants = np;
    field.rebuild(shown.map((d) => ({ d, sh: shrinkOf(d.id) })), { x: S.viewX, y: S.viewY }, tH);
  }

  // ---- trekkers en boeren ----
  function makeActor(key, job, parked) {
    const model = { ...MACHINE_MODELLEN[parked ? 'trekker-klein' : 'trekker-groot'] };
    const v = new Vehicle(job.x, job.y, job.heading, model);
    const g = buildVehicleMesh(v);
    const a = { key, v, group: g, model, implement: null, taak: null, cur: { x: job.x, y: job.y, heading: job.heading }, target: null, person: null, parked };
    if (!parked) {
      const look = workerLook(key, 1 + (A.hash32(key) % 2));
      const person = buildPersonMesh(look.shirt, look.skin, look.opts);
      placeSeatedLocal(person, vehicleSeat(v, true));
      g.add(person); a.person = person;
    }
    g.name = 'landelijk-trekker';
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    group.add(g);
    return a;
  }
  function setImplement(a, taak) {
    const type = taak ? A.IMPLEMENT_OF[taak] : null;
    if (a.taak === taak) return;
    a.taak = taak;
    if (a.implement) { ruimWerktuig(a.implement); a.implement = null; }
    if (!type) return;
    const imp = bouwWerktuig(type);
    imp.position.set(-(a.model.len / 2 + 1.4), 0, 0); imp.rotation.y = Math.PI / 2;
    a.group.add(imp); a.implement = imp;
  }
  function dropActor(a) {
    if (a.implement) { ruimWerktuig(a.implement); a.implement = null; }
    group.remove(a.group);
    a.group.traverse((o) => { if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) { /* geometrie is gedeeld met het voertuigregister */ } });
    if (env.disposeObject) env.disposeObject(a.group);
  }
  function syncActors(world) {
    const designs = new Map();
    for (const id of S.shown) { const e = S.designs.get(id); if (e && e.d && !inFade(id)) designs.set(id, e.d); }
    const busy = env.busy ? env.busy() : false;
    const farmers = A.activeFarmers(designs, { x: S.viewX, y: S.viewY }, S.tH, { isOwned: env.isOwned, busy });
    const wanted = new Map();
    for (const f of farmers) wanted.set('w:' + f.key, { job: f, parked: false });
    const busyParcels = new Set(farmers.map((f) => f.parcel));
    for (const d of designs.values()) {
      if (busyParcels.has(d.id)) continue;
      const t = A.parkedTractor(d);
      if (t && Math.hypot(t.x - S.viewX, t.y - S.viewY) < PROP_R && !(env.busy && env.busy())) wanted.set('p:' + d.id, { job: { ...t, work: null }, parked: true });
    }
    for (const [k, a] of [...S.actors]) if (!wanted.has(k)) { dropActor(a); S.actors.delete(k); }
    for (const [k, w] of wanted) {
      let a = S.actors.get(k);
      if (!a) { a = makeActor(k, w.job, w.parked); S.actors.set(k, a); }
      setImplement(a, w.job.work);
      a.target = { x: w.job.x, y: w.job.y, heading: w.job.heading };
    }
    S.farmerList = farmers;
    S.stats.farmers = farmers.length; S.stats.tractors = S.actors.size;
    void world;
  }
  function moveActors(dt) {
    for (const a of S.actors.values()) {
      if (!a.target) continue;
      // een trekker die jou of je voertuig zou raken staat stil tot je weg bent: geen aanrijding, geen obstakel
      const near = Math.hypot(a.cur.x - S.viewX, a.cur.y - S.viewY) < 12 || Math.hypot(a.target.x - S.viewX, a.target.y - S.viewY) < 12;
      const prev = a.cur;
      if (!(near && !a.parked)) a.cur = slide(a.cur, a.target, dt, env.reduced ? env.reduced() : false);
      const sh = a.parked ? shrinkOfNear(a) : shrinkOfNear(a);
      a.group.position.set(a.cur.x, ground(a.cur.x, a.cur.y) + 0.02, a.cur.y);
      a.group.rotation.y = -a.cur.heading;
      a.group.scale.setScalar(sh);
      if (dt > 0 && !a.parked) {
        const snelheid = Math.hypot(a.cur.x - prev.x, a.cur.y - prev.y) / dt;
        updateVehicleWheelSpin(a.group, snelheid, dt);
        if (a.implement) animeerWerktuig(a.implement, dt, { snelheid, werkt: snelheid > 0.3, rustig: env.reduced ? env.reduced() : false });
      }
    }
  }
  const shrinkOfNear = (a) => { const id = a.key.split(':')[1].split('#')[0]; return shrinkOf(id); };

  // afstand tussen de planten: hoog gewas staat dicht op elkaar, anders is een veld een paar losse plukken
  const LAYOUT = { gras: { across: 3.0, along: 2.6, scale: 1.25 }, graan: { across: 1.6, along: 1.4, scale: 1.3 }, koolzaad: { across: 2.0, along: 1.7, scale: 1.2 }, mais: { across: 1.5, along: 1.1, scale: 1.3 } };
  const layoutOf = (crop, sparse) => (sparse ? { across: 5.5, along: 5.0, scale: 1.3 } : LAYOUT[crop] || { across: 2.1, along: 1.8, scale: 1.4 });

  // view: { x, y (speler of camera), day, clock }
  function update(dt, view) {
    S.t += dt; S.viewX = view.x; S.viewY = view.y;
    S.tH = A.worldHours(view.day, view.clock);
    const ix = env.getIndex();
    for (const [id, age] of [...S.fades]) { if (age >= FADE_S) { S.fades.delete(id); S.designs.delete(id); } else S.fades.set(id, age + dt); }
    if (ix && ix.parcels && ix.parcels.hasShapes()) {
      S.tick += dt;
      const fast = S.fades.size > 0;
      if (S.tick >= TICK_S || fast) {
        if (S.tick >= TICK_S) {
          S.tick = 0;
          const near = nearParcels(ix, view.x, view.y, DESIGN_R).sort((a, b) => Math.hypot(a.x - view.x, a.y - view.y) - Math.hypot(b.x - view.x, b.y - view.y)).slice(0, 80);
          const next = new Set();
          let made = 0;
          for (const p of near) {
            if (env.isOwned(p.id)) { if (S.shown.has(p.id) && !inFade(p.id) && S.designs.get(p.id) && S.designs.get(p.id).d) S.fades.set(p.id, 0); continue; }
            if (inFade(p.id)) continue;
            const had = S.designs.get(p.id);
            if (!had && made >= 2) continue;          // hoogstens twee nieuwe ontwerpen per tik (een ontwerp kost enkele ms)
            const e = ensureDesign(p, ix);
            if (!had) made++;
            if (e && e.d) next.add(p.id);
          }
          for (const id of S.fades.keys()) next.add(id);
          S.shown = next;
          for (const id of [...S.designs.keys()]) if (!next.has(id) && !near.some((p) => p.id === id)) S.designs.delete(id);   // ver weg: uit het geheugen
          S.stats.designs = S.designs.size;
          syncHerds();
        }
        rebuild();
        syncActors();
      }
    }
    if (S.actors.size) moveActors(dt);
    field.frame(dt, { x: view.x, y: view.y }, S.tH, (S.farmerList || []).map((f) => { const a = S.actors.get('w:' + f.key); return a ? { key: f.key, work: f.work, x: a.cur.x, y: a.cur.y } : { key: f.key, work: f.work, x: f.x, y: f.y }; }));
  }

  function clear() {
    for (const list of S.herds.values()) env.removeAnimals(list);
    S.herds.clear();
    for (const a of S.actors.values()) dropActor(a);
    S.actors.clear();
    quads.count = bales.count = shrubs.count = troughs.count = 0;
    for (const m of plantMeshes.values()) m.count = 0;
    S.shown = new Set(); S.designs.clear(); S.fades.clear(); S.farmerList = [];
    field.clear();
  }
  function dispose() { clear(); env.scene.remove(group); }
  return { update, clear, dispose, stats: () => ({ ...S.stats, herds: S.herds.size, fades: S.fades.size, field: field.stats() }), _state: S, group, field };
}
