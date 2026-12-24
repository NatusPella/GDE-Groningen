// Het onderwaterbeeld van een duiker (#1578): waas en dempers, een bodem met planten, vissen en luchtbellen.
// Alleen lokaal getekend (Samen spelen: elke speler ziet zijn eigen onderwaterwereld; niets over het net).
// Goedkoop: één waas (CSS), één bodemschijf, drie InstancedMesh; alles uit zodra de camera boven water is.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, getCamera } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { waterAt, waterSurfaceAt } from './waterlevels.js';
import { inMapWater } from './util.js';
import { onSettingsChange, getSettings } from './settings.js';
import { propGeometry } from './propmodels3d.js'; // het wrak komt uit het propregister (propregister.js, scheepswrak)
import { duikplekken } from './wrakduiken.js';
import { waterDepthOf, underwaterLook, bedColor, lifeCounts, cellHash, lightLook, wreckY } from './dive.js';
import { devWarn } from './devwarn.js';
import { dayState } from './daynight.js';
import { vondstenRondom, ZIE_R, WRAK_ZIE_R } from './duikvondsten.js'; // vondsten en wrakken van de gemeten duikplekken (#1578, #1637)
import { buildFishModel, animateFishModel } from './fishmodels.js'; // de bestaande vismodellen van het visboek (#1637)
import { dsWereld } from './worldpalette.js';

const LICHT_CAUSTIC = 0xbfffee, LICHT_STRALEN = 0xcffff0; // additieve lichtkleuren onder water (#1637), geen wereldmateriaal
const QUALITY = { laag: 0, middel: 1, hoog: 2 };
let quality = 2;
try { quality = QUALITY[getSettings().quality] ?? 2; } catch (e) { devWarn('divefx3d', e); }
onSettingsChange((st) => { quality = QUALITY[st.quality] ?? 2; });

let wrakken = null, extraWrakken = null, markers = null, visModellen = null;
const VIS_SOORTEN = ['voorn', 'baars', 'brasem', 'karper', 'snoek', 'paling'], MARK_N = 8, EXTRA_WRAK_N = 2;
let caustic = null, causticTex = null, rays = null;
let overlay = null, group = null, bed = null, plants = null, fish = null, bubbles = null, bedTex = null, bedMat = null;
const dummy = new THREE.Object3D();
const ZICHT_HOOGTE = 30, ZICHT_R = 25; // m: tot zo hoog boven het water en zo dicht bij water zie je de bodem erdoorheen
const RAYS_N = 6;
const R = 38, GRID = 5, FISH_N = 12, BUBBLE_N = 14, PLANT_N = 70;

function ensure(scene) {
  if (group) return true;
  if (typeof document === 'undefined') return false;
  overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index: var(--ds-laag-hud);opacity:0;transition:none';
  document.body.appendChild(overlay);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = 200 + Math.round(cellHash(x, y, 7) * 55 - Math.sin((x + y * 0.4) * 0.5) * 12); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); }
  bedTex = new THREE.CanvasTexture(c); bedTex.wrapS = bedTex.wrapT = THREE.RepeatWrapping; bedTex.repeat.set(R / 3, R / 3);
  bedMat = new THREE.MeshBasicMaterial({ map: bedTex, color: dsWereld(0x888866), fog: false });
  group = new THREE.Group(); group.visible = false; group.name = 'duikwereld';
  bed = new THREE.Mesh(new THREE.CircleGeometry(R, 24), bedMat); bed.rotation.x = -Math.PI / 2; group.add(bed);
  plants = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 1, 5), new THREE.MeshBasicMaterial({ color: dsWereld(0x3f7a3a), fog: false }), PLANT_N);
  fish = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.5, 5), new THREE.MeshBasicMaterial({ color: dsWereld(0xc9d6d0), fog: false }), FISH_N);
  bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 5, 4), new THREE.MeshBasicMaterial({ color: dsWereld(0xd8f4ff), transparent: true, opacity: 0.7, fog: false }), BUBBLE_N);
  for (const m of [plants, fish, bubbles]) { m.frustumCulled = false; group.add(m); }
  // lichtvlekken op de bodem: één extra schijf met een optellende, schuivende tegel; lichtstralen: één InstancedMesh van zes dunne vlakken (alleen onder water zichtbaar)
  const cc = document.createElement('canvas'); cc.width = cc.height = 64;
  const cg = cc.getContext('2d');
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const a = x / 64 * Math.PI * 2, b = y / 64 * Math.PI * 2;
    const v = Math.max(0, 1 - Math.abs(Math.sin(a * 2 + Math.sin(b * 3) * 1.2) + Math.sin(b * 2 + Math.sin(a * 3) * 1.2)) * 1.6);
    const c = Math.round(v * v * 255); cg.fillStyle = `rgb(${c},${c},${c})`; cg.fillRect(x, y, 1, 1);
  }
  causticTex = new THREE.CanvasTexture(cc); causticTex.wrapS = causticTex.wrapT = THREE.RepeatWrapping; causticTex.repeat.set(R / 5, R / 5);
  caustic = new THREE.Mesh(new THREE.CircleGeometry(R, 24), new THREE.MeshBasicMaterial({ map: causticTex, color: LICHT_CAUSTIC, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  caustic.rotation.x = -Math.PI / 2; caustic.renderOrder = 1; group.add(caustic);
  const rc = document.createElement('canvas'); rc.width = 8; rc.height = 64;
  const rg = rc.getContext('2d'), gr = rg.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  rg.fillStyle = gr; rg.fillRect(0, 0, 8, 64);
  rays = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rc), color: LICHT_STRALEN, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false }), RAYS_N);
  rays.frustumCulled = false; group.add(rays);
  const wm = new THREE.MeshBasicMaterial({ vertexColors: true, color: dsWereld(0xbfd8cc), fog: false });
  wrakken = duikplekken().map((pl) => { const m = new THREE.Mesh(propGeometry('scheepswrak'), wm); m.userData.plek = pl; m.rotation.y = (pl.x * 0.37) % 6.28; m.rotation.z = 0.12; m.visible = false; group.add(m); return m; });
  // de wrakken van de duikplekken (duikplekken.js): twee exemplaren die meeverhuizen met de dichtstbijzijnde plek
  extraWrakken = [];
  for (let k = 0; k < EXTRA_WRAK_N; k++) { const m = new THREE.Mesh(propGeometry('scheepswrak'), wm); m.visible = false; group.add(m); extraWrakken.push(m); }
  // bodemvondsten: een glinsterend ruitje boven wat er ligt, tot je het hebt opgepakt
  markers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: dsWereld(0xffe6a0), fog: false }), MARK_N);
  markers.frustumCulled = false; markers.count = 0; group.add(markers);
  // vissen met de echte vismodellen van het visboek (zes soorten); het bouwen mag falen, dan blijven de kegels staan
  visModellen = [];
  try {
    for (const id of VIS_SOORTEN) { const m = buildFishModel(id); if (m) { m.visible = false; group.add(m); visModellen.push(m); } }
  } catch (e) { devWarn('divefx3d vis', e); visModellen = []; }
  scene.add(group);
  return true;
}

// De waterlijn in de camera: een lichte band op de horizon van het wateroppervlak terwijl de lens door de spiegel gaat (#1580).
let lijn = null;
function setWaterline(cam, below) {
  if (!overlay) return;
  if (!lijn) { lijn = document.createElement('div'); lijn.style.cssText = 'position:absolute;left:0;right:0;height:6px;margin-top:-3px;background:linear-gradient(transparent,color-mix(in srgb, var(--ds-c-creme) 75%, transparent),transparent);opacity:0'; overlay.appendChild(lijn); }
  if (Math.abs(below) > 0.3) { lijn.style.opacity = '0'; return; }
  const dirY = new THREE.Vector3(); cam.getWorldDirection(dirY);
  const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), pitch = Math.asin(Math.max(-1, Math.min(1, dirY.y)));
  const y = 50 + Math.tan(pitch) / half * 50;
  lijn.style.top = Math.max(-5, Math.min(105, y)) + '%'; lijn.style.opacity = String((1 - Math.abs(below) / 0.3).toFixed(2));
}

export function updateDiveFx(world, dt = 1 / 60) {
  const scene = getScene(), cam = getCamera && getCamera();
  const p = hoofdspeler(world);
  if (!scene || !cam || !p || !world.map) { if (world) world.underwaterHz = 20000; return; }
  const surface = waterSurfaceAt(world.map, p.x, p.y);
  const swimming = p.swimming && p.water === 'swim';
  const below = swimming ? surface - cam.position.y : -1;
  // doorzicht van boven (#1580): bij open water in de buurt en een lage camera tekent de bodem mee, het wateroppervlak (water3d.js) is er ondiep doorzichtig
  let w = swimming ? waterAt(world.map, p.x, p.y) : null, zicht = false;
  if (!(below > 0) && quality > 0 && cam.position.y < surface + ZICHT_HOOGTE && world.map.waterNear) {
    w = w || waterAt(world.map, p.x, p.y);
    if (!w) { const near = world.map.waterNear(p.x, p.y, ZICHT_R); const q = near && near[0]; if (q) w = { kind: q.kind || 'diep', depth: q.dp, level: q.lv }; }
    zicht = !!w;
  }
  if (below <= 0 && !zicht && !group) { world.underwaterHz = 20000; return; }
  if (!ensure(scene)) return;
  const depth = waterDepthOf(w);
  const look = underwaterLook(below, depth);
  world.underwaterHz = look.muffleHz;
  const [r, g, b] = look.tint;
  overlay.style.opacity = '1';
  overlay.style.background = look.opacity <= 0.001 ? 'none' : `radial-gradient(ellipse at 50% 45%, rgba(${r},${g},${b},${(look.opacity * 0.75).toFixed(3)}), rgba(${Math.round(r * 0.4)},${Math.round(g * 0.5)},${Math.round(b * 0.6)},${Math.min(0.97, look.opacity + look.vignette * 0.5).toFixed(3)}) 100%)`;
  group.visible = look.amount > 0 || zicht;
  bubbles.visible = look.amount > 0;
  setWaterline(cam, below);
  if (!group.visible) return;
  const t = world.time || 0, floorY = surface - Math.min(depth, 12);
  const col = bedColor(w ? w.kind : 'diep');
  bedMat.color.setRGB(col[0] / 255 * 0.8, col[1] / 255 * 0.8, col[2] / 255 * 0.8);
  bed.position.set(p.x, floorY, p.y);
  bedTex.offset.set(p.x / 3, -p.y / 3);
  // licht (#1580): vlekken schuiven met de golven en verdwijnen met de diepte; stralen hangen schuin van de spiegel naar de bodem
  const light = lightLook(below > 0 ? below : 0.01, depth, 1 - dayState(world).night);
  caustic.visible = quality > 0 && light.caustics > 0.02; rays.visible = quality > 1 && light.rays > 0.02;
  if (caustic.visible) { caustic.position.set(p.x, floorY + 0.03, p.y); causticTex.offset.set(p.x / 5 + t * 0.03, -p.y / 5 + t * 0.021); caustic.material.opacity = light.caustics * 0.7; }
  if (rays.visible) {
    const h = Math.min(depth, 12); rays.material.opacity = light.rays * 0.22;
    for (let k = 0; k < RAYS_N; k++) {
      const a = k * 1.05 + cellHash(k, 0, 11) * 0.8, rr = 3 + cellHash(k, 0, 12) * 12 + Math.sin(t * 0.2 + k) * 0.8;
      dummy.position.set(p.x + Math.cos(a) * rr, surface - h / 2, p.y + Math.sin(a) * rr); dummy.rotation.set(0, a + Math.PI / 2, 0.25); dummy.scale.set(1 + cellHash(k, 0, 13), h, 1); dummy.updateMatrix(); rays.setMatrixAt(k, dummy.matrix);
    }
    rays.instanceMatrix.needsUpdate = true;
  }
  for (const m of wrakken) { const pl = m.userData.plek; m.visible = Math.hypot(pl.x - p.x, pl.y - p.y) < 90; if (m.visible) m.position.set(pl.x, wreckY(surface, pl.wrak.diepteM, depth, Math.hypot(pl.x - p.x, pl.y - p.y)), pl.y); } // de wrakken van wrakduiken.js, op de bodem
  // duikplekken: wrakken en vondsten van de dichtstbijzijnde plek
  const rond = vondstenRondom(p.x, p.y);
  let nw = 0, nm = 0;
  if (rond) for (const it of rond.items) {
    if (it.soort === 'wrak' && nw < extraWrakken.length && it.d < WRAK_ZIE_R) {
      const m = extraWrakken[nw++]; m.visible = true; m.rotation.set(0, it.hoek, 0.12);
      m.position.set(it.x, wreckY(surface, it.diepte, depth, it.d), it.y);
    } else if (it.soort === 'vondst' && !it.gevonden && nm < MARK_N && it.d < ZIE_R) {
      dummy.position.set(it.x, surface - it.diepte + 0.25 + Math.sin(t * 2 + nm) * 0.06, it.y); dummy.rotation.set(0, t * 1.2, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); markers.setMatrixAt(nm++, dummy.matrix);
    }
  }
  for (let k = nw; k < extraWrakken.length; k++) extraWrakken[k].visible = false;
  markers.count = nm; markers.instanceMatrix.needsUpdate = true;
  const cnt = lifeCounts(depth, quality);
  // planten: vaste cellen rond de duiker, alleen waar water is
  let n = 0;
  const ci = Math.floor(p.x / GRID), cj = Math.floor(p.y / GRID);
  for (let di = -3; di <= 3 && n < cnt.plants; di++) for (let dj = -3; dj <= 3 && n < cnt.plants; dj++) {
    const i = ci + di, j = cj + dj, x = (i + cellHash(i, j, 1)) * GRID, y = (j + cellHash(i, j, 2)) * GRID;
    if (cellHash(i, j, 3) < 0.35 || !inMapWater(world.map, x, y)) continue;
    const h = 0.6 + cellHash(i, j, 4) * 1.4;
    dummy.position.set(x, floorY + h / 2, y); dummy.rotation.set(Math.sin(t * 1.3 + i) * 0.08, 0, Math.cos(t * 1.1 + j) * 0.08); dummy.scale.set(1, h, 1); dummy.updateMatrix(); plants.setMatrixAt(n++, dummy.matrix);
  }
  plants.count = n; plants.instanceMatrix.needsUpdate = true;
  // met de echte modellen: een zwerm van hooguit zes (zeven bij hoge kwaliteit), de kegels doen alleen nog mee als de modellen ontbreken
  const modellen = quality > 0 && visModellen.length && cnt.fish > 0 ? Math.min(visModellen.length, Math.ceil(cnt.fish / 2)) : 0;
  for (let k = 0; k < visModellen.length; k++) {
    const m = visModellen[k];
    m.visible = k < modellen;
    if (!m.visible) continue;
    const dir = k % 2 ? 1 : -1, rr = 4 + cellHash(k, 0, 9) * 10, a = t * (0.2 + cellHash(k, 0, 8) * 0.15) * dir + k * 1.7;
    const fy = surface - 0.8 - cellHash(k, 0, 5) * Math.max(0.5, Math.min(depth, 12) - 1.4);
    m.position.set(p.x + Math.cos(a) * rr, fy, p.y + Math.sin(a) * rr);
    m.rotation.y = -Math.atan2(dir * Math.cos(a), -dir * Math.sin(a));
    animateFishModel(m, { state: 'zwem', speed: 0.4 }, t + k);
  }
  fish.count = modellen ? 0 : cnt.fish;
  for (let k = 0; k < (modellen ? 0 : cnt.fish); k++) {
    const rr = 4 + cellHash(k, 0, 9) * 10, a = t * (0.25 + cellHash(k, 0, 8) * 0.2) * (k % 2 ? 1 : -1) + k * 1.7;
    const fy = surface - 0.8 - cellHash(k, 0, 5) * Math.max(0.5, Math.min(depth, 12) - 1.4);
    dummy.position.set(p.x + Math.cos(a) * rr, fy, p.y + Math.sin(a) * rr);
    dummy.rotation.set(0, -a, Math.PI / 2 * (k % 2 ? 1 : -1)); dummy.scale.setScalar(1); dummy.updateMatrix(); fish.setMatrixAt(k, dummy.matrix);
  }
  fish.instanceMatrix.needsUpdate = true;
  bubbles.count = cnt.bubbles;
  for (let k = 0; k < cnt.bubbles; k++) {
    const life = (t * 0.7 + cellHash(k, 0, 6)) % 1;
    dummy.position.set(p.x + (cellHash(k, 0, 1) - 0.5) * 1.6, (cam.position.y - 1.2) + life * (surface - cam.position.y + 1.2), p.y + (cellHash(k, 0, 2) - 0.5) * 1.6);
    dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.6 + cellHash(k, 0, 3)); dummy.updateMatrix(); bubbles.setMatrixAt(k, dummy.matrix);
  }
  bubbles.instanceMatrix.needsUpdate = true;
}
