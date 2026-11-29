// Aanwijzingen op het veld (29-11): pictogrammen boven een speler bij buitenspel, overtreding en kaarten (een kleine vaste pool sprites, hooguit `q.sprites` tegelijk), en bij een vrije trap
// dicht bij het doel de muur (doorschijnende figuren) met de aanwijsboog erboven (footballpitch.js freeKickAid). Alles gedeeld en gecachet: vier canvastexturen, één bolgeometrie per
// muurfiguur. Geen lichten. Samen spelen: puur beeld uit evenementen die elke machine al krijgt (overtreding, buitenspel, kaart, hervat).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { freeKickAid } from './footballpitch.js';

const css = (c) => `#${c.toString(16).padStart(6, '0')}`;
const ICONS = { buitenspel: css(0xf4c430), overtreding: css(0xffffff), geel: css(0xf6d020), rood: css(0xd8352a) };
export const ICON_KINDS = Object.keys(ICONS);
const TTL = 2.4;
const texCache = new Map();
const share = (o) => { o.userData = o.userData || {}; o.userData.shared = true; return o; };

function iconTexture(kind) {
  if (texCache.has(kind)) return texCache.get(kind);
  const c = document.createElement('canvas'); c.width = 96; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = css(0x0e1612); g.globalAlpha = 0.82; g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
  g.fillStyle = ICONS[kind];
  if (kind === 'buitenspel') { g.fillRect(34, 22, 5, 52); g.beginPath(); g.moveTo(39, 22); g.lineTo(68, 33); g.lineTo(39, 46); g.closePath(); g.fill(); }   // de vlag van de grensrechter
  else if (kind === 'overtreding') { g.beginPath(); g.arc(44, 54, 15, 0, Math.PI * 2); g.fill(); g.fillRect(44, 34, 28, 13); g.fillStyle = css(0x0e1612); g.beginPath(); g.arc(44, 54, 5, 0, Math.PI * 2); g.fill(); }   // het fluitje
  else { g.fillRect(34, 22, 28, 44); }   // de kaart
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  share(t); texCache.set(kind, t);
  return t;
}

export function makeMarks(scene, q) {
  const n = Math.max(0, q.sprites | 0), pool = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture('overtreding'), transparent: true, depthTest: false, depthWrite: false }));
    s.scale.set(0.9, 0.9, 1); s.visible = false; s.renderOrder = 20; scene.add(s); pool.push({ s, t: 99, id: -1, x: 0, z: 0 });
  }
  const aid = new THREE.Group(); aid.name = 'vrijetrap-hulp'; scene.add(aid);
  let wallMat = null, tubeMat = null, wallGeo = null, aidKey = '';
  const clearAid = () => { for (const c of aid.children.slice()) { aid.remove(c); if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose(); } aidKey = ''; };
  return {
    pool,
    // Een pictogram boven speler `id` (een nieuw pictogram vervangt het oudste als de pool vol is).
    icon(kind, id, x = 0, z = 0) {
      if (!pool.length || !ICONS[kind]) return false;
      const e = pool.slice().sort((a, b) => b.t - a.t)[0];
      e.t = 0; e.id = id; e.s.material.map = iconTexture(kind); e.s.material.needsUpdate = true; e.s.visible = true; e.x = x; e.z = z;
      return true;
    },
    // elke frame: pos(id) geeft { x, y, z } van de speler in de wereld (of null); de sprites stijgen en doven
    tick(dt, pos, ground) {
      for (const e of pool) {
        if (e.t >= TTL) { e.s.visible = false; continue; }
        e.t += dt;
        const p = e.id >= 0 && pos ? pos(e.id) : null;
        if (p) { e.x = p.x; e.z = p.z; }
        e.s.position.set(e.x, ground + 2.5 + Math.min(0.4, e.t * 0.3), e.z);
        const k = e.t < 0.15 ? e.t / 0.15 : e.t > TTL - 0.4 ? Math.max(0, (TTL - e.t) / 0.4) : 1;
        e.s.scale.set(0.9 * (0.6 + 0.4 * k), 0.9 * (0.6 + 0.4 * k), 1); e.s.material.opacity = k;
      }
    },
    // De muur en de boog bij een lopende vrije trap (sim.hervat.kind === 'vrij'); null haalt ze weg. toWorld: veldpunt -> { x, y }.
    freeKick(sim, F, toWorld, ground) {
      const h = sim && sim.fase === 'hervat' && sim.hervat && sim.hervat.kind === 'vrij' ? sim.hervat : null;
      if (!h) { if (aid.children.length) clearAid(); return null; }
      const b = sim.bal, a = freeKickAid(b.x, b.y, h.team, F);
      const key = a ? `${Math.round(b.x * 10)}|${Math.round(b.y * 10)}|${h.team}` : '';
      if (!a) { if (aid.children.length) clearAid(); return null; }
      if (key === aidKey) return a;
      clearAid(); aidKey = key;
      wallMat = wallMat || share(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }));
      wallGeo = wallGeo || share(new THREE.CapsuleGeometry(0.26, 1.15, 3, 8));
      for (const m of a.muur) { const w = toWorld(m.x, m.y), mesh = new THREE.Mesh(wallGeo, wallMat); mesh.position.set(w.x, ground + 0.9, w.y); aid.add(mesh); }
      const pts = a.punten.map((p) => { const w = toWorld(p.x, p.y); return new THREE.Vector3(w.x, ground + p.z, w.y); });
      tubeMat = tubeMat || share(new THREE.MeshBasicMaterial({ color: 0xf4c430, transparent: true, opacity: 0.8, depthWrite: false }));
      aid.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 5), tubeMat));
      const last = pts[pts.length - 1], prev = pts[pts.length - 3], dir = last.clone().sub(prev).normalize();
      const kop = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8), tubeMat); kop.position.copy(last); kop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); aid.add(kop);
      return a;
    },
    dispose() { for (const e of pool) { scene.remove(e.s); e.s.material.dispose(); } clearAid(); scene.remove(aid); },
  };
}
