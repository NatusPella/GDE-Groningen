// The corrections of single bridges (game/bridge_fixes.json, game/js/bridgefixes.js) and the grade audit that guards them.
//   node scripts/bridge_fixes_test.mjs      (the world part is skipped without game/world)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './node3d.mjs';
import { setBridgeFixes, applyBridgeFix, bridgeFixFor, bridgeFixAt, loadBridgeFixes } from '../game/js/bridgefixes.js';
import { ridesOnSpan } from '../game/js/movablebridges.js';
import { gradeLimit, GRADE_TOL } from '../game/js/roadprofile.js';
import { bridgeGradeFindings } from './world/bridge_grade_audit.mjs';
import { worldDirUrl, worldDir } from './lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n} ${i}`); };

// --- synthetic: a lift bridge over a canal with a cycle deck beside it, no world ----------------------------------------------------
const mk = () => ({
  deck: { gid: 1, bridge: true, movable: 'lift', type: 'secondary', cat: 'major', width: 8, name: 'Proefbrug', pts: [[0, 0], [8, 0], [16, 0], [24, 0]], z: [2.4, 2.3, 1.5, 1.0] },
  cyc: { gid: 2, bridge: true, movable: 'lift', type: 'cycleway', cat: 'cycle', width: 2.5, name: 'Proefbrug', pts: [[-2, 6], [10, 6], [26, 6]] },
  land: { gid: 3, bridge: false, type: 'secondary', cat: 'major', width: 8, pts: [[24, 0], [27, 0], [30, 0]], z: [1.0, 0.1, 0] },
});
let w = mk();
let F = bridgeGradeFindings(Object.values(w));
ok('the audit sees the steep deck', F.steep.length === 1 && F.steep[0].gid === 1, JSON.stringify(F.steep.map((f) => f.grade)));
ok('the audit sees the cycle deck without a profile beside the raised car deck', F.riders.length === 1 && F.riders[0].gid === 2);
ok('a cycle deck without a profile rides on the span of the lift (movablebridges.js ridesOnSpan)',
  (() => { const b = { ax: 0, ay: 0, ux: 1, uy: 0, len: 24, half: 4 }; const c = { ...w.cyc, pts: [[2, 3], [22, 3]] }; return ridesOnSpan(b, c); })());

setBridgeFixes({ versie: 1, fixes: [{ gid: 1, n: 4, profiel: 'straat' }, { gid: 3, n: 3, profiel: 'straat' }, { gid: 2, n: 3, profiel: 'straat' }] });
ok('the entry is found', !!bridgeFixFor(1) && !bridgeFixFor(99));
ok('applied to every road of the entries', [w.deck, w.cyc, w.land].map((r) => applyBridgeFix(r)).every(Boolean));
ok('street level: no profile left on the deck and the approach', w.deck.z === undefined && w.land.z === undefined && w.deck.st === undefined);
ok('idempotent', applyBridgeFix(w.deck) === false && w.deck.z === undefined);
F = bridgeGradeFindings(Object.values(w));
ok('no findings after the fix', F.steep.length === 0 && F.stubs.length === 0 && F.riders.length === 0, JSON.stringify(F));
ok('the fixed deck is not hidden from the rider rule', (() => { const b = { ax: 0, ay: 0, ux: 1, uy: 0, len: 24, half: 4 }; return ridesOnSpan(b, { ...w.cyc, pts: [[2, 3], [22, 3]] }); })());

// a way that has changed since the measurement (another vertex count) is left alone
w = mk();
setBridgeFixes({ fixes: [{ gid: 1, n: 5, profiel: 'straat' }] });
ok('a changed way keeps its profile', applyBridgeFix(w.deck) === false && w.deck.z.length === 4);

// an explicit profile gets structures and orders, and can be audited
w = mk();
setBridgeFixes({ fixes: [{ gid: 1, n: 4, z: [0.4, 0.4, 0.4, 0.4] }] });
ok('explicit profile applied', applyBridgeFix(w.deck) && w.deck.z.every((q) => q === 0.4) && w.deck.st.length === 3 && w.deck.st.every((q) => q === 1) && w.deck.ly.length === 3);
ok('a profile of the wrong length is refused', (() => { const v = mk().deck; setBridgeFixes({ fixes: [{ gid: 1, z: [0, 0] }] }); return applyBridgeFix(v) === false; })());
// by place (#1184, #1712): an entry with an id finds its way after a rebuild that handed out other gids
{
  const { bridgeFixId } = await import('../game/js/bridgefixes.js');
  const d = mk().deck;
  const id = bridgeFixId(d);
  setBridgeFixes({ versie: 1, fixes: [{ gid: 1, id, n: 4, profiel: 'straat' }] });
  const moved = { ...mk().deck, gid: 777 };
  ok('an entry by place finds the way under another gid', applyBridgeFix(moved, 777) && moved.z === undefined, id);
  const reversed = { ...mk().deck, gid: 778, pts: mk().deck.pts.slice().reverse() };
  ok('the same way drawn the other way round', !!bridgeFixAt(reversed));
  ok('a way elsewhere or with another vertex count is left alone', !bridgeFixAt({ ...mk().deck, pts: mk().deck.pts.map(([x, y]) => [x + 5, y]) }) && !bridgeFixAt({ ...mk().deck, pts: [[0, 0], [12, 0], [24, 0]] }));
  ok('the old gid of an entry by place no longer counts (a rebuild gives it to another way)', !bridgeFixFor(1));
  const file0 = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'bridge_fixes.json'), 'utf8'));
  ok('every entry of the file has an id from its place', file0.fixes.every((f) => typeof f.id === 'string' && /^r/.test(f.id)));
}
setBridgeFixes({ versie: 1, fixes: [{ gid: 1, n: 4, profiel: 'straat' }, { gid: 3, n: 3, profiel: 'straat' }, { gid: 2, n: 3, profiel: 'straat' }] });
ok('the limit used is the road class limit', Math.abs(gradeLimit(mk().deck) + GRADE_TOL - 0.066) < 1e-9);

// --- the file: every entry has a reason, a source and a known profile --------------------------------------------------------------------
const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'bridge_fixes.json'), 'utf8'));
ok('every entry has gid, n, reason and source', file.fixes.length > 0 && file.fixes.every((f) => Number.isFinite(f.gid) && f.n >= 2 && f.reden && f.bron && (f.profiel === 'straat' || Array.isArray(f.z))));
ok('no gid twice', new Set(file.fixes.map((f) => f.gid)).size === file.fixes.length);

// --- worker URL resolution: all six world-data datasets resolve from the app root, never /js/ ----------------------------------------
{
  const { loadFacadeColours, loadFacadeDistricts } = await import('../game/js/facadecolour.js');
  const { loadGevelkleuren } = await import('../game/js/streetviewfacade.js');
  const { loadTileWorld } = await import('../game/js/tileworld.js');
  const top5000 = await import('../game/js/top5000.js').catch(() => null);
  const expectedFiles = [
    'bridge_fixes.json',
    'data/gevelkleuren_landmarks.json',
    'data/gevelkleuren_buurten.json',
    'data/gevelkleuren_straatbeeld.json.gz',
    ...(top5000 ? ['data/top5000_straatbeeld.json', 'data/top5000.json.gz'] : []),
  ];
  const appRoot = new URL('../game/', import.meta.url).href;
  ok('approot.js wijst naar de map van index.html', (await import('../game/js/approot.js')).APP_ROOT === appRoot);
  const stubSource = { readAll: async () => { throw new Error('stop'); } };
  const realFetch = globalThis.fetch;
  const hadLoc = 'location' in globalThis;
  const prevLoc = globalThis.location;
  try {
    // 1. Node without location and with relative base makes zero fetch calls
    delete globalThis.location;
    let seen = [];
    globalThis.fetch = async (url) => { seen.push(String(url)); return new Response('', { status: 404 }); };
    const r0 = [
      await loadBridgeFixes(),
      await loadFacadeColours(),
      await loadFacadeDistricts(),
      await loadGevelkleuren(),
      ...(top5000 ? [await top5000.loadTop5000()] : []),
      await loadTileWorld('world/', { source: stubSource, pool: false }),
    ];
    ok('Node without location makes zero fetch calls', seen.length === 0 && r0[0] === false && r0[1] === 0 && r0[2] === 0 && r0[3] === null, JSON.stringify(seen));

    // 2. Worker context (location.href under /js/geoworker.js): direct loaders resolve to game/ root
    globalThis.location = { href: 'http://127.0.0.1:8000/gde/js/geoworker.js' };
    seen = [];
    globalThis.fetch = async (url) => {
      const s = String(url);
      seen.push(s);
      if (s.endsWith('/bridge_fixes.json')) return new Response(JSON.stringify({ versie: 1, fixes: [{ gid: 999, n: 2, profiel: 'straat' }] }), { status: 200 });
      return new Response('', { status: 404 });
    };
    const loaded = await loadBridgeFixes();
    const fc = await loadFacadeColours();
    const fd = await loadFacadeDistricts();
    const sv = await loadGevelkleuren();
    const t5 = top5000 ? await top5000.loadTop5000() : 0;
    ok('worker direct loaders resolve to app root (never /js/)',
      loaded === true && !!bridgeFixFor(999) && fc === 0 && fd === 0 && sv === null && t5 === 0
      && expectedFiles.every((f) => seen.includes(appRoot + f))
      && seen.every((u) => !u.includes('/js/')),
      JSON.stringify(seen));

    // 3. loadTileWorld with absolute base (with and without trailing slash) resolves to parent app root
    for (const base of ['http://127.0.0.1:8000/gde/world/', 'http://127.0.0.1:8000/gde/world']) {
      seen = [];
      globalThis.fetch = async (url) => { seen.push(String(url)); return new Response('', { status: 404 }); };
      await loadTileWorld(base, { source: stubSource, pool: false });
      const wantRoot = 'http://127.0.0.1:8000/gde/';
      ok(`loadTileWorld(${base}) resolves world-data to ${wantRoot}`,
        expectedFiles.every((f) => seen.includes(wantRoot + f)) && seen.every((u) => !u.includes('/js/')),
        JSON.stringify(seen));
    }

    // 4. loadTileWorld with relative base under worker location.href resolves to module app root
    seen = [];
    globalThis.fetch = async (url) => { seen.push(String(url)); return new Response('', { status: 404 }); };
    await loadTileWorld('world/', { source: stubSource, pool: false });
    ok('loadTileWorld(world/) under worker location resolves to module app root',
      expectedFiles.every((f) => seen.includes(appRoot + f)) && seen.every((u) => !u.includes('/js/')),
      JSON.stringify(seen));

    // 5. Missing bridge_fixes.json returns false without throwing
    ok('missing bridge_fixes.json returns false', (await loadBridgeFixes('http://127.0.0.1:8000/gde/')) === false);
  } finally {
    globalThis.fetch = realFetch;
    if (hadLoc) globalThis.location = prevLoc; else delete globalThis.location;
  }
}

// --- on the real tiles (the Van Ketwich Verschuurlaan lift bridge and the whole world) ---------------------------------------------
const world = worldDir();
if (!fs.existsSync(path.join(world, 'index.json'))) console.log('SKIP wereldcontroles: geen game/world');
else {
  const { loadBridgeRoads } = await import('./world/bridge_world_lib.mjs');
  const { auditWorld } = await import('./world/bridge_grade_audit.mjs');
  setBridgeFixes(file);
  const raw = await auditWorld(world, { fixes: false });
  const fixed = await auditWorld(world, { fixes: true });
  ok('the fixes find their ways in the world', fixed.applied === file.fixes.length, `${fixed.applied} of ${file.fixes.length}`);
  // the gids change with every build: which way of this world an entry is about comes from its place, as in the game (#1846)
  const { roads } = await loadBridgeRoads(world, { around: [-90, 2980], radius: 150 });
  const entryOf = new Map(roads.map((r) => [r.gid, bridgeFixAt(r)]).filter(([, f]) => f));
  ok('every entry finds a way round the bridge', entryOf.size === file.fixes.length, `${entryOf.size} of ${file.fixes.length}`);
  ok('before: the lift bridge deck is too steep (the measurement the fixes were written on)', raw.steep.some((f) => entryOf.get(f.gid)?.gid === file.fixes[0].gid && f.grade > 0.1), JSON.stringify(raw.steep.map((f) => [f.name, f.grade])));
  ok('after: no fixed bridge is steep, a stub or a rider left', ![...fixed.steep, ...fixed.stubs, ...fixed.riders].some((f) => entryOf.has(f.gid)));
  ok('the list of what is left only shrinks (steep <= 1, riders <= 6)', fixed.steep.length <= 1 && fixed.riders.length <= 6, `steep ${fixed.steep.length}, riders ${fixed.riders.length}`);
  // the heights at every joint of the bridge agree (all at street level)
  for (const r of roads) applyBridgeFix(r);
  const near = roads.filter((r) => r.pts.some((p) => Math.hypot(p[0] + 90, p[1] - 2980) < 45));
  const key = (p) => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
  const zs = new Map();
  for (const r of near) r.pts.forEach((p, i) => { const k = key(p); (zs.get(k) || zs.set(k, []).get(k)).push(r.z ? r.z[i] : 0); });
  const jump = Math.max(0, ...[...zs.values()].map((a) => Math.max(...a) - Math.min(...a)));
  for (const [k, a] of zs) if (Math.max(...a) - Math.min(...a) >= 0.02) console.log('  joint', k, a, near.filter((r) => r.pts.some((p) => key(p) === k)).map((r) => r.gid));
  ok('every joint round the bridge has one height', jump < 0.02, `max ${jump.toFixed(2)} m`);
  ok('no road within 45 m of the bridge rises above street level', near.every((r) => !r.z || r.z.every((q) => Math.abs(q) < 0.3)));
  // the game's own loader (tileworld.js attachProfiles): the roads that come in with the city tiles carry the corrected profile
  const S = await import('../game/js/tilestore.js');
  const TW = await import('../game/js/tileworld.js');
  const root = worldDirUrl();
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  const spans = T.world.roadsNear(-90, 2980, 30).filter((r) => r.bridge && /Ketwich|Corpus/.test(r.name || ''));
  ok('the loaded bridge ways are corrected', spans.length >= 7 && spans.every((r) => r.bridgeFixed && !r.z), `${spans.length} ways`);
  ok('another raised bridge close by is left alone', T.world.roadsNear(-90, 2980, 30).some((r) => r.bridge && r.z && Math.max(...r.z) > 5));
}
if (bad) { console.log(`${bad} failed`); process.exit(1); }
console.log('all ok');
