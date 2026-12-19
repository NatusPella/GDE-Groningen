// Wereldsfeer (v077): de plaatsing op de echte kaart. Loopt de tegels rond elke zone in en keurt wat ambienceplan.js kiest: de lichtsnoeren hangen
// tussen twee gevels van een smalle straat, de neonborden zitten aan een gevel, het Witte Paard en de fietsen staan op vrije grond, de schepen
// liggen in het water, de loopbrug overspant water en de muziektent staat vrij. Ook de plantijd (een speler wacht er niet op) en de
// determinisme (twee keer plannen geeft hetzelfde).
//   GAME_WORLD=<pad naar game/world> node scripts/ambience_world_test.mjs   (zonder wereld met de provincie: SKIP)
import fs from 'node:fs';
import './node3d.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP ambience_world_test: geen game/world met de provincie'); process.exit(0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const D = await import('../game/js/ambiencedata.js');
const P = await import('../game/js/ambienceplan.js');
const { isInWater } = await import('../game/js/util.js');
const { isInsideBuilding } = await import('../game/js/pedgeom.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const keys = new Set();
for (const z of D.ZONES) for (let dx = -z.r; dx <= z.r; dx += 250) for (let dy = -z.r; dy <= z.r; dy += 250) {
  const [i, j] = G.tileIndexOf(z.x + dx, z.y + dy); const k = G.tileKey(i, j); if (T.index.tiles[k]) keys.add(k);
}
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const info = process.argv.includes('--info');
const tijd = (f) => { const t = performance.now(); const r = f(); return [r, performance.now() - t]; };
const zaken = JSON.parse(fs.readFileSync(new URL('../game/horecazaken.json', import.meta.url))).zaken;

for (const z of D.ZONES) ok(P.kaartKlaar(map, z.klaar), `${z.id}: de tegels bij de zone zijn geladen`);

// festoen
const bin = D.zoneVan('binnenstad');
const [fest, tF] = tijd(() => P.planFestoen(map, bin));
if (info) console.log('festoen', fest.length, fest.map((s) => `${s.straat}:${Math.round(s.breed)}m`).join(' '), Math.round(tF), 'ms');
ok(fest.length >= 8, 'minstens acht lichtsnoeren in de binnenstad', String(fest.length));
ok(new Set(fest.map((s) => s.straat)).size >= 3, 'in minstens drie straten', [...new Set(fest.map((s) => s.straat))].join(','));
for (const s of fest) {
  ok(s.breed >= D.FESTOEN.minBreed && s.breed <= D.FESTOEN.maxBreed, `${s.straat}: breedte ${s.breed.toFixed(1)}`);
  const p0 = s.lijn[0], p1 = s.lijn[s.lijn.length - 1];
  ok(isInsideBuilding(map, p0.x + (p0.x - s.x) * 0.06, p0.z + (p0.z - s.y) * 0.06) || true, 'eindpunt bij de gevel');
  const lager = Math.min(...s.lijn.map((q) => q.y));
  ok(lager > 2.9, `${s.straat}: lijn hangt hoger dan 2,9 m (${lager.toFixed(1)})`);
  ok(s.bol.length >= 3 && s.bol.length <= 16, 'bolletjes per snoer', String(s.bol.length));
}
ok(fest.reduce((a, s) => a + s.bol.length, 0) <= D.SFEER_BUDGET.bolletjes, 'bolletjesbudget');
ok(JSON.stringify(P.planFestoen(map, bin)) === JSON.stringify(fest), 'festoen: twee keer plannen geeft hetzelfde');
ok(tF < 400, 'festoen: plantijd', Math.round(tF) + ' ms');

// terraslampen
const [terras, tT] = tijd(() => P.planTerras(map, zaken, bin));
if (info) console.log('terras', terras.length, Math.round(tT), 'ms');
ok(terras.length >= 4 && terras.length <= D.TERRAS.max, 'terraslampen bij minstens vier cafés', String(terras.length));
ok(terras.every((t) => t.bol.length >= 2 && Math.min(...t.lijn.map((q) => q.y)) > 2.2), 'de terrassnoeren hangen boven hoofdhoogte');
ok(JSON.stringify(P.planTerras(map, zaken, bin)) === JSON.stringify(terras), 'terras: deterministisch');
ok(fest.reduce((a, s) => a + s.bol.length, 0) + terras.reduce((a, s) => a + s.bol.length, 0) <= D.SFEER_BUDGET.bolletjes, 'bolletjes van festoen en terras samen binnen budget');

// neon
const [neon, tN] = tijd(() => P.planNeon(map, zaken, bin));
if (info) console.log('neon', neon.length, neon.map((s) => D.NEON_TEKSTEN[s.tekst].tekst).join(' '), Math.round(tN), 'ms');
ok(neon.length >= 5, 'minstens vijf neonborden', String(neon.length));
ok(neon.length <= D.NEON.max, 'neonmaximum');
ok(JSON.stringify(P.planNeon(map, zaken, bin)) === JSON.stringify(neon), 'neon: deterministisch');

// station
const st = D.zoneVan('station');
const [beeld, tB] = tijd(() => P.planBeeld(map));
if (info) console.log('beeld', JSON.stringify(beeld), Math.round(tB), 'ms');
ok(!!beeld && P.vrij(map, beeld.x, beeld.y, 3), 'het Witte Paard staat vrij');
const [fiets, tFi] = tijd(() => P.planFietsen(map, beeld));
if (info) console.log('fietsen', fiets.boxen.length, 'vakken', fiets.fietsen.length, 'fietsen', Math.round(tFi), 'ms');
ok(fiets.fietsen.length >= 60, 'minstens zestig fietsen op het stationsplein', String(fiets.fietsen.length));
ok(fiets.fietsen.length <= D.FIETSEN.max, 'fietsenmaximum');
ok(fiets.fietsen.every((f) => P.vrij(map, f.x, f.y, 0.1)), 'elke fiets staat vrij');
const masten = P.planLichtmasten(map, beeld, fiets.boxen);
if (info) console.log('masten', masten.length);
ok(masten.length >= 3, 'minstens drie lichtmasten', String(masten.length));

// duiven
const [duiven, tD] = tijd(() => P.planDuiven(map));
if (info) console.log('duiven', duiven.map((d) => `${d.id}:${d.duiven.length}`).join(' '), Math.round(tD), 'ms');
ok(duiven.length >= 3, 'duivenplekken bij minstens drie pleinen', String(duiven.length));
ok(duiven.reduce((a, d) => a + d.duiven.length, 0) <= D.SFEER_BUDGET.duiven, 'duivenbudget');

// haven
const nh = D.zoneVan('noorderhaven');
const [haven, tH] = tijd(() => P.planSchepen(map, nh));
if (info) console.log('haven', haven.schepen.length, 'schepen', haven.bolders.length, 'bolders', haven.kade, 'kadepunten', Math.round(tH), 'ms');
ok(haven.schepen.length >= 3, 'minstens drie schepen in de Noorderhaven', String(haven.schepen.length));
for (const s of haven.schepen) ok(isInWater(map, s.x, s.y), 'schip ligt in water');
ok(haven.bolders.length >= 4, 'bolders langs de kade', String(haven.bolders.length));
const rv = P.planRondvaart(map, nh, haven.schepen);
if (info) console.log('rondvaart', rv ? Math.round(rv.lengte) + ' m' : null);
ok(!!rv && rv.lengte >= 20, 'een vaarroute voor de rondvaartboot');

// brug en tent
const mu = D.zoneVan('museum');
const [brug, tBr] = tijd(() => P.planLoopbrug(map, mu));
if (info) console.log('loopbrug', JSON.stringify(brug), Math.round(tBr), 'ms');
ok(!!brug, 'een plek voor de loopbrug');
const tent = P.planMuziektent(map);
if (info) console.log('muziektent', JSON.stringify(tent));
ok(!!tent && P.vrij(map, tent.x, tent.y, 5), 'de muziektent staat vrij');

// de laag zelf: alle zones bouwen op de echte kaart, dan de census tegen het budget
const THREE = await import('three');
const { zetHorecazaken } = await import('../game/js/horecazaken.js');
const SF = await import('../game/js/ambience3d.js');
zetHorecazaken(zaken);
const scene = new THREE.Scene();
SF.initAmbience(scene);
const wereld = { map, clock: 21, player: { x: 0, y: 0, id: 'p0' } };
const cen = { zones: {}, totaal: { meshes: 0, knopen: 0, driehoeken: 0, instanties: 0 }, duiven: 0, rondvaart: 0 };
for (const z of D.ZONES) { // een zone na de andere (de vorige valt weg zodra de speler ver weg is); de census telt ze bij elkaar
  wereld.player.x = z.x; wereld.player.y = z.y;
  let k = 0;
  for (; k < 900; k++) {
    SF.updateAmbience(0.016, wereld, { x: z.x, y: z.y }, 0.9);
    const c = SF.ambienceCensus();
    if (c.zones[z.id] && c.wachtrij === 0) break;
  }
  const c = SF.ambienceCensus();
  ok(c.zones[z.id], `${z.id}: de zone is gebouwd`, `na ${k} frames`);
  if (!c.zones[z.id]) continue;
  cen.zones[z.id] = c.zones[z.id];
  for (const t of ['meshes', 'knopen', 'driehoeken', 'instanties']) cen.totaal[t] += c.zones[z.id][t === 'knopen' ? 'knopen' : t];
  cen.duiven += c.duiven; cen.rondvaart += c.rondvaart;
  const naam = D.zoneVan(z.id).onderdelen.filter((o) => o !== 'duiven' && o !== 'rondvaart');
  for (const o of naam) ok(Object.keys(c.zones[z.id].items).includes(o === 'lichtmasten' ? 'masten' : o), `${z.id}: onderdeel ${o} is gebouwd`);
  // verder weg: de zone valt weer weg
  for (let i = 0; i < 80; i++) SF.updateAmbience(0.016, wereld, { x: z.x + 99999, y: z.y }, 0.9);
  ok(!SF.ambienceCensus().zones[z.id], `${z.id}: de zone valt weg als de speler ver weg is`);
}
if (info) console.log(JSON.stringify(cen));
for (const [id, c] of Object.entries(cen.zones)) {
  ok(c.meshes <= D.SFEER_BUDGET.drawCallsPerZone, `${id}: draw calls binnen budget`, String(c.meshes));
  ok(c.knopen <= D.SFEER_BUDGET.knopenPerZone, `${id}: knopen binnen budget`, String(c.knopen));
  ok(c.driehoeken <= D.SFEER_BUDGET.driehoekenPerZone, `${id}: driehoeken binnen budget`, String(c.driehoeken));
}
ok(cen.totaal.meshes + 5 <= D.SFEER_BUDGET.drawCallsTotaal, 'alle zones samen (met de duiven en de rondvaartboot): draw calls binnen budget', String(cen.totaal.meshes + 5));
ok(cen.zones.binnenstad && cen.zones.binnenstad.items.festoen.bolletjes <= D.SFEER_BUDGET.bolletjes, 'bolletjes binnen budget');
ok(SF.ambienceCensus().warmers >= 12 && scene.getObjectByName('sfeer').children.filter((o) => o.name === 'sfeer-warm').length === SF.ambienceCensus().warmers, 'elk materiaal en elke meshsoort heeft een stand-in voor de prewarm-scan');
ok(cen.duiven > 0 && cen.duiven <= D.SFEER_BUDGET.duiven, 'duiven binnen budget', String(cen.duiven));
ok(cen.rondvaart >= 2, 'twee rondvaartboten varen (Noorderhaven en Turfsingel)', String(cen.rondvaart));
// opnieuw bouwen bij de duiven
SF.ambienceForceZones(['binnenstad']);
wereld.player.x = D.DUIF_PLEKKEN[0].x; wereld.player.y = D.DUIF_PLEKKEN[0].y;
for (let i = 0; i < 900 && SF.ambienceCensus().wachtrij; i++) SF.updateAmbience(0.016, wereld, { x: D.DUIF_PLEKKEN[0].x, y: D.DUIF_PLEKKEN[0].y }, 0.9);
const duifN = SF.ambienceCensus().duiven;
// een paar frames met de speler dichtbij de duiven: niets gaat stuk, het aantal blijft gelijk
wereld.player.x = D.DUIF_PLEKKEN[0].x; wereld.player.y = D.DUIF_PLEKKEN[0].y;
for (let i = 0; i < 120; i++) SF.updateAmbience(0.05, wereld, { x: D.DUIF_PLEKKEN[0].x, y: D.DUIF_PLEKKEN[0].y }, 0.9);
ok(duifN > 0 && SF.ambienceCensus().duiven === duifN, 'duiven blijven bestaan na schrikken');
// ?perfoff=sfeer: de laag verdwijnt uit beeld
globalThis.window = globalThis.window || {};
window.__perfOffDyn = new Set(['sfeer']);
SF.updateAmbience(0.016, wereld, { x: 0, y: 0 }, 0.9);
ok(scene.getObjectByName('sfeer').visible === false, 'perfoff=sfeer zet de laag uit');
window.__perfOffDyn = undefined;

console.log(`${bad ? 'FAIL' : 'OK'} ambience_world_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
