// Contactvel van de tuningopties (#1549) zonder GPU: de echte voertuigbouwer en de echte tuning-overlay in Node,
// met een kleine software-rasterizer (z-buffer, vlakke belichting) naar een PNG. Per optie en voertuigtype een
// schuin-voor- en een zijaanzicht in dezelfde belichting.
//   node scripts/qa/tuning_contactvel.mjs <veld> <uit.png> [type,type,...]     bv. spoiler  of  kit
// (eenmalig: cd desktop && npm run stage). Dit is geen beeld uit het spel zelf maar de geometrie zoals de bouwer die maakt.
import '../node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const THREE = await import('three');
const { buildVehicleMesh } = await import('../../game/js/models3d_vehicles.js');
const { BOAT_KINDS } = await import('../../game/js/boattypes.js');
const { MOTORBIKE_MODELS } = await import('../../game/js/motomodels.js');
const { OPTIONS } = await import('../../game/js/vehiclelook.js');

const field = process.argv[2] || 'spoiler', out = process.argv[3] || 'contactvel.png';
const TYPES = { hatch: [3.9, 1.7], sedan: [4.6, 1.8], wagon: [4.8, 1.8], sport: [4.2, 1.85], suv: [4.7, 1.95], van: [5.2, 2.0] };
const types = (process.argv[4] || 'hatch,sedan,sport,suv').split(',');
const TW = field === 'plane' ? 640 : 320, TH = field === 'plane' ? 380 : 190, SKY = [200, 215, 230];

function render(mesh, az, el, W, Hh, sc = 0) {
  mesh.updateMatrixWorld(true);
  const buf = new Uint8Array(W * Hh * 3), zb = new Float32Array(W * Hh).fill(Infinity);
  for (let i = 0; i < W * Hh; i++) { buf[i * 3] = SKY[0]; buf[i * 3 + 1] = SKY[1]; buf[i * 3 + 2] = SKY[2]; }
  const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
  const scale = Math.min(W, Hh * 1.9) / (sc || (field === 'plane' ? 12 : 5.2));
  const P = (x, y, z) => { // wereld naar scherm: draai om y (az), kantel (el)
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
    const y1 = y * ce - z1 * se, d = x * sa * ce - y * se - z * ca * ce; // d kleiner = dichterbij
    return [W / 2 + x1 * scale, Hh * 0.68 - y1 * scale, d];
  };
  const L = new THREE.Vector3(0.45, 0.8, 0.5).normalize();
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  mesh.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
    if (o.name === 'lookGlow') return;
    let vis = true; for (let p = o.parent; p; p = p.parent) if (p.visible === false) vis = false;
    if (!vis) return;
    const g = o.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const nTri = idx ? idx.count / 3 : pos.count / 3;
    const groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: nTri * 3, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex] || mats[0];
      if (m && m.transparent && m.opacity < 0.8 && !col) { /* ruiten: licht gekleurd */ }
      for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) {
        const ix = idx ? [idx.getX(t * 3), idx.getX(t * 3 + 1), idx.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2];
        const w = ix.map((i) => v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
        const n = b.subVectors(w[1], w[0]).cross(c.subVectors(w[2], w[0])).normalize();
        let base = m && m.color ? [m.color.r, m.color.g, m.color.b] : [0.6, 0.6, 0.6];
        if (col) base = [col.getX(ix[0]) * (m && m.color ? m.color.r : 1), col.getY(ix[0]) * (m && m.color ? m.color.g : 1), col.getZ(ix[0]) * (m && m.color ? m.color.b : 1)];
        if (m && m.opacity < 0.8) base = [0.35, 0.5, 0.6];
        const lit = 0.45 + 0.55 * Math.abs(n.dot(L));
        const rgb = base.map((k) => Math.min(255, Math.pow(k * lit, 1 / 2.2) * 255));
        const s = w.map((q) => P(q.x, q.y, q.z));
        const minX = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0]))), maxX = Math.min(W - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
        const minY = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1]))), maxY = Math.min(Hh - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
        const den = (s[1][1] - s[2][1]) * (s[0][0] - s[2][0]) + (s[2][0] - s[1][0]) * (s[0][1] - s[2][1]);
        if (Math.abs(den) < 1e-9) continue;
        for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
          const l0 = ((s[1][1] - s[2][1]) * (x + 0.5 - s[2][0]) + (s[2][0] - s[1][0]) * (y + 0.5 - s[2][1])) / den;
          const l1 = ((s[2][1] - s[0][1]) * (x + 0.5 - s[2][0]) + (s[0][0] - s[2][0]) * (y + 0.5 - s[2][1])) / den;
          const l2 = 1 - l0 - l1;
          if (l0 < -0.001 || l1 < -0.001 || l2 < -0.001) continue;
          const d = l0 * s[0][2] + l1 * s[1][2] + l2 * s[2][2];
          const k = y * W + x;
          if (d < zb[k] - (o.name === 'lookOverlay' ? 0.01 : 0)) { zb[k] = d; buf[k * 3] = rgb[0]; buf[k * 3 + 1] = rgb[1]; buf[k * 3 + 2] = rgb[2]; }
        }
      }
    }
  });
  return buf;
}

const opts = field === 'kinds' ? ['pickup', 'enduro', 'toer', 'wendbus', 'watertaxi', 'kajuitboot'].map((id) => ({ id })) : field === 'variant' ? ['hatch', 'ev', 'tokkie', 'rust', 'bus'].map((id) => ({ id })) : field === 'plane' ? [{ id: 'plane' }] : field === 'wear' ? [3, 17, 29, 41, 58, 64].map((n) => ({ id: n })) : OPTIONS[field]; // 'wear': slijtage per voertuig-id (#1421)
const cols = types.length * 2, rows = opts.length;
const SW = cols * TW, SH = rows * TH;
const sheet = new Uint8Array(SW * SH * 3);
let r = 0;
for (const o of opts) {
  let c = 0;
  for (const t of types) {
    const [len, wid] = TYPES[t] || [4, 2];
    const veh = { id: 7, model: { name: t, len, wid, color: '#2e5f9e', maxSpeed: 20, accel: 5, brake: 9 }, health: 100, look: field === 'wear' ? undefined : { [field]: o.id, color2: '#f9c80e' } };
    if (field === 'wear') veh.id = o.id;
    if (field === 'variant') {
      delete veh.look; veh.id = 5; veh.model.name = t; veh.model.len = 4.0;
      if (o.id === 'ev') veh.model.electric = true; else if (o.id === 'tokkie') veh.model.tokkie = true; else if (o.id === 'rust') veh.model.rusty = true;
      if (o.id === 'bus') { veh.isBus = true; veh.model = { name: 'bus', len: 11.5, wid: 2.5, color: '#2e5f9e' }; }
    }
    if (field === 'kinds') {
      delete veh.look; veh.id = 9;
      if (o.id === 'pickup') veh.model = { name: 'pickup', len: 5.2, wid: 1.95, color: '#c9541e', maxSpeed: 30, accel: 8, brake: 20 };
      else if (o.id === 'wendbus') veh.model = { name: 'van', len: 4.4, wid: 1.85, color: '#e8e6e0', maxSpeed: 20, accel: 5, brake: 9 };
      else if (o.id === 'watertaxi' || o.id === 'kajuitboot') { veh.isBoat = true; veh.model = { ...BOAT_KINDS[o.id] }; }
      else { veh.isScooter = true; veh.model = { ...MOTORBIKE_MODELS[o.id] }; }
    }
    if (field === 'plane') { veh.isPlane = true; veh.model = { name: 'plane', color: '#e9e4d3', len: 7, wid: 11 }; delete veh.look; }
    const m = buildVehicleMesh(veh);
    for (const [az, el] of (field === 'wear' || field === 'plane' || field === 'variant' || field === 'kinds' ? [[Math.PI * 1.72, 0.3], [Math.PI * 1.0, 0.03]] : [[Math.PI * 1.72, 0.3], [Math.PI * 1.0, 0.04]])) {
      const isBus = field === 'variant' && o.id === 'bus';
      const tile = render(m, isBus ? Math.PI * (c % 2 ? 0.25 : 1.25) : az, isBus ? 0.12 : el, TW, TH, isBus ? 15 : 0);
      for (let y = 0; y < TH; y++) sheet.set(tile.subarray(y * TW * 3, (y + 1) * TW * 3), ((r * TH + y) * SW + c * TW) * 3);
      c++;
    }
  }
  r++;
}
// PNG
const crcT = new Int32Array(256).map((_, n) => { let k = n; for (let i = 0; i < 8; i++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1; return k; });
const crc = (b) => { let k = -1; for (const x of b) k = crcT[(k ^ x) & 255] ^ (k >>> 8); return (k ^ -1) >>> 0; };
const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32BE(data.length, 0); h.write(type, 4); const td = Buffer.concat([h.subarray(4), data]); const e = Buffer.alloc(4); e.writeUInt32BE(crc(td)); return Buffer.concat([h.subarray(0, 4), td, e]); };
const raw = Buffer.alloc((SW * 3 + 1) * SH);
for (let y = 0; y < SH; y++) { raw[y * (SW * 3 + 1)] = 0; Buffer.from(sheet.buffer, y * SW * 3, SW * 3).copy(raw, y * (SW * 3 + 1) + 1); }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(SW, 0); ihdr.writeUInt32BE(SH, 4); ihdr[8] = 8; ihdr[9] = 2;
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`contactvel ${field}: ${rows} opties x ${types.length} typen -> ${out} (${SW}x${SH}); rijen: ${opts.map((o) => o.id).join(', ')}`);
