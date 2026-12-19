// Hero-landmarks: de voetafdrukken van game/js/landmarks/herofootprints.js nakijken of opnieuw uit de kaartdata halen.
//   node scripts/landmarks_hero_footprints.mjs            vergelijkt de tabel met game/stad.json (de handgeplaatste landmarks, snel)
//   node scripts/landmarks_hero_footprints.mjs --osm      vergelijkt ook de rest met de OSM-gebouwlaag (ca. 15 minuten; zonder
//                                                         data/cache/province: SKIP voor dat deel)
//   node scripts/landmarks_hero_footprints.mjs --print    schrijft de gevonden rijen (voor een nieuwe tabel)
import './node3d.mjs';
import fs from 'node:fs';

const { outlineBox } = await import('../game/js/landmarkkit.js');
const { HERO_FOOTPRINTS } = await import('../game/js/landmarks/herofootprints.js');
const has = (k) => process.argv.includes('--' + k);

const boxOf = (pts) => { const o = []; for (const p of pts) o.push(p[0], p[1]); return outlineBox(o); };
// dichtstbij de tabelrij: hetzelfde gebouw, op afstand minder dan 25 m van het midden
const sources = [JSON.parse(fs.readFileSync(new URL('../game/stad.json', import.meta.url), 'utf8')).buildings];
if (has('osm')) {
  const { skipUnlessCity, loadCityData } = await import('./lib/loadworld.mjs');
  await skipUnlessCity('landmarks_hero_footprints');
  sources.push((await loadCityData()).buildings);
}
let bad = 0, checked = 0;
for (const row of HERO_FOOTPRINTS) {
  let best = null;
  for (const list of sources) for (const b of list) {
    if (!b.pts || b.pts.length < 3 || (b.landmark !== row.key && b.name !== row.key)) continue;
    const bx = boxOf(b.pts);
    const d = Math.hypot(bx.x - row.x, bx.y - row.y);
    if (d < 25 && (!best || d < best.d)) best = { d, bx };
  }
  if (!best) { if (has('osm') || sources.length === 1) console.log(`${has('print') ? '' : 'niet gevonden in de bron: '}${row.entry} ${row.key} (${row.x}, ${row.y})`); continue; }
  checked++;
  const o = best.bx;
  const dl = Math.abs(o.len - row.len), dw = Math.abs(o.wid - row.wid);
  if (dl > 1 || dw > 1 || best.d > 1) { bad++; console.log(`AFWIJKING ${row.entry} ${row.key}: tabel (${row.x}, ${row.y}) ${row.len} x ${row.wid}, kaart (${o.x.toFixed(2)}, ${o.y.toFixed(2)}) ${o.len.toFixed(1)} x ${o.wid.toFixed(1)}`); }
  if (has('print')) console.log(`  { entry: '${row.entry}', key: '${row.key}', x: ${o.x.toFixed(2)}, y: ${o.y.toFixed(2)}, len: ${o.len.toFixed(1)}, wid: ${o.wid.toFixed(1)}, angle: ${o.angle.toFixed(3)} },`);
}
console.log(`${checked} van ${HERO_FOOTPRINTS.length} voetafdrukken gecontroleerd, ${bad} afwijkingen`);
process.exit(bad ? 1 : 0);
