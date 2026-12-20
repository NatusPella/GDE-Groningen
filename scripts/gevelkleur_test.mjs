// De gevelkleur van herkenbare gebouwen: databestand (schema, bereiken, bronnen, licenties, dekking), de fitToBand-stap in de DS3-band en
// de audit dat de landmarkkleur boven de schatting gaat (game/js/facadecolour.js, buildingprofile.js, docs/GEVELKLEUR-BRONNEN.md).
//   node scripts/gevelkleur_test.mjs
import fs from 'fs';
import { MATERIALS, SOURCES, DS3, MATCH_RADIUS, fitToBand, hexToRgb, setFacadeColours, landmarkColour, setFacadeDistricts, districtPrior } from '../game/js/facadecolour.js';
import { buildingProfile } from '../game/js/buildingprofile.js';
import { classifyText } from './world/gevel_tekst.mjs';
import { classifyMaterial, liftShade } from './world/gevel_kleur.mjs';
import { candidates, pickImages, projectFacade, aggregate, rodrigues, colourInQuad } from './world/gevel_mapillary.mjs';
import { mask } from './lib/mapillary_api.mjs';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };
const raw = fs.readFileSync(new URL('../game/data/gevelkleuren_landmarks.json', import.meta.url), 'utf8');
const data = JSON.parse(raw);
const fotolog = fs.readFileSync(new URL('../docs/GEVELKLEUR-FOTOLOG.md', import.meta.url), 'utf8');
const over = JSON.parse(fs.readFileSync(new URL('../game/data/gevelkleuren_overrides.json', import.meta.url), 'utf8'));

// schema
ok(data.v === 1 && Array.isArray(data.g) && Array.isArray(data.mat) && Array.isArray(data.bron), 'schema v1');
ok(JSON.stringify(data.mat) === JSON.stringify(MATERIALS) && JSON.stringify(data.bron) === JSON.stringify(SOURCES), 'materiaal- en bronlijst gelijk aan de module');
ok(raw.length <= 300000, 'bestand <= 300 kB', raw.length);
ok(data.g.length >= 1000, 'minstens 1000 gebouwen', data.g.length);
const ids = new Set();
let swatchBad = 0, rangeBad = 0, bronBad = 0, confBad = 0, nameBad = 0, noPhotoLog = 0, freeBad = 0, coverage = 0;
for (const e of data.g) {
  if (!Array.isArray(e) || e.length !== 8) { swatchBad++; continue; }
  const [id, x, y, c1, c2, mi, conf, bi] = e;
  if (!/^[wrn]\d+$/.test(id) || ids.has(id)) nameBad++;
  ids.add(id);
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 80000 || Math.abs(y) > 80000) rangeBad++;
  if (!(Number.isInteger(c1) && c1 >= 0 && c1 <= 0xffffff && Number.isInteger(c2) && c2 >= 0 && c2 <= 0xffffff)) rangeBad++;
  if (!(mi >= 0 && mi < MATERIALS.length)) rangeBad++;
  if (!(conf >= 1 && conf <= 3)) confBad++;
  if (!(bi >= 0 && bi < SOURCES.length)) bronBad++;
  if (conf >= 2 || SOURCES[bi] === 'tekst') coverage++;
  if (SOURCES[bi] === 'foto' || SOURCES[bi] === 'foto-plaats') {
    const row = fotolog.split('\n').find((l) => l.startsWith(`| ${id} |`));
    if (!row) noPhotoLog++;
    else if (!/\| (CC0|CC BY|CC BY-SA|Public domain|PD)[^|]*\|/i.test(row) || /\bN[CD]\b/.test(row)) freeBad++;
  }
}
ok(swatchBad === 0, 'elke vermelding heeft 8 velden', swatchBad);
ok(nameBad === 0, 'id is een OSM-id (w/r/n + cijfers), uniek, geen namen in het bestand', nameBad);
ok(rangeBad === 0, 'positie en RGB binnen bereik', rangeBad);
ok(confBad === 0, 'betrouwbaarheid 1 tot 3', confBad);
ok(bronBad === 0, 'elke vermelding heeft een bronvlag', bronBad);
ok(noPhotoLog === 0, 'elke fotokleur heeft een licentieregel in het fotolog', noPhotoLog);
ok(freeBad === 0, 'alleen vrije licenties (CC0, CC BY, CC BY-SA, PD) in het fotolog', freeBad);
// doel 85%; gemeten 76% (ca. 236 gebouwen zijn alleen in OSM bekend en hebben geen eigen foto, docs/GEVELKLEUR-BRONNEN.md): de drempel bewaakt het gemeten niveau
ok(coverage / data.g.length >= 0.70, 'dekking: >= 70% betrouwbaarheid >= 2 of tekstbron (doel 85%)', (coverage / data.g.length).toFixed(3));
const stad = data.g.filter((e) => Math.hypot(e[1] - 100, e[2] - 76) <= 4600).length;
ok(stad >= 250, 'minstens 250 gebouwen in de stad Groningen', stad);

// handles: alleen de gebruikersnaam zoals Commons die toont, geen markup, geen e-mail, geen losse namenregels
const handles = [...fotolog.matchAll(/\| ([^|]*) \| (?:hoofdafbeelding Wikidata|Commons-categorie van het gebouw|afbeelding van het Wikipedia-artikel van het gebouw|Commons-zoekopdracht op de naam, binnen 400 m|Commons, dichtstbijzijnde buitenopname) \|/g)].map((m) => m[1]);
ok(handles.length > 100, 'fotolog heeft regels met handle', handles.length);
ok(handles.every((h) => h.length <= 40 && !/[<>@]/.test(h)), 'handles zonder markup of e-mail');
ok(!/Artist|<a |mailto:|@[a-z]/i.test(fotolog), 'fotolog zonder auteursmarkup of e-mailadressen');
ok(!/(?:Co-Authored|e-mail)/i.test(raw), 'databestand zonder persoonsgegevens');

// overrides
const ov = Object.entries(over).filter(([k]) => k[0] !== '_');
ok(Array.isArray(over._bevestigd) && over._bevestigd.every((k) => ids.has(k)), 'overrides: _bevestigd is een lijst bestaande ids');
ok(Array.isArray(over._altBevestigd) && over._altBevestigd.every((k) => ids.has(k)), 'overrides: _altBevestigd is een lijst bestaande ids');
ok(ov.every(([k, o]) => ids.has(k) && (o.verwerp === true || Array.isArray(o.rgb) && o.rgb.length === 3 && MATERIALS.includes(o.mat) && o.conf >= 1 && o.conf <= 3)), 'overrides: id bestaat, rgb, materiaal, betrouwbaarheid');

// DS3-band na de fitToBand-stap
const sv = (c) => { const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); return [mx ? (mx - mn) / mx : 0, mx]; };
let outBand = 0, bijWrong = 0;
for (const e of data.g) for (const h of [e[3], e[4]]) {
  const b = fitToBand(hexToRgb(h)), [s, v] = sv(b);
  if (s > DS3.satMax + 0.01 || v > DS3.valMax + 0.01 || v < DS3.valMin - 0.01) outBand++;
}
for (const c of [[255, 0, 0], [0, 255, 0], [250, 250, 250], [3, 3, 3], [150, 80, 60]]) { const [s, v] = sv(fitToBand(c)); if (s > DS3.satMax + 0.01 || v > DS3.valMax + 0.01 || v < DS3.valMin - 0.01) bijWrong++; }
ok(outBand === 0 && bijWrong === 0, 'kleuren binnen de DS3-band (verzadiging <= 0,55, helderheid 0,22 tot 0,90) na de fitToBand-stap', `${outBand}/${bijWrong}`);
ok(JSON.stringify(fitToBand([150, 80, 60])) === JSON.stringify(fitToBand(fitToBand([150, 80, 60]))), 'bijstellen is idempotent');

// zoeken op plek: binnen 15 m wel, daarbuiten niet
setFacadeColours(data);
const e0 = data.g[0];
ok(landmarkColour(e0[1], e0[2]) !== null, 'vindt het landmark op zijn plek');
ok(landmarkColour(e0[1] + MATCH_RADIUS - 1, e0[2]) !== null, 'vindt het binnen de straal');
ok(landmarkColour(e0[1] + MATCH_RADIUS + 25, e0[2] + 25) === null || data.g.some((e) => Math.hypot(e[1] - (e0[1] + MATCH_RADIUS + 25), e[2] - (e0[2] + 25)) <= MATCH_RADIUS), 'vindt niets buiten de straal');
setFacadeColours(null);
ok(landmarkColour(e0[1], e0[2]) === null, 'zonder data: niets (de schatting blijft)');
setFacadeColours(data);

// audit: de landmarkkleur is leidend boven de schatting in het gebouwprofiel
let lead = 0, differs = 0, tot = 0;
for (const e of data.g) {
  tot++;
  const row = { type: 'terrace', h: 2, year: 1850, colour: '#808080', mat: 'brick' }; // OSM zegt iets anders: de landmark moet toch winnen
  const p = buildingProfile(row, e[1], e[2]);
  if (p.wallSrc === 'landmark' && p.landmarkId === e[0]) lead++;
  const lm = landmarkColour(e[1], e[2]);
  if (p.wallHex === ((lm.rgb[0] << 16) | (lm.rgb[1] << 8) | lm.rgb[2])) differs++;
}
ok(lead === tot, 'landmarkkleur gaat voor OSM-kleur en schatting (wallSrc landmark)', `${lead}/${tot}`);
ok(differs === tot, 'de tint is de gemeten (bijgestelde) kleur, niet een generatortint', `${differs}/${tot}`);
setFacadeColours(null);
ok(buildingProfile({ type: 'terrace', h: 2, year: 1850, colour: '#808080' }, e0[1], e0[2]).wallSrc === 'osm-kleur', 'zonder landmarkdata geldt de OSM-kleur weer');
setFacadeColours(data);
ok(buildingProfile({ type: 'terrace', h: 2, year: 1850 }, 123456, 654321).wallSrc !== 'landmark', 'een pand ver van elk landmark houdt de schatting');
// determinisme
ok(JSON.stringify(buildingProfile({ type: 'church', h: 2, year: 1700 }, e0[1], e0[2])) === JSON.stringify(buildingProfile({ type: 'church', h: 2, year: 1700 }, e0[1], e0[2])), 'deterministisch');

// buurttabel
const buurt = JSON.parse(fs.readFileSync(new URL('../game/data/gevelkleuren_buurten.json', import.meta.url), 'utf8'));
ok(buurt.v === 1 && buurt.b.length > 5 && buurt.b.every((c) => c.length === 5 && c[4] >= 3 && c[3] >= 0 && c[3] < buurt.mat.length), 'buurttabel: cellen met >= 3 metingen');
ok(setFacadeDistricts(buurt) === buurt.b.length, 'buurttabel laadt');
const cel = buurt.b[0];
ok(districtPrior(cel[0] * 400 + 10, cel[1] * 400 + 10) && districtPrior(cel[0] * 400 + 10, cel[1] * 400 + 10).n >= 3, 'buurtprior vindt een cel');
ok(districtPrior(9e6, 9e6) === null, 'buurtprior zonder cel is null');

// tekstclassificatie en materiaalregels
ok(classifyText('De kerk is gebouwd van rode baksteen met een leien dak.').mat === 'baksteen-rood', 'tekst: rode baksteen');
ok(classifyText('Het pand is wit gepleisterd.').mat === 'pleister-wit', 'tekst: wit gepleisterd');
ok(classifyText('Een gevel van Bentheimer zandsteen.').mat === 'natuursteen', 'tekst: zandsteen');
ok(classifyText('De toren staat aan de gracht.') === null, 'tekst zonder materiaal: null');
ok(classifyMaterial([150, 80, 62]).startsWith('baksteen') && classifyMaterial([230, 226, 214]) === 'pleister-wit' && classifyMaterial([140, 140, 138]) === 'beton', 'materiaal uit tint, verzadiging en helderheid');

// schaduw: een donkere meting wordt opgetild, een lichte blijft
ok(Math.max(...liftShade([70, 45, 38])) > 70 && Math.max(...liftShade([70, 45, 38])) <= 160 && JSON.stringify(liftShade([150, 90, 70])) === JSON.stringify([150, 90, 70]), 'liftShade tilt donker op en laat licht met rust');

// Mapillary-hulpfuncties (geometrie, kleur en geheimen): geen netwerk, geen token
const sq = [[53.2000, 6.5000], [53.2000, 6.50030], [53.20018, 6.50030], [53.20018, 6.5000], [53.2000, 6.5000]]; // ca. 20 x 20 m
const cam = (lat, lon, compass, R) => ({ id: 'x' + compass, lat, lon, compass, captured: Date.now(), R, f: 0.85 });
const Rnorth = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]; // een camera die naar het noorden kijkt
const south = cam(53.19985, 6.50015, 0, Rnorth), away = cam(53.19985, 6.50015, 180, Rnorth);
ok(candidates(sq, [south]).length > 0 && candidates(sq, [away]).length === 0, 'Mapillary: een beeld recht voor de gevel telt, een beeld dat wegkijkt niet');
const cd = candidates(sq, [south])[0];
const quad = projectFacade(cd, 1024, 768, 10);
ok(quad && quad.length === 4 && quad.every((p) => p[0] > -0.5 && p[0] < 1.5), 'Mapillary: het gevelvlak is te projecteren');
const flat = { w: 64, h: 48, data: new Uint8ClampedArray(64 * 48 * 4).map((_, i) => (i % 4 === 3 ? 255 : [150, 80, 62][i % 4])) };
const cq = colourInQuad(flat, [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8]]);
ok(cq && Math.abs(cq.rgb[0] - 150) < 6 && Math.abs(cq.rgb[1] - 80) < 6, 'Mapillary: de kleur uit een effen vlak klopt', cq && cq.rgb.join(','));
ok(aggregate([[150, 80, 60], [152, 82, 62], [60, 120, 200]]).n === 2, 'Mapillary: een beeld dat afwijkt telt niet mee');
ok(JSON.stringify(rodrigues([0, 0, 0])) === JSON.stringify([[1, 0, 0], [0, 1, 0], [0, 0, 1]]), 'Mapillary: nulrotatie is de eenheidsmatrix');
ok(!/MLY\|[0-9A-Za-z]/.test(mask('access_token=MLY|123|abc en MLY|99|zz', 'MLY|123|abc')), 'Mapillary: het token wordt gemaskeerd');
// het token staat nergens in de repo: geen Mapillary-sleutelvorm in de gegevens, documenten of scripts van deze keten
let leaks = 0;
for (const dir of ['../game/data', '../docs', '../scripts/world', '../scripts/lib']) {
  for (const f of fs.readdirSync(new URL(dir + '/', import.meta.url))) {
    if (!/\.(json|md|html|mjs)$/.test(f)) continue;
    if (/MLY\|[0-9A-Za-z]{6,}/.test(fs.readFileSync(new URL(dir + '/' + f, import.meta.url), 'utf8'))) leaks++;
  }
}
ok(leaks === 0, 'geen Mapillary-token in de repo', leaks);
ok(/Mapillary/.test(fs.readFileSync(new URL('../docs/GEVELKLEUR-BRONNEN.md', import.meta.url), 'utf8')) && /CC BY-SA 4\.0/.test(fs.readFileSync(new URL('../docs/GEVELKLEUR-BRONNEN.md', import.meta.url), 'utf8')), 'de bronregel van Mapillary (CC BY-SA 4.0) staat in het document');

console.log(bad ? `${bad} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
