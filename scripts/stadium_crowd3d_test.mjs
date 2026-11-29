// Test voor game/js/stadiumcrowd3d.js (29-11), zonder GPU: de opbouw met de vendored three, de plafonds per kwaliteit op de echte InstancedMeshes, LOD (ver weg niets),
// eindige matrices, de reactie op een doelpunt in de matrices, het scorebord, de lopers en de rekentijd per beeld.   node scripts/stadium_crowd3d_test.mjs
import './node3d.mjs';
const C = await import('../game/js/stadiumcrowd.js');
const L = await import('../game/js/stadiumlive.js');
const V = await import('../game/js/stadiumcrowd3d.js');
const THREE = await import('three');

let failed = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.log('FAIL ' + m); } };
const scene = new THREE.Scene();
const mkWorld = (day, hour, extra = {}) => ({ player: { x: C.STADIUM.x + 30, y: C.STADIUM.y }, map: { surfaceAt: () => ({ z: 0.4 }) }, dayNight: { hour, night: hour < 6 || hour > 21 ? 1 : 0 }, calendar: { day }, audioEvents: [], voetbalGame: null, ...extra });
const finite = (arr) => { for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) return false; return true; };
const meshes = () => { const s = V.stadiumState(); return s ? Object.values(s.mesh) : []; };
const totalInst = (s) => s.mesh.torso.count;

for (const q of ['laag', 'middel', 'hoog', 'ultra']) {
  V.dispose(scene); L.resetLive();
  const w = mkWorld(2, 18.8, { voetbalGame: { sim: { score: [0, 0], klok: 40, duurHelft: 45, helft: 1, fase: 'spel', bal: { x: 0, y: 0 }, mensen: [], spelers: [], teams: [{ kort: 'A' }, { kort: 'B' }] }, career: { match: { kind: 'league', division: 'kroon', rank: 2 } } } });
  for (let i = 0; i < 6; i++) V.updateStadium3D(scene, w, 1 / 60, q);
  const s = V.stadiumState();
  ok(!!s, `${q}: de stand is opgebouwd`);
  if (!s) continue;
  ok(s.nFans <= C.capFor(q) && s.nFans > C.capFor(q) * 0.99, `${q}: figuren ${s.nFans} binnen plafond ${C.capFor(q)}`);
  ok(s.mesh.torso.count === s.n && s.n === s.nFans + C.occupants(s.seed, 0.95, q).n - s.nFans, `${q}: een instantie per figuur`);
  ok(meshes().every((m) => finite(m.instanceMatrix.array)), `${q}: alle matrices zijn eindig`);
  ok(s.visible >= s.nFans * 0.8, `${q}: een wedstrijd laat minstens 80 procent zien (${s.visible}/${s.nFans})`);
  ok(s.root.visible && scene.children.includes(s.root), `${q}: in de scène`);
  ok(s.root.position.y === 0.4, `${q}: op de hoogte van de grond`);
  const draws = meshes().length + 1;
  ok(draws <= 6, `${q}: vijf of zes tekenaanroepen voor het publiek (${draws})`);
  const tri = V.FIGURE_TRIANGLES();
  ok(tri <= 100, `${q}: een figuur is low-poly (${tri} driehoeken)`);
  ok(s.smoke.geometry.attributes.position.count + s.spark.geometry.attributes.position.count <= C.fireworkCapFor(q), `${q}: vuurwerk binnen plafond`);
  const walkers = s.walkers ? s.walkers.n : 0;
  ok(walkers <= C.WALKERS[q], `${q}: lopers binnen plafond`);
}

// een wedstrijd, kijken wat een doelpunt met de matrices doet (alleen op een kwaliteit met animatie)
V.dispose(scene); L.resetLive();
const sim = { score: [1, 0], klok: 30, duurHelft: 45, helft: 1, fase: 'spel', bal: { x: 0, y: 0 }, mensen: [], spelers: [], teams: [{ kort: 'Noorderlichters' }, { kort: 'Gasten' }] };
const w = mkWorld(2, 19, { voetbalGame: { sim, career: { match: { kind: 'league', division: 'kroon', rank: 2 } } } });
for (let i = 0; i < 10; i++) V.updateStadium3D(scene, w, 1 / 30, 'middel');
const s = V.stadiumState();
const snap = Float32Array.from(s.mesh.arms.instanceMatrix.array.subarray(0, 16 * 200));
L.stadiumEvent(w, { type: 'goal', team: 0 }, sim);
for (let i = 0; i < 30; i++) V.updateStadium3D(scene, w, 1 / 30, 'middel');
let moved = 0; const now = s.mesh.arms.instanceMatrix.array; for (let i = 0; i < snap.length; i++) if (Math.abs(snap[i] - now[i]) > 1e-3) moved++;
ok(moved > 200, `een doelpunt beweegt de armen (${moved} getallen veranderd)`);
ok(meshes().every((m) => finite(m.instanceMatrix.array)), 'matrices blijven eindig na het doelpunt');
ok(s.smoke.visible && s.spark.visible, 'rook en vuurwerk bij een doelpunt van de thuisclub');
const sp = s.spark.geometry.attributes.position.array; ok(finite(sp) && finite(s.smoke.geometry.attributes.color.array), 'deeltjes zijn eindig');
for (let i = 0; i < 12 * 30; i++) V.updateStadium3D(scene, w, 1 / 30, 'middel');
ok(!s.smoke.visible && !s.spark.visible, 'na afloop is het vuurwerk uit');
ok(!L.reactionBusy(L.live.reaction, L.live.now), 'de reactie is voorbij');
ok(s.boardKey.includes('1 - 0') && s.boardKey.includes('Noorderlichters'), 'het scorebord toont de stand: ' + s.boardKey.replace(/\|/g, ' / '));
ok(s.lights.visible, 'de lichtmasten branden bij een wedstrijd in de avond');

// rekentijd van een beeld in rust en tijdens de golf (de Node-meting zegt iets over de verhouding, niet over een snelle GPU-machine)
V.dispose(scene); L.resetLive(); w.voetbalGame = { sim, career: { match: { kind: 'league', division: 'kroon', rank: 2 } } };
for (let i = 0; i < 4; i++) V.updateStadium3D(scene, w, 1 / 60, 'hoog');
const t0 = performance.now(); for (let i = 0; i < 200; i++) V.updateStadium3D(scene, w, 1 / 60, 'hoog'); const rust = (performance.now() - t0) / 200;
L.stadiumEvent(w, { type: 'goal', team: 0 }, { ...sim, score: [3, 0] });
const t1 = performance.now(); for (let i = 0; i < 100; i++) V.updateStadium3D(scene, w, 1 / 20, 'hoog'); const druk = (performance.now() - t1) / 100;
console.log(`rekentijd per beeld (Node, hoog, ${V.stadiumState().nFans} figuren): rust ${rust.toFixed(2)} ms, viering/golf ${druk.toFixed(2)} ms`);
ok(rust < 2.5, `rust: onder 2,5 ms per beeld (${rust.toFixed(2)})`);
ok(druk < 12, `viering: onder 12 ms per beeld bij 20 Hz (${druk.toFixed(2)})`);

// LOD: ver weg niets, dichtbij actief
const far = mkWorld(2, 19); far.player = { x: C.STADIUM.x + 900, y: C.STADIUM.y };
V.updateStadium3D(scene, far, 1 / 60, 'hoog');
ok(!V.stadiumState() || !V.stadiumState().root.visible, 'ver weg (900 m) staat er niets in beeld');
const mid = mkWorld(2, 19); mid.player = { x: C.STADIUM.x + 200, y: C.STADIUM.y };
V.dispose(scene); V.updateStadium3D(scene, mid, 1 / 60, 'hoog');
ok(V.stadiumState() && V.stadiumState().root.visible, 'op 200 m staat het publiek er (stil)');
const sm = V.stadiumState(); const before = Float32Array.from(sm.mesh.torso.instanceMatrix.array.subarray(0, 64));
for (let i = 0; i < 20; i++) V.updateStadium3D(scene, mid, 1 / 60, 'hoog');
ok(Array.from(before).every((v, i) => v === sm.mesh.torso.instanceMatrix.array[i]), 'tussen 140 en 260 m beweegt het publiek niet');
// nacht: niets; lege dag: een paar mensen
const night = mkWorld(3, 2); V.dispose(scene); V.updateStadium3D(scene, night, 1 / 60, 'hoog');
ok(!V.stadiumState() || !V.stadiumState().root.visible, 'nacht: uit');
const dag = mkWorld(3, 13); V.dispose(scene); for (let i = 0; i < 3; i++) V.updateStadium3D(scene, dag, 1 / 60, 'hoog');
const sd = V.stadiumState(); ok(sd && sd.visible > 0 && sd.visible <= 48, `lege dag: een paar toeschouwers (${sd && sd.visible})`);
ok(sd && !sd.lights.visible, 'overdag zonder wedstrijd geen lichtmasten');
// kwaliteit wisselen bouwt opnieuw op
V.updateStadium3D(scene, dag, 1 / 60, 'laag'); ok(V.stadiumState().quality === 'laag', 'een andere kwaliteit bouwt opnieuw op');
V.dispose(scene); ok(V.stadiumState() === null && !scene.children.some((c) => c.name === 'stadiumcrowd'), 'dispose ruimt alles op');

console.log(failed ? `stadium_crowd3d_test: ${failed} van ${n} gefaald` : `stadium_crowd3d_test: alles goed (${n} controles)`);
process.exit(failed ? 1 : 0);
