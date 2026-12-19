// Samen spelen (#1564): de pure regels van de snackwagen van een gast (fjordgast.js) en de volger van zijn wagen bij de anderen
// (coopduelvoertuig.js, soort 'snackwagen'): meerdere gasten tegelijk, wegvallen en later aansluiten, zonder venster en zonder three.js.
//   node scripts/coop/fjordgast_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../node3d.mjs';

const F = await import('../../game/js/fjordgast.js');
const V = await import('../../game/js/coopduelvoertuig.js');
const D = await import('../../game/js/coopduel.js');
const G = await import('../../game/js/coopgast.js');
const B = await import('../../game/js/coopbezig.js');
const S = await import('../../game/js/coopstatus.js');

let n = 0, fails = 0;
const t = (naam, f) => { try { f(); n++; console.log('  ok ' + naam); } catch (e) { fails++; n++; console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 5).join('\n   ')); } };

t('de Fjord staat voor een gast op werkt, met een naam voor de anderen en als lokale activiteit', () => {
  assert.equal(S.samenStatus('minigame', 'pg_foodtruck'), 'werkt');
  assert.ok(G.GAST_ACTIVITEITEN.has('pg_foodtruck'));
  assert.equal(B.BEZIG_NAAM.pg_foodtruck, 'Snackwagen open');
  assert.equal(B.bezigId('pg_foodtruck'), 'pg_foodtruck');
  assert.equal(G.bezigEvent('pg_foodtruck').a, 'pg_foodtruck');
  assert.ok(!G.LICHAAM_LOKAAL.has('pg_foodtruck'), 'zijn lichaam blijft bij het luik staan, alleen de wagen is lokaal');
  assert.ok(S.SAMEN_KAN_REGEL.length > 0);
});

t('gastFjordReden: elke weigering heeft een Nederlandse reden, anders mag hij', () => {
  assert.match(F.gastFjordReden({}), /geen snackwagen/);
  assert.match(F.gastFjordReden({ wagen: true, kwijt: true }), /kwijt/);
  assert.match(F.gastFjordReden({ wagen: true, wanted: 1 }), /politie/);
  assert.match(F.gastFjordReden({ wagen: true, inVoertuig: true }), /uit/);
  assert.match(F.gastFjordReden({ wagen: true, bezig: true }), /bezigheid/);
  assert.equal(F.gastFjordReden({ wagen: true }), null);
});

t('segmentHoek: de wagen staat in de rijrichting van het dichtstbijzijnde wegstuk', () => {
  const pts = [[0, 0], [10, 0], [10, 10]];
  assert.equal(F.segmentHoek(pts, 5, 1), 0);
  assert.ok(Math.abs(F.segmentHoek(pts, 11, 6) - Math.PI / 2) < 1e-9);
  assert.equal(F.segmentHoek(null, 0, 0), 0); assert.equal(F.segmentHoek([[1, 1]], 0, 0), 0);
});

t('een virtuele klant komt na zijn aankomsttijd aan en is geen voetganger van de wereld', () => {
  const k = F.maakVirtueleKlant(3);
  assert.ok(F.isVirtueleKlant(k)); assert.ok(!F.isVirtueleKlant({ state: 'guard' })); assert.ok(!F.isVirtueleKlant(null));
  assert.equal(F.virtueleKlantStap(k, 1), false); assert.equal(F.virtueleKlantStap(k, 1), false); assert.equal(F.virtueleKlantStap(k, 1.5), true);
  assert.equal(F.virtueleKlantStap({ state: 'guard' }, 9), false, 'een echte voetganger loopt zelf');
  const rnd = F.maakVirtueleKlant(undefined, () => 0.5);
  assert.ok(rnd.aankomstIn >= F.KLANT_AANKOMST_S[0] && rnd.aankomstIn <= F.KLANT_AANKOMST_S[1]);
});

t('het luik sluit voor wie wegloopt', () => {
  assert.equal(F.gastLuikDicht(0, 0, 3, 4), false); assert.equal(F.gastLuikDicht(0, 0, 30, 40), true);
  assert.equal(F.gastLuikDicht(NaN, 0, 3, 4), true, 'een kapotte stand sluit het luik');
});

t('de speldag van een gast is die van de wereld waar hij in speelt (coopDag), anders zijn eigen kalender', () => {
  assert.equal(F.gastKalenderDag({ coopDag: 12, calendar: { day: 3 } }), 12);
  assert.equal(F.gastKalenderDag({ calendar: { day: 3 } }), 3);
  assert.equal(F.gastKalenderDag({}), null);
});

t('meerdere gasten tegelijk: elke gast heeft zijn eigen wagen als volger bij de host, zonder elkaar te storen', () => {
  const w = { vehicles: [] };
  const a = V.duelPoseHost(w, 1, V.duelPoseEvent('snackwagen', 10, 20, 0.5, 0), 100);
  const b = V.duelPoseHost(w, 2, V.duelPoseEvent('snackwagen', 40, 50, 1.5, 0), 100);
  assert.ok(a && b && a !== b && a.isFoodtruck && b.isFoodtruck && w.vehicles.length === 2);
  assert.equal(a.driver, 'moored'); assert.ok(a.ghost && a.missionCar && a.scripted);
  V.duelPoseHost(w, 1, V.duelPoseEvent('snackwagen', 11, 21, 0.5, 0), 100.1);
  assert.equal(w.vehicles.length, 2, 'dezelfde wagen, geen tweede');
  assert.deepEqual([a.x, a.y], [11, 21]); assert.deepEqual([b.x, b.y], [40, 50]);
});

t('een gast sluit later aan met zijn wagen: de anderen zien hem vanaf dat moment, ook als een ander al een soort duelvoertuig heeft', () => {
  const w = { vehicles: [] };
  V.duelPoseHost(w, 1, V.duelPoseEvent('skutsje', 1, 2, 0, 0), 10);
  const late = V.duelPoseHost(w, 3, V.duelPoseEvent('snackwagen', 5, 6, 0, 0), 50);
  assert.ok(late && late.isFoodtruck && w.vehicles.length === 2);
});

t('wegvallen: een gast zonder pose van 2,5 s verliest zijn wagen bij de anderen; zijn eigen pose "weg" ook, de ander blijft staan', () => {
  const w = { vehicles: [] };
  V.duelPoseHost(w, 1, V.duelPoseEvent('snackwagen', 1, 1, 0, 0), 10);
  V.duelPoseHost(w, 2, V.duelPoseEvent('snackwagen', 2, 2, 0, 0), 12);
  assert.equal(V.duelVolgersOpruim(w, 12.6), 1, 'slot 1 zweeg te lang (verbinding weg)');
  assert.equal(w.vehicles.length, 1);
  assert.equal(V.duelPoseHost(w, 2, V.duelPoseEvent(null), 12.7), null);
  assert.equal(w.vehicles.length, 0);
});

t('een onzinpose wordt genegeerd: buiten de kaart of zonder getallen maakt geen wagen', () => {
  const w = { vehicles: [] };
  assert.equal(V.duelPoseHost(w, 1, { k: 'duelpose', s: 'snackwagen', x: 1e9, y: 0, a: 0, v: 0 }, 1), null);
  assert.equal(V.duelPoseHost(w, 1, { k: 'duelpose', s: 'snackwagen', x: 'a', y: 0, a: 0 }, 1), null);
  assert.equal(V.duelPoseHost(w, 1, { k: 'duelpose', s: 'tank', x: 0, y: 0, a: 0 }, 1), null);
  assert.equal(w.vehicles.length, 0);
});

t('de eigen wagen van een gast is geen tweede voertuig van de host: de dubbele volger valt weg', () => {
  const eigen = { x: 10, y: 10, isFoodtruck: true };
  const lijst = [{ soort: 'bakkie', x: 10.5, y: 10 }, { soort: 'bakkie', x: 80, y: 80 }, { soort: 'boot', x: 10, y: 10 }];
  const uit = V.zonderEigenVolger(lijst, eigen);
  assert.equal(uit.length, 2); assert.ok(!uit.some((q) => q.soort === 'bakkie' && q.x === 10.5));
});

t('de vlag eigen wagen houdt hem kort vast en wist hij weer (stopt met de sessie)', () => {
  const w = { time: 5 };
  assert.equal(D.eigenWagen(w), false);
  D.zetEigenWagen(w); assert.equal(D.eigenWagen(w), true);
  w.time += D.WAGEN_HOUD_S + 0.1; assert.equal(D.eigenWagen(w), false, 'zonder verversing vervalt hij zelf');
  D.zetEigenWagen(w); D.wisEigenWagen(w); assert.equal(D.eigenWagen(w), false);
});

t('in de bron: de stappen van een gast zijn per speler (geen hostpad) en de sessie-stop ruimt de wagen op', () => {
  const b = (p) => fs.readFileSync(new URL('../../game/js/' + p, import.meta.url), 'utf8');
  const pg = b('postgame.js'), ft = b('pg_foodtruck.js'), cn = b('coopnet.js');
  assert.match(pg, /gastWagenStap\(dt, w, r\)/); assert.match(pg, /FJORD_BEZIG/);
  assert.match(ft, /maakVirtueleKlant/); assert.match(ft, /zetGastWagen/);
  assert.match(cn, /duelLokaal\(world\) \|\| eigenWagen\(world\)/); assert.match(cn, /wisEigenWagen\(world\)/);
});

console.log(`fjordgast_test: ${n - fails}/${n} ${fails ? 'MISLUKT' : 'ok'}`);
process.exit(fails ? 1 : 0);
