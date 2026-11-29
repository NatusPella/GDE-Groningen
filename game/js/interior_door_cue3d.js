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

// plan: planInterior; cue: doorCue(); ground: hoogte van de stoep bij de deur; origin: { x, y } van de groep (de deur).
// -> { group, update(timeS, hours, nearM) }; de aanroeper voegt group toe aan de interieurgroep en ruimt hem mee op.
export function buildDoorCue(plan, cue, ground, origin) {
  const fr = plan.frame, W = plan.door.w, H = plan.door.h;
  const group = new THREE.Group();
  group.name = 'deurcue';
  group.position.set(0, ground, 0);
  const side = Math.sign(fr.tx * -fr.ny + fr.ty * fr.nx) || 1; // dezelfde draairichting als het deurblad (interiors.js ls.side)
  group.rotation.y = side > 0 ? Math.atan2(-fr.ty, fr.tx) : Math.atan2(fr.ty, -fr.tx);   // lokaal z het pand in (buiten is z < 0), een zuivere draaiing
  const pulses = [];
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.userData.noBatch = true; m.renderOrder = 3; group.add(m); return m; };
  if (cue.glow) {
    const mat = basic(GEEL, 0.6);
    const t = 0.07, z = -0.06;
    box(t, H, 0.05, mat, -W / 2 - t / 2, H / 2, z);
    box(t, H, 0.05, mat, W / 2 + t / 2, H / 2, z);
    box(W + t * 2, t, 0.05, mat, 0, H + t / 2, z);
    pulses.push({ mat, lo: 0.4, hi: 0.85 });
  }
  if (cue.mat) {
    const rand = basic(GEEL, 0.85, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const vlak = basic(INKT, 0.9, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    box(W + 0.5, 0.03, 0.9, rand, 0, 0.02, -0.62);
    box(W + 0.28, 0.034, 0.68, vlak, 0, 0.024, -0.62);
    pulses.push({ mat: rand, lo: 0.6, hi: 1 });
  }
  let spill = null;
  if (cue.spill > 0) {
    const mat = basic(WARM, 0, { blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.4, 2.2), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.015, -1.45); m.userData.noBatch = true; m.renderOrder = 2;
    group.add(m);
    spill = { mat };
  }
  if (cue.sign) {
    const tex = signTexture(cue.sign);
    const mat = new THREE.MeshBasicMaterial({ map: tex || null, color: tex ? 0xffffff : (cue.sign === 'OPEN' ? 0x0e6b3c : 0xe8505b), side: THREE.FrontSide, fog: false, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), mat);
    m.rotation.y = Math.PI;   // naar buiten gericht
    m.position.set(W / 2 + 0.5, Math.min(H - 0.5, 1.6), -0.07);
    m.userData.noBatch = true; m.renderOrder = 3;
    group.add(m);
  }
  const reduce = () => typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion');
  return {
    group,
    // timeS: seconden; spillNow: de sterkte van de lichtvlek op dit uur (spillAt); visible: de speler is dichtbij genoeg
    update(timeS, spillNow = 0, visible = true) {
      group.visible = visible;
      if (!visible) return;
      const k = reduce() ? 0.5 : 0.5 + 0.5 * Math.sin(timeS * 2.4);
      for (const p of pulses) p.mat.opacity = p.lo + (p.hi - p.lo) * k;
      if (spill) spill.mat.opacity = spillNow * (0.8 + 0.2 * k);
    },
  };
}
