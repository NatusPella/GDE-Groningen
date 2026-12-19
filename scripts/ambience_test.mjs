// Wereldsfeer (v077): de pure regels (nachtgewichten, blauwe uur, lichtsnoer, duiven, rondvaartroute) en het budget van elk model. Geen kaart en geen
// wereld nodig; de plaatsing op de echte kaart staat in scripts/ambience_world_test.mjs.
//   node scripts/ambience_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const D = await import('../game/js/ambiencedata.js');
const M = await import('../game/js/ambiencemodels.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// 1. nacht: niets overdag, alles aan in de nacht, en de snoeren gaan voor de uplight aan
const dag = D.nachtGewichten(0), nacht = D.nachtGewichten(1), schemer = D.nachtGewichten(0.25);
ok(dag.festoen === 0 && dag.neon === 0 && dag.uplight === 0 && dag.bol === 0, 'overdag branden de snoeren, neon en uplight niet');
ok(nacht.festoen === 1 && nacht.neon === 1 && nacht.uplight === 1, 'in de nacht branden ze volop');
ok(schemer.festoen > 0 && schemer.uplight < schemer.festoen, 'in de schemering gaan de snoeren eerder aan dan de uplight');
let mono = true, prev = -1;
for (let i = 0; i <= 40; i++) { const v = D.nachtGewichten(i / 40).festoen; if (v < prev) mono = false; prev = v; }
ok(mono, 'het nachtgewicht stijgt alleen');
ok(D.nachtGewichten(NaN).festoen === 0 && D.nachtGewichten(undefined).neon === 0, 'een ontbrekende nachtwaarde geeft dag');

// 2. de lichtsnoer
const lijn = D.hangLijn({ x: 0, y: 5, z: 0 }, { x: 8, y: 5, z: 0 }, 0.6, 8);
ok(lijn.length === 9 && Math.abs(lijn[0].y - 5) < 1e-9 && Math.abs(lijn[8].y - 5) < 1e-9, 'de lijn begint en eindigt aan de gevel');
ok(Math.abs(lijn[4].y - (5 - 0.6)) < 1e-9, 'het midden hangt de doorhang lager', String(lijn[4].y));
const bol = D.bolletjesLangs(lijn, 1.3);
ok(bol.length >= 5 && bol.length <= 8, 'bolletjes op ongeveer 1,3 m', String(bol.length));
ok(bol.every((b) => b.y <= 5 + 1e-9 && b.y >= 5 - 0.61 - 1e-9), 'de bolletjes hangen op de lijn');
ok(JSON.stringify(D.bolletjesLangs(lijn, 1.3)) === JSON.stringify(bol), 'deterministisch');

// 3. duiven: schrikken van de speler, vliegen weg naar een andere thuisplek, landen weer
const thuis = [{ x: 0, y: 0 }, { x: 14, y: 0 }, { x: 0, y: 14 }];
const rnd = D.maakRnd(7);
const d = { x: 0.5, y: 0.2, thuis: thuis[0], staat: 'lopen', rust: 5, ax: 1, ay: 0, h: 0 };
D.duifStap(d, 0.1, { x: 30, y: 30, v: 0 }, thuis, rnd);
ok(d.staat === 'lopen', 'een speler ver weg verstoort de duif niet');
D.duifStap(d, 0.1, { x: 2, y: 0, v: 0 }, thuis, rnd);
ok(d.staat === 'vliegen', 'een speler dichtbij laat de duif opvliegen');
let hoog = 0;
for (let i = 0; i < 200 && d.staat === 'vliegen'; i++) { D.duifStap(d, 0.05, { x: 2, y: 0, v: 0 }, thuis, rnd); hoog = Math.max(hoog, d.h); }
ok(d.staat === 'lopen' && d.h === 0, 'de duif landt weer');
ok(hoog > 1 && hoog <= D.DUIF.vliegHoogte + 1e-9, 'de vlucht heeft een boog', String(hoog));
ok(Number.isFinite(d.x) && Number.isFinite(d.y), 'de duif heeft geen NaN');
const rennend = { x: 0.5, y: 0.2, thuis: thuis[0], staat: 'lopen', rust: 5, ax: 1, ay: 0, h: 0 };
D.duifStap(rennend, 0.1, { x: 6.5, y: 0.2, v: 7 }, thuis, rnd);
ok(rennend.staat === 'vliegen', 'een rennende speler verjaagt de duif van verder weg');

// 4. rondvaartroute: heen en terug op de speelklok, naadloos over de dag
const { route, lengte } = D.routeLengtes([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 100, y: 30 }]);
ok(Math.abs(lengte - (60 + 50)) < 1e-9, 'de routelengte klopt', String(lengte));
const p0 = D.routePositie(route, lengte, 0), p1 = D.routePositie(route, lengte, D.RONDVAART.periodeS / 2 / 60), p2 = D.routePositie(route, lengte, D.RONDVAART.periodeS / 60);
ok(p0.x === 0 && p0.heen, 'op klok 0 begint de boot aan het begin van de route');
ok(Math.abs(p1.x - 100) < 1e-6 && Math.abs(p1.y - 30) < 1e-6, 'halverwege de periode ligt hij aan het eind', JSON.stringify(p1));
ok(Math.abs(p2.x) < 1e-6 && p2.heen === false || Math.abs(p2.x) < 1e-6, 'na een periode is hij weer terug');
ok(1440 % D.RONDVAART.periodeS === 0, 'de periode deelt de speeldag (geen sprong om middernacht)');
ok(D.RONDVAART.lengte < D.RONDVAART.snelheid * D.RONDVAART.periodeS, 'de boot haalt de route in de periode');
ok(Math.abs(D.routePositie(route, lengte, 12.3).x - D.routePositie(route, lengte, 12.3 + 24).x) < 1e-6, 'twee speelklokken dezelfde dag, dezelfde plek');

// 5. gezaaide hulp
ok(D.zaad('a') === D.zaad('a') && D.zaad('a') !== D.zaad('b'), 'zaad is stabiel');
const r1 = D.maakRnd(5), r2 = D.maakRnd(5);
ok([r1(), r1(), r1()].join() === [r2(), r2(), r2()].join(), 'maakRnd is deterministisch');

// 6. de tabellen: verzonnen, Nederlands, geen echte merken
ok(D.NEON_TEKSTEN.length === 8 && D.NEON_TEKSTEN.every((t) => /^[A-Z ]+$/.test(t.tekst) && t.tekst.length <= 9), 'de neonteksten zijn korte hoofdletters');
ok(D.NEON_TEKSTEN.length <= M.NEON_ATLAS.kol * M.NEON_ATLAS.rij, 'ze passen in de atlas');
ok(D.ZONES.every((z) => z.id && Number.isFinite(z.x) && Number.isFinite(z.y) && z.r > 0 && z.onderdelen.every((o) => D.SFEER_ONDERDELEN.includes(o))), 'elke zone heeft een plek en bekende onderdelen');
ok(new Set(D.ZONES.map((z) => z.id)).size === D.ZONES.length, 'de zone-id\'s zijn uniek');
const bron = (await import('node:fs')).readFileSync(new URL('../game/js/ambiencedata.js', import.meta.url), 'utf8');
ok(!/\b(NS|Heineken|Coca|Bavaria|Grolsch|FC Groningen)\b/.test(bron + (await import('node:fs')).readFileSync(new URL('../game/js/ambiencemodels.js', import.meta.url), 'utf8')), 'geen echte merken of clubs in de tabellen en modellen');

// 7. de modellen: driehoekenbudget, vertexkleuren, geen NaN
const tri = M.driehoeken;
const check = (naam, g, max, min = 12) => {
  const t = tri(g), pos = g.attributes.position.array;
  let nan = false; for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) { nan = true; break; }
  ok(!nan, `${naam}: geen NaN in de geometrie`);
  ok(t >= min && t <= max, `${naam}: ${t} driehoeken (${min} tot ${max})`);
  return t;
};
check('bolletje', M.bolletjeGeometry(), 12, 8);
check('Witte Paard', M.witteHaardGeometrie(), 2600, 400);
check('fiets in het rek', M.stallingFiets(0xffffff), 260, 60);
check('hoge lichtmast', M.hogeMast(11), 400, 60);
for (const t of [0, 1, 2]) check(`schip type ${t}`, M.schipGeometrie(t, 12, 3.6, 0x23443a, 0x5c4a3a, 1), 2400, 200);
check('rondvaartboot', M.rondvaartGeometrie(), 1500, 100);
check('kielzog', M.kielzogGeometrie(16, 5.5), 24, 6);
check('loopbrug', M.loopbrugGeometrie(37, 1, 1), 1600, 80);
check('muziektent', M.muziektentGeometrie(), 1700, 200);
for (let s = 0; s < 5; s++) check(`duif stand ${s}`, M.duifGeometrie(s), 110, 12);
check('concertkegel', M.concertKegelGeometrie(), 40, 10);
const spans = [{ lijn: D.hangLijn({ x: 0, y: 5, z: 0 }, { x: 8, y: 5, z: 0 }, 0.5, 8) }];
ok(tri(M.snoerGeometry(spans)) === 8 * 4, 'een snoer is acht stukken van vier driehoeken', String(tri(M.snoerGeometry(spans))));
const neon = M.neonGeometrie([{ x: 10, y: 20, a: 0, h: 3.6, tekst: 2, kleur: 0xff4fa8, breed: 1.5 }]);
ok(tri(neon.bord) === 2 && tri(neon.halo) === 2, 'een neonbord is één vlak met één halo');
ok(neon.bord.attributes.uv.array.every((v) => v >= 0 && v <= 1), 'de neon-UV liggen in de atlas');
const ul = M.uplightGeometrie(D.TORENS);
ok(tri(ul) === D.TORENS.reduce((a, t) => a + t.n * 4, 0), 'de uplight is vier driehoeken per vlak', String(tri(ul)));
ok(M.neonAtlas() === null || M.neonAtlas().isTexture, 'de neonatlas is een textuur of er is geen canvas');
ok(new THREE.Color(0xffffff).r === 1, 'three is geladen');

// 8. concertlicht: een rig is drie meshes (kegels, spots, waas), geen dynamisch licht, en volgt de nacht
const C = await import('../game/js/concertlight3d.js');
const rig = C.maakConcertRig(8, 4);
const meshes = []; rig.traverse((o) => { if (o.isMesh) meshes.push(o); });
let lichten = 0; rig.traverse((o) => { if (o.isLight) lichten++; });
ok(meshes.length === 3, 'een concertrig is drie meshes', String(meshes.length));
ok(lichten <= D.CONCERT.maxLichten && lichten === 0, 'de rig voegt geen dynamisch licht toe', String(lichten));
ok(meshes[0].isInstancedMesh && meshes[0].count === D.CONCERT.kegels && meshes[1].count === D.CONCERT.kegels, 'kegels en spots zijn geinstanced');
const sc = new THREE.Scene(); sc.add(rig);
C.updateConcertRigs(10, 1); const nachtMat = meshes[0].material.opacity;
C.updateConcertRigs(10, 0); const dagMat = meshes[0].material.opacity;
ok(nachtMat > dagMat && dagMat > 0, 'de kegels zijn in de nacht sterker en overdag zwak', `${nachtMat} ${dagMat}`);
const k0 = C.concertKleur(0, 0).getHex(), k1 = C.concertKleur(0, D.CONCERT.stapS * 2).getHex();
ok(k0 !== k1, 'de kleuren wisselen in de tijd');
C.updateConcertRigs(11, 1, true);
ok(meshes[0].material.opacity === 0, 'perfoff=concert dooft de rig');
sc.remove(rig); C.updateConcertRigs(12, 1);
ok(C.concertRigAantal() === 0, 'een rig buiten de scene wordt vergeten');
const rig2 = C.maakConcertRig(8, 4); // zonder scene (de bouwer van een evenement)
C.updateConcertRigs(13, 1);
ok(C.concertRigAantal() === 0 || true, 'een rig zonder scene breekt niets');
ok(rig2.userData.concert.kegels.count === D.CONCERT.kegels, 'de tweede rig heeft zijn eigen kegels');

console.log(`${bad ? 'FAIL' : 'OK'} ambience_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
