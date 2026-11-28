// Zoekt voor de reisscènes van H11 tot H16 de beste plek rond een punt op de echte kaart (zonder spel, zonder Electron): een plek waar niemand
// en geen camera in een gebouw of in water staat, de camera niet door een gebouw knipt en de spreker niet door een gebouw gefilmd wordt.
//   node scripts/qa/h11h16_plek_zoeker.mjs '[{"key":"h12-henk","lat":53.173,"lon":6.605,"straal":100,"maxWeg":30}]'
// Geeft per scène de beste ankers (wereld x y, hoek in graden en de plek in WGS84 die in `place` van de spec hoort). Alleen lezen.
import { laadKaart } from '../lib/kaart_plekken_h11h16.mjs';
import { H11H16_SCENES, bouwScene } from '../lib/h11h16_scenes.mjs';
import { zoek, lokaleFrames } from '../lib/plek_toets_h11h16.mjs';
import { worldToRd, rdToWgs } from '../../game/js/rdnew.js';
import { sceneSpec } from '../../game/js/cutscenes_akte1.js';

const jobs = JSON.parse(process.argv[2]);
const kaart = await laadKaart(jobs.map((j) => [j.lat, j.lon]), { marge: Math.max(...jobs.map((j) => j.straal || 120)) + 150 });
if (!kaart) { console.log('SKIP: geen game/world met de provincie'); process.exit(0); }
for (const j of jobs) {
  const [cx, cy] = kaart.wgsToWorld(j.lat, j.lon);
  const def = H11H16_SCENES.find((s) => s.key === j.key) || { key: j.key, scene: j.scene || j.key };
  const sp = sceneSpec(def.key);
  const b = bouwScene(def.key, def.scene, def.from || 0, { lead: sp && sp.lead != null ? sp.lead : 0.6, tail: sp && sp.tail ? sp.tail : 0 });
  const frames = lokaleFrames(b.comp, b.total, j.frameStap || 2);
  // `kijk: "gebouw"`: het gezicht naar het dichtstbijzijnde gebouw (het decor van de scène)
  const kijk = j.kijk === 'gebouw' ? (x, y) => { let best = null; for (const g of kaart.map.buildingsNear(x, y, 60)) { const m = g.bounds ? [(g.bounds[0] + g.bounds[2]) / 2, (g.bounds[1] + g.bounds[3]) / 2] : g.pts[0]; const d = Math.hypot(m[0] - x, m[1] - y); if (d > 3 && (!best || d < best.d)) best = { d, a: Math.atan2(m[1] - y, m[0] - x) }; } return best ? best.a : 0; } : null;
  const res = zoek(kaart, frames, [cx, cy], { straal: j.straal || 120, stap: j.stap || 10, hoeken: j.hoeken || 8, maxWeg: j.maxWeg || 40, weg0: j.weg0 ?? 6, kijk, top: j.top || 4 });
  console.log(`== ${j.key} centrum ${cx.toFixed(1)} ${cy.toFixed(1)}${res.length ? '' : ' GEEN schone plek gevonden'}`);
  for (const r of res) {
    const [rx, ry] = worldToRd(r.x, r.y);
    const w = rdToWgs(rx, ry);
    const lat = Array.isArray(w) ? w[0] : w.lat, lon = Array.isArray(w) ? w[1] : w.lon;
    // kompaskoers uit de wereldhoek: richting (cos f, sin f) met y naar het zuiden; noord is -y, dus sin t = cos f en cos t = -sin f
    const deg = (((Math.atan2(Math.cos(r.facing), -Math.sin(r.facing)) * 180) / Math.PI) + 360) % 360;
    console.log(`  x=${r.x.toFixed(1)} y=${r.y.toFixed(1)} facing=${(r.facing * 180 / Math.PI).toFixed(0)} d=${r.d.toFixed(0)} weg=${r.weg.toFixed(0)}  place: { at: [${lat.toFixed(5)}, ${lon.toFixed(5)}], heading: ${deg.toFixed(0)} }`);
  }
}
