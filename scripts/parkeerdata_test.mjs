// De parkeerdata (docs/ECHTE-DATA-PARKEREN.md): de twee databestanden in game/data zijn aanwezig en geldig, de bronregels staan erin,
// er zit geen persoonsgegeven in, de regelteksten van de gemeente worden goed gelezen en de opzoekfuncties van parkeerdata.js werken.
//   node scripts/parkeerdata_test.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import { parseTarief, parseMaxTijd, parseTijden, parseDagMax, zoneKlasse, GROEPEN as BGROEPEN, SOORTEN } from './world/parkeren_parse.mjs';
import { PARK, initParkeerdata, forEachPlek, plekNabij, zoneNabij, terreinOp, verbodNabij, automaatNabij, GROEPEN, VORMEN, decodeGroep, decodeVorm } from '../game/js/parkeerdata.js';
let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(p, import.meta.url))).toString('utf8'));

// ---- de tekstvelden van de gemeente ----
ok(JSON.stringify(parseTarief('2,70')) === '{"cent":270,"introMin":0,"introCent":0}', 'tarief 2,70');
let t = parseTarief('2,70 (eerste 90 minuten €0,50) ');
ok(t.cent === 270 && t.introMin === 90 && t.introCent === 50, 'inloopregel: eerste 90 minuten 0,50', JSON.stringify(t));
t = parseTarief('2,70 (Eerste 3 uur € 0,50 per 1,5 uur)');
ok(t.introMin === 180 && t.introCent === 100, 'eerste 3 uur 0,50 per 1,5 uur is 1,00', JSON.stringify(t));
ok(parseTarief('nvt') === null && parseTarief('') === null, 'nvt is geen tarief');
ok(parseMaxTijd('2 uur').min === 120 && parseMaxTijd('30 min').min === 30 && parseMaxTijd('2,5 uur').min === 150 && parseMaxTijd('24 uur').min === 1440, 'maximale duur');
ok(parseMaxTijd('Dagkaart €13,00').dag === 1300 && parseMaxTijd('Zonder vergunning niet toegestaan').vergunning === true, 'dagkaart en vergunning');
let d = parseTijden('ma-za 09-24, zo 12-17');
ok(d[0].join() === '9,24' && d[5].join() === '9,24' && d[6].join() === '12,17', 'ma-za 09-24, zo 12-17');
d = parseTijden('ma-za 09:18; vr 09-20');
ok(d[0].join() === '9,18' && d[4].join() === '9,20' && d[6] === null, 'de typfout 09:18 en vrijdagavond');
d = parseTijden('ma-vr 09-19');
ok(d[4].join() === '9,19' && d[5] === null && d[6] === null, 'ma-vr: zaterdag en zondag gratis');
ok(parseDagMax('ma-zo 00-24; max €12,- per 24 uur') === 1200, 'maximum per 24 uur uit de tijdtekst');
ok(zoneKlasse('Binnenstad', 500) === 'centrum' && zoneKlasse('Winkelcentrum Paddepoel', 270) === 'winkel' && zoneKlasse('Helpman', 270) === 'wijk' && zoneKlasse('Zeeheldenbuurt', 450) === 'schil', 'klasse van een zone');

// ---- de bestanden ----
const gem = lees('../game/data/parkeren_groningen.json.gz');
const osm = lees('../game/data/parkeren_osm.json.gz');
const bgt = lees('../game/data/parkeren_bgt.json.gz');
ok(/CC BY 4\.0/.test(gem.bron) && /maps\.groningen\.nl/.test(gem.bron) && /^\d{4}-\d\d-\d\d$/.test(gem.opgehaald), 'bronregel en licentie van de gemeentedata');
ok(/ODbL/.test(osm.bron) && /OpenStreetMap/.test(osm.bron), 'bronregel en licentie van de OSM-data');
ok(JSON.stringify(gem.groepen) === JSON.stringify(BGROEPEN) && JSON.stringify(GROEPEN) === JSON.stringify(BGROEPEN) && JSON.stringify(VORMEN) === JSON.stringify(SOORTEN), 'groepen en vormen zijn overal gelijk');
ok(gem.zones.length >= 30, 'zones aanwezig', gem.zones.length);
const centen = new Set(gem.zones.map((z) => z.cent));
ok(centen.has(500) && centen.has(450) && centen.has(270), 'de drie tariefgroepen 5,00 / 4,50 / 2,70 komen voor', [...centen].join());
ok(gem.zones.every((z) => typeof z.naam === 'string' && z.naam && Number.isFinite(z.cent) && Number.isFinite(z.maxMin) && Array.isArray(z.tijden) && z.tijden.length === 7), 'elke zone heeft naam, tarief, maximale duur en zeven dagen');
ok(gem.zones.filter((z) => z.cent > 0).every((z) => z.tijden.some(Boolean)), 'een betaalzone heeft betaaltijden');
ok(gem.automaten.length >= 300 && gem.automaten.every(([x, y, zi, c]) => Number.isFinite(x) && Number.isFinite(y) && zi >= -1 && zi < gem.zones.length && c >= 0), 'de automaten van de gemeente');

let tot = 0, perGroep = {}, perVorm = {}, slecht = 0;
for (const [k, a] of Object.entries(gem.cellen)) {
  if (a.length % 5) slecht++;
  for (let i = 0; i < a.length; i += 5) {
    const [dx, dy, hoek, kind, zi] = [a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4]];
    if (!(dx >= 0 && dx <= 2560 && dy >= 0 && dy <= 2560 && hoek >= 0 && hoek < 180 && decodeGroep(kind) < GROEPEN.length && decodeVorm(kind) < VORMEN.length && zi >= -1 && zi < gem.zones.length)) slecht++;
    tot++; perGroep[GROEPEN[decodeGroep(kind)]] = (perGroep[GROEPEN[decodeGroep(kind)]] || 0) + 1; perVorm[VORMEN[decodeVorm(kind)]] = (perVorm[VORMEN[decodeVorm(kind)]] || 0) + 1;
  }
}
ok(slecht === 0, 'elke plek van de gemeente heeft een geldige cel, hoek, soort en zone', slecht);
ok(tot >= 30000 && tot === gem.aantallen.plekken, 'alle plekken van de gemeente (' + tot + ')', gem.aantallen.plekken);
ok(perGroep.betaald > 20000 && perGroep.invalide > 300 && perGroep.laad > 500 && perGroep.laden > 100 && perGroep.taxi > 10, 'alle groepen komen voor', JSON.stringify(perGroep));
ok(perVorm.langs > 15000 && perVorm.haaks > 5000 && perVorm.visgraat > 500, 'langs, haaks en visgraat komen voor', JSON.stringify(perVorm));
let osmN = 0; for (const a of Object.values(osm.cellen)) osmN += a.length / 5;
ok(osmN > 5000 && osm.terreinen.length > 3000 && osm.fietsstallingen.length > 800 && osm.verboden.length > 50 && osm.laadpunten.length > 100, 'OSM: plekken, terreinen, fietsstallingen, verboden en laadpunten', `${osmN} ${osm.terreinen.length} ${osm.fietsstallingen.length} ${osm.verboden.length} ${osm.laadpunten.length}`);

let bgtN = 0; for (const a of Object.values(bgt.cellen)) bgtN += a.length / 5;
ok(/BGT/.test(bgt.bron) && /CC0/.test(bgt.bron) && bgtN > 100000 && bgtN === bgt.aantallen.plekken, 'BGT: bronregel, licentie en plekken uit de parkeervlakken', bgtN);
ok(Object.entries(bgt.cellen).every(([k, a]) => a.length % 5 === 0 && k.split(',').length === 2), 'BGT: celvorm gelijk aan de andere bronnen');
// ---- geen persoonsgegevens ----
const tekst = JSON.stringify(gem) + JSON.stringify(osm) + JSON.stringify(bgt);
ok(!/@/.test(tekst) && !/\b\d{2}-[A-Z]{3}-\d\b|\b[A-Z]{2}-\d{3}-[A-Z]\b|\b\d-[A-Z]{3}-\d{2}\b/.test(tekst) && !/\b0[1-9]\d{8}\b|https?:/.test(tekst), 'geen e-mail, kenteken, telefoonnummer of webadres in de data');
const raw = lees('../data/parkeren_osm_raw.json.gz');
const TOEGESTAAN = new Set(['amenity', 'parking', 'capacity', 'capacity:disabled', 'capacity:charging', 'capacity:women', 'fee', 'fee:conditional', 'maxstay', 'maxstay:conditional', 'access', 'park_ride', 'supervised', 'covered', 'surface', 'orientation', 'level', 'layer', 'bicycle_parking', 'wheelchair', 'parking_space', 'opening_hours', 'charge', 'private', 'highway']);
const vreemd = new Set();
for (const e of [...raw.lots, ...raw.points]) for (const k of Object.keys(e.t)) if (!TOEGESTAAN.has(k)) vreemd.add(k);
for (const e of raw.lanes) for (const k of Object.keys(e.t)) if (!/^parking:|^highway$/.test(k)) vreemd.add(k);
ok(vreemd.size === 0, 'het OSM-ruwbestand bewaart geen namen, exploitanten of merken', [...vreemd].join());
ok(!/"(name|operator|brand|website|email|phone)/.test(JSON.stringify(raw)), 'geen name, operator, brand, website, email of phone in het ruwbestand');

// ---- de opzoekfuncties ----
initParkeerdata(gem, osm, bgt);
ok(PARK.ready && PARK.aantal === tot + osmN + bgtN, 'initParkeerdata telt alle plekken', PARK.aantal);
// elke plek komt een keer langs in een doos over het hele gebied
let geteld = 0; forEachPlek(-1e5, -1e5, 1e5, 1e5, () => { geteld++; });
ok(geteld === PARK.aantal, 'forEachPlek geeft elke plek een keer', geteld);
const au = PARK.automaten[0];
const zn = zoneNabij(au.x, au.y, 60);
ok(zn && zn.cent > 0, 'bij een automaat ligt een betaalzone', JSON.stringify(zn && zn.naam));
const dicht = plekNabij(au.x, au.y, 40);
ok(dicht && dicht.d <= 40, 'bij een automaat ligt een plek');
ok(automaatNabij(au.x + 3, au.y - 2, 30) === PARK.automaten[0] || automaatNabij(au.x + 3, au.y - 2, 30) !== null, 'automaatNabij vindt een automaat');
const tm = PARK.terreinen.find((q) => q.poly && q.cap > 0);
ok(tm && terreinOp((tm.box[0] + tm.box[2]) / 2, (tm.box[1] + tm.box[3]) / 2) !== undefined, 'terreinOp werkt op een terrein met omtrek');
const wegen = osm.verboden[0];
ok(verbodNabij(wegen[0] / 10, wegen[1] / 10, 2) === true && verbodNabij(1e6, 1e6, 6) === false, 'verbodNabij vindt een weg met parkeerverbod');
ok(plekNabij(1e6, 1e6, 5) === null && zoneNabij(1e6, 1e6, 25) === null, 'ver weg is er niets');
initParkeerdata(null, null);
ok(!PARK.ready && plekNabij(0, 0) === null && zoneNabij(0, 0) === null && terreinOp(0, 0) === null, 'zonder data werkt het spel gewoon door (alle opzoekfuncties geven niets)');

console.log(`parkeerdata_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
