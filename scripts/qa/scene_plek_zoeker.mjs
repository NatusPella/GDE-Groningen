// Zoekt voor geregisseerde scènes de beste plek rond een punt op de echte kaart (zie scripts/lib/plek_toets.mjs):
//   node scripts/qa/scene_plek_zoeker.mjs '[{"key":"h4-beheer","scene":"h4-beheer","from":0,"lat":53.392,"lon":6.5608,"straal":100,"maxWeg":30}]'
// Geeft per scène de beste ankers (wereld x y, hoek in graden en de plek in WGS84 die in `place` van de spec hoort). Alleen lezen.
import { laadKaart } from '../lib/kaart_plekken.mjs';
import { bouwScene } from '../lib/h4h6_scenes.mjs';
import { zoek, lokaleFrames } from '../lib/plek_toets.mjs';
import { worldToRd } from '../../game/js/rdnew.js';
import { rdToWgs } from '../../game/js/rdnew.js';

const jobs = JSON.parse(process.argv[2]);
const kaart = await laadKaart(jobs.map((j) => [j.lat, j.lon]), { marge: Math.max(...jobs.map((j) => j.straal || 120)) + 150 });
if (!kaart) { console.log('SKIP: geen game/world met de provincie'); process.exit(0); }
for (const j of jobs) {
  const [cx, cy] = kaart.wgsToWorld(j.lat, j.lon);
  const b = bouwScene(j.key, j.scene, j.from || 0);
  const frames = lokaleFrames(b.comp, b.total);
  const res = zoek(kaart, frames, [cx, cy], { straal: j.straal || 120, stap: j.stap || 10, maxWeg: j.maxWeg || 40, minWeg: j.minWeg || 0 });
  console.log(`== ${j.key} centrum ${cx.toFixed(1)} ${cy.toFixed(1)}${res.length ? '' : ' GEEN schone plek gevonden'}`);
  for (const r of res) {
    const [rx, ry] = worldToRd(r.x, r.y);
    const w = rdToWgs(rx, ry);
    console.log(`  x=${r.x.toFixed(1)} y=${r.y.toFixed(1)} facing=${(r.facing * 180 / Math.PI).toFixed(0)} d=${r.d.toFixed(0)} weg=${r.weg.toFixed(0)}  place: { at: [${(Array.isArray(w) ? w[0] : w.lat).toFixed(5)}, ${(Array.isArray(w) ? w[1] : w.lon).toFixed(5)}], facing: ${(r.facing * 180 / Math.PI).toFixed(0)} }`);
  }
}
