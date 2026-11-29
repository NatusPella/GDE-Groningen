// Onderdoorgangen (bug "Europaweg: je kunt niet onder de weg door, dan kom je bovenop"):
//   - de zuivere regels van scripts/world/underpass_audit.mjs (vrije hoogte, bevindingen);
//   - hoogtekeuze op een proefkaart: wie op de straat onder een dek loopt, blijft laag, ook onder een laag dek;
//   - de leuning van een vlakke brug laat de loopvlakte van de straat eronder open (stoepen mee), maar blijft staan langs een
//     tweede rijbaan naast het dek;
//   - op de gebouwde wereld (zonder game/world of GAME_WORLD: SKIP): elk dek boven een weg heeft genoeg vrije hoogte, de
//     hoogtekeuze blijft laag, geen muur op de onderweg; de Europaweg-viaducten en -bascule hebben (bijna) geen dichte loopcellen.
//   node scripts/underpass_audit_test.mjs
import './node3d.mjs';

globalThis.requestAnimationFrame = (f) => setImmediate(f);
const A = await import('./world/underpass_audit.mjs');
const { GameMap } = await import('../game/js/mapdata.js');
const { surfaceAt } = await import('../game/js/elevation.js');
const { railingItems, resolveRailings } = await import('../game/js/bridgerails.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// --- de zuivere regels
ok(A.clearanceUnder(6, 0) === 5, 'vrije hoogte: dek op 6 m, dikte 1 m, straat op 0 m: 5 m');
ok(A.clearanceUnder(2.4, 1.7) < 0, 'een dek dat slechts 0,7 m boven zijn onderweg ligt heeft geen vrije hoogte');
ok(A.freeMinFor({ cat: 'foot' }) === A.FREE_MIN_PATH && A.freeMinFor({ cat: 'cycle' }) === A.FREE_MIN_PATH && A.freeMinFor({ cat: 'major' }) === A.FREE_MIN_CAR, 'eis per wegklasse');
ok(A.crossingFindings({ clearance: 5, stays: true, wall: false, lower: { cat: 'major' } }).length === 0, 'goede kruising: geen bevinding');
ok(A.crossingFindings({ clearance: 2.0, stays: true, wall: false, lower: { cat: 'major' } }).join() === 'laag', 'een auto onder 2,0 m: te laag');
ok(A.crossingFindings({ clearance: 2.0, stays: true, wall: false, lower: { cat: 'foot' } }).join() === 'laag', 'een voetganger onder 2,0 m: te laag (eis 2,3 m)');
ok(A.crossingFindings({ clearance: 2.4, stays: true, wall: false, lower: { cat: 'foot' } }).length === 0, 'een voetganger onder 2,4 m: genoeg');
ok(A.crossingFindings({ clearance: 5, stays: false, wall: true, lower: { cat: 'major' } }).join() === 'bovenop,muur', 'hoogtekeuze en muur worden gemeld');

// --- een proefkaart: een dek over een straat (zoals de Europaweg over de Winschoterweg)
const ramp = (x0, x1, z0, z1, k = 9) => Array.from({ length: k }, (_, i) => [x0 + (x1 - x0) * i / (k - 1), z0 + (z1 - z0) * i / (k - 1)]);
const deckRoad = (zTop) => {
  const P = [[-200, 0, 0], [-160, 0, 0], ...ramp(-120, -40, 0, zTop).map(([x, z]) => [x, 0, z]), [0, 0, zTop], [40, 0, zTop], ...ramp(56, 120, zTop, 0, 5).map(([x, z]) => [x, 0, z]), [160, 0, 0], [200, 0, 0]];
  return { pts: P.map((q) => [q[0], q[1]]), z: P.map((q) => q[2]), type: 'trunk', cat: 'major', width: 12, speed: 22, oneway: false, roundabout: false, name: 'Hoofdweg', bridge: true, layer: 1, ref: 'N99' };
};
const street = { pts: [[0, -200], [0, 200]], type: 'residential', cat: 'normal', width: 6.5, speed: 11, oneway: false, roundabout: false, name: 'Onderstraat', bridge: false };
const mapWith = (zTop) => new GameMap({ meta: { bounds: [-300, -300, 300, 300] }, roads: [deckRoad(zTop), { ...street }], buildings: [], water: [], green: [], trees: [] });
{
  const rows = A.auditRaisedCrossings(mapWith(6));
  ok(rows.length >= 1 && rows.every((r) => r.lower.name === 'Onderstraat'), 'de kruising Hoofdweg over Onderstraat wordt gevonden', JSON.stringify(rows.map((r) => r.lower.name)));
  const S = A.summarize(rows);
  ok(S.minClearance >= 4.9 && S.laag.length === 0 && S.bovenop.length === 0 && S.muur.length === 0, 'een dek op 6 m: 5 m vrij, hoogtekeuze blijft laag, geen muur', JSON.stringify(S.minClearance));
}
{
  const S = A.summarize(A.auditRaisedCrossings(mapWith(2.2)));
  ok(S.laag.length >= 1 && S.minClearance < 1.3, 'een dek op 2,2 m: te laag gemeld', JSON.stringify(S.minClearance));
}
// hoogtekeuze te voet: loop de hele straat onder het dek door (ook onder een laag dek) en blijf op de grond
for (const zTop of [6, 3, 2.2, 1.0]) {
  const map = mapWith(zTop);
  const st = { z: 0, ribbon: null };
  let max = 0, at = null;
  for (let y = -200; y <= 200; y += 0.25) for (const x of [-2.5, 0, 2.5]) { surfaceAt(map.elev, x, y, st); if (st.z > max) { max = st.z; at = [x, y]; } }
  ok(max < 0.3, `te voet onder een dek op ${zTop} m door: je blijft op de straat`, `max ${max.toFixed(2)} bij ${at}`);
}
{
  const map = mapWith(6);
  const st = { z: 0, ribbon: null };
  let max = 0;
  for (let y = -60; y <= 60; y += 0.25) { const q = map.surfaceAt(0, y, st); if (q.z > max) max = q.z; }
  ok(max < 0.3, 'map.surfaceAt: de straat onder het dek blijft op 0 m', max.toFixed(2));
}

// --- vlakke brug met een straat eronder: de leuning laat de stoep open
const flatBridge = (extra = []) => new GameMap({
  meta: { bounds: [-300, -300, 300, 300] },
  roads: [
    { pts: [[-60, 0], [60, 0]], type: 'secondary', cat: 'major', width: 8, speed: 14, oneway: false, roundabout: false, name: 'Europabrug', bridge: true, layer: 1 },
    { pts: [[0, -80], [0, 80]], type: 'residential', cat: 'normal', width: 6.5, speed: 11, oneway: false, roundabout: false, name: 'Kade', bridge: false },
    ...extra,
  ],
  buildings: [], water: [], green: [], trees: [],
});
{
  const map = flatBridge();
  const B = map.roads.find((r) => r.name === 'Europabrug');
  const items = railingItems(map, B);
  ok(items.length > 20, 'de vlakke brug heeft leuningsecties', String(items.length));
  // de leuning staat op 5,7 m van de as; de kade (6,5 m breed + 1,8 m stoep per kant) loopt er dwars onderdoor
  let blocked = 0, cells = 0;
  for (let x = -4.9; x <= 4.9; x += 0.35) for (let y = -9; y <= 9; y += 0.25) { cells++; const p = resolveRailings(x, y, 0.35, map); if (Math.hypot(p[0] - x, p[1] - y) > 0.02) blocked++; }
  ok(blocked === 0, 'de stoep van de kade onder de brug is open', `${blocked} van ${cells}`);
  // een stuk verder langs de brug (de kade is 25 m weg) staat de leuning gewoon
  let hit = 0;
  for (let x = -40; x <= -20; x += 0.25) { const p = resolveRailings(x, 5.5, 0.35, map); if (Math.hypot(p[0] - x, p[1] - 5.5) > 0.02) hit++; }
  ok(hit > 10, 'verder van de kade houdt de leuning de voetganger tegen', String(hit));
}
{
  // een straat evenwijdig aan het dek (5,3 m van de leuning, binnen het loopvlak van die straat): de leuning blijft staan
  const lone = flatBridge();
  const twin = flatBridge([{ pts: [[-60, 11], [60, 11]], type: 'residential', cat: 'normal', width: 6.5, speed: 11, oneway: false, roundabout: false, name: 'Kade', bridge: false }]);
  const a = railingItems(lone, lone.roads.find((r) => r.name === 'Europabrug')).length;
  const b = railingItems(twin, twin.roads.find((r) => r.name === 'Europabrug')).length;
  ok(a === b, 'een evenwijdige straat haalt de leuning niet weg', `${a} / ${b}`);
}

// --- de gebouwde wereld
if (!A.heeftWereld()) console.log('SKIP wereld-deel: geen game/world met index.json (zet GAME_WORLD)');
else {
  const { map, roads } = await A.laadWereld();
  const rows = A.auditRaisedCrossings(map);
  const S = A.summarize(rows);
  ok(S.crossings >= 200 && S.viaducts >= 20, 'de wereld heeft de bekende dekken boven wegen', `${S.crossings} kruisingen, ${S.viaducts} bovenwegen`);
  const nm = (r) => r.name || r.ref || r.type;
  // de Europaweg: elk viaduct vrij hoog, de onderweg begaanbaar, de hoogtekeuze laag
  const eu = rows.filter((r) => /Europaweg/.test(nm(r.upper) + nm(r.lower)));
  ok(eu.length >= 10, 'Europaweg: viaducten gevonden', String(eu.length));
  ok(eu.every((r) => r.findings.length === 0 && r.clearance >= 4.3), 'Europaweg: vrije hoogte >= 4,3 m, hoogtekeuze laag, geen muur', JSON.stringify(eu.filter((r) => r.findings.length).map((r) => [r.x, r.y, r.clearance, r.findings])));
  ok(eu.some((r) => nm(r.lower) === 'Winschoterweg'), 'Europaweg over de Winschoterweg is gemeten');
  // overal: geen sprong omhoog en geen muur; te lage plekken zijn bekend (data van de wegenbouw, niet van het spel)
  ok(S.bovenop.length === 0, 'nergens springt de hoogtekeuze van de onderweg naar het dek erboven', JSON.stringify(S.bovenop.map((r) => [nm(r.upper), r.x, r.y])));
  ok(S.muur.length === 0, 'nergens staat een muur op de onderweg', JSON.stringify(S.muur.map((r) => [nm(r.upper), r.x, r.y])));
  const KNOWN_LOW = 1; // Emmaviaduct over een servicepad (1,9 m): een datafout van de wegenbouw, bij de coordinator gemeld
  ok(S.laag.length <= KNOWN_LOW, 'hoogstens het bekende te lage dek', JSON.stringify(S.laag.map((r) => [nm(r.upper), nm(r.lower), r.x, r.y, r.clearance])));
  // vlakke bruggen: de leuning laat de straat eronder open
  const flat = await A.auditFlatBridges(map, { roadsOf: roads });
  ok(flat.length >= 40, 'vlakke bruggen met een straat eronder gevonden', String(flat.length));
  const euFlat = flat.filter((f) => /Europaweg/.test(nm(f.bridge) + nm(f.lower)) && f.cells > 0);
  ok(euFlat.length >= 8 && euFlat.every((f) => f.blocked <= 3), 'Europaweg (bascule en vaste brug): de leuning houdt de loopvlakte van Oosterkade en Oosterhaven niet tegen', JSON.stringify(euFlat.filter((f) => f.blocked > 3).map((f) => [f.x, f.y, f.blocked])));
  const swollen = flat.filter((f) => f.cells > 0 && f.blocked / f.cells > (f.lower.cat === 'foot' || f.lower.cat === 'cycle' ? 0.15 : 0.025));
  ok(swollen.length === 0, 'geen vlakke brug houdt meer dan 2,5 % (voetpad 15 %) van de straat eronder dicht', JSON.stringify(swollen.map((f) => [nm(f.bridge), nm(f.lower), f.x, f.y, f.blocked, f.cells])));
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
