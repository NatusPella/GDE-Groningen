// Live bussen als USP (#922): de echte busposities staan met hun dienst en lijn
// op de kaart, een gekaapte bus raakt los van de live data en wordt een gewone
// spelbus, en er spawnen geen willekeurige bussen meer zonder dienst.
//   node scripts/livebuskaart_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node3d.mjs';
const B = await import('../game/js/vehicle.js');
const M = await import('../game/js/busmap.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

const lijn = { name: 'Lijn 12 De Wadloper', ref: '12', id: 'x', stops: [] };
const echt = { id: 'live-1', line: lijn, dir: 1, s: 400, x: 150, y: -50, angle: 0.4, speed: 8, d: 160 };

t('een live bus komt met lijn en dienst op de kaart', () => {
  B.setLiveBussen({ kandidaten: () => [echt] });
  const marks = M.liveBusMarks({ x: 0, y: 0 });
  assert.equal(marks.length, 1);
  assert.equal(marks[0].label, 'Lijn 12 De Wadloper');
  assert.match(marks[0].sub, /Live bus/);
  assert.match(marks[0].sub, /Lijn 12/);
  assert.equal(marks[0].x, 150);
});

t('zonder live-bron is de laag leeg (geen verzonnen bussen)', () => {
  B.setLiveBussen(null);
  assert.deepEqual(M.liveBusMarks({ x: 0, y: 0 }), []);
});

t('een gekaapte bus raakt los van de live data', () => {
  const v = { isBus: true, liveId: 'live-1', busRun: { line: lijn, s: 400, dir: 1 } };
  assert.equal(B.detachLiveBus(v), true);
  assert.equal(v.liveId, null, 'geen live koppeling meer');
  assert.ok(v.busRun, 'de eigen dienst blijft');
  assert.equal(B.detachLiveBus(v), false, 'twee keer loskoppelen is geen fout');
  assert.match(lees('player.js'), /detachLiveBus\(v, true\)/, 'de speler koppelt hem los als hij instapt');
});

t('ook een gast die een live bus kaapt koppelt hem los (#1493): zijn instap loopt via dezelfde enterVehicle als die van wie het spel opende', () => {
  assert.match(lees('main.js'), /enter: \(l, v, w\) => Player\.prototype\.enterVehicle\.call\(l, v, w\)/, 'de bestuurhaak van coopbestuur.js is de echte instap');
  assert.match(lees('coopbestuur.js'), /haken\.enter\(proxy, v, world\)/, 'stapIn gebruikt die haak');
});

t('zonder bron vervalt het live-label van bestaande bussen', () => {
  const v = { isBus: true, liveId: 'live-1' };
  const w = { map: { roadsNear: () => [] }, player: { x: 0, y: 0 }, vehicles: [v], time: 0, clock: 12 };
  B.setLiveBussen(null);
  B.manageBusPopulation(w);
  assert.equal(v.liveId, null, 'de eigen dienst neemt het over');
});

t('de kaarten tekenen de laag en geen willekeurige bussen', () => {
  assert.match(lees('hud_panel.js'), /liveBusMarks\(player, 3, undefined, world\)/); // met world: een gast ziet de bussen van de host
  assert.match(lees('hud_panel.js'), /drawLiveBusMapIcon\(ctx, s, t\)/);
  assert.match(lees('mapview.js'), /for \(const b of liveBusMarks\(hoofdspeler\(world\), 4, undefined, world\)\)/);
  const buspop = lees('vehicle/buspop.js');
  assert.ok(!/Math\.random\(\) < 0\.25/.test(buspop), 'geen willekeurige midibus meer');
  assert.ok(!/candidates = map\.roadsNear/.test(buspop), 'geen random hoofwegbussen meer');
});

t('een gekaapte live bus blijft als Gekaapte bus op de kaart (#1493), niet als Rooster en niet als Live', () => {
  const v = { isBus: true, liveId: 'live-1', x: 30, y: 40, angle: 0, busRun: { line: lijn, s: 400, dir: 1 }, driver: null };
  assert.equal(B.detachLiveBus(v, true), true);
  assert.equal(v.gekaapt, true);
  const w = { vehicles: [v], player: { x: 0, y: 0 } };
  const m = M.gekaapteBusMarks(w);
  assert.equal(m.length, 1);
  assert.equal(m[0].soort, 'gekaapt');
  assert.match(m[0].sub, /Lijn 12/);
  assert.match(m[0].sub, /Gekaapte bus/);
  assert.deepEqual(M.roosterBusMarks(w), [], 'geen Rooster-label voor een gekaapte bus');
  v.driver = 'player';
  assert.deepEqual(M.gekaapteBusMarks(w), [], 'de bus waar je zelf in zit is je eigen stip');
  v.driver = null; v.x = 5000;
  assert.deepEqual(M.gekaapteBusMarks(w), [], 'te ver weg');
  // een bus die alleen losraakt (bron weg) is niet gekaapt
  const u = { isBus: true, liveId: 'live-2', busRun: { line: lijn, s: 1, dir: 1 } };
  B.detachLiveBus(u);
  assert.equal(u.gekaapt, undefined);
  assert.match(lees('player.js'), /detachLiveBus\(v, true\)/, 'instappen is een kaping');
  assert.match(lees('hud_panel.js'), /gekaapteBusMarks\(world, 2\)/);
  assert.match(lees('mapview.js'), /gekaapteBusMarks\(world, 4\)/);
});

console.log(`livebus_map_test: ${n}/${n} ok`);

