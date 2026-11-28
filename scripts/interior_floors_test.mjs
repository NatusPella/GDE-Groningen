// Interieurs (epic #1150), wens 28-11 "meerdere verdiepingen beter uitwerken": de etage waar je op staat (naam voor de HUD), de trap
// lopen zonder stuiteren, en de camerahuls van een smalle woning (de camera hangt niet meer tegen de trap en het meubilair).
// Puur; geen THREE, geen game/world. Draai: node scripts/interior_floors_test.mjs
import { planInterior } from '../game/js/interiorrules.js';
import { makeWalk } from '../game/js/interiorwalk.js';
import { toLocal, toWorld } from '../game/js/interiorframe.js';
import { rectOf } from '../game/js/interiorlayout.js';
import { levelsOf, levelAt, floorLabel, aliveLevels, ceilingOf, shellTriangles, wantsShell, UP_SHARE, NARROW_HALL } from '../game/js/interiorfloors.js';
import { building } from './interior_fixtures.mjs';
import { mulberry32 } from '../game/js/rng.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };

// namen en indeling
ok(floorLabel(0, 2) === 'Begane grond' && floorLabel(1, 2) === '1e verdieping' && floorLabel(2, 3) === '2e verdieping', 'Nederlandse etagenamen');
ok(floorLabel(0, 1) === '' && floorLabel(-1, 2) === '', 'een pand met een laag zegt niets');
ok(JSON.stringify(aliveLevels(0, 2)) === '[0,1]' && JSON.stringify(aliveLevels(1, 2)) === '[0,1]', 'met twee etages leven ze allebei');
ok(JSON.stringify(aliveLevels(0, 4)) === '[0,1]' && JSON.stringify(aliveLevels(2, 4)) === '[1,2,3]' && JSON.stringify(aliveLevels(3, 4)) === '[2,3]', 'alleen de etage waar je bent en de aangrenzende');

// ray-driehoek (dubbelzijdig) voor de camera-proef
function rayTri(o, d, t, far) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const e1 = [bx - ax, by - ay, bz - az], e2 = [cx - ax, cy - ay, cz - az];
  const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
  const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-12) return null;
  const s = [o[0] - ax, o[1] - ay, o[2] - az], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
  if (u < -1e-9 || u > 1 + 1e-9) return null;
  const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
  const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
  if (v < -1e-9 || u + v > 1 + 1e-9) return null;
  const tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
  return tt > 1e-6 && tt < far ? tt : null;
}
const nearest = (o, d, tris, far) => { let best = far; for (let i = 0; i < tris.length; i += 9) { const t = rayTri(o, d, tris.slice(i, i + 9), best); if (t !== null && t < best) best = t; } return best; };
// de oude camerahuls als dozen: alles wat het zichtbare net had en de camera tegenhield (muren, leuningen, vast meubilair)
const boxTris = (plan, r, y0, y1) => {
  const P = (u, v, y) => { const [x, z] = toWorld(plan.frame, u, v); return [x, y, z]; }, out = [];
  const q = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  q(P(r.u0, r.v0, y0), P(r.u1, r.v0, y0), P(r.u1, r.v0, y1), P(r.u0, r.v0, y1)); q(P(r.u0, r.v1, y0), P(r.u1, r.v1, y0), P(r.u1, r.v1, y1), P(r.u0, r.v1, y1));
  q(P(r.u0, r.v0, y0), P(r.u0, r.v1, y0), P(r.u0, r.v1, y1), P(r.u0, r.v0, y1)); q(P(r.u1, r.v0, y0), P(r.u1, r.v1, y0), P(r.u1, r.v1, y1), P(r.u1, r.v0, y1));
  q(P(r.u0, r.v0, y1), P(r.u1, r.v0, y1), P(r.u1, r.v1, y1), P(r.u0, r.v1, y1));
  return out;
};

const rnd = mulberry32(28);
const stats = { plans: 0, narrow: 0, up: 0, shellMore: 0, shellRays: 0 };
const kinds = [['woning', null], ['kantoor', null], ['publiek', 'hotel'], ['winkel', 'kleding'], ['publiek', 'gemeente']];
for (const [kind, sub] of kinds) {
  for (let i = 0; i < 14; i++) {
    const { b, spot } = building(kind, sub, 4.8 + rnd() * 6, 9 + rnd() * 8, rnd);
    const plan = planInterior(b, { spot });
    if (!plan.ok) continue;
    stats.plans++;
    const tag = `${kind}/${sub}#${i}`;
    ok(levelsOf(plan) === plan.levels, `${tag}: levelsOf volgt het plan`);
    const walk = makeWalk(plan, b.pts, () => true, 0);
    if (levelsOf(plan) === 2) {
      stats.up++;
      const st = plan.stairs, uMid = (st.u0 + st.u1) / 2;
      // de trap op: kleine stappen, de hoogte stijgt zonder sprongen en stuitert niet, de etage wisselt een keer
      let prev = null, maxJump = 0, down = 0, flips = 0, prevLvl = 0, z = 0;
      for (let v = st.vBot - 0.4; v <= st.vTop - 0.1; v += 0.05) {
        const [x, y] = toWorld(plan.frame, uMid, v);
        const h = walk.floorAt(x, y, z);
        const cur = h === null ? 0 : h;
        if (prev !== null) { maxJump = Math.max(maxJump, Math.abs(cur - prev)); if (cur < prev - 1e-9) down++; }
        const lvl = levelAt(plan, cur); if (lvl !== prevLvl) { flips++; prevLvl = lvl; }
        prev = cur; z = cur;
      }
      ok(maxJump <= 0.05 * 0.8 + 0.01, `${tag}: de trap heeft geen sprong in de hoogte`, maxJump.toFixed(3));
      ok(down === 0, `${tag}: omhoog lopen daalt nergens`);
      ok(flips === 1 && prevLvl === 1 && Math.abs(prev - plan.floorH) < 1e-6, `${tag}: bovenaan sta je op de eerste verdieping`, `${flips}/${prevLvl}/${prev}`);
      ok(levelAt(plan, plan.floorH * UP_SHARE - 0.01) === 0 && levelAt(plan, plan.floorH * UP_SHARE + 0.01) === 1, `${tag}: de etagegrens ligt waar interiorwalk hem legt`);
      // dezelfde weg terug (zakken) gaat zonder sprong
      let back = prev, maxDown = 0; z = prev;
      for (let v = st.vTop - 0.1; v >= st.vBot - 0.4; v -= 0.05) {
        const [x, y] = toWorld(plan.frame, uMid, v), h = walk.floorAt(x, y, z), cur = h === null ? 0 : h;
        maxDown = Math.max(maxDown, Math.abs(cur - back)); back = cur; z = cur;
      }
      ok(maxDown <= 0.05 * 0.8 + 0.01 && back === 0, `${tag}: de trap af zakt zonder sprong`, maxDown.toFixed(3));
    }
    // de camerahuls
    const H = plan.hall;
    ok(wantsShell(plan) === (Math.min(H.u1 - H.u0, H.v1 - H.v0) < NARROW_HALL), `${tag}: alleen een smalle hal krijgt een huls`);
    for (const lvl of levelsOf(plan) === 2 ? [0, 1] : [0]) {
      const a = shellTriangles(plan, 0, lvl);
      ok(JSON.stringify(a) === JSON.stringify(shellTriangles(plan, 0, lvl)), `${tag}/${lvl}: de huls is deterministisch`);
      ok(a.length > 0 && a.length % 9 === 0 && a.every(Number.isFinite), `${tag}/${lvl}: de huls is geldig`);
      const ceil = ceilingOf(plan, lvl);
      let maxY = -Infinity; for (let k = 1; k < a.length; k += 3) maxY = Math.max(maxY, a[k]);
      ok(Math.abs(maxY - ceil) < 1e-6, `${tag}/${lvl}: het plafond van de huls is dat van de etage`, `${maxY} vs ${ceil}`);
      let outside = 0;
      for (let k = 0; k < a.length; k += 3) { const [u, v] = toLocal(plan.frame, a[k], a[k + 2]); if (u < H.u0 - 0.06 || u > H.u1 + 0.06 || v < H.v0 - 0.06 || v > H.v1 + 0.06) outside++; }
      ok(outside === 0, `${tag}/${lvl}: de huls ligt in de hal`);
      if (!wantsShell(plan)) continue;
      stats.narrow++;
      // vanuit het midden van de hal: de camera kan er nooit uit, en heeft nooit minder ruimte dan met het meubilair en de trap erbij
      const L = lvl ? plan.layout.upper : plan.layout, y0 = lvl ? plan.floorH : 0;
      const old = [...boxTris(plan, { u0: H.u0 - 0.05, u1: H.u1 + 0.05, v0: H.v0 - 0.05, v1: H.v1 + 0.05 }, y0, ceil), ...L.walls.flatMap((w) => boxTris(plan, w, y0, ceil)),
        ...(L.rails || []).flatMap((w) => boxTris(plan, w, y0, y0 + (w.h || 0.95))), ...L.items.filter((it) => it.solid).flatMap((it) => boxTris(plan, rectOf(it), y0, y0 + (it.h || 1)))];
      const eyeU = (H.u0 + H.u1) / 2, eyeV = H.v0 + 0.9;
      let more = false;
      for (let k = 0; k < 16; k++) {
        const ang = k / 16 * Math.PI * 2, du = Math.cos(ang), dv = Math.sin(ang);
        const [ex, ez] = toWorld(plan.frame, eyeU, eyeV), [wx, wz] = toWorld(plan.frame, eyeU + du, eyeV + dv);
        const o = [ex, y0 + 1.7, ez], d = [wx - ex, 0.35, wz - ez], l = Math.hypot(...d); d[0] /= l; d[1] /= l; d[2] /= l;
        // a straal door het deurgat (beneden) mag naar buiten: de camera volgt je door de deur, net als het echte net dat toelaat
        const tf = (plan.hall.v0 - 0.05 - eyeV) / dv, cu = eyeU + du * tf;
        if (!lvl && dv < 0 && Math.abs(cu) < plan.door.w / 2 + 0.1 && 1.7 + 0.35 * tf < plan.door.h) continue;
        const s = nearest(o, d, a, 60), t = nearest(o, d, old, 60);
        stats.shellRays++;
        ok(s < 60, `${tag}/${lvl}: een straal uit de hal vindt de huls`, JSON.stringify([H, ceil, ang]));
        ok(s >= t - 1e-6, `${tag}/${lvl}: de huls laat de camera niet minder ruimte dan het volle net`, `${s.toFixed(2)} < ${t.toFixed(2)}`);
        if (s > t + 0.2) more = true;
      }
      if (more) stats.shellMore++;
    }
  }
}
ok(stats.plans > 30 && stats.up > 8, 'genoeg panden met een verdieping beproefd', JSON.stringify(stats));
ok(stats.narrow > 5 && stats.shellMore > 0, 'in smalle hallen geeft de huls de camera meer ruimte', JSON.stringify(stats));

console.log(`interior_floors_test: ${n - bad}/${n} ok`, JSON.stringify(stats));
process.exit(bad ? 1 : 0);
