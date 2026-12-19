// De galerij van de provincielandmarks zonder beeldmachine: docs/landmarks-provincie-galerij.html. Per type de gegevens (driehoeken per
// niveau, toegevoegd door game/js/provincelandmarks.js, afmetingen, geheugen) en twee afgeleide aanzichten (voor en zij) uit de eigen
// geometrie, vlakgevuld met de hoekpuntkleur, verst eerst. Er wordt niets gerenderd door three.js of Electron.
//   node scripts/provincelandmarks_galerij.mjs
import './node3d.mjs';
import fs from 'node:fs';

const { CASES, K, paramsOf } = await import('./lib/provincelandmarks_cases.mjs');
const P = await import('../game/js/provincelandmarks.js');
const data = JSON.parse(fs.readFileSync(new URL('../game/landmarkkits.json', import.meta.url)));

const lin2srgb = (c) => { const v = c / 255; const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, s)) * 255); };

// view: 'voor' kijkt langs -z (x rechts, y omhoog), 'zij' kijkt langs -x (z rechts, y omhoog)
function svgView(geos, view, size) {
  const polys = [];
  let minx = Infinity, maxx = -Infinity, maxy = 0;
  for (const g of geos) {
    if (!g) continue;
    const pos = g.attributes.position, col = g.attributes.color;
    for (let i = 0; i < pos.count; i += 3) {
      const V = [0, 1, 2].map((k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)]);
      const u = [V[1][0] - V[0][0], V[1][1] - V[0][1], V[1][2] - V[0][2]], v = [V[2][0] - V[0][0], V[2][1] - V[0][1], V[2][2] - V[0][2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const facing = view === 'voor' ? n[2] : n[0];
      if (facing <= 0) continue;
      const pts = V.map((q) => (view === 'voor' ? [q[0], q[1]] : [-q[2], q[1]]));
      const depth = view === 'voor' ? (V[0][2] + V[1][2] + V[2][2]) / 3 : (V[0][0] + V[1][0] + V[2][0]) / 3;
      const c = [col.getX(i), col.getY(i), col.getZ(i)].map((q) => lin2srgb(q * 255));
      // licht van linksboven: de normaal bepaalt de helderheid, zo leest het als een model
      const l = Math.hypot(...n) || 1, sh = 0.62 + 0.38 * Math.max(0, (-n[0] * 0.35 + n[1] * 0.6 + n[2] * 0.7) / l);
      polys.push({ d: depth, pts, fill: '#' + c.map((q) => Math.min(255, Math.round(q * sh)).toString(16).padStart(2, '0')).join('') });
      for (const q of pts) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); maxy = Math.max(maxy, q[1]); }
    }
  }
  if (!polys.length) return '';
  polys.sort((a, b) => a.d - b.d);
  const w = maxx - minx, h = maxy, sc = Math.min(size / Math.max(w, 1), size * 0.7 / Math.max(h, 1));
  const f = (x, y) => `${((x - minx) * sc + 6).toFixed(1)},${((maxy - y) * sc + 6).toFixed(1)}`;
  const body = polys.map((p) => `<polygon points="${p.pts.map((q) => f(q[0], q[1])).join(' ')}" fill="${p.fill}"/>`).join('');
  return `<svg viewBox="0 0 ${(w * sc + 12).toFixed(0)} ${(h * sc + 12).toFixed(0)}" width="${(w * sc + 12).toFixed(0)}" height="${(h * sc + 12).toFixed(0)}">${body}<line x1="0" x2="${(w * sc + 12).toFixed(0)}" y1="${(maxy * sc + 6).toFixed(1)}" y2="${(maxy * sc + 6).toFixed(1)}" stroke="#6b8f4e" stroke-width="2"/></svg>`;
}

const trisOf = (g) => g.geometry.attributes.position.count / 3 + (g.sails ? g.sails.attributes.position.count / 3 : 0);
const rows = [];
const cards = [];
for (const c of CASES) {
  const p = paramsOf(c);
  const geos = [0, 1, 2].map((l) => K.landmarkGeometry({ ...p }, l));
  const kaal = ['fort', 'sluis', 'pub', 'gemaal', 'sporthal', 'opvang'].includes(p.kit) ? null : K.landmarkGeometry({ ...p, prov: false }, 0);
  const tri = geos.map((g) => Math.round(trisOf(g)));
  geos[0].geometry.computeBoundingBox();
  const bb = geos[0].geometry.boundingBox;
  const mem = [geos[0].geometry, geos[0].sails].filter(Boolean).reduce((t, g) => t + Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, 0), 0);
  const row = { id: c.id, kit: p.kit, tri, kaal: kaal ? Math.round(trisOf(kaal)) : 0, breedte: +(bb.max.x - bb.min.x).toFixed(1), diepte: +(bb.max.z - bb.min.z).toFixed(1), hoogte: +bb.max.y.toFixed(1), kb: Math.round(mem / 1024), notitie: c.note };
  rows.push(row);
  const pieces0 = [geos[0].geometry, geos[0].sails ? geos[0].sails.clone().translate(...(geos[0].sailsAt || [0, 0, 0])) : null];
  cards.push(`<section><h3>${c.id}</h3><p class="n">${c.note}</p><div class="v">${svgView(pieces0, 'voor', 330)}${svgView(pieces0, 'zij', 240)}</div>
<table><tr><th>niveau</th><th>0 vol</th><th>1 massa</th><th>2 silhouet</th></tr><tr><td>driehoeken</td><td>${tri[0]}</td><td>${tri[1]}</td><td>${tri[2]}</td></tr>
<tr><td>kale kit</td><td>${row.kaal || 'nieuw'}</td><td></td><td></td></tr></table>
<p class="m">${row.breedte} x ${row.diepte} x ${row.hoogte} m, ${row.kb} KB op niveau 0</p></section>`);
}
// census over de hele provincie
const census = {};
for (const it of data.items) { const p = K.landmarkParams(it); if (!p) continue; const k = p.kit + ':' + (p.ctype || p.mstyle || p.bstyle || p.fstyle || p.istyle || p.stype || '-'); census[k] = (census[k] || 0) + 1; }
const locks = JSON.parse(fs.readFileSync(new URL('../game/sluizen.json', import.meta.url))).sluizen;
for (const it of P.provExtraItems(data.items, locks)) { const k = it.k + ':-'; census[k] = (census[k] || 0) + 1; }
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Landmarks van de provincie: galerij</title>
<style>body{font:14px system-ui,sans-serif;background:#f4efe3;color:#2a2a28;margin:24px}h1{margin:0 0 4px}section{display:inline-block;vertical-align:top;background:#fff;border:1px solid #d8d0bc;border-radius:8px;padding:10px 12px;margin:0 12px 14px 0;max-width:620px}
h3{margin:0}.n{margin:2px 0 6px;color:#5a584e}.v{display:flex;gap:10px;align-items:flex-end;background:#dfe9ef;border-radius:6px;padding:6px}table{border-collapse:collapse;margin-top:6px}td,th{border:1px solid #d8d0bc;padding:2px 8px;text-align:right}.m{color:#5a584e;margin:4px 0 0}
.c td:first-child{text-align:left}</style></head><body>
<h1>Landmarks van de provincie: galerij</h1>
<p>Gemaakt door <code>node scripts/provincelandmarks_galerij.mjs</code> uit de eigen geometrie (game/js/provincelandmarks.js); het voor- en zijaanzicht is een vlakgevulde projectie, geen render. De harde cijfers staan in <code>scripts/provincelandmarks_test.mjs</code>. Afmetingen in meters, geheugen is de buffergrootte van niveau 0.</p>
<h2>Census (alle ${Object.values(census).reduce((a, b) => a + b, 0)} kits van de provincie)</h2>
<table class="c"><tr><th>kit en type</th><th>aantal</th></tr>${Object.entries(census).sort().map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
<h2>Per type</h2>${cards.join('\n')}
</body></html>`;
fs.writeFileSync(new URL('../docs/landmarks-provincie-galerij.html', import.meta.url), html);
console.log(`landmarks-provincie-galerij.html: ${CASES.length} typen, ${(html.length / 1024).toFixed(0)} KB`);
console.table(rows.map((r) => ({ id: r.id, tri: r.tri.join('/'), kaal: r.kaal, bxdxh: `${r.breedte}x${r.diepte}x${r.hoogte}`, kb: r.kb })));
