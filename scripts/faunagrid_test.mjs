// Echte fauna per plek (faunagrid.js, game/data/fauna_grid.json, #1460): dichtheidsklassen, soortkeuze per habitat, budgetten,
// determinisme per speeldag, zeehonden alleen bij laag water, niets op geblokkeerde plekken en de grootte van het bestand.
//   node scripts/faunagrid_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  setFaunaData, faunaDataGeladen, faunaKlasse, faunaKlasseHalo, faunaPlan, faunaGewicht, uurActief,
  setZeeLaagwaterBron, zeeLaagwaterNu, FAUNA_GROEPEN, FAUNA_GROEP_IDS, HABITATS, FAUNA_VORMEN, faunaPlekken,
} from '../game/js/faunagrid.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const pad = new URL('../game/data/fauna_grid.json', import.meta.url);
const raw = fs.readFileSync(pad, 'utf8');
const data = JSON.parse(raw);

// --- het bestand: klein, met bron, geen waarnemers of exacte coordinaten ---
ok(raw.length < 250 * 1024, `fauna_grid.json is ${raw.length} bytes, ruim onder 250 kB`);
ok(data.bron && data.datum && data.celMeter === 1000 && data.klassen && data.opmerking, 'bron, datum, celgrootte en klassen staan in het bestand');
ok(!/observer|recordedBy|decimalLatitude|decimalLongitude|\bemail\b/i.test(raw), 'geen waarnemers of exacte coordinaten');
for (const id of FAUNA_GROEP_IDS) ok(data.groepen[id] && data.groepen[id].habitat, `de groep ${id} staat in de data`);
const cijfers = new Set();
for (const g of Object.values(data.groepen)) for (const [x0, s] of Object.values(g.rijen)) { ok(Number.isInteger(x0) && /^[0-4]+$/.test(s), 'rij: begincel en cijfers 0..4'); for (const c of s) cijfers.add(c); }
eq([...cijfers].sort(), ['0', '1', '2', '3', '4'], 'alle klassen 0..4 komen voor');

// --- zonder data blijft alles stil en neutraal ---
setFaunaData(null);
ok(!faunaDataGeladen() && faunaKlasse('gans', 0, 0) === 0, 'zonder data klasse 0');
eq(faunaPlan(0, 0, 'weide', 3, {}), [], 'zonder data geen dieren');
ok(faunaGewicht('ree', 0, 0) === 1, 'zonder data is het gewicht neutraal');
setFaunaData(data);
ok(faunaDataGeladen(), 'data geladen');

// --- klassen uit het raster ---
const cellen = (groep, klasse) => {
  const out = [];
  for (const [cy, [x0, s]] of Object.entries(data.groepen[groep].rijen)) for (let i = 0; i < s.length; i++) if (Number(s[i]) === klasse) out.push([(x0 + i) * 1000 + 500, Number(cy) * 1000 + 500]);
  return out;
};
for (const id of FAUNA_GROEP_IDS) {
  const [c4] = cellen(id, 4);
  ok(c4 && faunaKlasse(id, c4[0], c4[1]) === 4, `${id}: een cel van klasse 4 geeft 4`);
  ok(faunaKlasse(id, c4[0] + 400, c4[1] - 400) === 4, `${id}: dezelfde cel op elke plek erin`);
}
ok(faunaKlasse('gans', 1e7, 1e7) === 0 && faunaKlasse('nietbestaand', 0, 0) === 0, 'buiten het raster en onbekende groep: 0');
const [leeg] = cellen('meeuw', 4);
ok(faunaKlasseHalo('meeuw', leeg[0] + 1000, leeg[1]) >= 2 || faunaKlasse('meeuw', leeg[0] + 1000, leeg[1]) >= 2, 'de halo geeft een buurcel hoogstens klasse 4 min 2');
ok(faunaKlasseHalo('meeuw', leeg[0], leeg[1]) === 4, 'de halo laat klasse 4 staan');
ok(faunaGewicht('meeuw', leeg[0], leeg[1]) > faunaGewicht('meeuw', 1e7, 1e7), 'het gewicht volgt de klasse');

// --- verzamel dieren over een heel km-vlak, enkele dagen ---
function oogst(cel, habitat, opties, dagen = 12) {
  const alle = [];
  for (let dag = 0; dag < dagen; dag++) for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) alle.push(...faunaPlan(cel[0] - 500 + i * 50 + 5, cel[1] - 500 + j * 50 + 5, habitat, dag, { maxDieren: 200, ...opties }));
  return alle;
}
const soortenVan = (lijst) => new Set(lijst.map((d) => d.groep));

// soortkeuze per habitat: op een weide geen watervogels, op water geen weidevogels
const weideCel = cellen('weidevogel', 4)[0];
const opWeide = oogst(weideCel, 'weide');
ok(opWeide.length > 0 && [...soortenVan(opWeide)].every((g) => FAUNA_GROEPEN[g].habitats.includes('weide')), 'op de weide alleen weidegroepen');
ok(opWeide.some((d) => d.groep === 'weidevogel' && ['kievit', 'grutto', 'tureluur', 'scholekster'].includes(d.soort)), 'weidevogels: kievit, grutto, tureluur of scholekster');
const waterCel = cellen('eend', 4)[0];
const opWater = oogst(waterCel, 'water');
ok(opWater.length > 0 && !soortenVan(opWater).has('weidevogel') && !soortenVan(opWater).has('gans') && !soortenVan(opWater).has('ree'), 'op het water geen weidevogels, ganzen of reeen');
ok(soortenVan(opWater).has('eend'), 'op het water eenden');
eq(oogst(weideCel, 'bos', {}, 3).filter((d) => d.groep === 'weidevogel'), [], 'in het bos geen weidevogels');
eq(faunaPlan(weideCel[0], weideCel[1], 'ruimte', 4, {}), [], 'een onbekend habitat geeft niets');
ok(HABITATS.includes('sloot') && HABITATS.includes('wierde'), 'de habitats van de opdracht bestaan');
const reigerCel = cellen('reiger', 4)[0];
ok(oogst(reigerCel, 'sloot').some((d) => d.groep === 'reiger'), 'reigers langs sloten');
const reeCel = cellen('ree', 4)[0];
ok(oogst(reeCel, 'bos').some((d) => d.groep === 'ree') && oogst(reeCel, 'wierde').some((d) => d.groep === 'ree'), 'ree in het bos en bij wierden');
eq(oogst(reeCel, 'water', {}, 4).filter((d) => d.groep === 'ree'), [], 'geen ree op het water');
const ooiCel = cellen('ooievaar', 4)[0];
ok(oogst(ooiCel, 'dorp').some((d) => d.groep === 'ooievaar'), 'ooievaars waar de data ze toont');
eq(oogst([1e7, 1e7], 'dorp', {}, 2), [], 'ooievaars niet waar de data niets toont');
eq(oogst(ooiCel, 'dorp', { uur: 2 }, 4).filter((d) => d.groep === 'ooievaar'), [], 'ooievaars slapen in de nacht');

// --- vlinders, libellen en vleermuizen volgen het uur ---
const vlCel = cellen('vlinder', 4)[0];
ok(oogst(vlCel, 'bloeirand', { uur: 13 }).some((d) => d.groep === 'vlinder'), 'vlinders overdag bij een bloeiende rand');
eq(oogst(vlCel, 'bloeirand', { uur: 23 }, 4).filter((d) => d.groep === 'vlinder'), [], 'geen vlinders in de nacht');
ok(uurActief([21, 29], 23) && uurActief([21, 29], 3) && !uurActief([21, 29], 12), 'het nachtvenster loopt over middernacht');
const batCel = cellen('vleermuis', 2)[0] || cellen('vleermuis', 1)[0];
eq(oogst(batCel, 'dorp', { uur: 13 }, 4).filter((d) => d.groep === 'vleermuis'), [], 'vleermuizen niet overdag');

// --- budget ---
const dicht = oogst(cellen('meeuw', 4)[0], ['kust', 'water', 'weide', 'wad', 'dorp'], {}, 1);
ok(dicht.length > 24, 'er is genoeg om een budget te toetsen');
const zeven = faunaPlan(weideCel[0], weideCel[1], ['weide', 'water', 'kust'], 5, { maxDieren: 7, spreiding: 60 });
ok(zeven.length <= 7, 'maxDieren wordt gehaald');
ok(faunaPlan(weideCel[0], weideCel[1], ['weide', 'water', 'kust'], 5, { maxDieren: 7, bezet: 7 }).length === 0, 'een vol scherm krijgt niets erbij');
for (let dag = 0; dag < 40; dag++) { const p = faunaPlan(waterCel[0], waterCel[1], ['water', 'kust', 'wad'], dag, { maxDieren: 10, bezet: 4 }); ok(p.length <= 6, 'maxDieren min bezet'); }

// --- LOD en slaapstand ---
const kijker = { x: weideCel[0], y: weideCel[1] };
const sterkste = (opties) => { let m = []; for (let dag = 0; dag < 60; dag++) { const p = faunaPlan(weideCel[0], weideCel[1], 'weide', dag, { kijker, ...opties }); if (p.length > m.length) m = p; } return m; };
ok(sterkste({}).every((d) => d.lod === 'vol'), 'dichtbij volle groepen');
const ver = faunaPlan(weideCel[0], weideCel[1], 'weide', 5, { kijker: { x: weideCel[0] + 300, y: weideCel[1] } });
ok(ver.every((d) => d.lod === 'ver'), 'ver weg het lage detail');
eq(faunaPlan(weideCel[0], weideCel[1], 'weide', 5, { kijker: { x: weideCel[0] + 5000, y: weideCel[1] } }), [], 'voorbij de slaapafstand niets');
eq(faunaPlan(weideCel[0], weideCel[1], 'weide', 5, { slaap: true }), [], 'slaapstand geeft niets');

// --- determinisme: geen Math.random, dezelfde dag dezelfde dieren, een andere dag anders ---
const echteRandom = Math.random;
Math.random = () => { throw new Error('Math.random in faunaPlan'); };
try {
  const a = oogst(weideCel, 'weide', {}, 3), b = oogst(weideCel, 'weide', {}, 3);
  eq(a, b, 'dezelfde dag en plek geven dezelfde dieren');
  const dag3 = (d) => JSON.stringify(faunaPlan(weideCel[0], weideCel[1], 'weide', d, { maxDieren: 50 }));
  const dagen = new Set(); for (let d = 0; d < 30; d++) dagen.add(dag3(d));
  ok(dagen.size > 3, 'de dagen verschillen');
} finally { Math.random = echteRandom; }
ok(!/Math\.random/.test(fs.readFileSync(new URL('../game/js/faunagrid.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), 'faunagrid.js gebruikt Math.random niet');

// --- zeehonden: alleen bij laag water ---
const zeeCel = cellen('zeehond', 4)[0] || cellen('zeehond', 3)[0];
const hoog = oogst(zeeCel, ['wad', 'kust'], { zeeLaagwater: 0 }, 20).filter((d) => d.groep === 'zeehond');
const laag = oogst(zeeCel, ['wad', 'kust'], { zeeLaagwater: 1 }, 20).filter((d) => d.groep === 'zeehond');
const geen = oogst(zeeCel, ['wad', 'kust'], {}, 6).filter((d) => d.groep === 'zeehond');
eq(hoog, [], 'bij hoogwater geen zeehonden');
eq(geen, [], 'zonder getijgegeven geen zeehonden');
ok(laag.length > 0, 'bij laagwater zeehonden op de plaat');
eq(oogst(zeeCel, 'weide', { zeeLaagwater: 1 }, 4).filter((d) => d.groep === 'zeehond'), [], 'zeehonden niet op de weide');
// de tijdelijke getijbron: een gelijkmatig getij en een verwisselbare bron
ok(zeeLaagwaterNu(3, 10) >= 0 && zeeLaagwaterNu(3, 10) <= 1, 'het getij ligt tussen 0 en 1');
setZeeLaagwaterBron(() => 0.9);
ok(zeeLaagwaterNu(1, 1) === 0.9, 'de getijbron is verwisselbaar');
setZeeLaagwaterBron((d, u) => 0.5 + 0.5 * Math.cos(((d * 24 + u) / 12.42) * Math.PI * 2));

// --- niets op geblokkeerde plekken ---
const alles = oogst(weideCel, 'weide', {}, 6);
ok(alles.length > 0, 'er zijn dieren om te toetsen');
const blok = (x) => x < weideCel[0];                        // de hele westhelft is gebouw of weg
const half = oogst(weideCel, 'weide', { isBlocked: (x) => blok(x) }, 6);
ok(half.length > 0 && half.every((d) => !blok(d.x)), 'geen dieren op geblokkeerde plekken');
eq(oogst(weideCel, 'weide', { isBlocked: () => true }, 3), [], 'alles geblokkeerd: geen dieren');
const alleenWater = oogst(waterCel, ['water', 'weide'], { habitatAt: (x, y) => (x > waterCel[0] ? 'water' : 'weide') }, 6);
ok(alleenWater.length > 0 && alleenWater.filter((d) => d.groep === 'eend').every((d) => d.x > waterCel[0]), 'habitatAt houdt eenden op het water');

// --- de plekken en de vormen voor de 3D-laag ---
const pl = faunaPlekken(1234, -567, 200, 70);
eq(pl, faunaPlekken(1234, -567, 200, 70), 'de plekken zijn vast');
ok(pl.length > 10 && pl.every((p, i) => p.d <= 200 && (i === 0 || pl[i - 1].d <= p.d)), 'plekken binnen de straal, dichtstbij eerst');
ok(pl.every((p) => Math.floor(p.x / 70) === Math.round((p.x - 35) / 70)), 'een plek ligt midden in zijn vakje van 70 m');
const getekend = new Set(Object.values(FAUNA_VORMEN).map((v) => v.vorm));
ok(['kleinvogel', 'langpoot', 'vlinder', 'libel', 'vleermuis'].every((v) => getekend.has(v)), 'alle vormen komen voor');
for (const [soort, v] of Object.entries(FAUNA_VORMEN)) ok(FAUNA_GROEP_IDS.some((g) => FAUNA_GROEPEN[g].soorten.includes(soort)) && v.schaal > 0 && Number.isInteger(v.kleur), `${soort} hoort bij een groep`);

// --- de bedrading, met de uitzetter ---
const bron = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
ok(/perfOff\('fauna'\)/.test(bron('../game/js/faunainstances3d.js')) && /perfOff\('fauna'\)/.test(bron('../game/js/provinceanimals.js')) && /perfOff\('fauna'\)/.test(bron('../game/js/wildlife.js')), '?perfoff=fauna in alle drie de haken');
ok(/updateFaunaInstances/.test(bron('../game/js/ommelandfun.js')) && /updateFaunaInstances/.test(bron('../game/js/coopgastlokaal.js')), 'de 3D-laag draait bij wie het spel opende en bij een gast');
ok(!/Math\.random/.test(bron('../game/js/faunainstances3d.js').replace(/\/\/.*$/gm, '')), 'faunainstances3d.js gebruikt Math.random niet');

console.log(`faunagrid_test: ${n} controles geslaagd`);
