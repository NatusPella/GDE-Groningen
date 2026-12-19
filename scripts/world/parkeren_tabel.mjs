// Tabel per gemeente (docs/ECHTE-DATA-PARKEREN.md): hoeveel plekken, parkeerterreinen, betaalde en gratis terreinen, garages en P+R de data kent.
//   node scripts/world/parkeren_tabel.mjs [pad naar data/cache/grenzen/gemeenten.json]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { rdToWorld } from '../../game/js/rdnew.js';
import * as D from '../../game/js/parkeerdata.js';
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../../' + p, import.meta.url))).toString('utf8'));
D.initParkeerdata(lees('game/data/parkeren_groningen.json.gz'), lees('game/data/parkeren_osm.json.gz'));
const grens = process.argv[2] || 'C:/Users/abuis/GIT/GDE-Groningen/data/cache/grenzen/gemeenten.json';
const G = JSON.parse(fs.readFileSync(grens, 'utf8')).features.filter((f) => /Groningen/.test(f.properties.ligt_in_provincie_naam || '')).map((f) => {
  const ringen = (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]).map((p) => p[0].map(([x, y]) => rdToWorld(x, y)));
  return { naam: f.properties.naam, ringen };
});
const bin = (x, y, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > y) !== (ring[j][1] > y) && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
const welke = (x, y) => (G.find((g) => g.ringen.some((r) => bin(x, y, r))) || { naam: '(buiten)' }).naam;
const T = {};
const rij = (n) => T[n] || (T[n] = { plekken: 0, gemeentevakken: 0, osmplekken: 0, opritten: 0, terreinen: 0, betaald: 0, gratis: 0, onbekend: 0, garages: 0, pr: 0, invalide: 0, laad: 0 });
D.forEachPlek(-1e5, -1e5, 1e5, 1e5, (x, y, a, k, z, bron) => { const r = rij(welke(x, y)); r.plekken++; if (bron === 0) r.gemeentevakken++; else r.osmplekken++; const g = D.GROEPEN[D.decodeGroep(k)]; if (g === 'oprit') r.opritten++; if (g === 'invalide') r.invalide++; if (g === 'laad') r.laad++; });
for (const t of D.PARK.terreinen) { const r = rij(welke(t.x, t.y)); r.terreinen++; if (t.fee === 1) r.betaald++; else if (t.fee === 0) r.gratis++; else r.onbekend++; if (t.type === 2 || t.type === 3 || t.type === 5) r.garages++; if (t.parkRide) r.pr++; }
console.log('| gemeente | plekken | gemeentevakken | OSM-plekken | opritten | terreinen | betaald (fee=yes) | gratis (fee=no) | onbekend | garages | P+R | invalide | laadpalen |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [n, r] of Object.entries(T).sort((a, b) => b[1].plekken - a[1].plekken)) console.log(`| ${n} | ${r.plekken} | ${r.gemeentevakken} | ${r.osmplekken} | ${r.opritten} | ${r.terreinen} | ${r.betaald} | ${r.gratis} | ${r.onbekend} | ${r.garages} | ${r.pr} | ${r.invalide} | ${r.laad} |`);

// terreinen zonder fee-tag: wat de omgeving ervan maakt (parkeerbeleid.terreinTarief met de zone rond het terrein)
import { terreinTarief, TOEGANG_PRIVE } from '../../game/js/parkeerbeleid.js';
let onb = 0, betaald = 0, prive = 0, gratis = 0;
for (const t of D.PARK.terreinen) {
  if (t.fee !== 2 || welke(t.x, t.y) !== 'Groningen') continue;
  onb++;
  const k = terreinTarief(t, D.zoneNabij(t.x, t.y, 40));
  if (k) betaald++; else if (t.prive || TOEGANG_PRIVE.has(t.toegang)) prive++; else gratis++;
}
console.log('\nTerreinen in Groningen zonder fee-tag: ' + onb + '; afgeleid betaald (binnen een betaalzone of garage of P+R): ' + betaald + ', privé of beperkte toegang: ' + prive + ', gratis: ' + gratis);
