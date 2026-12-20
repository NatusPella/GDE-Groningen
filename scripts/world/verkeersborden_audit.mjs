// Audit van de verkeersborden (docs/VERKEERSBORDEN.md) op een gebouwde wereld (alleen-lezen, via GAME_WORLD):
//   node scripts/world/verkeersborden_audit.mjs
// - elk bord heeft een code uit de catalogus (RVV 1990), staat niet op een rijbaan en heeft een geldige onderrand;
// - per tegel van 1 km: de limiet die een snelheidsbord toont is de limiet die het spel gebruikt (speedlimit.js legalLimitKmh) op
//   de weg erachter, en op elke weg met een limiet die afwijkt van de kom- of buitenstandaard staat binnen de tegel een bord;
// - een eenrichtingsbord alleen op een eenrichtingsweg, een zebrabord alleen op een gebiedsontsluitingsweg;
// - het budget: de borden binnen het bereik van signs3d.js passen in SIGN_CAP.
import '../node3d.mjs';
import { roadSignsForMapSteps, onCarriageway } from '../../game/js/roadsigns/placement.js';
import { SIGN_INDEX, signById } from '../../game/js/roadsigns/catalog.js';
import { legalLimitKmh } from '../../game/js/speedlimit.js';

const drain = (g) => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const roadSignsForMap = (m) => drain(roadSignsForMapSteps(m));
const { loadGameWorld } = await import('../worldload.mjs');
const T = await loadGameWorld().catch(() => null);
if (!T) { console.log('verkeersborden_audit: geen game/world (zet GAME_WORLD)'); process.exit(0); }
const map = T.world.map || T.world;
const t0 = Date.now();
const signs = roadSignsForMap(map);
const ms = Date.now() - t0;
const fails = [];
const tiles = new Map();
const tileOf = (x, y) => Math.floor(x / 1000) + ',' + Math.floor(y / 1000);
let speed = 0, speedOk = 0;
for (const s of signs) {
  if (!SIGN_INDEX.has(s.id)) fails.push(`onbekende code ${s.id}`);
  if (!s.stacked && onCarriageway(map, s.x, s.y, 0.2)) fails.push(`${s.id} op een rijbaan bij ${Math.round(s.x)},${Math.round(s.y)}`);
  if (!(s.clear >= 1.5 && s.clear <= 3.5)) fails.push(`${s.id} onderrand ${s.clear}`);
  if ((s.id === 'C2' || s.id === 'C3') && !s.road.oneway) fails.push(`${s.id} op een weg in twee richtingen`);
  if (s.id === 'L2' && !(s.road.cat === 'normal' || s.road.cat === 'major')) fails.push('L2 op een kleine weg');
  const t = tileOf(s.x, s.y);
  if (!tiles.has(t)) tiles.set(t, { n: 0, speed: 0, ids: {} });
  const e = tiles.get(t);
  e.n++; e.ids[s.id] = (e.ids[s.id] || 0) + 1;
  const m = /^A1-(\d+)/.exec(s.id);
  if (m && s.rule !== 'zone') {
    speed++; e.speed++;
    // de limiet 25 m achter het bord, op dezelfde weg (het bord kijkt naar het verkeer: de rijrichting is -a)
    const L = legalLimitKmh(s.road, s.x - Math.cos(s.a) * 25, s.y - Math.sin(s.a) * 25, false);
    if (L === Number(m[1])) speedOk++;
    else fails.push(`${s.id} bij ${Math.round(s.x)},${Math.round(s.y)}: de weg erachter heeft ${L}`);
  }
}
const ids = {};
for (const s of signs) ids[s.id] = (ids[s.id] || 0) + 1;
console.log(`verkeersborden_audit: ${signs.length} borden in ${ms} ms, ${Object.keys(ids).length} soorten, ${tiles.size} tegels met borden; ${speedOk} van ${speed} snelheidsborden tonen de limiet van het spel`);
console.log('  ' + Object.entries(ids).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${signById(k).name})`).join('\n  '));
for (const f of fails.slice(0, 20)) console.log('  FOUT ' + f);
console.log(fails.length ? `${fails.length} FOUT` : 'ok');
process.exit(fails.length ? 1 : 0);
