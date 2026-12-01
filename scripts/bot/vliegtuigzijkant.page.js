// Page half (run.mjs --page=...): neemt het speler-vliegtuig van Eelde van opzij, voor en schuin op (de zijkant was een plank, 1-12).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
for (let i = 0; i < 100; i++) { const s = B.status(); if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
const ex = 1764.5, ey = 9959.9;
player.x = ex; player.y = ey; player.vx = player.vy = 0;
let v = null;
for (let i = 0; i < 400 && !v; i++) { await sleep(250); v = world.vehicles.find((q) => q.isPlane); }
if (!v) return JSON.stringify({ result: 'FOUT', reason: 'geen vliegtuig' });
await sleep(3000);
const g = (v.z || 0);
const a = v.angle;
const rel = (f, s, h) => ({ x: v.x + Math.cos(a) * f - Math.sin(a) * s, y: v.y + Math.sin(a) * f + Math.cos(a) * s, z: g + h });
// de volgcamera kijkt vanaf de speler: zet de speler op afstand en laat hem naar het toestel kijken
const stand = { zijkant: [0, 9], voor: [11, 4], schuin: [-8, 8], achter: [-11, 0] };
for (const [n, [f, sd]] of Object.entries(stand)) {
  const p = rel(f, sd, 0);
  player.x = p.x; player.y = p.y; player.vx = player.vy = 0;
  const dir = Math.atan2(v.y - p.y, v.x - p.x);
  player.angle = dir; world.camYaw = dir;
  await sleep(3500);
  B.shot('vliegtuig-' + n);
  await sleep(500);
}
return JSON.stringify({ result: 'KLAAR', reason: 'vliegtuig', x: v.x, y: v.y, hoek: a, z: g });
