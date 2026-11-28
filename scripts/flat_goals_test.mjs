// Reisdoelen van de nieuwe stappen (#1430): elk doel van een 'reis'-stap ligt binnen 400 m van de plek waar zijn scène speelt (`place`),
// niet in een gebouw en niet in water; alles wat "de flat" heet gebruikt de ene flatplek (game/js/flat_location.js) en ligt binnen 80 m van de
// toren van home.js.   node scripts/flat_goals_test.mjs   (zonder OSM-tegels draaien alleen de plekvergelijkingen)
import { provinceDir, loadAround, describe } from './plek_probe.mjs';
import { sceneSpec } from '../game/js/cutscenes_akte1.js';
import '../game/js/cutscenes_h1h3.js';
import '../game/js/cutscenes_h4h6.js';
import '../game/js/cutscenes_h7h10.js';
import '../game/js/cutscenes_h11h16.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';
import { FLAT_AT } from '../game/js/flat_location.js';
import { wgsToWorld } from '../game/js/rdnew.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const dist = (a, b) => { const [ax, ay] = wgsToWorld(a[0], a[1]); const [bx, by] = wgsToWorld(b[0], b[1]); return Math.hypot(ax - bx, ay - by); };
const TOWER_WORLD = [-1290, -1086]; // midden van home.js TOWER
const kaart = !!provinceDir();
const reis = STEPS.filter((s) => s.goal && s.goal.type === 'reis');
ok(reis.length >= 30, 'er zijn reisstappen', reis.length);
for (const s of reis) {
  const g = s.goal;
  ok(Array.isArray(g.at) && Number.isFinite(g.at[0]) && Number.isFinite(g.at[1]), `${s.id}: doel heeft lat/lon`);
  if (/flat/i.test(g.to)) {
    ok(g.at === FLAT_AT || (g.at[0] === FLAT_AT[0] && g.at[1] === FLAT_AT[1]), `${s.id}: "${g.to}" gebruikt de ene flatplek`);
    const [x, y] = wgsToWorld(g.at[0], g.at[1]);
    ok(Math.hypot(x - TOWER_WORLD[0], y - TOWER_WORLD[1]) < 80, `${s.id}: flatdoel ligt bij de toren`, `${Math.round(x)},${Math.round(y)}`);
  }
  let spec = null;
  try { spec = sceneSpec(g.scene || s.id); } catch (e) { spec = null; }
  if (spec && spec.place && spec.place.at) {
    const d = dist(g.at, spec.place.at);
    ok(d <= 400, `${s.id}: doel binnen 400 m van de scèneplek`, `${Math.round(d)} m`);
  }
  if (kaart) {
    const d = describe(loadAround(g.at[0], g.at[1], 60), g.at[0], g.at[1]);
    ok(!d.inBuilding, `${s.id}: doel niet in een gebouw`, d.buildingName);
    ok(!d.water, `${s.id}: doel niet in water`);
  }
}
console.log(`flat_goals_test: ${n - fails}/${n} ok${kaart ? '' : ' (zonder kaart)'}`);
if (fails) process.exit(1);
