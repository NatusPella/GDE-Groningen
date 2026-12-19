// De soort van een overweg (#1460, docs/WEGEN-REALISME.md): OSM crossing:barrier/light/bell wint van de oude regel per weg
// (railway.js), en stad_spoor.mjs geeft die soort mee aan elke weg over de overweg.
//   node scripts/overweg_soort_test.mjs
import './node3d.mjs';
const RW = await import('../game/js/railway.js');
const { levelCrossingKind } = await import('../game/js/roadrules.js');

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

const major = { cat: 'major', width: 8, oneway: false };
const normal = { cat: 'normal', width: 7, oneway: false };
// zonder tags: de oude regel (een drukke weg met twee richtingen krijgt volle bomen)
ok(RW.crossingFullBarrier(major) && !RW.crossingFullBarrier(normal), 'zonder tags: volle bomen op een drukke weg');
// met tags: de tag wint
ok(RW.crossingFullBarrier({ ...normal, barrier: 'full' }), 'crossing:barrier=full op een gewone weg: volle bomen');
ok(!RW.crossingFullBarrier({ ...major, barrier: 'half' }), 'crossing:barrier=half op een drukke weg: halve bomen');
ok(!RW.crossingHasBoom({ ...normal, barrier: 'no' }) && RW.crossingHasBoom(normal), 'crossing:barrier=no: geen bomen');
ok(!RW.crossingHasLight({ ...normal, light: false }) && RW.crossingHasLight(normal), 'crossing:light=no: geen knipperlichten');
ok(!RW.crossingHasBell({ roads: [{ ...normal, bell: false }] }) && RW.crossingHasBell({ roads: [normal] }), 'crossing:bell=no: geen bel');
// van tag naar wegveld, zoals stad_spoor.mjs het doet
{
  const k = levelCrossingKind({ 'crossing:barrier': 'no', 'crossing:light': 'no', 'crossing:bell': 'no', 'crossing:saltire': 'yes' });
  const road = { ...normal, barrier: k.barrier, light: k.light, bell: k.bell };
  ok(!RW.crossingHasBoom(road) && !RW.crossingHasLight(road) && !RW.crossingHasBell({ roads: [road] }), 'onbewaakte overweg: alleen het andreaskruis');
}
// de bron houdt de overwegtags (fetch_corridor.py KEEP)
{
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('./world/fetch_corridor.py', import.meta.url), 'utf8');
  ok(['crossing:barrier', 'crossing:light', 'crossing:bell', 'maxspeed:conditional', 'oneway:bicycle'].every((k) => src.includes(`"${k}"`)), 'de extract houdt de overweg- en wegregeltags');
}

console.log(`overweg_soort_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
