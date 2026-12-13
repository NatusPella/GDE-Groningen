// Het veld in 3D (29-11): footballpitch.js bepaalt de maten, dit bestand bouwt ze. Eén gedeelde draw call voor alle witte lijnen (bogen, stippen, doelgebieden), een maaipatroon als
// canvastextuur over het hele veld (banen of ruit, slijtage bij de doelen en de stip, kunstgras met vezels), doelen met veerend net en trillende palen, hoekvlaggen, twee reservebanken
// met zittende invallers en camerastandaarden. Geen PointLights: de belichting is die van de scène (zonnetijd), het veld krijgt alleen kleur. Alles hangt aan één groep die
// disposeObject opruimt; texturen zijn gedeeld per soort veld (cache) en gemarkeerd als gedeeld.
// Samen spelen: puur beeld, lokaal; het veld is bij host en gast hetzelfde (formaat uit de wedstrijd).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { arcPoint, LINE_W } from './footballpitch.js';
import { makeSpring, springHit, springStep, netBulge } from './footballball.js';
import { makeRng } from './minigamekit.js';
import { dsWereld } from './worldpalette.js';

const share = (o) => { if (o && o.userData) o.userData.shared = true; return o; };
const hex = (c) => `#${(c >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
const texCache = new Map();

// --- de gras --------------------------------------------------------------------------------------------------------------------

// De textuur van het hele veld (de plane is (B+3) x (L+6): een marge van 1,5 m en 3 m rond de lijnen). Gedeeld per (plan, formaat).
export function grassTexture(spec, plan) {
  const key = `${plan.soort}|${plan.patroon}|${plan.donker}|${plan.licht}|${plan.slijtage}|${plan.seed}|${spec.B}x${spec.L}`;
  if (texCache.has(key)) return texCache.get(key);
  const W = 256, H = Math.round(256 * (spec.L + 6) / (spec.B + 3));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rng = makeRng((plan.seed | 0) + 17);
  const px = (m) => m * W / (spec.B + 3), py = (m) => m * H / (spec.L + 6);   // meters -> pixels
  g.fillStyle = hex(plan.donker); g.fillRect(0, 0, W, H);
  // het maaipatroon: banen dwars op de lengte (om en om licht en donker), of een ruit (de banen ook in de breedte)
  const y0 = py(3), n = spec.stripes, bandH = (H - 2 * y0) / n;
  g.fillStyle = hex(plan.licht);
  for (let i = 0; i < n; i += 2) g.fillRect(0, y0 + i * bandH, W, bandH);
  if (plan.patroon === 'ruit') {
    const x0 = px(1.5), m = Math.max(4, Math.round(spec.B / (spec.groot ? 7 : 4.3))), bw = (W - 2 * x0) / m;
    g.globalAlpha = 0.5; g.fillStyle = hex(plan.donker);
    for (let i = 0; i < n; i++) for (let k = (i % 2); k < m; k += 2) g.fillRect(x0 + k * bw, y0 + i * bandH, bw, bandH);
    g.globalAlpha = 1;
  }
  // de rand buiten de lijnen: een tikje donkerder (niet gemaaid)
  g.fillStyle = hex(0x143214); g.globalAlpha = 0.22;
  g.fillRect(0, 0, W, y0); g.fillRect(0, H - y0, W, y0); g.fillRect(0, y0, px(1.5), H - 2 * y0); g.fillRect(W - px(1.5), y0, px(1.5), H - 2 * y0);
  g.globalAlpha = 1;
  // korrel: heel kleine vlekjes in licht en donker gras
  const speck = Math.round(1400 * (1 + plan.ruis * 4));
  for (let i = 0; i < speck; i++) { g.fillStyle = rng() < 0.5 ? `rgba(255,255,200,${0.03 + plan.ruis * 0.5})` : `rgba(10,40,10,${0.04 + plan.ruis * 0.5})`; g.fillRect(rng() * W, rng() * H, 1, 1 + rng()); }
  if (plan.vezel) { g.strokeStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < W; x += 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } }
  // slijtage: kale plekken in de doelmond, op de middenstip en op de strafschopstippen (alleen natuurgras)
  if (plan.slijtage > 0) {
    const spots = [[0, 0, 3.4], [0, -spec.L / 2 + 2, 4.5], [0, spec.L / 2 - 2, 4.5], [0, -spec.L / 2 + spec.spot, 2.2], [0, spec.L / 2 - spec.spot, 2.2]];
    for (const [sx, sy, r] of spots) {
      const cx = W / 2 + px(sx), cy = H / 2 + py(sy), rr = px(r), gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      gr.addColorStop(0, `rgba(122,92,52,${0.5 * plan.slijtage})`); gr.addColorStop(1, 'rgba(122,92,52,0)');
      g.fillStyle = gr; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    for (let i = 0; i < 6; i++) { const cx = rng() * W, cy = y0 + rng() * (H - 2 * y0), rr = px(1 + rng() * 2.4), gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, `rgba(105,84,46,${0.25 * plan.slijtage})`); gr.addColorStop(1, 'rgba(105,84,46,0)'); g.fillStyle = gr; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  share(tex);
  texCache.set(key, tex);
  return tex;
}

// Eén gedeeld materiaal per grastextuur (de texturen zelf zijn gecachet): een wedstrijd na de andere bouwt geen nieuwe materialen.
const grasMats = new WeakMap();
function grassMaterial(tex) {
  if (!grasMats.has(tex)) grasMats.set(tex, share(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })));
  return grasMats.get(tex);
}

// --- de lijnen (één mesh) --------------------------------------------------------------------------------------------------------

// Alle lijnen als één BufferGeometry van platte vlakjes op hoogte y. toLocal zet een veldpunt om naar (x, z) in de groep.
export function linesGeometry(spec, toLocal, y = 0.052) {
  const pos = [], idx = [];
  const v = (fx, fy) => { const q = toLocal(fx, fy); pos.push(q.x, y, q.y); return pos.length / 3 - 1; };
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (const r of spec.rects) { const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, y0 = r.y - r.d / 2, y1 = r.y + r.d / 2; quad(v(x0, y0), v(x1, y0), v(x1, y1), v(x0, y1)); }
  const ringStrip = (cx, cy, r, a0, a1, w, steps) => {
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * i / steps, ca = Math.cos(a), sa = Math.sin(a);
      const cur = [v(cx + ca * (r - w / 2), cy + sa * (r - w / 2)), v(cx + ca * (r + w / 2), cy + sa * (r + w / 2))];
      if (prev) quad(prev[0], prev[1], cur[1], cur[0]);
      prev = cur;
    }
  };
  for (const r of spec.rings) ringStrip(r.x, r.y, r.r, 0, Math.PI * 2, LINE_W, 48);
  for (const a of spec.arcs) ringStrip(a.x, a.y, a.r, a.a0, a.a1, LINE_W, a.k === 'hoekboog' ? 6 : 16);
  for (const d of spec.dots) { const c = v(d.x, d.y); let first = -1, prev = -1; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, p = v(d.x + Math.cos(a) * d.r, d.y + Math.sin(a) * d.r); if (prev >= 0) idx.push(c, prev, p); prev = p; if (first < 0) first = p; } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

// --- het doel ---------------------------------------------------------------------------------------------------------------------

let netTex = null;
function netTexture() {
  if (netTex) return netTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3;
  for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  netTex = new THREE.CanvasTexture(c); netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(5, 3);
  return share(netTex);
}
let shared = null;
function sharedMats() {
  if (shared) return shared;
  shared = {
    paal: share(new THREE.MeshStandardMaterial({ color: dsWereld(0xf4f1e8), roughness: 0.45, metalness: 0.25 })),
    net: share(new THREE.MeshBasicMaterial({ map: netTexture(), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })),
    lijn: share(new THREE.MeshBasicMaterial({ color: dsWereld(0xffffff), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
    hout: share(new THREE.MeshStandardMaterial({ color: dsWereld(0x8a6a45), roughness: 0.9 })),
    staal: share(new THREE.MeshStandardMaterial({ color: dsWereld(0x3a4048), roughness: 0.6, metalness: 0.4 })),
    glas: share(new THREE.MeshStandardMaterial({ color: dsWereld(0xcfe6f0), roughness: 0.2, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })),
    dak: share(new THREE.MeshStandardMaterial({ color: dsWereld(0x2c4a6e), roughness: 0.8 })),
    vlagGeel: share(new THREE.MeshBasicMaterial({ color: dsWereld(0xf6c82a), side: THREE.DoubleSide })),
    camera: share(new THREE.MeshStandardMaterial({ color: dsWereld(0x20242a), roughness: 0.5, metalness: 0.3 })),
  };
  return shared;
}

// Een net met zijn eigen vertices (veert): de achterkant en twee zijkanten zijn segmentenvlakken; alleen de achterkant beweegt (de uitslag langs de diepte).
function netBack(w, h, segs) {
  const geo = new THREE.PlaneGeometry(w, h, segs, segs);
  geo.userData = { base: new Float32Array(geo.attributes.position.array), segs };
  return geo;
}

function buildGoal(group, M, spec, side, toLocal, q) {
  const { b: w, h } = spec.goals[side > 0 ? 1 : 0], diep = spec.groot ? 2.1 : 1.3;
  const y = side * spec.L / 2, uit = side, pivots = [];
  const base = toLocal(0, y);
  // de palen draaien om hun voet (trillen na een treffer)
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(base.x + s * w / 2, 0, base.y);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 8), M.paal); p.position.y = h / 2; p.castShadow = true; piv.add(p);
    group.add(piv); pivots.push({ g: piv, s, spring: makeSpring({ freq: 38, damp: 6, amp: 0.05 }) });
  }
  const lat = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, w + 0.14, 8).rotateZ(Math.PI / 2), M.paal);
  lat.position.set(base.x, h, base.y); lat.castShadow = true; group.add(lat);
  // het net: achterkant (veert), twee zijkanten, dak
  const back = new THREE.Mesh(netBack(w, h, q.netSegs), M.net); back.position.set(base.x, h / 2, base.y + uit * diep); group.add(back);
  for (const s of [-1, 1]) { const z = new THREE.Mesh(new THREE.PlaneGeometry(diep, h).rotateY(Math.PI / 2), M.net); z.position.set(base.x + s * w / 2, h / 2, base.y + uit * diep / 2); group.add(z); }
  const dak = new THREE.Mesh(new THREE.PlaneGeometry(w, diep).rotateX(-Math.PI / 2), M.net); dak.position.set(base.x, h, base.y + uit * diep / 2); group.add(dak);
  return { side, w, h, diep, uit, back, pivots, net: makeSpring({ freq: 10, damp: 2.4, amp: 1 }), hu: 0.5, hv: 0.4 };
}

// --- de omgeving: hoekvlaggen, reservebanken, camerastandaarden -----------------------------------------------------------------------

function buildFlags(group, M, spec, toLocal) {
  const out = [];
  const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.42, -0.12, 0, 0, -0.28, 0], 3)); tri.setIndex([0, 1, 2]);
  for (const f of spec.flags) {
    const q = toLocal(f.x, f.y), pole = new THREE.Mesh(poleGeo, M.paal); pole.position.set(q.x, 0.8, q.y);
    const flag = new THREE.Mesh(tri, M.vlagGeel); flag.position.set(q.x, 1.55, q.y); group.add(pole, flag); out.push({ flag, ph: f.x * 0.7 + f.y * 0.3 });
  }
  return out;
}

function buildDugouts(group, M, spec, toLocal, subs, figure) {
  const made = [];
  spec.dugouts.forEach((d, di) => {
    const q = toLocal(d.x, d.y), root = new THREE.Group(); root.position.set(q.x, 0, q.y);
    // van het veld af gezien: de bank staat tegen de achterwand, het dak steekt naar voren uit; de lengte loopt langs de zijlijn
    const len = d.len, hout = M.hout;
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, len - 0.6), hout); bank.position.set(-0.4, 0.45, 0); root.add(bank);
    for (const z of [-len / 2 + 0.6, len / 2 - 0.6]) { const poot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.08), M.staal); poot.position.set(-0.4, 0.225, z); root.add(poot); }
    const achter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, len), M.glas); achter.position.set(-0.85, 0.95, 0); root.add(achter);
    const dak = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, len + 0.3), M.dak); dak.position.set(0.05, 1.85, 0); dak.rotation.z = 0.06; dak.castShadow = true; root.add(dak);
    for (const z of [-len / 2, len / 2]) { const stijl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.85, 0.07), M.staal); stijl.position.set(0.85, 0.92, z); root.add(stijl); const zij = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 0.04), M.glas); zij.position.set(0, 0.95, z); root.add(zij); }
    // de invallers: gebakken zittende mensen in het hesje van het eigen team (alleen als de rig geladen is; anders alleen de bank)
    if (figure) for (let k = 0; k < subs; k++) {
      const geo = figure(di * 17 + k);
      if (!geo) break;
      const m = new THREE.Mesh(geo, figure.material); m.position.set(-0.4, 0.04, -len / 2 + 1.2 + k * ((len - 2.4) / Math.max(1, subs - 1))); root.add(m);   // kijkt langs +x van de bank: naar het veld
    }
    root.rotation.y = d.x > 0 ? 0 : Math.PI;     // het dak steekt naar het veld toe uit
    group.add(root); made.push(root);
  });
  return made;
}

function buildStandCam(group, M, spec, toLocal, n) {
  for (let i = 0; i < n; i++) {
    const c = spec.standCams[i], q = toLocal(c.x, c.y), g = new THREE.Group(); g.position.set(q.x, 0, q.y);
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), M.staal); p.position.set(dx, 1.2, dz); g.add(p); }
    const vloer = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), M.hout); vloer.position.y = 2.4; g.add(vloer);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.3), M.camera); body.position.set(0.1, 2.75, 0); g.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.55, 8).rotateZ(Math.PI / 2), M.camera); lens.position.set(0.5, 2.75, 0); g.add(lens);
    g.rotation.y = c.x < 0 ? Math.PI : 0;     // de lens kijkt naar het veld (veld x < 0 is lokaal x > 0)
    group.add(g);
  }
}

// --- alles -------------------------------------------------------------------------------------------------------------------------

// root: de groep van het veld; spec: pitchSpec(); plan: grassPlan(); toLocal: veldpunt -> { x, y } in de groep; q: footballquality-stand; figure: (seed) => baked geometrie of null (met .material).
export function buildPitch(root, { spec, plan, toLocal, q, subs = 0, figure = null, shirts = [0xffffff, 0xffffff] }) {
  const M = sharedMats(), group = new THREE.Group();
  group.name = 'voetbalveld';
  const gras = new THREE.Mesh(new THREE.PlaneGeometry(spec.B + 3, spec.L + 6).rotateX(-Math.PI / 2), grassMaterial(grassTexture(spec, plan)));
  gras.position.set(0, 0.035, 0); gras.receiveShadow = true; group.add(gras);
  const lijnen = new THREE.Mesh(linesGeometry(spec, toLocal), M.lijn); lijnen.name = 'veldlijnen'; group.add(lijnen);
  const goals = spec.goals.map((gl) => buildGoal(group, M, spec, gl.s, toLocal, q));
  const flags = buildFlags(group, M, spec, toLocal);
  buildDugouts(group, M, spec, toLocal, Math.min(subs, 4), figure);
  buildStandCam(group, M, spec, toLocal, q.standCams);
  root.add(group);
  const api = {
    group, goals, flags, lines: lijnen, t: 0,
    // een doelpunt of treffer in het net: de bal raakte de achterkant op (x, z) (veldmaten) bij doel `side` (+1 of -1)
    hitNet(side, x, z, strength = 1) {
      const gl = goals.find((g) => g.side === side); if (!gl) return;
      gl.hu = Math.max(0, Math.min(1, 0.5 + x / gl.w)); gl.hv = Math.max(0, Math.min(1, z / gl.h)); springHit(gl.net, strength);
    },
    // een treffer op een paal: de paal die het dichtst bij (x) op doellijn `side` staat trilt
    hitPost(side, x, strength = 0.8) {
      const gl = goals.find((g) => g.side === side); if (!gl) return;
      const pv = gl.pivots.reduce((b, p) => (Math.abs(p.s * gl.w / 2 - x) < Math.abs(b.s * gl.w / 2 - x) ? p : b), gl.pivots[0]); springHit(pv.spring, strength);
    },
    update(dt) {
      api.t += dt;
      for (const gl of goals) {
        const v = springStep(gl.net, dt), geo = gl.back.geometry, base = geo.userData.base, pos = geo.attributes.position, s = geo.userData.segs;
        if (v !== 0 || gl.moving) {
          gl.moving = v !== 0;
          for (let i = 0; i < pos.count; i++) {
            const u = base[i * 3] / gl.w + 0.5, vv = base[i * 3 + 1] / gl.h + 0.5;
            pos.setZ(i, gl.uit * netBulge(u, vv, gl.hu, gl.hv) * v * 0.7);
          }
          pos.needsUpdate = true;
        }
        for (const p of gl.pivots) { const a = springStep(p.spring, dt); p.g.rotation.x = a * (gl.uit > 0 ? 1 : -1); p.g.rotation.z = a * 0.6 * p.s; }
      }
      for (const f of flags) f.flag.rotation.y = Math.sin(api.t * 2.2 + f.ph) * 0.35;
    },
  };
  return api;
}
