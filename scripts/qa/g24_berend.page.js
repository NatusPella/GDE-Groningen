// G24 (#1426): wat staat er rond Berends plek op het Martinikerkhof? Kaartpanden (roofAt, wat de scène ontwijkt) en wat er verder
// in beeld staat (stralen vanaf ooghoogte in 24 richtingen): zo blijkt of de camera in een pand of in een rekwisiet belandt.
// Draait via scripts/qa/f3m_beeld.mjs --squad=g24 --page=berend
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
const w = window.__debug.world;
const S3 = window.__scene3d;
const T = S3.THREE;
const C = await import('/js/cinematics.js');
const r1 = (v) => Math.round(v * 10) / 10;
const START = { x: 223.17, y: -30.52 };
const p = w.player;
if (p.inVehicle) p.exitVehicle(w.map, w);
p.x = START.x; p.y = START.y;
await sleep(6000);
const out = { panden: [], stralen: [] };
for (const b of w.map.buildingsNear(START.x, START.y, 25)) out.panden.push({ naam: b.name || '', soort: b.kind || b.type || '', h: b.h, bounds: b.bounds.map(r1), n: b.pts.length });
const gz = p.gz || 0;
const ray = new T.Raycaster(); ray.camera = S3.cam; ray.far = 12;
const meshes = []; S3.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && o.geometry) meshes.push(o); });
const naam = (o) => { const n = []; for (let q = o; q && n.length < 4; q = q.parent) if (q.name) n.push(q.name); return n.join(' < ') || (o.userData && JSON.stringify(o.userData).slice(0, 60)) || o.type; };
for (let k = 0; k < 24; k++) {
  const a = (k / 24) * Math.PI * 2;
  // scene3d: wereld (x, y) -> three (x, z = y), hoogte = y
  ray.set(new T.Vector3(START.x, gz + 1.6, START.y), new T.Vector3(Math.cos(a), 0, Math.sin(a)));
  let hits = [];
  try { hits = ray.intersectObjects(meshes, false); } catch (e) { hits = []; }
  const h = hits[0];
  if (!h) continue;
  const x = h.point.x, y = h.point.z;
  out.stralen.push({ hoek: Math.round(a * 180 / Math.PI), afstand: r1(h.distance), wat: naam(h.object), dak: r1(C.roofAt(w.map, x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3)), grond: r1(gz) });
}
console.log('[capture] berend-plek');
await sleep(700);
return JSON.stringify(out);
