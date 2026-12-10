// Laadtijd na een sprong (kwaliteitsronde 0.70, S9c, #1487): de regels die het laadscherm sneller laten sluiten zonder de buurt los te
// laten, en hun bedrading. Puur waar het kan, anders op de bron.
import fs from 'node:fs';
import './node3d.mjs';
const { roadKeyHash, workerLacksRoad } = await import('../game/js/roadsurface.js');
const { coveredDrawDue, COVERED_DRAW_MS } = await import('../game/js/loadlogic.js');

let fails = 0, n = 0;
const ok = (c, m, extra) => { n++; if (!c) { fails++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// 1. de werker kent alleen de wegen van zijn eigen kaart: een gestroomde provincieweg gaat zonder rondreis naar de hoofdthread
{
  const known = ['minor:residential:6:1,2;3,4', 'major:primary:9:10,20;30,40;50,60'];
  const hashes = new Set(known.map(roadKeyHash));
  ok(roadKeyHash('abc') === roadKeyHash('abc') && roadKeyHash('abc') !== roadKeyHash('abd'), 'de hash is vast en onderscheidt');
  ok(Number.isInteger(roadKeyHash('x')) && roadKeyHash('x') >= 0 && roadKeyHash('x') < 2 ** 32, 'de hash is een 32-bits getal zonder teken');
  ok(!workerLacksRoad(hashes, known[0]) && !workerLacksRoad(hashes, known[1]), 'een weg die de werker kent, gaat naar de werker');
  ok(workerLacksRoad(hashes, 'minor:residential:6:7000,-21000;7010,-21005'), 'een gestroomde weg die de werker niet kent, bouwt de hoofdthread meteen');
  ok(!workerLacksRoad(null, 'wat dan ook'), 'zonder lijst (werker nog niet klaar, of perfoff=werkerwegen): het oude gedrag');
  const src = read('roadsurface.js');
  ok(/workerRoadHashes = new Set\(keys\.map\(roadKeyHash\)\)/.test(src), 'roadInit en de hashlijst komen uit dezelfde keys');
  ok(/if \(r\._geoMain \|\| !roadWorkerReady\(\)\) return true;\s*\n\s*if \(!r\._geoRoad && r\._geoPending !== qualityVersion && workerLacksRoad\(workerRoadHashes, roadKey\(r\)\)\) \{ r\._geoMain = true; return true; \}/.test(src), 'roadGeometryReady vraagt de lijst vóór hij een taak verstuurt');
}

// 2. achter een dekkend laadscherm hoogstens om de COVERED_DRAW_MS een beeld; zonder scherm (of uitfadend) elke frame
{
  ok(coveredDrawDue({ covered: false, sinceDrawMs: 0 }), 'zonder laadscherm wordt elke frame getekend');
  ok(!coveredDrawDue({ covered: true, sinceDrawMs: 16 }), 'achter het scherm, kort na een beeld: niet tekenen');
  ok(coveredDrawDue({ covered: true, sinceDrawMs: COVERED_DRAW_MS }), 'achter het scherm, na COVERED_DRAW_MS: wel een beeld (uploads naar de GPU)');
  ok(coveredDrawDue({ covered: true, sinceDrawMs: Infinity }), 'het eerste beeld achter het scherm wordt getekend');
  ok(COVERED_DRAW_MS >= 100 && COVERED_DRAW_MS <= 500, 'het interval blijft kort genoeg voor de uploads', COVERED_DRAW_MS);
  const src = read('scene3d.js');
  ok(src.includes("coveredDrawDue({ covered: !perfOff('laadbeeld') && loadScreenOpaque()"), 'update3D vraagt coveredDrawDue vóór postfx.render, met een perfoff');
  ok(/if \(drawNow\) \{[\s\S]{0,80}postfx\.render\(\)/.test(src), 'postfx.render alleen als drawNow');
  ok(src.includes("!el.classList.contains('out')"), 'een uitfadend scherm (.out) telt als open beeld: dan weer elke frame');
  ok(src.includes('jumpLoading || coveredLoading ? BUILDING_BUILD_BOOST_MS * 2'), 'gebouwen krijgen achter het laadscherm het boostbudget');
  ok(read('main.js').includes('const wachtpoort = !!world.cineJumpLoading || loadHeld(world);'), 'de tegelrij krijgt achter het laadscherm het laadbudget');
}

// 3. achter het dekkende laadscherm groeit het streamingbudget mee met de frametijd; een snelle machine en de wachtpoort houden loadingMs
{
  const { budgetFor, PLAN, createFramePlanner } = await import('../game/js/streamplanner.js');
  ok(budgetFor(16, { loading: true, covered: true }) === PLAN.loadingMs, 'snelle frames achter het scherm: het gewone laadbudget');
  ok(budgetFor(50, { loading: true }) === PLAN.loadingMs, 'de wachtpoort zonder laadscherm: ongewijzigd');
  ok(Math.abs(budgetFor(100, { loading: true, covered: true }) - 100 * PLAN.coveredFrac) < 1e-9, 'een trage frame achter het scherm: een deel van de frametijd', budgetFor(100, { loading: true, covered: true }));
  ok(budgetFor(1000, { loading: true, covered: true }) === PLAN.coveredMaxMs, 'begrensd op coveredMaxMs');
  ok(budgetFor(100, { covered: true }) < PLAN.loadingMs, 'covered zonder loading verandert niets (het spel loopt in beeld)');
  const pl = createFramePlanner();
  for (let i = 0; i < 30; i++) pl.openFrame({ frameMs: 180, loading: true, covered: true });
  ok(pl.coverScale > 2 && pl.pool > PLAN.loadingMs * 2, 'de planner geeft achter het scherm een groter budget en een schaal', { s: pl.coverScale, pool: pl.pool });
  ok(pl.grant('tile', 12 * pl.coverScale) > 12, 'de tegelrij krijgt dan meer dan 12 ms');
  pl.openFrame({ frameMs: 180, loading: false });
  ok(pl.coverScale === 1, 'zonder scherm weer schaal 1');
  const src = read('scene3d.js'), main = read('main.js');
  ok(src.includes('BUILDING_BUILD_BOOST_MS * 2 * plan.coverScale') && src.includes('ROAD_BUILD_MS * 4 * plan.coverScale') && src.includes('ROAD_BUILD_MAX_PER_FRAME * 4 * plan.coverScale'), 'gebouwen en wegen schalen hun wens en aantal mee');
  ok(main.includes('covered: loadHeld(world)') && main.includes("planner.grant('tile', wachtpoort ? 12 * planner.coverScale : 3)"), 'main.js meldt het dekkende scherm en de tegelrij schaalt mee');
}

// 4. de kits met een eigen omtrek staan meteen; alleen een losse kerk of een los station wacht op zijn tegels (de Jacobikerk was een flat)
{
  const { lonelyKitItem } = await import('../game/js/ommelandlandmarks.js');
  ok(!lonelyKitItem({ k: 'church', n: 'Jacobikerk', o: [0, 0, 1, 0, 1, 1] }), 'een kerk met omtrek wacht niet');
  ok(lonelyKitItem({ k: 'church', n: 'losse kerk' }) && lonelyKitItem({ k: 'chapel' }) && lonelyKitItem({ k: 'station' }), 'een kerk, kapel of station zonder omtrek wacht op de tegels');
  ok(!lonelyKitItem({ k: 'mill' }) && !lonelyKitItem({ k: 'castle' }) && !lonelyKitItem(null), 'molens, borgen en niets wachten niet');
  const src = read('ommelandlandmarks.js');
  const first = src.indexOf('S.list = prepareLandmarks(j.items.filter((it) => !lonelyKitItem(it)), world.map);'), win = src.indexOf('await withTiles(world.map, lone.map');
  ok(first > 0 && win > first, 'de eerste lijst en de laag komen vóór het achtergrondvenster');
  ok(/if \(S\.layer\) S\.layer\.dispose\(\);\s*\n\s*S\.list = full;/.test(src), 'de volle lijst vervangt de eerste laag (geen dubbele kits)');
}

// 5. de wierde van een kit blijft pas staan als de wegen eromheen er zijn (de terp van de Jacobikerk lag over het Kerkplein)
{
  const { settleWierdes } = await import('../game/js/ommelandlandmarks.js');
  const { wierdeRadius } = await import('../game/js/landmarkkit.js');
  const kit = () => ({ kind: 'church', x: 0, y: 0, len: 40, wid: 18, angle: 0, wierde: true });
  const street = { pts: [[-80, 10], [80, 10]] };
  let tilesIn = false;
  const map = { store: null, roadsNear: () => (tilesIn ? [street] : []) };
  // (zonder tegelopslag zijn de tegels er altijd: dan beslist de wegenlijst)
  const k1 = kit(), refreshed = [];
  ok(wierdeRadius(k1) > 10, 'de proefkerk heeft een terp van formaat');
  ok(settleWierdes(map, [k1], { x: 0, y: 0 }, (p) => refreshed.push(p)) === 0 && k1.wierde && k1.wierdeSettled, 'zonder weg eromheen blijft de terp, en hij is beslist');
  const k2 = kit(); tilesIn = true;
  ok(settleWierdes(map, [k2], { x: 0, y: 0 }, (p) => refreshed.push(p)) === 1 && !k2.wierde && refreshed[0] === k2, 'een terp over een straat gaat weg en de kit wordt opnieuw getekend');
  const k3 = kit();
  ok(settleWierdes(map, [k3], { x: 5000, y: 0 }) === 0 && k3.wierde && !k3.wierdeSettled, 'ver van het focus wacht de beslissing');
  const k4 = kit();
  const storeMap = { store: { keysAround: () => ['a'], missing: () => ['a'] }, roadsNear: () => [street] };
  ok(settleWierdes(storeMap, [k4], { x: 0, y: 0 }) === 0 && k4.wierde && !k4.wierdeSettled, 'zolang de tegels rond de kit ontbreken wacht de beslissing');
  const src = read('ommelandlandmarks.js');
  ok(src.includes('settleWierdes(world.map, S.list, focus, (p) => S.layer.refresh(p))'), 'de kitlaag vraagt het elke seconde en tekent de kit opnieuw');
  ok(read('landmarklayer3d.js').includes('L.refresh = (p) =>'), 'de laag kan een kit opnieuw bouwen');
}

console.log(fails ? `laadtijd_test: ${fails} van ${n} FOUT` : `laadtijd_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
