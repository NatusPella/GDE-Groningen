// Zet de kerken van het spel op een rij (game/landmarkkits.json: 395 kerken en kapellen met hun BAG-omtrek) met wat het spel er nu van maakt:
// type (provincekits.js), afmetingen, toren- en koorvorm. Schrijft data/cache/gebouwvergelijk/kerken.json (buiten git).
//   node scripts/hero/kerken_lijst.mjs
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { worldToWgs } = await import('../../game/js/rdnew.js');
const LK = await import('../../game/js/landmarkkit.js');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../data/cache/gebouwvergelijk');
fs.mkdirSync(out, { recursive: true });
export function kerkenLijst() {
  const j = JSON.parse(fs.readFileSync(path.join(here, '../../game/landmarkkits.json'), 'utf8'));
  const list = [];
  j.items.forEach((item, i) => {
    if (item.k !== 'church' && item.k !== 'chapel') return;
    const p = LK.landmarkParams(item);
    if (!p) return;
    const [lat, lon] = worldToWgs(item.x, item.y);
    const t = item.t || {};
    list.push({ i, name: item.n || '', year: t.start_date || null, wikidata: t.wikidata || null, k: item.k, x: item.x, y: item.y, lat: +lat.toFixed(6), lon: +lon.toFixed(6), height: t.height || null,
      ctype: p.ctype || null, len: +p.len.toFixed(1), wid: +p.wid.toFixed(1), tower: p.tower, choir: p.choir, brick: p.brick, roof: p.roof, windows: p.windows, buttress: !!p.buttress, wierde: !!p.wierde, towerH: p.towerH || null, ruin: !!p.ruin, o: item.o });
  });
  return list;
}
if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const list = kerkenLijst();
  fs.writeFileSync(path.join(out, 'kerken.json'), JSON.stringify(list));
  const by = {}; for (const c of list) by[c.ctype] = (by[c.ctype] || 0) + 1;
  console.log(list.length, 'kerken', JSON.stringify(by));
}
