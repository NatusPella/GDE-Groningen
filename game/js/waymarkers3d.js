// In-world markers of the active route that depend on how you travel
// (docs/PROVINCIE-PLAN.md 2.23): a station sign at the stations of a train
// trip, air rings with a landing pad in the air. On the road the route ribbon
// and the waypoint beacon (scene3d.js) are the markers; the bike ribbon only
// takes its own colour (routeColor). On the water the route is a line
// (scene3d/sailline3d.js), no longer a row of buoys: buoys stay real
// navigation marks (fairway, shoals).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { anchoredSamples, RING_EVERY_M } from './airring.js'; // 29-11: de ringen staan vast aan het doel, niet aan jou
import { polePlan } from './altmarker.js'; // 29-11: lichtstraal van de grond tot de ring en een grondschaduw: de hoogte van de ring lees je af tegenover de grond

const MODE_COLOR = { walk: 0xc068ff, bike: 0x2fb8a0, drive: 0xc068ff, boat: 0xff6a3c, ov: 0x2d5fa8, fly: 0xffd23c };
// the ribbon's colour: a route to a mission keeps the mission colour, a bike route its own
export const routeColor = (route, fallback) => (route && route.mode === 'bike' && route.kind === 'user' ? MODE_COLOR.bike : fallback);

const RINGS = 5;

let root = null;
const parts = { rings: [], poles: [], shadows: [], signs: new Map(), pad: null };

function ring(color) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(7, 0.35, 8, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
  m.frustumCulled = false;
  return m;
}

function signCanvas(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#2d5fa8'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#f2ede0'; g.lineWidth = 5; g.strokeRect(5, 5, 246, 86);
  g.fillStyle = '#f2ede0'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text.length > 18 ? `${text.slice(0, 17)}…` : text, 128, 48);
  return c;
}

function stationSign(text) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x3a3f46 }));
  pole.position.y = 1.7;
  const tex = new THREE.CanvasTexture(signCanvas(text));
  tex.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.97), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  plaque.position.y = 3.6;
  plaque.userData.billboard = true;
  g.add(pole, plaque);
  g.userData.plaque = plaque;
  return g;
}

// #1065: de haltebordjes bleven na hun rit verstopt in de scene staan, elk met een eigen canvas-textuur, twee geometrieen en twee materialen.
// Boven SIGN_KEEP ongebruikte borden gaan de oudste echt weg (een volgende rit bouwt ze opnieuw).
export const SIGN_KEEP = 8;
function disposeSign(sign) {
  sign.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material;
    if (m) { if (m.map) m.map.dispose(); m.dispose(); }
  });
}
export function trimSigns(root, signs, live, keep = SIGN_KEEP) {
  let weg = 0;
  for (const [k, sign] of signs) {
    if (signs.size <= keep) break;
    if (live.has(k)) continue;
    if (root) root.remove(sign);
    disposeSign(sign);
    signs.delete(k);
    weg++;
  }
  return weg;
}

function padMesh() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.5, depthWrite: false }));
  disc.position.y = 0.12;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 30;
  g.add(disc, beam);
  return g;
}

function ensure(scene) {
  if (root) return;
  root = new THREE.Group();
  root.visible = false;
  for (let i = 0; i < RINGS; i++) {
    const r = ring(MODE_COLOR.fly); r.visible = false; root.add(r); parts.rings.push(r);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: MODE_COLOR.fly, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
    pole.visible = false; pole.frustumCulled = false; root.add(pole); parts.poles.push(pole);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: MODE_COLOR.fly, transparent: true, opacity: 0.35, depthWrite: false }));
    sh.visible = false; sh.frustumCulled = false; root.add(sh); parts.shadows.push(sh);
  }
  parts.pad = padMesh();
  parts.pad.visible = false;
  root.add(parts.pad);
  scene.add(root);
}

// route: the active route (routing.js), ahead: getRouteAhead(...) or null
export function updateWaymarkers3D(scene, time, route, ahead, camera) {
  ensure(scene);
  const mode = route && route.mode;
  const show = !!route && (mode === 'ov' || mode === 'fly') && route.remaining > 10;
  root.visible = show;
  if (!show) return;
  const alt = route.alt || 80;
  const rings = mode === 'fly' && ahead ? anchoredSamples(ahead, route.remaining, RING_EVERY_M, RINGS) : [];
  parts.rings.forEach((r, i) => {
    const s = rings[i];
    r.visible = !!s;
    if (!s) return;
    r.position.set(s.x, alt, s.y);
    r.rotation.set(0, Math.atan2(-s.dy, s.dx) + Math.PI / 2, 0);
    r.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.04);
    // de lichtstraal van de grond tot de ring en de schaduw eronder (altmarker.js)
    const pp = polePlan(alt, 7);
    const pole = parts.poles[i], sh = parts.shadows[i];
    pole.visible = sh.visible = !!pp;
    if (pp) { pole.scale.set(1, Math.max(0.01, pp.height), 1); pole.position.set(s.x, pp.height / 2, s.y); sh.scale.setScalar(pp.shadowR); sh.position.set(s.x, 0.15, s.y); }
  });
  for (let i = rings.length; i < RINGS; i++) { parts.poles[i].visible = false; parts.shadows[i].visible = false; }
  const L = mode === 'fly' ? route.landing : null;
  parts.pad.visible = !!L;
  if (L) parts.pad.position.set(L.x, 0, L.y);
  // station signs: one per stop of the trip, made the first time they are needed
  const stops = mode === 'ov' ? route.stops || [] : [];
  const live = new Set();
  for (const st of stops) {
    const key = `${st.name}|${st.kind}`;
    live.add(key);
    let sign = parts.signs.get(key);
    if (!sign) {
      sign = stationSign(st.kind === 'uitstap' ? `Uitstappen: ${st.name.replace(/^Groningen\s+/, '')}` : st.kind === 'overstap' ? `Overstappen: ${st.name.replace(/^Groningen\s+/, '')}` : st.name.replace(/^Groningen\s+/, ''));
      sign.position.set(st.x, 0, st.y);
      root.add(sign);
      parts.signs.set(key, sign);
    }
    sign.visible = true;
    if (camera) sign.userData.plaque.lookAt(camera.position.x, sign.userData.plaque.position.y, camera.position.z);
  }
  for (const [k, sign] of parts.signs) if (!live.has(k)) sign.visible = false;
  trimSigns(root, parts.signs, live);
}

export function hideWaymarkers3D() {
  if (root) root.visible = false;
}
