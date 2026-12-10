// Geometrie en regie van de heli-camera's (helicam.js): de volgcam van de missie, de intro-, cruise- en resultaatshots en de
// overgangen ertussen. Bewijst gedrag, geen vorm: de camera komt nooit in de rotor, blijft boven de grond, houdt de heli in
// beeld, maakt geen sprongen bij een bocht, achteruit vliegen of een wisseling van shot, en het doel is in beeld bij de start.
// Op de echte kaart (game/world met de provincie) loopt hetzelfde vanaf de vaste plekken van de heli-missies; zonder wereld
// loopt alleen het synthetische deel. Tests voor de rest: helictl_test.mjs, airguide_test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chaseStep, chaseTarget, introShot, cruiseShot, resultShot, HELI_CAM } from '../game/js/helicam.js';
import { worldDirUrl } from './lib/worldlocator.mjs';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const DT = 1 / 60;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const R_ROTOR = 5.5; // m: de rotor van de Wieken Wubbo (HELI_MODEL len 8.8)

// hoek tussen de kijkrichting en de richting naar het doel, hellingshoek en afstand
function view(cam, look, h, fov) {
  const f = [look.x - cam.x, look.z - cam.z, look.y - cam.y]; // (x, hoogte, y)
  const t = [h.x - cam.x, h.z - cam.z, h.y - cam.y];
  const lf = Math.hypot(...f), lt = Math.hypot(...t);
  const ang = Math.acos(Math.max(-1, Math.min(1, (f[0] * t[0] + f[1] * t[1] + f[2] * t[2]) / (lf * lt))));
  const pitch = Math.atan2(f[1], Math.hypot(f[0], f[2])); // + = omhoog
  // schermmaat: horizontaal en verticaal apart (16:9: de horizontale halve hoek is ruim 1,5x de verticale)
  const yawOff = Math.abs(wrap(Math.atan2(t[2], t[0]) - Math.atan2(f[2], f[0])));
  const pitchOff = Math.abs(Math.atan2(t[1], Math.hypot(t[0], t[2])) - pitch);
  const halfV = fov * Math.PI / 360, halfH = Math.atan(Math.tan(halfV) * 16 / 9);
  const screen = Math.max(yawOff / halfH, pitchOff / halfV);
  return { ang, pitch, screen, dist: Math.hypot(h.x - cam.x, h.y - cam.y, h.z - cam.z), halfFov: fov * Math.PI / 360 };
}

// een vlucht: drive(t) geeft {angle, speed, heading (bewegingsrichting), z}; de heli integreert zijn plek
function fly(name, seconds, drive, { groundAt, start = { x: 0, y: 0, z: 40 }, cam0 = null, mode = 0 } = {}) {
  const h = { ...start, angle: 0, vx: 0, vy: 0 };
  let cam = cam0, prev = null, worstAng = 0, minDist = 1e9, maxStep = 0, maxPitch = 0, minAbove = 1e9, maxDirRate = 0, prevDir = null;
  for (let t = 0; t < seconds; t += DT) {
    const d = drive(t);
    h.angle = d.angle; h.vx = Math.cos(d.heading) * d.speed; h.vy = Math.sin(d.heading) * d.speed;
    h.x += h.vx * DT; h.y += h.vy * DT; h.z = d.z != null ? d.z : h.z;
    const st = chaseStep(h, cam, DT, mode, { groundAt });
    cam = st.cam;
    const o = st.override;
    const v = view(o.position, o.lookAt, h, o.fov);
    worstAng = Math.max(worstAng, v.ang / v.halfFov);
    minDist = Math.min(minDist, v.dist);
    maxPitch = Math.max(maxPitch, Math.abs(v.pitch));
    minAbove = Math.min(minAbove, o.position.z - (groundAt ? groundAt(o.position.x, o.position.y) : 0));
    if (prev) maxStep = Math.max(maxStep, Math.hypot(o.position.x - prev.x - h.vx * DT, o.position.y - prev.y - h.vy * DT, o.position.z - prev.z));
    if (prevDir != null) maxDirRate = Math.max(maxDirRate, Math.abs(wrap(st.yaw - prevDir)) / DT);
    prev = { ...o.position }; prevDir = st.yaw;
  }
  return { name, worstAng, minDist, maxStep, maxPitch, minAbove, maxDirRate };
}

const scenarios = {
  rechtdoor: () => ({ angle: 0.3, heading: 0.3, speed: 35 }),
  hover: () => ({ angle: 1, heading: 1, speed: 0 }),
  bocht180: (t) => { const a = Math.min(Math.PI, t * 1.5); return { angle: a, heading: a, speed: 25 }; },
  // schuiflucht: neus vooruit, beweging zijwaarts (strafe) en achteruit
  zijwaarts: () => ({ angle: 0, heading: Math.PI / 2, speed: 20 }),
  achteruit: () => ({ angle: 0, heading: Math.PI, speed: 18 }),
  // achteruit met een heading die rond de halve slag wipt (stuurruis): de oude grens sprong hier +/-0,6 rad
  achteruitWip: (t) => ({ angle: 0, heading: Math.PI + 0.05 * Math.sin(t * 20), speed: 18 }),
  rondjes: (t) => { const a = 1.5 * t; return { angle: a, heading: a, speed: 30 }; },
  stijgen: (t) => ({ angle: 0, heading: 0, speed: 6, z: 2 + t * 12 }),
  dalen: (t) => ({ angle: 0, heading: 0, speed: 6, z: Math.max(1.2, 80 - t * 25) }),
};
const results = Object.fromEntries(Object.entries(scenarios).map(([k, f]) => [k, fly(k, 12, f, { start: { x: 0, y: 0, z: k === 'stijgen' ? 2 : 40 } })]));
for (const [k, r] of Object.entries(results)) {
  ok(r.minDist >= HELI_CAM.minBack * 0.95, `${k}: de camera blijft ${HELI_CAM.minBack} m van de heli (${r.minDist.toFixed(1)})`);
  ok(r.minDist > R_ROTOR * 2, `${k}: ruim buiten de rotor (${r.minDist.toFixed(1)} m)`);
  ok(r.worstAng < 0.8, `${k}: de heli blijft in het midden van het beeld (${(r.worstAng * 100).toFixed(0)}% van de halve beeldhoek)`);
  ok(r.maxPitch < 0.5, `${k}: geen steile kijkhoek (${(r.maxPitch * 57.3).toFixed(0)} graden)`);
  ok(r.minAbove > 0, `${k}: boven de grond`);
}
// de lens draait niet sneller dan de neus (1,5 rad/s) en springt niet bij stuurruis achteruit
ok(results.bocht180.maxDirRate < 2.05, `de lens draait in een bocht niet sneller dan de heli (${results.bocht180.maxDirRate.toFixed(2)} rad/s)`);
ok(results.achteruitWip.maxDirRate < 0.6, `achteruit met stuurruis springt de lens niet (${results.achteruitWip.maxDirRate.toFixed(2)} rad/s)`);
ok(results.hover.maxDirRate < 1e-6, 'hangen: de lens staat stil');

// de bijsturing richting de beweging is vloeiend over alle bewegingsrichtingen
{
  let prev = null, worst = 0;
  for (let a = 0; a <= Math.PI * 2; a += 0.005) {
    const d = chaseTarget({ x: 0, y: 0, z: 30, angle: 0, vx: Math.cos(a) * 20, vy: Math.sin(a) * 20 }).dir;
    if (prev != null) worst = Math.max(worst, Math.abs(wrap(d - prev)));
    prev = d;
  }
  ok(worst < 0.02, `kijkrichting is continu in de bewegingsrichting (grootste stap ${worst.toFixed(4)} rad)`);
  ok(Math.abs(chaseTarget({ x: 0, y: 0, z: 30, angle: 0, vx: -20, vy: 0 }).dir) < 0.05, 'volledig achteruit: de lens blijft achter de neus');
  ok(chaseTarget({ x: 0, y: 0, z: 30, angle: 0, vx: 0, vy: 20 }).dir > 0.5, 'zijwaarts: de lens kijkt een stuk mee (begrensd)');
}

// een bocht van 180 graden laat de camera niet in een rechte lijn door de heli lopen (oude volgcam: kleinste afstand ver onder de rotor)
ok(results.bocht180.minDist > 15, `bocht 180: kleinste afstand tot de heli ${results.bocht180.minDist.toFixed(1)} m`);

// overgang intro -> vlucht: de lens springt niet, de beeldhoek glijdt
{
  const v = { x: 100, y: 50, z: 8, angle: 0.5, vx: 0, vy: 0 };
  const a = introShot(v, 0.5, 3.6);
  let cam = { x: a.pos.x, y: a.pos.y, z: a.pos.z }, prev = { ...cam }, worst = 0, prevFov = a.fov, worstFov = 0;
  v.vx = Math.cos(0.5) * 20; v.vy = Math.sin(0.5) * 20;
  for (let t = 0; t < 3; t += DT) {
    v.x += v.vx * DT; v.y += v.vy * DT;
    const st = chaseStep(v, cam, DT, 0, { fov: a.fov });
    cam = st.cam;
    worst = Math.max(worst, Math.hypot(cam.x - prev.x - v.vx * DT, cam.y - prev.y - v.vy * DT, cam.z - prev.z));
    worstFov = Math.max(worstFov, Math.abs(st.override.fov - prevFov));
    prev = { x: cam.x, y: cam.y, z: cam.z }; prevFov = st.override.fov;
    ok(Math.hypot(v.x - cam.x, v.y - cam.y) >= HELI_CAM.minBack - 1e-6, 'overgang: nooit dichter dan de minimale afstand');
  }
  ok(worst < 1.2, `intro -> vlucht: de lens springt niet (${worst.toFixed(2)} m per beeld)`);
  ok(worstFov < 0.35, 'de beeldhoek glijdt');
  const s0 = chaseStep({ x: 0, y: 0, z: 10, angle: 0, vx: 0, vy: 0 }, { x: 26, y: 5, z: 18 }, DT, 0, {});
  ok(Math.hypot(s0.cam.x - 26, s0.cam.y - 5) < 1, 'de arm wordt uit de plek van de intro afgeleid');
}

// het begin van elke shot: de heli (het doel van het shot) staat in beeld, op afstand
{
  const v = { x: 0, y: 0, z: 30, angle: 0.7, vx: 0, vy: 0 };
  for (const [nm, sh] of [['intro', introShot(v, 0.7, 0)], ['introEind', introShot(v, 0.7, 3.6)], ['cruise', cruiseShot(v)]]) {
    const w = view(sh.pos, sh.look, v, sh.fov);
    ok(w.ang < w.halfFov * 0.8, `${nm}: de heli staat in beeld`);
    ok(w.dist > R_ROTOR * 2, `${nm}: buiten de rotor`);
  }
  // resultaat: heli en ballon allebei in beeld, ook ver uit elkaar (onder 200 m is het een gemeenschappelijk shot)
  for (const sep of [10, 60, 150, 190]) {
    const b = { x: v.x + sep, y: v.y, z: v.z + sep * 0.3 };
    for (let t = 0; t < 12; t += 1) {
      const sh = resultShot(v, b, t);
      for (const [nm, tgt] of [['heli', v], ['ballon', b]]) {
        const w = view(sh.pos, sh.look, tgt, sh.fov);
        ok(w.screen < 0.95, `resultaat: ${nm} in beeld bij ${sep} m uit elkaar, t=${t} (${(w.screen * 100).toFixed(0)}% van het beeld)`);
      }
    }
  }
}

// filmstand van de speler (V): geen override, maar de arm loopt door
{
  const st = chaseStep({ x: 0, y: 0, z: 30, angle: 0, vx: 10, vy: 0 }, null, DT, 3, {});
  ok(st.override === null && st.cam && Number.isFinite(st.cam.dir), 'filmstand: geen override, wel een lopende arm');
}
// de grond onder de lens: een heli die laag over een dijk vliegt, krijgt de lens erboven
{
  const dike = (x) => (x > 0 ? 12 : 0);
  const r = fly('dijk', 6, () => ({ angle: 0, heading: 0, speed: 20, z: 3 }), { groundAt: dike, start: { x: -40, y: 0, z: 3 } });
  ok(r.minAbove >= HELI_CAM.groundClear - 1e-6, `de lens blijft ${HELI_CAM.groundClear} m boven de dijk (${r.minAbove.toFixed(1)})`);
}

// ---- echte kaart: de vaste plekken van de heli-missies ----
const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  console.log(`heli_camera_test: ${n} controles gehaald (kaartdeel SKIP: geen game/world met de provincie)`);
  process.exit(0);
}
await import('./node3d.mjs');
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const HP = await import('../game/js/heliplan.js');
const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const load = async (p, w = 150) => {
  const keys = new Set();
  for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { const k = G.tileKey(...G.tileIndexOf(p.x + dx, p.y + dy)); if (T.index.tiles[k]) keys.add(k); }
  await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
  map.tileQueue.run(1e9);
};
const spots = { Lauwersoog: HP.ROOSTER.lauwersoog, Eemshaven: HP.ROOSTER.eemshaven, ballonUMCG: HP.BALLOON_AT };
const groundAt = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) : 0);
for (const [nm, p] of Object.entries(spots)) {
  await load(p, 250);
  const g0 = groundAt(p.x, p.y);
  // vanaf de plek in acht richtingen laag opstijgen en wegvliegen: de lens blijft boven de grond en de heli in beeld
  for (let k = 0; k < 8; k++) {
    const ang = k * Math.PI / 4;
    const r = fly(`${nm}-${k}`, 10, (t) => ({ angle: ang, heading: ang, speed: Math.min(30, t * 6), z: g0 + 1 + Math.min(t * 3, 25) }), { groundAt, start: { x: p.x, y: p.y, z: g0 + 1 } });
    ok(r.minAbove >= HELI_CAM.groundClear - 1e-6, `${nm} richting ${k}: lens boven de grond (${r.minAbove.toFixed(1)} m)`);
    ok(r.worstAng < 0.8, `${nm} richting ${k}: heli in beeld`);
  }
  // de intro: de lens staat niet onder het maaiveld en het doel (de heli op de plek) staat in beeld
  const v = { x: p.x, y: p.y, z: g0 + 0.3, angle: p.angle || 0, vx: 0, vy: 0 };
  for (const t of [0, 1.8, 3.6]) {
    const sh = introShot(v, p.angle || 0, t);
    const w = view(sh.pos, sh.look, v, sh.fov);
    ok(w.ang < w.halfFov * 0.8, `${nm} intro t=${t}: heli in beeld`);
    ok(sh.pos.z > groundAt(sh.pos.x, sh.pos.y) + 2, `${nm} intro t=${t}: lens boven de grond`);
  }
}
console.log(`heli_camera_test: ${n} controles gehaald (met kaart)`);
