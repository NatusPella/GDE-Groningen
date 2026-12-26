// Samen spelen: het veld- en dierendecor op het platteland is gelijk voor host en gast (#1438, golf 2). Geen bericht, geen opslag: alles volgt uit
// perceel-id, streek en speltijd. Deze test speelt twee onafhankelijke "spelers" (host en gast) die in een andere volgorde, met een eigen laag en een eigen
// cache dezelfde percelen uitrekenen, en eist dat ze bit voor bit hetzelfde zien; alleen het opvliegen van vogels voor de eigen camera mag verschillen.
import fs from 'node:fs';
import path from 'node:path';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';

const A = await import('../../game/js/parcelambience.js');
const F = await import('../../game/js/parcelfield.js');
const L = await import('../../game/js/parcelfield3d.js');
const PI = await import('../../game/js/parcelindex.js');
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, '$1')), '..', '..');

// Geen willekeur, geen klok, geen netwerk en geen opslag in de bestanden die het decor bepalen (de enige bron is perceel-id en speltijd).
for (const f of ['ruralarea.js', 'parcelfield.js', 'parcelfield3d.js']) {
  const src = fs.readFileSync(path.join(root, 'game', 'js', f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of ['Math.random', 'Date.now', 'new Date', 'performance.now', 'fetch(', 'WebSocket', 'localStorage', 'sendCoop', 'broadcast']) ok(!src.includes(bad), `${f} gebruikt ${bad} niet`);
}

const rect = (cx, cy, w, h, a) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
const items = [];
const out = worldDir();
if (out && fs.existsSync(path.join(out, 'bezit-percelen.json')) && fs.existsSync(path.join(out, 'bezit-vormen.json'))) {
  const ix = PI.createParcelIndex(JSON.parse(fs.readFileSync(path.join(out, 'bezit-percelen.json'), 'utf8')));
  ix.attachShapes(JSON.parse(fs.readFileSync(path.join(out, 'bezit-vormen.json'), 'utf8')));
  let k = 0;
  for (const p of ix.all()) { if (p.ha < A.MIN_HA || p.kind === 'b' || (k++ % 23)) continue; const pl = ix.shapeOf(p.id); if (pl) items.push([p, pl]); if (items.length >= 400) break; }
} else for (let i = 0; i < 120; i++) items.push([{ id: 'pg' + i, kind: i % 3 ? 'w' : 'a', ha: 4 + (i % 9), x: 1000 + i * 90, y: 2000 }, rect(1000 + i * 90, 2000, 320, 150, (i % 7) * 0.4)]);

// host rekent in de volgorde van de index, de gast achterstevoren en met een eigen herhaling; beide met hetzelfde resultaat
const hash = (o) => JSON.stringify(o);
const host = new Map(), guest = new Map();
for (const [p, pl] of items) host.set(p.id, hash(F.fieldDesign(A.designParcel(p, pl), null)));
for (const [p, pl] of [...items].reverse()) { A.designParcel(p, pl); guest.set(p.id, hash(F.fieldDesign(A.designParcel(p, pl), null))); }
let same = 0;
for (const [id, h] of host) { ok(guest.get(id) === h, `perceel ${id}: host en gast zien hetzelfde veld`); same++; }
ok(same >= 100, `minstens honderd percelen vergeleken (${same})`);

// dezelfde speltijd (kalenderdag + wereldklok) geeft dezelfde dieren en vogels, ook als de ene speler er eerder was
for (const [day, hr] of [[1, 6.8], [3, 8.5], [5, 13], [9, 17.6], [14, 21]]) {
  const tH = A.worldHours(day, hr);
  const v = { x: 5000, y: 5000 };
  ok(hash(F.skyFlocks(v, tH)) === hash(F.skyFlocks({ ...v }, tH)), `ganzen in de lucht gelijk op dag ${day} uur ${hr}`);
  ok(F.restFraction(tH % 24) === F.restFraction(tH % 24), 'rust gelijk');
  const g = { x: 5, y: 5, rect: [0, 0, 10, 10], phase: 2.2 };
  ok(hash(F.goatAt(g, tH)) === hash(F.goatAt({ ...g }, tH)), 'geiten gelijk');
  ok(hash(F.gullsAround(1, 2, tH, 5, 'w:x')) === hash(F.gullsAround(1, 2, tH, 5, 'w:x')), 'meeuwen gelijk');
}

// twee lagen (host en gast) met dezelfde ontwerpen en dezelfde tijd tekenen exact dezelfde instanties; de gast ziet geen verschil
const designs = items.slice(0, 40).map(([p, pl]) => A.designParcel(p, pl)).filter(Boolean);
// kijk rond een perceel met sloten of hekken: met de echte gewassen (BRP) kan het eerste een kaal maisveld zijn, met niets in beeld
const eerste = designs.find((d) => { const f = F.fieldDesign(d, null); return f && (f.ditches.length || f.fences.length); }) || designs[0];
const first = eerste.plots[0], view = { x: first.cx, y: first.cy };
const mk = () => L.createFieldLayer({ groundAt: (x, y) => 0.05 * Math.sin(x * 0.02), blocked: () => false }, new THREE.Scene());
const hostL = mk(), guestL = mk();
const tH = A.worldHours(4, 13.5);
hostL.rebuild(designs.map((d) => ({ d, sh: 1 })), view, tH);
guestL.rebuild([...designs].reverse().map((d) => ({ d, sh: 1 })), view, tH);
// de volgorde van bouwen verschilt (dichtstbijzijnde eerst), dus vergelijk als verzameling per mesh
const sig = (layer) => Object.fromEntries(Object.entries(layer._meshes).map(([k, m]) => { const a = []; for (let i = 0; i < m.count; i++) a.push(Array.from(m.instanceMatrix.array.slice(i * 16, i * 16 + 16)).map((x) => Math.round(x * 1000) / 1000).join(',')); return [k, a.sort().join('|')]; }));
const sh = sig(hostL), sg = sig(guestL);
for (const k of Object.keys(sh)) ok(sh[k] === sg[k], `mesh ${k}: host en gast tekenen dezelfde instanties`);
const counts = Object.fromEntries(Object.entries(hostL._meshes).map(([k, m]) => [k, m.count]));
ok(Object.values(counts).some((c) => c > 0), 'er staat wat in beeld (' + JSON.stringify(counts) + ')');
// een gekocht perceel krijgt bij niemand decor: de laag krijgt het niet te zien (sh 0)
hostL.rebuild(designs.map((d) => ({ d, sh: 0 })), view, tH);
ok(Object.values(hostL._meshes).every((m) => m.count === 0), 'gekochte percelen krijgen geen veld');
// vogels: ver van de vogels is het beeld bij host en gast gelijk (geen lokaal verschil zonder dat iemand dichtbij komt)
hostL.rebuild(designs.map((d) => ({ d, sh: 1 })), view, tH);
hostL.frame(0.1, view, tH, []); guestL.frame(0.1, view, tH, []);
const gb = (layer) => ['goose', 'lapwing', 'heron', 'fly', 'flyS', 'goatS', 'goatL'].map((k) => layer._meshes[k].count).join(',');
ok(gb(hostL) === gb(guestL), `dieren en vogels gelijk bij host en gast (${gb(hostL)})`);
console.log(fail ? `${fail} van ${n} mislukt` : `OK ${n} controles`);
process.exit(fail ? 1 : 0);
