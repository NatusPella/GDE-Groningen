// Mooi zwembadwater (#1580): helder blauw, lichtkringen (caustics) op de bodem, baanlijnen en tegels die je door het water ziet,
// glinsterende reflecties van de lucht en golfjes rond een zwemmer. Goedkoop: drie canvastexturen (eenmalig getekend), geen shader;
// alleen de offsets van de texturen en een paar ringen bewegen. Lage kwaliteit: geen caustics-animatie. Pure formules apart getest.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const TAU = Math.PI * 2;
// de lichtintensiteit van een caustic op (u, v) in 0..1 (tegelbaar) op tijd t: som van twee draaiende golfpatronen, scherp gemaakt
export function causticAt(u, v, t) {
  const a = Math.sin((u * 6 + Math.sin(v * TAU * 2 + t * 0.9) * 0.6) * TAU) * Math.sin((v * 5 + Math.sin(u * TAU * 2 - t * 0.7) * 0.6) * TAU);
  const b = Math.sin((u * 4 - v * 3 + t * 0.4) * TAU) * Math.sin((u * 3 + v * 4 - t * 0.3) * TAU);
  const x = 1 - Math.abs(a * 0.6 + b * 0.4); // heldere lijnen waar de golven samenkomen
  return Math.pow(Math.max(0, x), 5);
}
// de ring van een golfje: straal en doorzichtigheid op leeftijd (s)
export function ripple(age, life = 1.6) {
  const k = Math.max(0, Math.min(1, age / life));
  return { r: 0.3 + k * 2.4, a: (1 - k) * 0.55 };
}

function tileTexture(lanes, len, wid) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, '#53cdf0'); gr.addColorStop(1, '#2aa6d6');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 20.48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  for (let y = 0; y <= 512; y += 20.48) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.strokeStyle = '#17273a'; g.lineWidth = 9;
  for (let i = 0; i < lanes; i++) { const y = 51 + i * 102; g.beginPath(); g.moveTo(28, y); g.lineTo(996, y); g.stroke(); g.beginPath(); g.moveTo(28, y - 24); g.lineTo(28, y + 24); g.moveTo(996, y - 24); g.lineTo(996, y + 24); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function causticTexture(t0 = 0) {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.round(255 * causticAt(x / n, y / n, t0)), o = (y * n + x) * 4; im.data[o] = 255; im.data[o + 1] = 255; im.data[o + 2] = 255; im.data[o + 3] = v; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function skyGlintTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const x = Math.random() * 128, y = Math.random() * 128, r = 2 + Math.random() * 9; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Bouwt het water van één zwembad in groep grp (lokaal: lengte langs x, breedte langs z, waterlijn waterH). Geeft { water, update(t, swimmer, quality) }.
export function buildPoolWater(grp, { len, wid, lanes, waterH }) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), new THREE.MeshBasicMaterial({ map: tileTexture(lanes, len, wid) }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.05, 0); grp.add(floor);
  const ct = causticTexture(); ct.repeat.set(len / 4, wid / 4);
  const caus = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  caus.rotation.x = -Math.PI / 2; caus.position.set(0, 0.07, 0); grp.add(caus);
  // de wanden krijgen dezelfde lichtkringen: een smalle strook langs de lange kanten
  const wallCaus = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, waterH), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(0, waterH / 2, s * (wid / 2 - 0.01)); m.rotation.y = s > 0 ? Math.PI : 0; grp.add(m); return m; });
  const gt = skyGlintTexture(); gt.repeat.set(len / 5, wid / 5);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), new THREE.MeshBasicMaterial({ color: 0x9fe3ff, map: gt, transparent: true, opacity: 0.32, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, waterH, 0); grp.add(water);
  const rings = [];
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.visible = false; grp.add(r); rings.push({ m: r, age: 9 }); }
  let nextRing = 0, ringT = 0;
  const update = (t, swimmer, quality = 2) => {
    if (quality > 0) { ct.offset.set(t * 0.03, t * 0.021); gt.offset.set(t * 0.015, -t * 0.01); }
    for (const w of wallCaus) w.material.opacity = 0.2 + 0.1 * Math.sin(t * 1.3);
    if (swimmer && quality > 0 && (ringT -= 1 / 60) <= 0) { ringT = 0.35 + (swimmer.speed > 1 ? 0 : 0.3); const r = rings[nextRing++ % rings.length]; r.age = 0; r.m.position.set(swimmer.x, waterH + 0.01, swimmer.z); r.m.visible = true; }
    for (const r of rings) { if (r.age > 5) continue; r.age += 1 / 60; const k = ripple(r.age); r.m.scale.setScalar(k.r); r.m.material.opacity = k.a; if (k.a <= 0) r.m.visible = false; }
  };
  return { water, floor, caus, update };
}
