// Aircraft lights (29-11), the THREE side of aircraftlights.js: glow sprites (additive, no PointLights or
// SpotLights, so no shader relinks when the number of lights changes) on the model of a plane or helicopter, the
// same trick as the wind turbine beacon and the sky traffic of skyprops3d.js. Per aircraft at most
// SPRITES_PER_AIRCRAFT sprites (8 lamps and one light spot on the ground), built once on the first frame and
// then only opacity and scale per frame. Lamps keep a minimum size on screen, so a flying plane is recognised
// at night by its strobes and navigation lights from far away.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { bend } from './aircraftdamage.js';
import {
  ANCHORS, COLORS, BASE_SIZE, MIN_ANGLE_K, SPRITES_PER_AIRCRAFT, aircraftLightLevels, lampSize, spotAhead,
} from './aircraftlights.js';

export const LIGHT_DRAW_DIST = 5000; // m: further away the lamps are skipped
const NAMES = ['navL', 'navR', 'navTail', 'strobeL', 'strobeR', 'beacon', 'landing', 'taxi'];

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

function glowSprite(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0,
  }));
  s.geometry.userData.shared = true; // the sprite plane is one global geometry of three.js
  s.scale.setScalar(size);
  s.userData.size = size;
  s.visible = false;
  s.frustumCulled = false;
  return s;
}

function build(mesh, kind) {
  const grp = new THREE.Group();
  grp.name = 'aircraftLights';
  const lamps = {};
  const anchors = ANCHORS[kind];
  for (const n of NAMES) {
    const a = anchors[n];
    if (!a) continue;
    const s = glowSprite(COLORS[n], BASE_SIZE[n]);
    s.position.set(a[0], a[1], a[2]);
    s.userData.home = a.slice();
    grp.add(s);
    lamps[n] = s;
  }
  const spot = glowSprite(COLORS.landing, 12);
  grp.add(spot);
  mesh.add(grp);
  return { grp, lamps, spot, count: grp.children.length };
}

const _w = new THREE.Vector3();

// Per frame, from scene3d.js right after updateAircraftMesh. cam: the THREE camera; groundAt(x, y, z): optional.
export function updateAircraftLights(mesh, v, world, cam, groundAt = null) {
  const ud = mesh && mesh.userData;
  if (!ud || (!v.isPlane && !v.isHeli)) return false;
  const kind = v.isHeli ? 'heli' : 'plane';
  const night = world && world.dayNight ? world.dayNight.night : 0;
  const t = world && Number.isFinite(world.time) ? world.time : 0;
  const lv = aircraftLightLevels(v, night, t, (Number(v.id) || 0) * 0.37);
  let L = ud.airLights;
  const anyOn = lv.navL + lv.navR + lv.navTail + lv.strobeL + lv.strobeR + lv.beacon + lv.landing + lv.taxi > 0.001;
  if (!L) {
    if (!anyOn) return false; // nothing to draw yet: do not build
    L = ud.airLights = build(mesh, kind);
  }
  const dist = cam ? Math.hypot(cam.position.x - v.x, cam.position.y - (v.z || 0), cam.position.z - v.y) : 0;
  const far = dist > LIGHT_DRAW_DIST;
  L.grp.visible = !far && anyOn;
  if (far || !anyOn) { if (L.hidden !== true) { L.hidden = true; for (const s of L.grp.children) s.visible = false; } return false; }
  L.hidden = false;
  // a bent wing tip carries its lamps down with it (aircraftdamage.js bend)
  const bl = kind === 'plane' ? bend(v, 'vleugelL') * 0.5 : 0, br = kind === 'plane' ? bend(v, 'vleugelR') * 0.5 : 0;
  for (const n of NAMES) {
    const s = L.lamps[n];
    if (!s) continue;
    const k = lv[n];
    s.visible = k > 0.01;
    if (!s.visible) continue;
    s.material.opacity = Math.min(1, k);
    s.scale.setScalar(lampSize(BASE_SIZE[n], dist, MIN_ANGLE_K[n]));
    if (kind === 'plane' && (n === 'navL' || n === 'strobeL' || n === 'navR' || n === 'strobeR')) {
      const left = n.endsWith('L'), b = left ? bl : br, h = s.userData.home;
      const arm = Math.abs(h[2]) - 3.3;
      s.position.set(h[0], h[1] - Math.sin(b) * arm, Math.sign(h[2]) * (3.3 + Math.cos(b) * arm));
    }
  }
  // the light spot of the landing light on the ground ahead
  const sp = L.spot;
  const on = lv.landing > 0.01;
  sp.visible = on;
  if (on) {
    const a = v.angle || 0;
    const ahead = spotAhead(lv.state.agl);
    const gx = v.x + Math.cos(a) * ahead, gy = v.y + Math.sin(a) * ahead;
    const gz = groundAt ? groundAt(gx, gy, v.z || 0) : (Number.isFinite(v.groundZ) ? v.groundZ : (v.z || 0));
    mesh.updateWorldMatrix(true, false);
    const size = Math.max(6, ahead * 0.35);
    _w.set(gx, (Number.isFinite(gz) ? gz : 0) + size * 0.22, gy); // a billboard: raised so the lower half is not cut off by the ground
    mesh.worldToLocal(_w);
    sp.position.copy(_w);
    sp.material.opacity = Math.min(1, lv.landing * 0.32);
    sp.scale.setScalar(size);
  }
  return true;
}

export function aircraftLightSpriteCount(mesh) {
  const L = mesh && mesh.userData && mesh.userData.airLights;
  return L ? L.grp.children.length : 0;
}

export { SPRITES_PER_AIRCRAFT };
