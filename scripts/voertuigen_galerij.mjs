// De galerij van de catalogusmodellen (#1460): docs/voertuigen-galerij.html met van elk model en elke generatie een zijaanzicht als SVG,
// getekend uit de echte geometrie van de bouwer (een z-buffer van de driehoeken op een raster van 4 cm, per rij samengevoegd tot
// rechthoeken). Geen beeld uit het spel: een controle op silhouet, verhoudingen, wielen en onderdelen, zonder Electron.
//   node scripts/voertuigen_galerij.mjs        (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const C = await import('../game/js/vehicle_catalog.js');
const D = await import('../game/js/fleetdata.js');

const CEL = 0.04, PX = 4;
const hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x * 255))).toString(16).padStart(2, '0')).join('');

export function zijaanzicht(root) {
  root.updateMatrixWorld(true);
  const driehoeken = [];
  root.traverse((o) => {
    if (!o.isMesh || o.visible === false) return;
    for (let p = o.parent; p; p = p.parent) if (p.visible === false || /^lod/.test(p.name)) return;
    if (/^lod/.test(o.name)) return;
    const g = o.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const basis = mat && mat.color ? mat.color : new THREE.Color(0x888888);
    const aantal = idx ? idx.count : pos.count;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], k = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = 0; t < aantal; t += 3) {
      for (let i = 0; i < 3; i++) {
        const a = idx ? idx.getX(t + i) : t + i;
        v[i].fromBufferAttribute(pos, a).applyMatrix4(o.matrixWorld);
        k[i] = col ? [col.getX(a), col.getY(a), col.getZ(a)] : [basis.r, basis.g, basis.b];
      }
      const nz = (v[1].x - v[0].x) * (v[2].y - v[0].y) - (v[1].y - v[0].y) * (v[2].x - v[0].x); // z van de normaal (x naar rechts, y omhoog)
      if (nz <= 1e-9) continue; // achterkant van het vlak
      driehoeken.push({ p: v.map((q) => [q.x, q.y, q.z]), k: k.map((q) => q.slice()), s: 0.8 + 0.2 * Math.min(1, nz / 0.02) });
    }
  });
  let minx = 1e9, maxx = -1e9, maxy = 0;
  for (const t of driehoeken) for (const p of t.p) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); maxy = Math.max(maxy, p[1]); }
  const W = Math.ceil((maxx - minx) / CEL) + 2, H = Math.ceil(maxy / CEL) + 2;
  const zb = new Float32Array(W * H).fill(-1e9), kl = new Array(W * H).fill(null);
  for (const t of driehoeken) {
    const q = t.p.map((p) => [(p[0] - minx) / CEL + 1, p[1] / CEL, p[2]]);
    const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
    const d = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((q[1][1] - q[2][1]) * (px - q[2][0]) + (q[2][0] - q[1][0]) * (py - q[2][1])) / d;
      const l2 = ((q[2][1] - q[0][1]) * (px - q[2][0]) + (q[0][0] - q[2][0]) * (py - q[2][1])) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -0.15 || l2 < -0.15 || l3 < -0.15) continue;
      const z = l1 * q[0][2] + l2 * q[1][2] + l3 * q[2][2];
      const i = y * W + x;
      if (z > zb[i]) { zb[i] = z; kl[i] = [0, 1, 2].map((c) => (l1 * t.k[0][c] + l2 * t.k[1][c] + l3 * t.k[2][c]) * t.s); }
    }
  }
  const runs = [];
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      const c = kl[y * W + x];
      if (!c) { x++; continue; }
      const h = hex(...c.map((e) => Math.round(e * 12) / 12));
      let e = x + 1;
      while (e < W && kl[y * W + e] && hex(...kl[y * W + e].map((q) => Math.round(q * 12) / 12)) === h) e++;
      runs.push([x, H - 1 - y, e - x, h]);
      x = e;
    }
  }
  return { W, H, runs, maxx: maxx - minx, hoog: maxy };
}
function svg(z) {
  const body = z.runs.map(([x, y, w, h]) => `<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${PX}" fill="${h}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${z.W * PX} ${z.H * PX}" shape-rendering="crispEdges" role="img">${body}</svg>`;
}

const KLEUR_VOOR = (i) => ['#4a6a9a', '#b8322a', '#c7c9cc', '#2e4a34', '#c9b896', '#e8e6e0'][i % 6];
const kaarten = [];
let nr = 0;
for (const m of C.MODELLEN) {
  const delen = [];
  for (const oud of m.basis ? [false, true] : [false]) {
    const color = m.klasse === 'taxi' ? '#e8c93a' : m.klasse === 'politie' ? '#1c1c1c' : KLEUR_VOOR(nr);
    const model = C.catalogusModel(m.id, { oud, color, bouwjaar: oud ? m.bouw[0] : 2024 });
    const mesh = buildVehicleMesh({ id: 500 + nr, model: { ...model }, health: 100, isTaxi: m.klasse === 'taxi', isPolice: m.klasse === 'politie' });
    const z = zijaanzicht(mesh);
    const s = oud ? C.oudSchaal(m) : m.schaal;
    delen.push(`<figure>${svg(z)}<figcaption>${oud ? 'oudere generatie' : 'nieuwste generatie'}: ${s.len.toFixed(2)} x ${s.wid.toFixed(2)} x ${s.hoog.toFixed(2)} m</figcaption></figure>`);
  }
  const t = m.trek;
  const kenmerken = [`koplampen: ${t.lamp}`, t.reling ? 'dakreling' : '', t.uitlaat ? `${t.uitlaat} uitlaat${t.uitlaat > 1 ? 'en' : ''}` : 'geen uitlaat', `velg: ${t.velg}`, t.strip ? 'ledstrip' : '', t.lip ? 'bumperlip' : '', t.spiegel ? `spiegels: ${t.spiegel}` : ''].filter(Boolean).join(', ');
  kaarten.push(`<section><h3>${m.merk} ${m.naam}</h3><p class="k">${C.KLASSEN[m.klasse].nl}, code ${C.modelCode(m.id)}, bouwjaren ${m.bouw[0]} tot ${m.bouw[1]}</p><div class="rij">${delen.join('')}</div><p class="t">${kenmerken}</p></section>`);
  nr++;
}
// de vrachtwagenvormen op het bakwagen-chassis (vehicle_truck_variants.js)
for (const [vorm, titel, kl] of [['vuilnis', 'Afvalhap Klikokramer (vuilniswagen)', '#3f8a5a'], ['brandweer', 'Brandweer Tankautospuit', '#b8201f'], ['container', 'Stapelkist Zeebonk (containerwagen)', '#a8432f']]) {
  const mesh = buildVehicleMesh({ id: 700 + nr, model: { name: 'truck', vorm, len: vorm === 'vuilnis' ? 8.6 : 8.8, wid: 2.5, color: kl }, health: 100 });
  kaarten.push(`<section><h3>${titel}</h3><p class="k">Vrachtwagen op het bakwagen-chassis, 8,6 tot 8,8 m</p><div class="rij"><figure>${svg(zijaanzicht(mesh))}<figcaption>zijaanzicht</figcaption></figure></div></section>`);
  nr++;
}
const html = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Voertuigen: eigen modellen per klasse (galerij)</title>
<style>body{font:14px system-ui,sans-serif;background:#f3f1ec;color:#23262a;margin:24px;max-width:1500px}h1{margin:0 0 4px}h3{margin:0}section{background:#fff;border-radius:8px;padding:10px 14px;margin:12px 0;box-shadow:0 1px 2px #0002}.rij{display:flex;gap:18px;flex-wrap:wrap;align-items:flex-end}figure{margin:6px 0}figure svg{width:min(46vw,420px);height:auto;background:linear-gradient(#e7eef4,#f6f6f6 80%,#cfd2d4 80%)}figcaption{font-size:12px;color:#555}.k{margin:2px 0;color:#555}.t{margin:2px 0;font-size:12px;color:#444}</style></head><body>
<h1>Voertuigen: eigen modellen per echte klasse</h1>
<p>Gegenereerd door <code>scripts/voertuigen_galerij.mjs</code> uit de echte geometrie van de bouwer (<code>game/js/vehicle_catalog.js</code>, #1460): een zijaanzicht per model en generatie op een raster van 4 cm, geen beeld uit het spel. Alle merk- en modelnamen zijn verzonnen; de kentekenplaat is altijd een fictief patroon. Verdeling per wijk: <code>docs/VLOOT-VERDELING.md</code>. Kleuren in de galerij zijn willekeurig gekozen; in het spel volgen ze de vlootverdeling (${Object.keys(D.KLEUR_AANDEEL).join(', ')}).</p>
${kaarten.join('\n')}
</body></html>
`;
const uit = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'voertuigen-galerij.html');
fs.writeFileSync(uit, html);
console.log(`${C.MODELLEN.length} modellen, ${(html.length / 1024).toFixed(0)} KB -> docs/voertuigen-galerij.html`);
