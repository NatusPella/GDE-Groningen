// De ene limietbron (speedlimit.js legalLimitKmh) en de plaatsing van de verkeersborden (roadsigns/placement.js).
//   node scripts/roadsigns_placement_test.mjs      (met GAME_WORLD=... ook de stappen op de echte wereld)
// Puur: geen DOM, geen echte opslag.
import './node3d.mjs';
import { legalLimitKmh, limitKmh, limitSign, cruiseCapMs, setDynamicLimit, setKomSource } from '../game/js/speedlimit.js';
import { signRecords, readRecord, RECORD_BYTES, roadSignsForMapSteps, onCarriageway } from '../game/js/roadsigns/placement.js';
import { SIGN_INDEX, SIGNS } from '../game/js/roadsigns/catalog.js';

let n = 0, fails = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) { fails++; console.log('FAIL ' + msg + (extra ? ' (' + extra + ')' : '')); } };

// 1. de standaard per wegsoort, binnen en buiten de kom (RVV 1990 art. 20-22, docs/VERKEERSBORDEN.md)
setKomSource(() => true);
ok(legalLimitKmh({ type: 'residential', speed: 11 }, 0, 0) === 30, 'woonstraat in de kom: 30');
ok(legalLimitKmh({ type: 'secondary', speed: 16 }, 0, 0) === 50, 'gebiedsontsluitingsweg in de kom: 50');
ok(legalLimitKmh({ type: 'motorway', speed: 25 }, 0, 0) === 100, 'autosnelweg: 100 (overdag, ook in de kom)');
ok(legalLimitKmh({ type: 'living_street', speed: 7 }, 0, 0) === 15, 'erf: 15');
setKomSource(() => false);
ok(legalLimitKmh({ type: 'secondary', speed: 16 }, 0, 0) === 80, 'provinciale weg buiten de kom: 80');
ok(legalLimitKmh({ type: 'unclassified', speed: 11 }, 0, 0) === 60, 'erftoegangsweg buiten de kom: 60');
ok(legalLimitKmh({ type: 'trunk', speed: 22 }, 0, 0) === 100, 'autoweg buiten de kom: 100');
// 2. maxspeed (OSM, de infra-agent) wint van de standaard; een dynamische limiet (matrixborden) wint van alles
ok(legalLimitKmh({ type: 'secondary', speed: 16, maxspeed: 70 }, 0, 0) === 70, 'maxspeed wint van de standaard');
setDynamicLimit((r) => (r.type === 'motorway' ? 80 : 0));
ok(legalLimitKmh({ type: 'motorway', speed: 25, maxspeed: 100 }, 0, 0) === 80, 'een matrixbord met 80 wint van maxspeed');
ok(legalLimitKmh({ type: 'secondary', speed: 16 }, 0, 0) === 80, 'zonder dynamische limiet op die weg: de standaard');
setDynamicLimit(null);
// 3. de kom per weg (road.kom) wint van de plaatscirkel; zonder plaatsdata een schatting uit het tempo
ok(legalLimitKmh({ type: 'secondary', speed: 16, kom: true }, 0, 0) === 50, 'road.kom wint van de plaatsbron');
setKomSource(() => null);
ok(legalLimitKmh({ type: 'secondary', speed: 14 }, 0, 0) === 50, 'zonder plaatsdata: een langzame hoofdweg ligt in de kom');
ok(legalLimitKmh({ type: 'secondary', speed: 22 }, 0, 0) === 80, 'zonder plaatsdata: een snelle hoofdweg ligt buiten de kom');
// 4. een weg zonder soort: het oude gedrag (zijn eigen tempo op 5 km/h)
ok(legalLimitKmh({ speed: 13.9 }, 0, 0) === 50 && limitKmh({ speed: 8.3 }) === 30 && limitKmh(null) === 0, 'weg zonder soort: eigen tempo');
ok(legalLimitKmh({ type: 'service', speed: 6 }, 0, 0) === 0, 'dienstweg: geen limiet, geen bord, geen boete');
// 5. dezelfde bron voor het bordje bij de meter en het tempo van de AI
setKomSource(() => true);
const sec = { type: 'secondary', speed: 16 };
ok(limitSign({ road: sec, x: 0, y: 0, speedMs: 10 }).kmh === 50 || limitSign({ road: sec, x: 0, y: 0, speedMs: 10 }).limit === 50, 'het bordje bij de meter toont de wettelijke limiet', JSON.stringify(limitSign({ road: sec, x: 0, y: 0, speedMs: 10 })));
ok(Math.abs(cruiseCapMs(sec, 0, 0) - 50 / 3.6) < 1e-9, 'de AI rijdt in de kom niet harder dan 50');
ok(cruiseCapMs({ type: 'residential', speed: 6 }, 0, 0) === 6, 'de AI rijdt langzamer als de weg dat vraagt');
setKomSource(null);

// 6. de compacte opslag: 12 bytes per bord, cm-positie, hoek in 256 stappen, onderrand in dm
const list = [{ id: 'A1-50', x: 1234.567, y: -987.654, a: 1.234, clear: 2.2 }, { id: 'B6', x: -5, y: 7, a: -2.5, clear: 1.5 }, { id: 'GEEN', x: 0, y: 0, a: 0, clear: 1 }];
const r = signRecords(list), dv = new DataView(r.buf);
ok(r.count === 2 && r.buf.byteLength === 3 * RECORD_BYTES && RECORD_BYTES === 12, 'onbekende codes vallen weg, 12 bytes per bord');
const a0 = readRecord(dv, 0), a1 = readRecord(dv, 1);
ok(SIGNS[a0.t].id === 'A1-50' && Math.abs(a0.x - 1234.57) < 0.006 && Math.abs(a0.y + 987.65) < 0.006, 'positie op de cm');
ok(Math.abs(a0.a - 1.234) < Math.PI / 128 + 1e-9 && Math.abs(Math.atan2(Math.sin(a1.a + 2.5), Math.cos(a1.a + 2.5))) < Math.PI / 128 + 1e-9, 'hoek op 1,4 graden');
ok(a0.clear === 2.2 && a1.clear === 1.5, 'onderrand op de dm');

// 7. de echte wereld (alleen-lezen): deterministisch, het budget van signs3d.js, elke code bekend
const { loadGameWorld } = await import('./worldload.mjs');
const drain = (g) => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const roadSignsForMap = (m) => drain(roadSignsForMapSteps(m));
const T = await loadGameWorld().catch(() => null);
if (!T) console.log('geen game/world: de echte-wereldstappen zijn overgeslagen');
else {
  const map = T.world.map || T.world;
  const L1 = roadSignsForMap(map);
  map.junctionVer = (map.junctionVer || 0) + 1;
  const L2 = roadSignsForMap(map);
  ok(L1 !== L2 && L1.length === L2.length && L1.every((s, i) => s.id === L2[i].id && s.x === L2[i].x && s.y === L2[i].y), 'dezelfde kaart geeft dezelfde borden (Samen spelen)');
  ok(L1.every((s) => SIGN_INDEX.has(s.id)), 'elke code staat in de catalogus');
  ok(L1.every((s) => s.clear >= 1.5 && s.clear <= 3.5), 'onderrand 1,5 m (berm) tot 2,2 m (voetpad), een gestapeld bord hoger');
  // het budget: hoeveel borden staan er hoogstens binnen het bereik van signs3d.js
  const { SIGN_REACH, SIGN_CAP } = await import('../game/js/roadsigns/signs3d.js');
  let worst = 0;
  const cells = new Map();
  for (const s of L1) { const k = Math.floor(s.x / SIGN_REACH) + ',' + Math.floor(s.y / SIGN_REACH); cells.set(k, (cells.get(k) || 0) + 1); }
  for (const k of cells.keys()) {
    const [i, j] = k.split(',').map(Number);
    let sum = 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) sum += cells.get((i + di) + ',' + (j + dj)) || 0;
    worst = Math.max(worst, sum);
  }
  ok(worst <= SIGN_CAP, 'het drukste stuk past binnen het budget van signs3d.js (3x3 cellen van ' + SIGN_REACH + ' m, een bovengrens)', worst + ' <= ' + SIGN_CAP);
  // fietspad: G11 3 m na het begin van een vrijliggend fietspad bij een weg van 60 of meer, rechts van de fietser, 2,2 m onderrand
  const fp = L1.filter((s) => s.rule === 'fietspad');
  console.log('  fietspadborden (G11): ' + fp.length);
  ok(fp.every((s) => s.id === 'G11' && s.clear === 2.2 && s.road.cat === 'cycle'), 'G11 staat alleen op een fietspad, met 2,2 m onderrand');
  ok(fp.every((s) => !onCarriageway(map, s.x, s.y)), 'geen G11 op een rijbaan of fietspad');
  ok(fp.length <= 400, 'het fietspadbord blijft schaars (hooguit 400 in de provincie)', String(fp.length));
  const types = new Set(L1.map((s) => s.id));
  ok(types.size <= 64, 'hooguit 64 bordsoorten tegelijk (de atlas heeft 128 cellen: voor en achter)', String(types.size));
  console.log(`  (${L1.length} borden, ${types.size} soorten, drukste stuk ${worst})`);
}
console.log(fails ? `${fails} van ${n} FOUT` : `roadsigns_placement_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
