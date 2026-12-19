// node scripts/meshloopscan_test.mjs: de statische scan op losse meshes in lussen (scripts/perf/meshloopscan.mjs, #1039).
import { scanSource, scanTree, SKIP } from './perf/meshloopscan.mjs';
let fail = 0;
const ok = (name, c) => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}`); };

const loose = 'for (let i = 0; i < n; i++) {\n  const m = new THREE.Mesh(geo, mat);\n  g.add(m);\n}';
ok('een lus met een nieuwe mesh is een treffer', scanSource(loose).length === 1 && scanSource(loose)[0].line === 1);
ok('een lus met InstancedMesh is geen treffer', scanSource('for (let i = 0; i < n; i++) {\n  const m = new THREE.InstancedMesh(geo, mat, n);\n  new THREE.Mesh(a, b); g.add(m);\n}').length === 0);
ok('een lus met mergeGeometries is geen treffer', scanSource('for (const s of x) {\n  new THREE.Mesh(mergeGeometries(p), mat); g.add(m);\n}').length === 0);
ok('commentaar is geen lus', scanSource('// for (const s of x) {\nnew THREE.Mesh(a, b); g.add(m);').length === 0);
ok('forEach telt ook', scanSource('items.forEach((p) => {\n  const m = new THREE.Mesh(a, b);\n  scene.add(m);\n});').length === 1);
ok('een mesh buiten een lus is geen treffer', scanSource('const m = new THREE.Mesh(a, b);\ng.add(m);').length === 0);
ok('missiemodules vallen af', SKIP.test('game/js/missiedecor.js') && SKIP.test('game/js/heist.js') && !SKIP.test('game/js/scene3d.js'));

// de echte boom: de scan loopt, de stadsmodules blijven onder een bovengrens (een regressieschutter: nieuwe herhaalde meshes in de stad vallen op)
const t0 = performance.now();
const hits = scanTree();
const ms = performance.now() - t0;
const files = new Set(hits.map((h) => h.file));
console.log(`meetpunt: ${hits.length} lussen in ${files.size} bestanden (scan ${ms.toFixed(0)} ms)`);
ok('de scan vindt de bekende gevallen', hits.length > 5 && files.has('game/js/models3d_vehicles.js'));
ok('stadslussen met losse meshes: bovengrens 97 (nu 97; hoger kan alleen met reden; 48 -> 53 door de samenvoeging van ca. 40 branches op 22-11, zie docs/MAIN-GEZOND-22-11.md; 53 -> 54 gate 0.65: eenmalige bouwlussen van verhaalrekwisieten in storyprops.js (5) en monumentkits3d.js (2), geen per-beeld-kosten; 54 -> 58 integratie 0.66: eenmalige bouwlussen van 2 tot 4 stuks in de tankwagen (vettruck: wielen, spiegels, LOD-niveaus), de heli en de deuren (objecten-aaa) en de LOD-niveaus van registerprops in storyprops.js, allemaal bij het bouwen en gecachet; 58 -> 61 releasecheck 0.67: eenmalige bouwlussen van 2 stuks in oudwoude.js (kerkhofmuur en kroon, een gesloten set die alleen in de afscheidsscène staat) en 2 in stationtravel.js (de palen en de bogen van de treinreis, bij het bouwen); 61 -> 84 rode tests 0.67 (30-11): eenmalige bouwlussen van het voetbalwerk van 29-11 (footballpitch3d: doelen, palen, netten en lijnen 9, footballmarks3d, footballscene, soccerfield3d, arenacrowd3d, pitchputt, fierljep), de vliegtuig- en heliprops (aircraftfx3d, plane3d, helirun, werktuigen3d 5), roadclosures3d, headphones en geheimen, allemaal bij het bouwen of bij het starten van een scène en gecachet, geen per-beeld-kosten; 84 -> 86 CI-triage 13-12: eenmalige bouwlussen in divefx3d.js (de drie duikmeshes in een groep, #1578) en poolwater.js (vier ringen van de zwembadgolfjes), beide bij het bouwen en gecachet; 86 -> 92 derde merge-ronde 19-12: drie eenmalige warm-uplijsten van twee of drie meshes (ambience3d.js, interiorbuild3d.js, interior_door_cue3d.js), de draaiers per kunstzone (kunst3d.js, hooguit enkele per zone, bij het bouwen en gecachet) en een lus in models3d_vehicles.js en railway3d.js (eenmalig bij het bouwen); 92 -> 97 later in de ronde: aanhangerlive.js, ticketmachines3d.js en drie lampenrijen van airfield3d.js (eenmalig bij het bouwen van een veld; omzetten naar InstancedMesh volgt)', hits.length <= 97);
ok('de scan is snel (onder 3 s)', ms < 3000);
console.log(fail ? `${fail} FAILED` : 'all ok');
process.exit(fail ? 1 : 0);
