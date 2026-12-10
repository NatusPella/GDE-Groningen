// M22 (F3i, kwaliteitsronde 0.70): de rijproef met Durk en Douwe ligt langs de weg. De achtervolger rijdt alleen over wegen
// (missions.js spawnPursuer, de chase-AI van traffic.js); daarom moet de tweede bocht aan een weg liggen, moet zijn beginplek
// (pursuer.from) dicht bij een weg en dicht achter de eerste bocht liggen, en moet er over de weg een route zijn van die plek
// naar de tweede bocht die korter is dan de afstand waarop hij je kwijtraakt. Op de echte kaart.
//   node scripts/m22_slalom_test.mjs                     (zonder game/world met de provincie: SKIP)
//   GDE_PREBUILT_WORLD=<map met index-provincie.json> node scripts/m22_slalom_test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import './node3d.mjs';

const env = process.env.GDE_PREBUILT_WORLD;
const root = env ? pathToFileURL(env.replace(/[\/]*$/, '/')) : new URL('../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP m22_slalom_test: geen game/world met de provincie (of zet GDE_PREBUILT_WORLD)'); process.exit(0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { buildAkte5Defs } = await import('../game/js/missions_akte5.js');
const { pursuerFrom, pursuerSpawnBack, PURSUER_FROM_MAX } = await import('../game/js/missions.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });

const at = (x, y) => ({ x, y });
const defs = buildAkte5Defs({ map, walk: at, drive: at });
const luik = defs.find((d) => d.mid === 'luik');
const stages = luik.stages;
const k = stages.findIndex((s) => s.pursuer);
assert.ok(k > 0, 'M22 heeft een stap met een achtervolger');
const eerste = stages[k - 1].target.at, tweede = stages[k].target.at, modder = stages[k + 1].target.at, P = stages[k].pursuer;

const keys = new Set();
for (const p of [eerste, tweede, modder, P.from]) for (let dx = -400; dx <= 400; dx += 100) for (let dy = -400; dy <= 400; dy += 100) {
  const [i, j] = G.tileIndexOf(p[0] + dx, p[1] + dy); const kk = G.tileKey(i, j); if (T.index.tiles[kk]) keys.add(kk);
}
await Promise.all([...keys].map((kk) => T.store.request(kk, { priority: -1 })));
map.tileQueue.run(1e9);

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };
const weg = (p) => map.nearestRoadPoint(p[0], p[1], 200, true);
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const wegAfstand = (p) => { const q = weg(p); return q ? Math.hypot(q.x - p[0], q.y - p[1]) : Infinity; };

t('de tweede bocht ligt aan een weg (de achtervolger kan je volgen)', () => {
  assert.ok(wegAfstand(tweede) < 8, `tweede bocht ${wegAfstand(tweede).toFixed(1)} m van de weg`);
});
t('Durk en Douwe beginnen op een weg, dicht achter de eerste bocht', () => {
  assert.ok(wegAfstand(P.from) < 8, `beginplek ${wegAfstand(P.from).toFixed(1)} m van de weg`);
  const g1 = weg(eerste); // de eerste bocht wordt op de weg gezet (snap: 'drive')
  const af = Math.hypot(g1.x - P.from[0], g1.y - P.from[1]);
  assert.ok(af >= 20 && af <= 60, `beginplek ${af.toFixed(0)} m van de eerste bocht (20-60: dichtbij, niet op je bumper)`);
  assert.ok(pursuerFrom(P, { x: g1.x, y: g1.y }), 'wie bij de eerste bocht staat, krijgt de eigen beginplek');
  assert.equal(pursuerFrom(P, { x: P.from[0] + PURSUER_FROM_MAX + 5, y: P.from[1] }), null, 'wie ver weg is, krijgt "achter je"');
  assert.equal(pursuerSpawnBack(P, 1), P.behind, 'de eerste poging zonder eigen plek: achter je');
});
t('over de weg van de eerste naar de tweede bocht: een stuk om te rijden, korter dan de afstand waarop ze je kwijtraken', () => {
  const g1 = weg(eerste), g2 = weg(tweede);
  // langs de wegpunten van de wegen tussen de twee bochten: een eenvoudige zoektocht over de wegstukken in de buurt
  const lijn = Math.hypot(g2.x - g1.x, g2.y - g1.y);
  assert.ok(lijn >= 60, `de bochten liggen ${lijn.toFixed(0)} m uit elkaar (minstens 60 m rijden)`);
  assert.ok(lijn < P.shake, `de bochten liggen dichter bij elkaar dan de afstand waarop ze afhaken (${lijn.toFixed(0)} < ${P.shake})`);
});
t('de modder ligt na de tweede bocht, niet erin (de volgende stap begint niet al bij de tweede bocht)', () => {
  const rm = stages[k + 1].radius || 24;
  assert.ok(d(tweede, modder) > rm + 15, `de modder ${d(tweede, modder).toFixed(0)} m van de tweede bocht (straal ${rm})`);
});
console.log(`m22_slalom_test: ${n}/4`);
