// Bouwt godot/data-src/city/stadsmeubilair_groningen.json.gz uit de WFS-lagen van de gemeente Groningen (maps.groningen.nl, CC BY 4.0).
//   ophalen: node scripts/world/fetch_stadsmeubilair.mjs <cachemap>     (<= 1 verzoek/s, generieke User-Agent)
//   bouwen:  node scripts/world/build_stadsmeubilair.mjs <cachemap> [uitvoer]
// Alleen locatie en soort. Posities RD -> spelkader (rdnew.js), per tegel als decimeters vanaf de tegelhoek.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { rdToWorld } from '../../game/js/rdnew.js';
import { tileIndexOf, tileOrigin, tileKey } from '../../game/js/gdt.js';
import { soortVoor, hoogteDm, speelCode, FRACTIE, DATA_FILE, BEKENDE_SOORTEN } from './gemeente_meubilair.mjs';

const dir = process.argv[2];
const out = process.argv[3] || DATA_FILE;
if (!dir) { console.error('gebruik: build_stadsmeubilair.mjs <cachemap> [uitvoer]'); process.exit(1); }
const feats = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).features;
const tegels = {};
const T = (x, y) => { const [i, j] = tileIndexOf(x, y); const k = tileKey(i, j); const o = tileOrigin(i, j); return [tegels[k] || (tegels[k] = {}), o]; };
const put = (laag, x, y, ...rest) => { const [t, o] = T(x, y); (t[laag] || (t[laag] = [])).push(Math.round((x - o[0]) * 10), Math.round((y - o[1]) * 10), ...rest); };
const xy = (g) => rdToWorld(g.coordinates[0], g.coordinates[1]);
const tel = {};
const n = (k) => { tel[k] = (tel[k] || 0) + 1; };

const soorten = BEKENDE_SOORTEN.slice();
for (const f of feats('Bomen_gemeente_Groningen.json')) {
  if (!f.geometry || f.geometry.type !== 'Point') continue;
  const p = f.properties;
  if (p.EIGENAAR && p.EIGENAAR !== 'Gemeente') { n('bomen-niet-gemeente'); continue; }
  const [x, y] = xy(f.geometry);
  const s = soorten.indexOf(soortVoor(p.LATIJNSE_NAAM, p.BOOMSOORT));
  const jaar = Number.isFinite(p.KIEMJAAR) && p.KIEMJAAR > 1700 && p.KIEMJAAR <= 2030 ? p.KIEMJAAR - 1900 : 0;
  put('b', x, y, s, hoogteDm(p.BOOMHOOGTE), jaar); n('bomen');
}
for (const f of feats('Lichtmasten_gemeente_Groningen.json')) {
  const t = f.properties.LICHTPUNT_SOORT;
  if (t !== 'Lichtmast' && t !== 'Brugverlichting') continue;
  const [x, y] = xy(f.geometry); put('l', x, y, t === 'Brugverlichting' ? 1 : 0); n('lichtmasten');
}
for (const f of feats('Bushaltes_gemeente_Groningen.json')) { if (f.properties.LICHTPUNT_SOORT !== 'Abri') continue; const [x, y] = xy(f.geometry); put('a', x, y); n('abri'); }
for (const [lagen, naam] of [['Containers_Huisvuil', 'RESTAFVAL'], ['Containers_Glas', 'GLAS'], ['Containers_Papier', 'PAPIER'], ['Containers_Textiel', 'TEXTIEL']]) {
  for (const f of feats(lagen + '.json')) { const [x, y] = xy(f.geometry); put('c', x, y, FRACTIE[naam]); n('containers'); }
}
for (const f of feats('Speelplekken_gemeente_Groningen.json')) {
  const c = speelCode(f.properties.ASSETTYPE); if (c === null) { n('speel-overgeslagen'); continue; }
  const [x, y] = xy(f.geometry); put('s', x, y, c); n('speel-' + c);
}
for (const f of feats('Laadpalen_gemeente_Groningen.json')) { if (f.properties.STATUS_LAADPAAL && !/bestaand/i.test(f.properties.STATUS_LAADPAAL)) continue; const [x, y] = xy(f.geometry); put('p', x, y); n('laadpalen'); }
for (const f of feats('Fonteinen_gemeente_Groningen.json')) { const [x, y] = xy(f.geometry); put('f', x, y); n('fonteinen'); }
for (const f of feats('Bruggen_gemeente_Groningen.json')) { const [x, y] = xy(f.geometry); put('g', x, y, /beweegbaar/i.test(f.properties.SOORT_KUNSTWERK) ? 1 : 0); n('bruggen'); }
for (const f of feats('Verkeerslichten_gemeente_Groningen.json')) {
  const t = f.properties.LICHTPUNT_SOORT; const c = t === 'Verkeerslicht' ? 0 : t === 'VRI Voetgangerslicht' ? 1 : null; if (c === null) continue;
  const [x, y] = xy(f.geometry); put('v', x, y, c); n('verkeerslichten');
}
const data = {
  bron: 'Gemeente Groningen open data (data.groningen.nl; WFS maps.groningen.nl/geoserver/geo-data), CC BY 4.0',
  opgehaald: new Date().toISOString().slice(0, 10), kader: 'rd-new-wereld (EPSG:28992), tegels als gdt.js tileKey, decimeters vanaf de tegelhoek',
  lagen: 'b boom [dx,dy,soort,hoogte dm,jaar-1900], l lichtmast [dx,dy,0 mast|1 brug], a abri [dx,dy], c container [dx,dy,0 rest|1 glas|2 papier|3 textiel], s speelplek [dx,dy,0 bank|1 toestel|2 balspel|3 fitness|4 tafeltennis], p laadpaal, f fontein, g brug [dx,dy,beweegbaar], v verkeerslicht [dx,dy,0 auto|1 voetganger]',
  soorten, aantallen: tel, tegels,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zlib.gzipSync(Buffer.from(JSON.stringify(data)), { level: 9 }));
console.log(JSON.stringify(tel), (fs.statSync(out).size / 1024).toFixed(0) + ' kB gz,', Object.keys(tegels).length, 'tegels');
