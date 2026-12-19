// De tekening van de deur-cue (interior_door_cue.js): een zacht pulserend deurkader, een mat voor de deur, een bordje OPEN of GESLOTEN en bij
// een glazen pui een lichtvlek op de stoep. Alleen platte, ongelichte vlakken (MeshBasicMaterial, geen PointLight): lage kosten, low-poly.
// Kleuren zijn de tokens van DESIGN_SYSTEM.md (ink-geel #f9c80e, ink-inkt #1d1b17, ink-papier #f3ead3). Lokaal per speler, geen state.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const GEEL = 0xf9c80e, INKT = 0x1d1b17, WARM = 0xfff0b0;
const signTextures = new Map();

function signTexture(text) {
  if (signTextures.has(text)) return signTextures.get(text);
  let tex = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    const open = text === 'OPEN';
    g.fillStyle = open ? '#0e6b3c' : '#e8505b'; g.fillRect(0, 0, 128, 64);   // ink-bord (groen) of ink-roze
    g.lineWidth = 6; g.strokeStyle = '#1d1b17'; g.strokeRect(3, 3, 122, 58);
    g.fillStyle = '#f3ead3'; g.font = '800 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 34, 112);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  signTextures.set(text, tex);
  return tex;
}

const basic = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false, ...extra });
// INTERIEUR-PERFORMANCE eis 3 (docs/INTERIEUR-PERFORMANCE.md): drie gedeelde materialen voor alle deuren samen (was vijf nieuwe per deur), het
// kader en de mat zijn een mesh met vertexkleuren. Alle deuren pulseren op dezelfde klok, dus een gedeelde dekking klopt; er leven er hooguit twee.
const CUE_MAT = basic(0xffffff, 0.85, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const SPILL_MAT = basic(WARM, 0, { blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const signMats = new Map();
function signMaterial(text) {
  if (!signMats.has(text)) {
    const tex = signTexture(text);
    const m = new THREE.MeshBasicMaterial({ map: tex || null, color: tex ? 0xffffff : (text === 'OPEN' ? 0x0e6b3c : 0xe8505b), side: THREE.FrontSide, fog: false, toneMapped: false });
    m.userData.shared = true;
    signMats.set(text, m);
  }
  return signMats.get(text);
}
for (const m of [CUE_MAT, SPILL_MAT]) m.userData.shared = true;
const PULSE = { lo: 0.5, hi: 0.9 };
// boxes [w, h, d, x, y, z, color] -> one non-indexed geometry with a colour per vertex
const tmpColor = new THREE.Color();
function mergedBoxes(list) {
  const pos = [], col = [];
  for (const [w, h, d, x, y, z, color] of list) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const a = g.attributes.position.array;
    tmpColor.setHex(color);
    for (let i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); col.push(tmpColor.r, tmpColor.g, tmpColor.b); }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// plan: planInterior; cue: doorCue(); ground: hoogte van de stoep bij de deur; origin: { x, y } van de groep (de deur).
// -> { group, update(timeS, hours, nearM) }; de aanroeper voegt group toe aan de interieurgroep en ruimt hem mee op.
export function buildDoorCue(plan, cue, ground, origin) {
  const fr = plan.frame, W = plan.door.w, H = plan.door.h;
  const group = new THREE.Group();
  group.name = 'deurcue';
  group.position.set(0, ground, 0);
  const side = Math.sign(fr.tx * -fr.ny + fr.ty * fr.nx) || 1; // dezelfde draairichting als het deurblad (interiors.js ls.side)
  group.rotation.y = side > 0 ? Math.atan2(-fr.ty, fr.tx) : Math.atan2(fr.ty, -fr.tx);   // lokaal z het pand in (buiten is z < 0), een zuivere draaiing
  const boxes = [];
  if (cue.glow) {
    const t = 0.07, z = -0.06;
    boxes.push([t, H, 0.05, -W / 2 - t / 2, H / 2, z, GEEL], [t, H, 0.05, W / 2 + t / 2, H / 2, z, GEEL], [W + t * 2, t, 0.05, 0, H + t / 2, z, GEEL]);
  }
  if (cue.mat) boxes.push([W + 0.5, 0.03, 0.9, 0, 0.02, -0.62, GEEL], [W + 0.28, 0.034, 0.68, 0, 0.024, -0.62, INKT]);
  const pulse = boxes.length > 0;
  if (pulse) {
    const m = new THREE.Mesh(mergedBoxes(boxes), CUE_MAT);
    m.userData.noBatch = true; m.renderOrder = 3;
    group.add(m);
  }
  let spill = null;
  if (cue.spill > 0) {
    const mat = SPILL_MAT;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.4, 2.2), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.015, -1.45); m.userData.noBatch = true; m.renderOrder = 2;
    group.add(m);
    spill = { mat };
  }
  if (cue.sign) {
    const mat = signMaterial(cue.sign);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), mat);
    m.rotation.y = Math.PI;   // naar buiten gericht
    m.position.set(W / 2 + 0.5, Math.min(H - 0.5, 1.6), -0.07);
    m.userData.noBatch = true; m.renderOrder = 3;
    group.add(m);
  }
  const reduce = () => typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion');
  for (const o of [group, ...group.children]) { o.matrixAutoUpdate = false; o.updateMatrix(); } // eis 3: de cue staat stil
  return {
    group,
    // timeS: seconden; spillNow: de sterkte van de lichtvlek op dit uur (spillAt); visible: de speler is dichtbij genoeg
    update(timeS, spillNow = 0, visible = true) {
      group.visible = visible;
      if (!visible) return;
      const k = reduce() ? 0.5 : 0.5 + 0.5 * Math.sin(timeS * 2.4);
      if (pulse) CUE_MAT.opacity = PULSE.lo + (PULSE.hi - PULSE.lo) * k;
      if (spill) spill.mat.opacity = spillNow * (0.8 + 0.2 * k);
    },
  };
}

// warm-up (scene3d.js queueWarmupObject): the three programs of the door cues compile at load, not at the first door (eis 3)
export function buildDoorCueWarmup() {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.1, 0.1);
  for (const m of [CUE_MAT, SPILL_MAT, signMaterial('OPEN')]) g.add(new THREE.Mesh(geo, m));
  return g;
}
