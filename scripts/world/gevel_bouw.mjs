// Voegt de bronnen samen tot game/data/gevelkleuren_landmarks.json (+ buurttabel en fotolog), zie docs/GEVELKLEUR-BRONNEN.md.
// Volgorde per gebouw: de kandidaat met de hoogste betrouwbaarheid wint, bij gelijke stand de eerste in deze rij: override (nagekeken), foto, kandidaatfoto, Mapillary (bevestigd), tekst (Wikipedia, register), OSM-tag, daarna de prior.
// De uitvoer heeft geen namen (geen merken in de repo), alleen OSM-id, plek en kleur.
//   node scripts/world/gevel_bouw.mjs --cache=<map>
import fs from 'fs';
import path from 'path';
import { wgsToRd, rdToWorld } from '../../game/js/rdnew.js';
import { MATERIALS, SOURCES } from '../../game/js/facadecolour.js';
const rgbToHex = (c) => (c[0] << 16) | (c[1] << 8) | c[2];
import { parseColour, nearestWall } from '../../game/js/buildingprofile.js';
import { classifyMaterial, liftShade } from './gevel_kleur.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const CACHE = arg('cache', 'data/cache/gevelkleur');
const rd = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const top = rd(path.join(CACHE, 'top1000.json'), []);
const foto = rd(path.join(CACHE, 'kleur_foto.json'), {});
const log = rd(path.join(CACHE, 'bronlog.json'), {});
const tekst = rd(path.join(CACHE, 'tekst.json'), {});
for (const f of fs.readdirSync(CACHE)) if (/^tekst_wiki_\d+\.json$/.test(f)) Object.assign(tekst, rd(path.join(CACHE, f), {})); // gevel_fotos.mjs --wiki
const over = rd('game/data/gevelkleuren_overrides.json', {});
const alt = rd(path.join(CACHE, 'kleur_alt.json'), {});
const mly = rd(path.join(CACHE, 'kleur_mapillary.json'), {}); // gevel_mapillary.mjs (CC BY-SA 4.0; alleen de kleur gaat de repo in)
const bevestigd = new Set(over._bevestigd || []);
const altBevestigd = new Set(over._altBevestigd || []); // kandidaatfoto's die bij het nakijken goed bleken; de rest wordt niet gebruikt
const mlyBevestigd = new Set(over._mapillaryBevestigd || []);
delete over._uitleg; delete over._bevestigd; delete over._altBevestigd; delete over._mapillaryBevestigd;

const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
// de mediane tint per materiaal uit de foto's met betrouwbaarheid >= 2 (ijking voor tekst en OSM-materiaal)
const byMat = {};
for (const [id, r] of Object.entries(foto)) if (r.rgb && r.conf >= 2) (byMat[r.mat] || (byMat[r.mat] = [])).push(r.rgb);
const FALLBACK = { 'baksteen-rood': [150, 80, 62], 'baksteen-oranje': [172, 100, 66], 'baksteen-bruin': [120, 80, 62], 'baksteen-donker': [105, 62, 50], 'baksteen-geel': [176, 148, 104],
  'pleister-wit': [226, 220, 208], 'pleister-creme': [214, 202, 176], natuursteen: [178, 160, 130], beton: [140, 138, 130], hout: [110, 90, 72], metaal: [120, 124, 128], glas: [95, 104, 112] };
const matRgb = (m) => (byMat[m] && byMat[m].length >= 5 ? [0, 1, 2].map((c) => med(byMat[m].map((x) => x[c]))) : FALLBACK[m] || FALLBACK['baksteen-rood']);
const RESERVE = { church: 'baksteen-rood', cathedral: 'baksteen-rood', chapel: 'baksteen-rood', molen: 'baksteen-donker', windmill: 'baksteen-donker', train_station: 'baksteen-rood',
  industrial: 'baksteen-rood', warehouse: 'baksteen-rood', retail: 'baksteen-rood', house: 'baksteen-rood', apartments: 'baksteen-bruin', university: 'baksteen-rood', office: 'beton', stadium: 'beton' };

const entries = [], stats = { foto: 0, 'foto-plaats': 0, tekst: 0, osm: 0, prior: 0, mapillary: 0, override: 0 }, conf = { 0: 0, 1: 0, 2: 0, 3: 0 };
const pre = [];
for (const c of top) {
  const [rx, ry] = wgsToRd(c.blat ?? c.lat, c.blon ?? c.lon);
  const [x, y] = rdToWorld(rx, ry);
  const base = { c, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  const f = foto[c.id], t = tekst[c.id], o = over[c.id], al = alt[c.id];
  const via = log[c.id] && log[c.id].via === 'commons-geo' ? 'foto-plaats' : 'foto';
  const verwerp = !!(o && o.verwerp); // de foto is bij het nakijken afgekeurd (binnenopname, ander gebouw): dan beslist een andere bron
  // kandidaten in voorkeursvolgorde; de hoogste betrouwbaarheid wint, bij gelijke stand de eerste
  const list = [];
  if (o && !o.verwerp) list.push({ rgb: o.rgb, rgb2: o.rgb2 || o.rgb, mat: o.mat, conf: o.conf || 3, bron: o.bron || via, ov: true, lg: log[c.id] || (al && al.lg) });
  if (!verwerp && f && f.rgb && f.conf > 0) { // betrouwbaarheid 0: zwart-wit, niet te gebruiken
    // een foto van de plaats (niet de hoofdafbeelding) met betrouwbaarheid 1 is meestal een ander onderwerp: alleen na bevestiging bruikbaar
    const cf = bevestigd.has(c.id) ? Math.max(2, f.conf) : f.conf;
    if (cf >= 2 || via === 'foto') list.push({ rgb: f.rgb, rgb2: f.rgb2, mat: f.mat, conf: cf, bron: via, lg: log[c.id] });
  }
  if (al && al.rgb && al.conf >= 2 && altBevestigd.has(c.id)) list.push({ rgb: al.rgb, rgb2: al.rgb2, mat: al.mat, conf: al.conf, bron: al.lg && (al.lg.via === 'commons-categorie' || al.lg.via === 'wikipedia' || al.lg.via === 'commons-naam') ? 'foto' : 'foto-plaats', lg: al.lg });
  const ml = mly[c.id]; // straatbeeld: alleen na bevestiging bij het nakijken; betrouwbaarheid 3 bij drie overeenstemmende beelden
  if (ml && ml.rgb && mlyBevestigd.has(c.id)) list.push({ rgb: ml.rgb, rgb2: ml.rgb2 || ml.rgb, mat: classifyMaterial(ml.rgb), conf: ml.n >= 3 && ml.spread <= 15 ? 3 : 2, bron: 'mapillary' });
  if (t && t.mat) list.push({ rgb: matRgb(t.mat), rgb2: matRgb(t.mat), mat: t.mat, conf: t.sure >= 2 ? 2 : 1, rank: t.sure >= 2 ? 2 : 1.5, bron: 'tekst' }); // een genoemd materiaal weegt zwaarder dan een onzekere fotokleur
  if (c.bc && parseColour(c.bc)) { const rgb = parseColour(c.bc); list.push({ rgb, rgb2: rgb, mat: nearestWall(rgb).k === 'glas' ? 'glas' : classifyMaterial(rgb), conf: 2, bron: 'osm' }); }
  const OSMMAT = { brick: 'baksteen-rood', plaster: 'pleister-wit', concrete: 'beton', wood: 'hout', stone: 'natuursteen', sandstone: 'natuursteen', glass: 'glas', metal: 'metaal' };
  if (c.bm && OSMMAT[c.bm]) list.push({ rgb: matRgb(OSMMAT[c.bm]), rgb2: matRgb(OSMMAT[c.bm]), mat: OSMMAT[c.bm], conf: 1, bron: 'osm' });
  // een gemeten kleur uit een foto in de schaduw wordt opgetild (liftShade); handmatige kleuren en tekst/OSM/prior blijven zoals ze zijn
  for (const k of list) if (!k.ov && (k.bron === 'foto' || k.bron === 'foto-plaats' || k.bron === 'mapillary') && k.rgb) { k.rgb = liftShade(k.rgb); }
  let pick = null;
  for (const k of list) if (!pick || (k.rank || k.conf) > (pick.rank || pick.conf)) pick = k;
  pre.push({ ...base, pick });
}
// buurt-prior: de mediaan van gemeten gevels (conf >= 2, foto) binnen 500 m; anders het soort
const meas = pre.filter((p) => p.pick && p.pick.conf >= 2 && (p.pick.bron === 'foto' || p.pick.bron === 'foto-plaats'));
for (const p of pre) {
  if (p.pick) continue;
  const near = meas.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 500);
  if (near.length >= 3) {
    const rgb = [0, 1, 2].map((k) => med(near.map((q) => q.pick.rgb[k])));
    p.pick = { rgb, rgb2: rgb, mat: classifyMaterial(rgb), conf: 1, bron: 'prior' };
  } else { const m = RESERVE[p.c.kind] || 'baksteen-rood'; p.pick = { rgb: matRgb(m), rgb2: matRgb(m), mat: m, conf: 1, bron: 'prior' }; }
}
for (const p of pre) {
  const k = p.pick;
  if (k.ov) stats.override++;
  stats[k.bron]++; conf[k.conf]++;
  entries.push([p.c.id, Math.round(p.x), Math.round(p.y), rgbToHex(k.rgb.map(Math.round)), rgbToHex(k.rgb2.map(Math.round)), Math.max(0, MATERIALS.indexOf(k.mat)), k.conf, SOURCES.indexOf(k.bron)]);
}
const out = { v: 1, mat: MATERIALS, bron: SOURCES, g: entries };
fs.writeFileSync('game/data/gevelkleuren_landmarks.json', JSON.stringify(out));
// buurttabel: cellen van 400 m met >= 3 gemeten gevels (de optionele regionale prior)
const cells = new Map();
for (const p of meas) { const k = Math.floor(p.x / 400) + ',' + Math.floor(p.y / 400); (cells.get(k) || cells.set(k, []).get(k)).push(p); }
const buurt = [];
for (const [k, ps] of cells) {
  if (ps.length < 3) continue;
  const [i, j] = k.split(',').map(Number);
  const rgb = [0, 1, 2].map((c) => med(ps.map((q) => q.pick.rgb[c])));
  const mats = {}; for (const q of ps) mats[q.pick.mat] = (mats[q.pick.mat] || 0) + 1;
  const m = Object.entries(mats).sort((a, b) => b[1] - a[1])[0][0];
  buurt.push([i, j, rgbToHex(rgb), Math.max(0, MATERIALS.indexOf(m)), ps.length]);
}
buurt.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
fs.writeFileSync('game/data/gevelkleuren_buurten.json', JSON.stringify({ v: 1, cel: 400, mat: MATERIALS, b: buurt }));
// fotolog (alleen de bronnen die echt in het bestand gebruikt zijn)
const rows = ['# Fotolog gevelkleur (gegenereerd door `scripts/world/gevel_bouw.mjs`)', '',
  'Per gebouw met een fotokleur: de Commons-pagina, de licentie en de handle (gebruikersnaam zoals Commons die toont). De foto zelf staat niet in de repo; de miniatuur (500 px) is alleen tijdens de ontwikkeling opgehaald en weggegooid na de meting. Zie [GEVELKLEUR-BRONNEN.md](GEVELKLEUR-BRONNEN.md).', '',
  '| OSM-id | Commons-pagina | Licentie | Handle | Hoe gevonden |', '|---|---|---|---|---|'];
for (const p of pre) {
  const l = p.pick.lg;
  if (!l || !(p.pick.bron === 'foto' || p.pick.bron === 'foto-plaats')) continue;
  rows.push(`| ${p.c.id} | [${l.title.replace(/\|/g, '/')}](${l.page}) | ${l.licence} | ${l.handle ? l.handle.replace(/\|/g, '/') : '-'} | ${l.via === 'wikidata-p18' ? 'hoofdafbeelding Wikidata' : l.via === 'commons-categorie' ? 'Commons-categorie van het gebouw' : l.via === 'wikipedia' ? 'afbeelding van het Wikipedia-artikel van het gebouw' : l.via === 'commons-naam' ? 'Commons-zoekopdracht op de naam, binnen 400 m' : 'Commons, dichtstbijzijnde buitenopname'} |`);
}
fs.writeFileSync('docs/GEVELKLEUR-FOTOLOG.md', rows.join('\n') + '\n');
console.log('bronnen', JSON.stringify(stats), 'betrouwbaarheid', JSON.stringify(conf), 'buurtcellen', buurt.length, 'bytes', JSON.stringify(out).length);

// galerij: per gebouw een kleurvlak naast de bronbeschrijving; alleen links (Commons, Wikidata, OSM), geen foto's in git
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const hx = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
const BRON_TXT = { foto: 'foto (hoofdafbeelding)', 'foto-plaats': 'foto (dichtstbijzijnde opname)', tekst: 'tekst (Wikipedia)', osm: 'OSM-tag', prior: 'schatting (buurt of soort)', mapillary: 'straatbeeld (Mapillary, CC BY-SA 4.0)' };
const rowsH = pre.map((p, i) => {
  const k = p.pick, l = p.pick.lg;
  const links = [];
  if (l && (k.bron === 'foto' || k.bron === 'foto-plaats')) links.push(`<a href="${esc(l.page)}">Commons</a> (${esc(l.licence)}${l.handle ? ', ' + esc(l.handle) : ''})`);
  if (p.c.q) links.push(`<a href="https://www.wikidata.org/wiki/${p.c.q}">Wikidata</a>`);
  const t = p.c.id[0] === 'w' ? 'way' : p.c.id[0] === 'r' ? 'relation' : 'node';
  links.push(`<a href="https://www.openstreetmap.org/${t}/${p.c.id.slice(1)}">OSM</a>`);
  return `<tr data-c="${k.conf}"><td>${i + 1}</td><td><span class="v" style="background:${hx(k.rgb)}"></span><span class="v" style="background:${hx(k.rgb2)}"></span></td><td>${esc(k.mat)}</td><td>${esc(p.c.kind)}${p.c.city ? ' (stad)' : ''}</td><td>${k.conf}</td><td>${BRON_TXT[k.bron]}</td><td>${links.join(' · ')}</td></tr>`;
}).join('\n');
fs.writeFileSync('docs/gevelkleur-galerij.html', `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Gevelkleur van herkenbare gebouwen</title>
<style>body{font:14px system-ui,sans-serif;margin:1.5rem;color:#222}table{border-collapse:collapse}td,th{padding:3px 8px;border-bottom:1px solid #ddd;text-align:left}.v{display:inline-block;width:56px;height:24px;border:1px solid #0003}tr[data-c="1"]{background:#fff6e5}</style></head>
<body><h1>Gevelkleur van herkenbare gebouwen</h1>
<p>Gegenereerd door <code>scripts/world/gevel_bouw.mjs</code> uit <code>game/data/gevelkleuren_landmarks.json</code>. Links het hoofdkleurvlak, rechts de bijkleur. Betrouwbaarheid 1 (onzeker, gearceerd) tot 3 (duidelijk). Foto's staan niet in de repo: alleen links naar de Commons-pagina met licentie en handle. Zie <a href="GEVELKLEUR-BRONNEN.md">GEVELKLEUR-BRONNEN.md</a>.</p>
<table><tr><th>#</th><th>Kleur</th><th>Materiaal</th><th>Soort</th><th>Betr.</th><th>Bron</th><th>Links</th></tr>
${rowsH}
</table></body></html>
`);
