// Test for scripts/wiebelwerk_audit.mjs and the Wiebelwerk facade (storyfacades.js): synthetic cases for every finding, the facade table, and
// (when game/world exists) the real place: the building is where the story puts it, no lawn under it, the bridge near it.
//   node scripts/wiebelwerk_test.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import './node3d.mjs';
import { placeFindings, floorFindings, bridgeFindings, runWorld } from './wiebelwerk_audit.mjs';
import { STORY_FACADES, storyFacadeOf, WIEBELWERK_GID, WIEBELWERK_GREEN, KIT_FLOOR_LIFT } from '../game/js/storyfacades.js';
import { STORY_BUILDINGS } from '../game/js/interiorkinds.js';
import { REAL_SETS } from '../game/js/realsets.js';
import { worldDirUrl } from './lib/worldlocator.mjs';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const sq = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const bld = (o = {}) => ({ gid: WIEBELWERK_GID, pts: sq(0, 0, 20, 10), ...o });
const road = (pts, o = {}) => ({ gid: 1, pts, cat: 'major', type: 'secondary', width: 8, ...o });

// the facade table: the story building has a name, a shop kind of the shop kit and a readable sign
{
  const f = storyFacadeOf({ gid: WIEBELWERK_GID });
  ok(f && f.name === 'Wiebelwerk', 'het Wiebelwerk-pand heeft een gevel met de verzonnen naam');
  ok(f.sign === WIEBELWERK_GREEN, 'het bord heeft het huisgroen');
  ok(storyFacadeOf({ gid: 5 }) === null && storyFacadeOf(null) === null, 'een ander pand heeft geen verhaalgevel');
  ok(Object.keys(STORY_FACADES).every((g) => STORY_BUILDINGS[g]), 'elke verhaalgevel hoort bij een verhaalpand (STORY_BUILDINGS)');
  ok(REAL_SETS.kantoor.fixed.some((x) => x.gid === WIEBELWERK_GID), 'het kantoor van de scenes is hetzelfde pand');
  const names = Object.values(STORY_FACADES).map((x) => x.name);
  ok(names.every((x) => /^[A-Z][a-z]+$/.test(x)), 'alleen verzonnen namen: ' + names.join(','));
}
// the kit floor lies above the ground
ok(KIT_FLOOR_LIFT >= 0.02, 'de kitvloer ligt boven de grond', String(KIT_FLOOR_LIFT));
// place
{
  const stories = { [WIEBELWERK_GID]: { place: 'wiebelwerk' } };
  const base = { stories, facades: STORY_FACADES };
  const street = road([[-20, -10], [40, -10]], { gid: 2 });
  ok(placeFindings({ ...base, building: bld(), roads: [street] }).length === 0, 'pand bij een straat: geen bevindingen');
  ok(placeFindings({ ...base, building: null, roads: [] })[0].kind === 'missing', 'ontbrekend pand gevlagd');
  const through = road([[-5, 5], [30, 5]], { gid: 3 });
  ok(placeFindings({ ...base, building: bld(), roads: [street, through] }).some((f) => f.kind === 'road-through'), 'weg door het pand gevlagd');
  const bridgeOver = road([[-5, 5], [30, 5]], { gid: 4, bridge: true });
  ok(!placeFindings({ ...base, building: bld(), roads: [street, bridgeOver] }).some((f) => f.kind === 'road-through'), 'een brug telt niet als weg door het pand');
  ok(placeFindings({ ...base, building: bld(), roads: [road([[-200, -200], [-100, -200]])] }).some((f) => f.kind === 'no-street'), 'pand zonder straat gevlagd');
  ok(placeFindings({ stories: {}, facades: STORY_FACADES, building: bld(), roads: [street] }).some((f) => f.kind === 'not-story'), 'pand zonder verhaalplek gevlagd');
  ok(placeFindings({ stories, facades: {}, building: bld(), roads: [street] }).some((f) => f.kind === 'no-facade'), 'pand zonder gevel gevlagd');
}
// floor
{
  const lawn = { kind: 'grass', gid: 9, pts: sq(5, 2, 4, 4) };
  ok(floorFindings({ building: bld(), greens: [lawn], kitLift: 0.04 }).some((f) => f.kind === 'green-under-building'), 'gras onder het pand gevlagd');
  ok(floorFindings({ building: bld(), greens: [{ ...lawn, pts: sq(50, 50, 4, 4) }], kitLift: 0.04 }).length === 0, 'gras ernaast mag');
  ok(floorFindings({ building: bld(), greens: [], kitLift: 0 }).some((f) => f.kind === 'kit-floor-coplanar'), 'vloer op grondhoogte gevlagd');
  ok(floorFindings({ building: bld(), greens: [], kitLift: 0.04, kitColors: [0x0f5c30] }).some((f) => f.kind === 'kit-floor-green'), 'groene vloer gevlagd');
  ok(floorFindings({ building: bld(), greens: [], kitLift: 0.04, kitColors: [0x4b5561, 0x4a5057] }).length === 0, 'tapijt en tegels zijn goed');
}
// bridge
{
  const b = bld({ pts: sq(0, 0, 20, 10) });
  const land1 = road([[-80, 40], [-40, 40]], { gid: 10, z: [0, 0] });
  const deck = road([[-40, 40], [-10, 40]], { gid: 11, bridge: true, z: [0, 0] });
  const land2 = road([[-10, 40], [30, 40]], { gid: 12, z: [0, 0] });
  const r = (roads) => bridgeFindings({ building: b, roads }).findings;
  ok(r([land1, deck, land2]).length === 0, 'een vlakke brug die aansluit is goed', JSON.stringify(r([land1, deck, land2])));
  ok(r([land1, { ...deck, z: [0, 1] }, land2]).some((f) => f.kind === 'deck-step' || f.kind === 'grade-steep' || f.kind === 'grade-fork-stub'), 'sprong of steile helling gevlagd');
  ok(r([land1, { ...deck, z: [1, 1] }, land2]).some((f) => f.kind === 'deck-step'), 'dek 1 m hoger dan de weg gevlagd');
  ok(r([land1, deck]).some((f) => f.kind === 'end-not-joined'), 'een autobrug zonder aansluiting gevlagd');
  const over = road([[-5, 5], [25, 5]], { gid: 13, bridge: true, z: [0, 0] });
  ok(r([over]).some((f) => f.kind === 'bridge-overlaps-building'), 'een brug door het pand gevlagd');
  const far = road([[-400, 400], [-300, 400]], { gid: 14, bridge: true });
  ok(bridgeFindings({ building: b, roads: [far] }).bridges.length === 0, 'een brug op 400 m telt niet mee');
  const raised = road([[-40, 40], [-10, 40]], { gid: 15, bridge: true, z: [2.4, 2.4] });
  const foot = road([[-40, 48], [-10, 48]], { gid: 16, cat: 'foot', type: 'footway', width: 1.8, bridge: true });
  ok(r([raised, foot]).some((f) => f.kind === 'deck-below-parallel'), 'een voetdek op straatniveau naast een verhoogd autodek gevlagd');
}
// the real place
const world = fileURLToPath(worldDirUrl());
if (!fs.existsSync(world + 'index.json')) console.log('SKIP wiebelwerk_test (wereld): geen game/world');
else {
  const res = await runWorld(world);
  ok(res.place.length === 0, 'Wiebelwerk: pand, gevel en straat kloppen op de echte tegels', JSON.stringify(res.place));
  ok(res.floor.length === 0, 'Wiebelwerk: geen gras onder het pand en de vloer van de kit ligt hoog genoeg', JSON.stringify(res.floor));
  const car = res.bridge.findings.filter((f) => ['bridge-overlaps-building', 'end-not-joined', 'deck-step'].includes(f.kind));
  ok(car.length === 0, 'Wiebelwerk: de brug bij het pand overlapt niets, sluit aan en heeft geen sprong in het dek', JSON.stringify(car));
  ok(res.bridge.bridges.length >= 1, 'Wiebelwerk: er ligt een brug binnen 60 m van het pand');
  // known limits of the height solver (docs/WIEBELWERK-29-11.md): reported, and they may only shrink
  const known = res.bridge.findings.filter((f) => ['grade-steep', 'grade-fork-stub', 'deck-below-parallel'].includes(f.kind));
  console.log(`info: ${known.length} bekende bevindingen bij de brug (${[...new Set(known.map((f) => f.kind))].join(', ')})`);
  ok(known.length <= 6, 'de bekende brugbevindingen groeien niet', String(known.length));
}
console.log(bad ? `wiebelwerk_test: ${bad} van ${n} mislukt` : `wiebelwerk_test: alles goed (${n})`);
process.exit(bad ? 1 : 0);
