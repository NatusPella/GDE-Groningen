// Audit van aanklikbare kaartbestemmingen op de echte wereld (29-11, taxi): voor elke plek die een speler kan aanklikken of zoeken
// (dorpen en gehuchten, stations, bezienswaardigheden, wijkpunten, Beppes huis) de afstand tot het afzetpunt op de weg (mapgoal.js afzetpunt)
// en welke plekken een melding "Dichtstbij ..." krijgen (meer dan AFZET_MAX_M van een straat). Gebruikt het provinciebrede wegennet
// (provincie-roads), dus zonder tegels te laden. Slaat over zonder game/world.
//   node scripts/mapgoal_world_audit.mjs [--lijst]
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const { loadGameWorld } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP mapgoal_world_audit: geen game/world'); process.exit(0); }
const RG = await import('../game/js/roadgraph.js');
const W = await import('../game/js/worldplaces.js');
const { afzetpunt, AFZET_MAX_M } = await import('../game/js/mapgoal.js');
const lay = T.index.layers.provincie.global;
RG.setRoadNet(RG.decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`../game/world/${lay.roadsFile}`, import.meta.url))).toString('utf8'))));
const wereld = { nearestRoadPoint: (x, y, r) => { const s = RG.snapRoad(x, y, r, true); return s ? { x: s.x, y: s.y, road: { name: '' } } : null; } };

const bronnen = [];
for (const p of W.worldPlaceList()) bronnen.push({ soort: 'plaats', naam: p.name, x: p.x, y: p.y });
for (const s of (T.land && T.land.stations) || []) if (Number.isFinite(s.x)) bronnen.push({ soort: 'station', naam: s.name || 'station', x: s.x, y: s.y });
for (const l of T.world.meta.landmarks || []) bronnen.push({ soort: 'bezienswaardigheid', naam: l.name, x: l.x, y: l.y });
for (const p of T.world.meta.neighbourhoodPoints || []) bronnen.push({ soort: 'wijk', naam: p.name, x: p.x, y: p.y });
bronnen.push({ soort: 'eerbetoon', naam: 'Beppes huis (westgrens, Visvliet)', x: -20762, y: -5195 });

const per = {};
const uit = [];
for (const b of bronnen) {
  const a = afzetpunt(wereld, b, { zoekM: 3000 });
  const s = per[b.soort] || (per[b.soort] = { n: 0, ver: 0, geenWeg: 0 });
  s.n++;
  if (!a || a.geenWeg) { s.geenWeg++; uit.push({ ...b, afstand: Infinity }); continue; }
  if (!a.bijDePlek) { s.ver++; uit.push({ ...b, afstand: a.afstand }); }
}
for (const [k, s] of Object.entries(per)) console.log(`${k.padEnd(20)} ${String(s.n).padStart(4)} plekken, ${s.ver} met de straat verder dan ${AFZET_MAX_M} m (melding vooraf), ${s.geenWeg} zonder weg binnen 3 km`);
uit.sort((a, b) => b.afstand - a.afstand);
if (process.argv.includes('--lijst')) for (const u of uit.slice(0, 40)) console.log(`  ${u.soort}: ${u.naam} ${Number.isFinite(u.afstand) ? Math.round(u.afstand) + ' m' : 'geen weg'}`);
console.log(`${bronnen.length} bestemmingen, ${uit.length} uitschieters (taxi zet af op het afzetpunt, met melding vooraf)`);
process.exit(0);
