// De voertuigcatalogus (#1460, vehicle_catalog.js): elk model is gebouwd, binnen het budget, volledig (wielen, deuren, lichten),
// in een toegestane kleur, met een eigen verzonnen naam (geen echt merk of model, ook geen naam die er een letter vanaf zit) en
// met een eigen silhouet; de modelcode in de snapshot doet de rondreis. Zonder beeld: alles uit geometrie en data.
//   node scripts/vehicle_catalog_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh, updateVehicleWheelSpin } = await import('../game/js/models3d_vehicles.js');
const C = await import('../game/js/vehicle_catalog.js');
const { VERBODEN_MERKEN, VERBODEN_MODELLEN } = await import('./verboden_automerken.mjs');
const { KLEUR_TINTEN } = await import('../game/js/fleetdata.js');
const { vehicleDisplayName } = await import('../game/js/vehiclenames.js');
const { encodeSnapshot, decodeSnapshot } = await import('../game/js/net/codec.js');
const { voertuigUiterlijk, uiterlijkSpec } = await import('../game/js/coopworld.js');
const { census } = await import('./perf/nodecensus.mjs');
const { vehicleSeat } = await import('../game/js/seating3d.js');
const { carBodyFit } = await import('../game/js/models3d_vehicles.js');
const { VOERTUIG_NORM: NORM } = await import('../game/js/propregister.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const vlak = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// --- 1. de data: eigen namen, geen echte merken ---
ok(C.MODELLEN.length >= 25, 'minstens 25 catalogusmodellen', C.MODELLEN.length);
ok(C.MODELLEN.length <= 127, 'het modelnummer past in zeven bits');
ok(new Set(C.MODELLEN.map((m) => m.id)).size === C.MODELLEN.length, 'elk model heeft een eigen id');
ok(new Set(C.MODELLEN.map((m) => vlak(m.merk + ' ' + m.naam))).size === C.MODELLEN.length, 'elke merk-modelnaam is uniek');
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const verboden = new Set([...VERBODEN_MERKEN, ...VERBODEN_MODELLEN]);
for (const m of C.MODELLEN) {
  for (const veld of [m.merk, m.naam]) {
    const woorden = vlak(veld).split(/[^a-z0-9.\-]+/).filter(Boolean);
    for (const w of woorden) {
      ok(!verboden.has(w), `${m.id}: "${w}" is een echt merk of model`);
      if (w.length >= 5) for (const v of verboden) if (v.length >= 5) ok(lev(w, v) > 1, `${m.id}: "${w}" lijkt te veel op "${v}"`);
    }
    ok(!verboden.has(vlak(veld)), `${m.id}: "${veld}" is een echt merk of model`);
  }
  ok(/^[a-z]+$/.test(m.id), `${m.id}: id in kleine letters`);
  ok(C.KLASSEN[m.klasse], `${m.id}: bekende klasse`, m.klasse);
  ok(m.schaal.len > 3 && m.schaal.len < 6.5 && m.schaal.wid > 1.5 && m.schaal.wid < 2.2 && m.schaal.hoog > 1.3 && m.schaal.hoog < 2.4, `${m.id}: een aannemelijke maat`, JSON.stringify(m.schaal));
}
// de eigen namen komen niet uit de lijsten van de code: ook de bronnen zelf bevatten geen echt merk als woord
for (const f of ['game/js/vehicle_catalog.js', 'game/js/fleetdata.js', 'game/js/vehicle_fleet.js', 'game/js/vehicle_traits.js']) {
  const woorden = vlak(fs.readFileSync(f, 'utf8')).split(/[^a-z0-9]+/);
  const raak = woorden.filter((w) => VERBODEN_MERKEN.includes(w) && w !== 'man' && w !== 'ram' && w !== 'mini' && w !== 'smart' && w !== 'mercury' && w !== 'master' && w !== 'martin' && w !== 'rover' && w !== 'alfa' && w !== 'romeo' && w !== 'rio' && w !== 'ora');
  ok(raak.length === 0, `${f}: geen echt automerk als woord`, [...new Set(raak)].join(','));
}

// --- 2. de modelcode: rondreis, versieveld, onbekende code ---
for (const m of C.MODELLEN) for (const oud of [false, true]) {
  const code = C.modelCode(m.id, oud);
  ok(code > 0 && code < 256, `${m.id}: de modelcode is een byte`, code);
  const terug = C.modelUitCode(code);
  ok(terug && terug.model.id === m.id && terug.oud === oud, `${m.id}: de modelcode doet de rondreis`);
  ok(C.modelUitCode(code, C.KATALOOG_VERSIE + 1) === null, `${m.id}: een onbekende versie geeft geen model`);
}
ok(C.modelUitCode(0) === null && C.modelUitCode(255) === null, 'code 0 en een onbestaande code geven geen model');

// --- 3. elk model gebouwd: budget, onderdelen, kleur ---
const palet = new Set(Object.values(KLEUR_TINTEN).flat());
const silhouet = new Map();
for (const m of C.MODELLEN) for (const oud of [false, true]) {
  const naam = `${m.id}${oud ? ' (oud)' : ''}`;
  const model = C.catalogusModel(m.id, { oud, color: '#4a6a9a', bouwjaar: oud ? m.bouw[0] : 2024 });
  const v = { id: 77, model: { ...model }, health: 100, isTaxi: m.klasse === 'taxi', isPolice: m.klasse === 'politie' };
  const mesh = buildVehicleMesh(v);
  const c = census(mesh);
  ok(c.nodes <= 24 && c.meshes <= 22 && c.mats <= 16, `${naam}: binnen het knopen- en meshbudget`, JSON.stringify(c));
  let tris = 0;
  mesh.traverse((o) => { if (o.isMesh && o.name !== 'lod1' && o.name !== 'lod2' && !(o.parent && /^lod/.test(o.parent.name))) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  ok(tris < 12000, `${naam}: driehoeken binnen het budget`, Math.round(tris));
  const U = mesh.userData;
  ok(U.wheels && U.wheels.length === 4 && U.frontWheels && U.frontWheels.length === 2, `${naam}: vier wielen, twee sturend`);
  if (m.basis) {
    ok(U.hybride === C.romSleutel(m.id, oud), `${naam}: de romp is zijn eigen sleutel`, U.hybride);
    ok(Object.keys(U.deurPanelen || {}).length >= 2, `${naam}: deuren met een echt gat`, Object.keys(U.deurPanelen || {}).length);
    ok(U.loose && U.loose.sierdoppen !== undefined || U.loose, `${naam}: losse delen bij schade`);
    let heeftTrek = false;
    mesh.traverse((o) => { if (o.name === 'trekOnderdelen') heeftTrek = true; });
    ok(heeftTrek, `${naam}: de kenmerken van het model zitten erop`);
    const bb = new THREE.Box3().setFromObject(U.body);
    silhouet.set(naam, [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z]);
  }
  if (m.klasse === 'politie') ok(Array.isArray(U.policeLamps) && U.policeLamps.length === 2, `${naam}: een lichtbalk met twee lampen`);
  // een volwassene van 1,78 m past: het hoofd van de bestuurder blijft onder het dak, de wielbasis volgt de klasse
  if (m.basis) {
    const fit = carBodyFit(v), seat = vehicleSeat(v, true), kruin = seat.y + (NORM.persoon - 0.93);
    ok(kruin <= fit.roof - 0.02, `${naam}: hoofd van de bestuurder onder het dak`, `kruin ${kruin.toFixed(2)}, dak ${fit.roof.toFixed(2)}`);
    const xs = U.wheels.map((w) => w.position.x), wb = Math.max(...xs) - Math.min(...xs);
    ok(wb >= 0.52 * (oud ? C.oudSchaal(m).len : m.schaal.len) && wb <= 0.68 * (oud ? C.oudSchaal(m).len : m.schaal.len), `${naam}: een aannemelijke wielbasis`, wb.toFixed(2));
    ok(U.wheelRadius * 2 >= 0.5 && U.wheelRadius * 2 <= 0.8, `${naam}: een aannemelijke wieldiameter`, (U.wheelRadius * 2).toFixed(2));
  }
  // de wielen draaien
  const w0 = U.wheels[0].rotation.z, w0y = U.wheels[0].rotation.x;
  updateVehicleWheelSpin(mesh, 12, 0.2, 0);
  ok(U.wheels[0].rotation.z !== w0 || U.wheels[0].rotation.x !== w0y || U.wheels[0].rotation.y !== U.wheels[0].rotation.y, `${naam}: de wielen draaien`);
  ok(vehicleDisplayName({ id: 77, model }).model === (m.klasse === 'politie' ? m.naam : m.naam), `${naam}: de weergavenaam komt uit de catalogus`);
}
// elk model heeft een eigen silhouet: binnen een klasse verschillen lengte, breedte of hoogte merkbaar
const perKlasse = {};
for (const m of C.MODELLEN) (perKlasse[m.klasse] = perKlasse[m.klasse] || []).push(m);
for (const [k, lijst] of Object.entries(perKlasse)) for (let i = 0; i < lijst.length; i++) for (let j = i + 1; j < lijst.length; j++) {
  const a = lijst[i].schaal, b = lijst[j].schaal;
  ok(Math.abs(a.len - b.len) >= 0.03 || Math.abs(a.wid - b.wid) >= 0.02 || Math.abs(a.hoog - b.hoog) >= 0.03 || JSON.stringify(lijst[i].trek) !== JSON.stringify(lijst[j].trek), `${lijst[i].id} en ${lijst[j].id} (${k}) zijn te gelijk`);
}
// de klassen hebben hun herkenbare verhoudingen: een stadsauto is korter dan een compacte, die korter dan een middenklasser
const gem = (k) => perKlasse[k].reduce((s, m) => s + m.schaal.len, 0) / perKlasse[k].length;
ok(gem('stad') < gem('compact') && gem('compact') < gem('midden') && gem('midden') < gem('stationwagen'), 'stad < compact < midden < stationwagen in lengte');
ok(perKlasse.suv.every((m) => m.schaal.hoog >= 1.6) && perKlasse.midden.every((m) => m.schaal.hoog <= 1.5), 'een SUV is hoog, een middenklasser laag');
ok(C.MODELLEN.filter((m) => m.klasse === 'bestel').every((m, i, a) => i === 0 || m.schaal.len > a[i - 1].schaal.len), 'de bestelbussen staan van klein naar groot');
ok(C.MODELLEN.some((m) => m.trek.reling) && C.MODELLEN.some((m) => m.trek.uitlaat === 2) && ['rond', 'smal', 'blok'].every((l) => C.MODELLEN.some((m) => m.trek.lamp === l)), 'de kenmerken verschillen per model (reling, uitlaat, lampvorm)');
for (const m of C.MODELLEN) ok(['rond', 'smal', 'blok'].includes(m.trek.lamp) && [0, 1, 2].includes(m.trek.uitlaat) && ['vijf', 'zes', 'dicht', 'dik'].includes(m.trek.velg), `${m.id}: geldige kenmerken`);
// de oudere generatie heeft een ander ontwerp
for (const m of C.MODELLEN.filter((x) => x.basis)) {
  const o = C.oudSchaal(m);
  ok(o.len < m.schaal.len && o.hoog > m.schaal.hoog, `${m.id}: de oudere generatie is korter en hoger`);
  ok(C.OUD_TREK(m).lamp === 'rond' && !C.OUD_TREK(m).strip, `${m.id}: de oudere generatie heeft ronde lampen en geen ledstrip`);
}

// --- 3b. de vrachtwagenvormen: vuilniswagen en brandweer-tankwagen op het bakwagen-chassis ---
for (const [vorm, color] of [['vuilnis', '#3f8a5a'], ['brandweer', '#b8201f'], ['container', '#a8432f']]) {
  const gewoon = buildVehicleMesh({ id: 90, model: { name: 'truck', len: 8.6, wid: 2.5, color: '#e8e6e0' }, health: 100 });
  const mesh = buildVehicleMesh({ id: 91, model: { name: 'truck', vorm, len: 8.6, wid: 2.5, color }, health: 100 });
  const c = census(mesh), U = mesh.userData;
  ok(c.nodes <= 24 && c.meshes <= 22 && c.mats <= 16, `${vorm}: binnen het knopen- en meshbudget`, JSON.stringify(c));
  ok(U.wheels.length === 4 && U.frontWheels.length === 2, `${vorm}: vier wielen, twee sturend`);
  const som = (m) => { const a = m.userData.body.geometry.attributes.position.array; let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * ((i % 7) + 1); return t; };
  ok(Math.abs(som(mesh) - som(gewoon)) > 1, `${vorm}: een eigen opbouw, niet de bakwagen`);
  const g = U.body.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
  ok(tris > 2000 && tris < 9000, `${vorm}: driehoeken in de bakwagennorm`, Math.round(tris));
  const wr = buildVehicleMesh({ id: 92, model: { name: 'truck', vorm, len: 8.6, wid: 2.5, color }, health: 100, wrecked: true });
  ok(wr.userData.wheels.length === 4, `${vorm}: ook als wrak te bouwen`);
}
ok(vehicleDisplayName({ id: 1, model: { name: 'truck', vorm: 'vuilnis' } }).make === 'Afvalhap' && vehicleDisplayName({ id: 1, model: { name: 'truck', vorm: 'brandweer' } }).model === 'Tankautospuit', 'de weergavenamen van de vrachtwagenvormen');

// --- 4. samen spelen: de modelcode gaat mee in het uiterlijkrecord van de snapshot ---
for (const vorm of ['vuilnis', 'brandweer', 'container']) {
  const rec = voertuigUiterlijk({ id: 5, model: { name: 'truck', vorm, len: 8.6, wid: 2.5, color: '#3f8a5a' }, health: 100 }, 5);
  const snap = decodeSnapshot(encodeSnapshot(1, 1, 0, { players: [], shared: {}, mission: {}, entities: [], looks: [rec] }));
  ok(uiterlijkSpec(snap.looks[0]).model.vorm === vorm, `${vorm}: de gast tekent dezelfde vrachtwagenvorm`);
}
ok(uiterlijkSpec(voertuigUiterlijk({ id: 6, model: { name: 'truck', len: 8.5, wid: 2.5, color: '#e8e6e0' }, health: 100 }, 6)).model.vorm === undefined, 'een gewone bakwagen blijft een bakwagen');
for (const m of C.MODELLEN) {
  const model = C.catalogusModel(m.id, { oud: true, color: '#3f6fa0', bouwjaar: 2009 });
  const v = { id: 41, model, health: 100, isTaxi: m.klasse === 'taxi', isPolice: m.klasse === 'politie' };
  const rec = voertuigUiterlijk(v, 41);
  ok(rec.mk > 0 && rec.mkv === C.KATALOOG_VERSIE && rec.mkl === 17, `${m.id}: het uiterlijkrecord draagt modelcode, versie en leeftijd`, JSON.stringify([rec.mk, rec.mkv, rec.mkl]));
  const snap = decodeSnapshot(encodeSnapshot(1, 1, 0, { players: [], shared: {}, mission: {}, entities: [], looks: [rec] }));
  ok(snap && snap.looks.length === 1 && snap.looks[0].mk === rec.mk && snap.looks[0].mkv === C.KATALOOG_VERSIE && snap.looks[0].mkl === 17, `${m.id}: de modelcode overleeft de codec`);
  const pv = uiterlijkSpec(snap.looks[0]);
  ok(pv && pv.model.mk === m.id && pv.model.mkOud === true && pv.model.bouwjaar === 2009, `${m.id}: de gast krijgt hetzelfde model en bouwjaar`);
  if (m.basis) ok(pv.model.qcar === C.romSleutel(m.id, true), `${m.id}: de gast tekent dezelfde romp`);
  // zonder catalogusveld (een oudere host) of met een onbekende versie: een gewone auto van de soort
  const kaal = { ...snap.looks[0] }; delete kaal.mk;
  ok(uiterlijkSpec(kaal).model.mk === undefined, `${m.id}: zonder modelcode een gewone auto`);
  ok(uiterlijkSpec({ ...snap.looks[0], mkv: 99 }).model.mk === undefined, `${m.id}: een onbekende versie geeft een gewone auto`);
}
// een record zonder modelcode blijft byte voor byte zoals voorheen (geen extra velden)
{
  const basis = { id: 1, model: 0, fl: 0, len: 4, wid: 1.8, color: 0x112233, color2: 0, extra: 0, dents: [] };
  const a = encodeSnapshot(1, 1, 0, { players: [], shared: {}, mission: {}, entities: [], looks: [basis] });
  const b = encodeSnapshot(1, 1, 0, { players: [], shared: {}, mission: {}, entities: [], looks: [{ ...basis, mk: 6, mkv: 1, mkl: 3 }] });
  ok(b.length === a.length + 4, 'het catalogusveld kost vier bytes (lengte nul van de tuning, versie, code, leeftijd)', b.length - a.length);
}
// kleuren: de lak van een catalogusmodel uit de vlootverdeling is een tint uit het palet
for (const m of C.MODELLEN) ok(/^#[0-9a-f]{6}$/.test(C.catalogusModel(m.id, { color: '#4a6a9a' }).color), `${m.id}: een geldige lakkleur`);
ok([...palet].every((c) => /^#[0-9a-f]{6}$/i.test(c)), 'het kleurpalet heeft geldige tinten');

// hostwissel: een voertuig met spelers erin blijft hetzelfde model bij de nieuwe host
{
  const { uiterlijkVan, modelVan } = await import('../game/js/coophostwisselwereld.js');
  const m = C.catalogusModel('weekendje', { oud: true, color: '#2f3a52', bouwjaar: 2010 });
  const terug = modelVan({ soort: 'wagon', uiterlijk: uiterlijkVan(m) });
  ok(terug && terug.mk === 'weekendje' && terug.mkOud === true && terug.qcar === C.romSleutel('weekendje', true) && terug.len === m.len && terug.color === '#2f3a52' && terug.bouwjaar === 2010, 'hostwissel: het catalogusmodel komt terug zoals het was', JSON.stringify(terug));
}
console.log(`${n - fails}/${n} vehicle_catalog`);
process.exit(fails ? 1 : 0);
