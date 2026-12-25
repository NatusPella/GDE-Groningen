// Het publiek van de Euroborg in beeld (wens eigenaar 29-11): instanced, goedkope low-poly toeschouwers op de tribunes (vijf InstancedMeshes: romp, hoofd, benen, armen, sjaal),
// stewards langs het veld, een scorebord met stand en tijd (canvas, emissive), lichtmasten (emissive, geen PointLights), rookbommen en vuurwerk bij een doelpunt
// (twee Points met vaste plafonds), kraampjes buiten en supporters die op een wedstrijddag naar het stadion lopen. De beslissingen staan puur in arenacrowd.js
// (aantallen per gelegenheid en kwaliteit, reacties, golf), de toestand en het geluid in arenalive.js. Alleen in de buurt actief: verder dan NEAR_M staat er niets,
// tussen ACTIVE_M en NEAR_M staat het publiek stil, binnen ACTIVE_M beweegt het. Een zachte deining voor een kwart van de figuren om het derde beeld; bij een doelpunt of de golf alles op 20 Hz.
// Samen spelen: puur beeld uit klok + zaad (gelijk voor iedereen); de reactie volgt het wedstrijdevent dat elke machine zelf ziet.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { ARENA, ROLE, SKIN, NEAR_M, ACTIVE_M, occupants, capFor, fireworkCapFor, particleAt, FX_LIFE, REACT, poseOf, reactionBusy, boardLines, walkersFor, walkerAt,
  STALLS, stallAt, stallsOpen, HOME_SHIRTS, WALKERS, STEWARDS } from './arenacrowd.js';
import { arenaTick, live } from './arenalive.js';
import { hoofdspeler } from './players.js';
import { reducedMotion } from './motion.js';

import { devWarn } from './devwarn.js';
import { dsWereld } from './worldpalette.js';
const MAX_FILL = 0.95;
let S = null;             // de opgebouwde stand (null = niets in de scène)
let tmp = null;
const scratch = { arms: 0, lift: 0, lean: 0 }, pt = { alive: false, x: 0, y: 0, z: 0, size: 0, a: 0, color: 0 }, wk = { x: 0, y: 0, yaw: 0, shirt: 0, scarf: 0, skin: 0, bob: 0 };

// ---- geometrieën: elk figuur in zijn eigen ruimte, heupen op de stoel (y = 0), gezicht naar +z ------------------------------------------------------
function box(w, h, d, x, y, z, color = null) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z);
  if (color != null) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g;
}
function merge(list) {
  const pos = [], col = [], idx = [], nor = []; let base = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1); }
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx); out.computeBoundingSphere();
  return out;
}
export function figureGeometries() {
  return {
    torso: box(0.5, 0.64, 0.28, 0, 0.8, 0),
    head: box(0.22, 0.24, 0.22, 0, 1.28, 0.02),
    legs: merge([box(0.36, 0.16, 0.5, 0, 0.18, 0.22, 0x2b3544), box(0.32, 0.46, 0.16, 0, -0.05, 0.46, 0x2b3544)]),
    arms: merge([box(0.1, 0.5, 0.1, -0.29, -0.25, 0), box(0.1, 0.5, 0.1, 0.29, -0.25, 0)]),
    scarf: merge([box(0.3, 0.1, 0.34, 0, 1.06, 0.01, 0xf2f2ee), box(0.12, 0.38, 0.04, 0.07, 0.84, 0.16, 0x1f8a4c)]),
  };
}
export const FIGURE_TRIANGLES = () => Object.values(figureGeometries()).reduce((n, g) => n + g.index.count / 3, 0);

// De transformatie van een onderdeel: positie, draaiing om y (yaw) en voorover (tilt om de eigen x-as), schaal s; kolom-hoofdvolgorde zoals THREE.Matrix4.
function setM(arr, i, px, py, pz, yaw, tilt, s) {
  const o = i * 16, cy = Math.cos(yaw), sy = Math.sin(yaw), c = Math.cos(tilt), t = Math.sin(tilt);
  arr[o] = cy * s; arr[o + 1] = 0; arr[o + 2] = -sy * s; arr[o + 3] = 0;
  arr[o + 4] = t * sy * s; arr[o + 5] = c * s; arr[o + 6] = t * cy * s; arr[o + 7] = 0;
  arr[o + 8] = c * sy * s; arr[o + 9] = -t * s; arr[o + 10] = c * cy * s; arr[o + 11] = 0;
  arr[o + 12] = px; arr[o + 13] = py; arr[o + 14] = pz; arr[o + 15] = 1;
}
const hide = (arr, i) => { arr.fill(0, i * 16, i * 16 + 16); arr[i * 16 + 15] = 1; };

function inst(geo, mat, n, name) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.name = name; m.count = 0;
  return m;
}

// ---- opbouw ------------------------------------------------------------------------------------------------------------------------------------------------
function build(scene, world, quality, seed) {
  const occ = occupants(seed, MAX_FILL, quality), n = occ.n, G = figureGeometries();
  const lam = new THREE.MeshLambertMaterial({ color: dsWereld(0xffffff) }), lamV = new THREE.MeshLambertMaterial({ color: dsWereld(0xffffff), vertexColors: true });
  const root = new THREE.Group(); root.name = 'arenacrowd';
  let ground = 0;
  try { const r = world.map.surfaceAt(ARENA.x, ARENA.y, { z: 0, ribbon: null }); if (r && Number.isFinite(r.z)) ground = r.z; } catch (e) { ground = 0; }
  root.position.set(ARENA.x, ground, ARENA.y);
  const mesh = { torso: inst(G.torso, lam, n, 'stadium-romp'), head: inst(G.head, lam, n, 'stadium-hoofd'), legs: inst(G.legs, lamV, n, 'stadium-benen'), arms: inst(G.arms, lam, n, 'stadium-armen'), scarf: inst(G.scarf, lamV, n, 'stadium-sjaal') };
  for (const m of Object.values(mesh)) { m.count = n; root.add(m); }
  const stewLegs = inst(box(0.34, 0.86, 0.2, 0, 0.43, 0, 0x2b3544), lamV, Math.max(1, n - occ.nFans), 'stadium-stewards-benen'); stewLegs.count = n - occ.nFans; root.add(stewLegs);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    mesh.torso.setColorAt(i, c.setHex(occ.shirt[i])); mesh.arms.setColorAt(i, c.setHex(occ.role[i] === ROLE.steward ? occ.shirt[i] : occ.shirt[i]));
    mesh.head.setColorAt(i, c.setHex(SKIN[occ.skin[i]]));
  }
  for (const m of [mesh.torso, mesh.arms, mesh.head]) m.instanceColor.needsUpdate = true;
  const out = { root, mesh, stewLegs, occ, n, nFans: occ.nFans, quality, seed, ground, visible: -1, vst: -1, phase: 0, accum: 0, last: 0, board: null, lights: null, smoke: null, spark: null, walkers: null, stalls: null, lit: false, boardKey: '' };
  buildBoards(out); buildLights(out); buildFx(out, quality); buildWalkers(out, quality); buildStalls(out, quality);
  scene.add(root);
  return out;
}
function buildBoards(s) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const g = new THREE.PlaneGeometry(13, 4.9), back = new THREE.MeshBasicMaterial({ color: dsWereld(0x0b0f14) });
  s.board = { cv, tex, mat, meshes: [] };
  for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(g, mat); m.position.set(0, 17.5, sz * (ARENA.halfL + 3.2)); m.rotation.y = sz < 0 ? 0 : Math.PI; m.name = 'stadium-bord';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(13.6, 5.4, 0.3), back); frame.position.set(0, 17.5, sz * (ARENA.halfL + 3.35));
    s.root.add(frame, m); s.board.meshes.push(m, frame);
  }
}
function drawBoard(s, lines) {
  const key = `${lines.top}|${lines.mid}|${lines.bottom}`;
  if (key === s.boardKey) return;
  s.boardKey = key;
  const ctx = s.board.cv.getContext('2d'), W = 512, H = 192;
  ctx.fillStyle = '#071014'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fit = (text, px, y, color) => { ctx.fillStyle = color; let size = px; ctx.font = `bold ${size}px sans-serif`; while (size > 16 && ctx.measureText(text).width > W - 40) { size -= 2; ctx.font = `bold ${size}px sans-serif`; } ctx.fillText(text, W / 2, y); };   // een lange clubnaam krimpt tot hij op het bord past
  fit(lines.top, 34, 32, '#4fe39a'); fit(lines.mid, 84, 98, '#ffd24a'); fit(lines.bottom, 34, 162, '#f2f2ee');
  s.board.tex.needsUpdate = true;
}
const FLOOD_I = 2.2;   // de sterkte van het vloedlicht bij een avondwedstrijd (hemisphere; het daglicht staat dan op 1,3 tot 1,6)
// Het veld in het licht van de masten (beeld 29-11: een wedstrijd in het donker was bijna zwart): één extra halfrond licht, alleen aan in een
// avondwedstrijd. Het staat vanaf de opbouw van de scène (scene3d.js) voorgoed DIRECT in de scène, met intensiteit 0: het aantal halfronde
// lichten zit in de programmasleutel van three, dus een licht dat met het publiek verschijnt of verdwijnt liet elk verlicht materiaal in beeld
// opnieuw linken, seconden stilstand bij het naderen van de Euroborg (#1534, #1713). Niet in `root` zetten en nooit op visible = false.
let flood = null;
export function arenaFlood(scene) {
  if (!flood) {
    flood = new THREE.HemisphereLight(0xfff0d2, 0x3c4a32, 0); flood.name = 'stadion-vloedlicht';
    flood.position.set(ARENA.x, 1, ARENA.y);   // de richting van een halfrond licht is zijn positie: dezelfde als toen het in de stadiongroep hing
  }
  if (flood.parent !== scene) scene.add(flood);
  return flood;
}
function buildLights(s) {
  const mat = new THREE.MeshBasicMaterial({ color: dsWereld(0xfff1c9), toneMapped: false }), g = new THREE.BoxGeometry(1.4, 0.8, 0.3);
  const lights = new THREE.InstancedMesh(g, mat, 24); lights.frustumCulled = false; lights.name = 'stadium-licht';
  const m = new THREE.Matrix4(); let k = 0;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    m.makeTranslation(sx * (ARENA.halfB + 9) + (c - 1) * 1.7, 24.6 + r * 1.0, sy * (ARENA.halfL + 9)); lights.setMatrixAt(k++, m);
  }
  lights.count = 24; lights.visible = false; s.root.add(lights); s.lights = lights;
}
function circleTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
}
function buildFx(s, quality) {
  const n = fireworkCapFor(quality), smokeN = Math.max(1, Math.floor(n / 3)), tex = circleTexture();
  const mk = (count, size) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    p.frustumCulled = false; p.visible = false; s.root.add(p); return p;
  };
  s.fxN = n; s.smokeN = smokeN; s.smoke = mk(smokeN, 7); s.spark = mk(Math.max(1, n - smokeN), 1.1);
}
function updateFx(s, since) {
  const fx = since >= 0 && since < 0.4 + FX_LIFE.smoke && live.reaction.goalSide === 0;
  s.smoke.visible = s.spark.visible = fx;
  if (!fx) return;
  const c = new THREE.Color();
  for (const [obj, from, to] of [[s.smoke, 0, s.smokeN], [s.spark, s.smokeN, s.fxN]]) {
    const pos = obj.geometry.attributes.position, col = obj.geometry.attributes.color;
    for (let i = from; i < to; i++) {
      const k = i - from; particleAt(i, s.fxN, since, live.seed, pt);
      if (!pt.alive) { pos.setXYZ(k, 0, -999, 0); col.setXYZ(k, 0, 0, 0); continue; }
      pos.setXYZ(k, pt.x, pt.z, pt.y); c.setHex(pt.color).multiplyScalar(pt.a); col.setXYZ(k, c.r, c.g, c.b);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
}
function buildWalkers(s, quality) {
  const cap = WALKERS[quality] || 0; if (!cap) return;
  const lam = new THREE.MeshLambertMaterial({ color: dsWereld(0xffffff) }), lamV = new THREE.MeshLambertMaterial({ color: dsWereld(0xffffff), vertexColors: true });
  const body = merge([box(0.46, 0.78, 0.28, 0, 1.0, 0), box(0.36, 0.7, 0.2, 0, 0.35, 0, 0x2b3544)]), head = box(0.22, 0.24, 0.22, 0, 1.55, 0);
  const sc = merge([box(0.3, 0.1, 0.34, 0, 1.4, 0.01, 0xf2f2ee), box(0.12, 0.45, 0.04, 0.07, 1.15, 0.16, 0x1f8a4c)]);
  const w = { body: inst(body, lamV, cap, 'stadium-lopers'), head: inst(head, lam, cap, 'stadium-lopers-hoofd'), scarf: inst(sc, lamV, cap, 'stadium-lopers-sjaal'), n: cap };
  // het lijf is wit en de kleur komt van de instantie: de vertexkleur van de broek (donker) blijft donker, het shirt (wit) krijgt de kleur
  for (const m of [w.body, w.head, w.scarf]) { m.count = 0; s.root.add(m); }
  s.walkers = w;
}
function updateWalkers(s, world, dayN) {
  const w = s.walkers; if (!w) return;
  const { n, dir } = walkersFor(live.day, live.hour, s.quality), c = new THREE.Color();
  w.body.count = w.head.count = w.scarf.count = n;
  if (!n) return;
  const arr = [w.body.instanceMatrix.array, w.head.instanceMatrix.array, w.scarf.instanceMatrix.array];
  for (let i = 0; i < n; i++) {
    walkerAt(i, live.now, live.seed, dir, wk);
    setM(arr[0], i, wk.x, wk.bob, wk.y, wk.yaw, 0, 1); setM(arr[1], i, wk.x, wk.bob, wk.y, wk.yaw, 0, 1);
    if (wk.scarf) setM(arr[2], i, wk.x, wk.bob, wk.y, wk.yaw, 0, 1); else hide(arr[2], i);
    if (!w.colored || w.colored < n) { w.body.setColorAt(i, c.setHex(wk.shirt)); w.head.setColorAt(i, c.setHex(SKIN[wk.skin])); }
  }
  w.colored = Math.max(w.colored || 0, n);
  for (const m of [w.body, w.head, w.scarf]) m.instanceMatrix.needsUpdate = true;
  if (w.body.instanceColor) { w.body.instanceColor.needsUpdate = true; w.head.instanceColor.needsUpdate = true; }
}
function buildStalls(s, quality) {
  const n = STALLS[quality] || 0; if (!n) return;
  const g = merge([box(2.4, 1.1, 1.5, 0, 0.55, 0), box(2.8, 0.12, 1.9, 0, 2.2, 0, 0xf2f2ee), box(0.1, 1.2, 0.1, -1.2, 1.6, 0.8, 0x555a60), box(0.1, 1.2, 0.1, 1.2, 1.6, 0.8, 0x555a60)]);
  const m = inst(g, new THREE.MeshLambertMaterial({ color: dsWereld(0xffffff), vertexColors: true }), n, 'stadium-kraampjes'), c = new THREE.Color();
  for (let k = 0; k < n; k++) { const st = stallAt(k); setM(m.instanceMatrix.array, k, st.x, 0, st.y, st.yaw, 0, 1); m.setColorAt(k, c.setHex(st.color)); }
  m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.count = 0; s.root.add(m); s.stalls = m; s.stallN = n;
}

// ---- elk beeld -------------------------------------------------------------------------------------------------------------------------------------------
// Schrijf de matrices van figuur i (alle vijf de onderdelen) voor de huidige houding. Benen staan vast (bij layout), de rest volgt de houding.
function writeFigure(s, i, now) {
  const o = s.occ, m = s.mesh, yaw = o.yaw[i], x = o.x[i], z = o.y[i], y = o.z[i];
  const ang = Math.atan2(z, x);
  poseOf(live.reaction, now, o.side[i], o.role[i], o.phase[i], ang, scratch);
  const steward = o.role[i] === ROLE.steward;
  const lift = scratch.lift + (steward ? 0.31 : 0), tilt = scratch.lean, sc = steward ? 1 : 0.9 + o.phase[i] * 0.2;
  setM(m.torso.instanceMatrix.array, i, x, y + lift, z, yaw, tilt, sc);
  setM(m.head.instanceMatrix.array, i, x, y + lift, z, yaw, tilt, sc);
  // armen: draaien om de schouder (tilt negatief = naar voren en omhoog); 0 = langs het lijf, 1 = recht omhoog
  const up = scratch.arms, fy = y + lift + 1.0 * sc;
  setM(m.arms.instanceMatrix.array, i, x + Math.sin(yaw) * 0.02, fy, z + Math.cos(yaw) * 0.02, yaw, -up * 3.0, sc);
  if (o.scarf[i] && o.side[i] === 0) setM(m.scarf.instanceMatrix.array, i, x, y + lift, z, yaw, tilt, sc); else hide(m.scarf.instanceMatrix.array, i);
}
function layout(s, visibleFans, visibleStewards, now) {
  const o = s.occ, nF = o.nFans;
  const seen = (i) => (i < nF ? i < visibleFans : i - nF < visibleStewards);
  for (let i = 0; i < s.n; i++) {
    const steward = i >= nF, k = i - nF;
    if (seen(i)) {
      writeFigure(s, i, now);
      // zittende benen voor het publiek, staande benen (eigen mesh, zelfde volgorde als de stewards) voor de stewards
      if (steward) { setM(s.stewLegs.instanceMatrix.array, k, o.x[i], o.z[i], o.y[i], o.yaw[i], 0, 1); hide(s.mesh.legs.instanceMatrix.array, i); }
      else setM(s.mesh.legs.instanceMatrix.array, i, o.x[i], o.z[i], o.y[i], o.yaw[i], 0, 0.9 + o.phase[i] * 0.2);
    } else {
      for (const m of ['torso', 'head', 'legs', 'arms', 'scarf']) hide(s.mesh[m].instanceMatrix.array, i);
      if (steward) hide(s.stewLegs.instanceMatrix.array, k);
    }
  }
  s.visible = visibleFans; s.vst = visibleStewards;
  for (const m of Object.values(s.mesh)) m.instanceMatrix.needsUpdate = true;
  s.stewLegs.instanceMatrix.needsUpdate = true;
}

export function dispose(scene) {
  if (flood) flood.intensity = 0;
  if (!S) return;
  scene.remove(S.root);
  S.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.dispose) try { o.dispose(); } catch (e) { /* een InstancedMesh */ devWarn('arenacrowd3d', e); } });
  S = null;
}
export const arenaState = () => S;

// scene: de THREE-scène; world: de wereld (player, dayNight, calendar, voetbalGame, settings via quality); quality: 'laag' | 'middel' | 'hoog' | 'ultra'.
export function updateArena3D(scene, world, dt, quality = 'hoog') {
  arenaFlood(scene).intensity = 0;
  arenaTick(world, dt);
  const p = hoofdspeler(world); if (!p) return;
  const px = p.inVehicle ? p.inVehicle.x : p.x, py = p.inVehicle ? p.inVehicle.y : p.y, d = Math.hypot(px - ARENA.x, py - ARENA.y);
  if (d > NEAR_M * 1.1 || !(live.occ.fill > 0 || (live.occ.kind === 'dag'))) {
    if (S) { S.root.visible = false; if (d > 650) dispose(scene); }
    return;
  }
  const cap = capFor(quality);
  if (!cap && !S) return;
  if (S && (S.quality !== quality || S.seed !== live.seed)) dispose(scene);
  if (!S) S = build(scene, world, quality, live.seed);
  const s = S; s.root.visible = true;
  const stew = Math.min(STEWARDS[quality] != null ? STEWARDS[quality] : 22, live.occ.fill > 0 ? (live.occ.fill < 0.02 ? 4 : 99) : 0);
  const want = Math.min(s.nFans, Math.round(live.occ.fill > 0 ? Math.min(1, live.occ.fill) * (s.nFans / MAX_FILL) : 0));
  const stepSize = Math.max(8, Math.round(s.nFans * 0.04)), vis = want >= s.nFans ? s.nFans : want < stepSize * 2 ? want : Math.round(want / stepSize) * stepSize;
  const now = live.now;
  // het licht, het scorebord, de kraampjes, de lopers
  const lit = live.occ.lit && (live.night > 0.12 || live.hour >= 17.5 || live.hour < 7.5 || live.inMatch);
  s.lights.visible = !!lit;
  flood.intensity = lit && live.inMatch ? FLOOD_I * Math.min(1, (live.night || 0) * 1.6) : 0;
  drawBoard(s, boardLines(live.occ, live.sim));
  const sB = s.board.meshes; for (const m of sB) m.visible = live.occ.fill > 0 || live.occ.kind !== 'nacht';
  if (s.stalls) s.stalls.count = stallsOpen(live.occ) ? s.stallN : 0;
  updateWalkers(s, world, 0);
  updateFx(s, now - live.reaction.goalAt);
  if (vis !== s.visible || Math.min(stew, STEWARDS[quality] || 22) !== s.vst) { layout(s, vis, Math.min(stew, STEWARDS[quality] || 22), now); s.last = now; return; }
  // beweging alleen dichtbij: verder dan ACTIVE_M staat het publiek stil
  if (d > ACTIVE_M || !vis || reducedMotion()) return;
  const busy = reactionBusy(live.reaction, now);
  const o = s.occ, nF = vis;
  if (busy) {
    if (now - s.last < 0.05) return;
    s.last = now;
    for (let i = 0; i < nF; i++) writeFigure(s, i, now);
    for (let i = 0; i < s.vst; i++) writeFigure(s, o.nFans + i, now);
  } else {
    // zachte deining: een kwart van de figuren, om het derde beeld (s.phase loopt 0..3): elke figuur ververst ongeveer 5 keer per seconde, genoeg voor een lichte wiegbeweging
    s.tickN = (s.tickN || 0) + 1; if (s.tickN % 3) return;
    s.phase = (s.phase + 1) & 3;
    for (let i = s.phase; i < nF; i += 4) writeFigure(s, i, now);
  }
  for (const k of ['torso', 'head', 'arms', 'scarf']) s.mesh[k].instanceMatrix.needsUpdate = true;
}
export { REACT };
