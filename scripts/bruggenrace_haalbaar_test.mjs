// Is de Elf Bruggenrace te doen (#1699, playtest 14-12: "de elfbruggenrace is niet te doen")? Gemeten op de GESTREAMDE tegelwereld, met de
// echte botsfysica (drivePlayerBoat) en de racesloep van pg_bruggenrace.js:
//  1. de startlijn (bruggenraceStart): alle vier de plekken van het startgrid liggen met de racerompen vrij van de oever; de oude vaste
//     steiger van de rondvaartboot lag 0,6 m van de wal, met alle romppunten droog, waar de boot niet van zijn plek kwam;
//  2. de vaarlijn zelf: geen droog romppunt, niet door een woonboot, geen bocht scherper dan de boot kan;
//  3. een stuurman die de lijn volgt haalt alle twaalf de controleposten ruim binnen de tijdslimiet, en wint van de goudtijd;
//  4. een slordige stuurman (slingert 14 tot 23 graden) komt er ook, dankzij het glijden langs de wal en de hulp bij vastlopen (herstelVastgelopen).
// Zonder gebouwde wereld (GAME_WORLD): SKIP.
//   node scripts/bruggenrace_haalbaar_test.mjs
import { laadBootWereld } from './lib/bootwereld.mjs';
const W = await laadBootWereld();
if (!W) { console.log('SKIP bruggenrace_haalbaar_test: geen game/world met tegels (GAME_WORLD)'); process.exit(0); }
const { map } = W;
await import('../game/js/sidejobs.js');
const RC = await import('../game/js/rondvaartchase.js');
const { Vehicle, drivePlayerBoat } = await import('../game/js/vehicle.js');
const { normalizeAngle, clamp, boatDryPoints } = await import('../game/js/util.js');
const { pointInPolygon } = await import('../game/js/polygon.js');
const PG = await import('../game/js/pg_bruggenrace.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

for (let s = 0; s <= RC.ROUTE_LENGTH; s += 400) { const q = RC.routeAt(s); await W.laadRond(q.x, q.y, 500); }
RC.prepareDiepenringRoute(map);
const RACE = { name: 'boat', kind: 'sloep', len: 4.4, wid: 1.7, maxSpeed: 10.8, accel: 3.4, brake: 3.6, turnRate: 1.8 }; // = RACE_BOAT in pg_bruggenrace.js
const hull = { model: { len: RACE.len, wid: RACE.wid } };

// 1. de startlijn
const st = RC.bruggenraceStart(map);
ok(st.found, 'er is een startlijn met vrije ruimte voor vier boten', JSON.stringify(st));
for (const [ds, side] of [[0, 0], [-8, 1], [-16, -1], [-16, 1]]) {
  const q = RC.routeAt(st.s + ds), nx = -Math.sin(q.a), ny = Math.cos(q.a);
  const dry = boatDryPoints(map, hull, q.x + nx * side * 2.6, q.y + ny * side * 2.6, q.a);
  ok(dry === 0, `startplek (rij ${-ds / 8}, kant ${side}) heeft geen droog romppunt`, `dry=${dry}`);
}

// 2. de lijn zelf
const boten = [];
for (let s = st.s; s <= RC.ROUTE_LENGTH; s += 2) {
  const q = RC.routeAt(s);
  const dry = boatDryPoints(map, hull, q.x, q.y, q.a);
  if (dry) boten.push(`${Math.round(s)}m dry=${dry}`);
  for (const b of map.buildingsNear(q.x, q.y, 14)) if (b.type === 'houseboat' && pointInPolygon(q.x, q.y, b.pts)) boten.push(`${Math.round(s)}m in woonboot`);
}
ok(boten.length === 0, 'de vaarlijn ligt overal vrij van oever en woonboten voor de racesloep', boten.slice(0, 6).join('; '));
let scherpst = 0;
for (let s = st.s; s + 10 <= RC.ROUTE_LENGTH; s += 5) scherpst = Math.max(scherpst, Math.abs(normalizeAngle(RC.routeAt(s + 10).a - RC.routeAt(s).a)));
ok(scherpst < 1.0, 'geen bocht scherper dan 1 rad per 10 m (straal ruim boven wat de sloep haalt)', scherpst.toFixed(2));

// 3 en 4. de echte fysica, een stuurman op de lijn
const DT = 1 / 60;
let steerSign;
{ const t = new Vehicle(0, 0, 0, { ...RACE }); t.isBoat = true; t.driver = 'player'; t.speed = 3; for (let i = 0; i < 30; i++) t.applyControls(DT, 1, 1, false); steerSign = normalizeAngle(t.angle) > 0 ? 1 : -1; }
const cps = RC.rondvaartWaypoints().filter((x) => !x.via).map((x) => ({ ...x, s: RC.diepenringProgress(x.x, x.y).s }));
function vaar(look, weave) {
  const q0 = RC.routeAt(st.s);
  const v = new Vehicle(q0.x, q0.y, q0.a, { ...RACE });
  v.isBoat = true; v.driver = 'player';
  const p = { ps: st.s, slot: 0 }, d = { elapsed: 0, s0: st.s };
  const w = { map, addMessage() {}, coopMeld() {} };
  let pi = null, cp = 0, bumps = 0;
  const wegen = [];
  while (d.elapsed < PG.LIMIT * 1.2) {
    const pr = RC.diepenringProgress(v.x, v.y, pi); pi = pr.i; if (pr.d < 60) p.ps = pr.s;
    const g = RC.routeAt(p.ps + look);
    const want = Math.atan2(g.y - v.y, g.x - v.x) + weave * Math.sin(d.elapsed * 0.7);
    const steer = clamp(normalizeAngle(want - v.angle) * 2.2 * steerSign, -1, 1);
    if (!drivePlayerBoat(v, map, DT, 1, steer, false)) bumps++;
    d.elapsed += DT;
    const c = cps[cp];
    if (c && ((p.ps >= c.s - 4 && pr.d < 26) || Math.hypot(v.x - c.x, v.y - c.y) < 12)) cp++;
    if (cp >= cps.length) break;
    if (PG.herstelVastgelopen(w, d, p, v, true)) wegen.push(Math.round(p.ps));
  }
  return { t: d.elapsed, cp, bumps, hersteld: p.hersteld || 0, wegen };
}
const len = cps[cps.length - 1].s - st.s, gold = len / (8.3 * 1.07), jelle = len / 8.3;
const goed = vaar(16, 0);
ok(goed.cp === cps.length, 'een stuurman op de lijn haalt alle controleposten', `${goed.cp}/${cps.length}`);
ok(goed.t < gold, 'en vaart de goudtijd', `${goed.t.toFixed(0)} s tegen goud ${gold.toFixed(0)} s`);
ok(goed.t * 1.45 < PG.LIMIT, 'de tijdslimiet is minstens 1,45 keer de foutloze tijd', `${goed.t.toFixed(0)} s, limiet ${PG.LIMIT}`);
ok(goed.hersteld === 0, 'zonder fout is er geen herstel nodig');
console.log(`  op de lijn: ${goed.t.toFixed(0)} s (goud ${gold.toFixed(0)} s, Jelle ${jelle.toFixed(0)} s, limiet ${PG.LIMIT} s), bochtmax ${scherpst.toFixed(2)} rad/10 m`);
for (const [look, weave] of [[16, 0.25], [30, 0.2], [10, 0.4]]) {
  const r = vaar(look, weave);
  ok(r.cp === cps.length, `slordige stuurman (kijk ${look} m, slinger ${weave} rad) haalt alle controleposten`, `${r.cp}/${cps.length} na ${r.t.toFixed(0)} s, herstel ${r.hersteld}`);
  ok(r.hersteld <= 4, `en hoeft hooguit 4 keer teruggezet te worden (glijden langs de wal: een boot die elke schuine aanraking klem zit, zit er 5 tot 10 keer)`, `${r.hersteld}x bij ${JSON.stringify(r.wegen)}`);
  ok(r.t * 1.3 < PG.LIMIT, `en blijft ruim binnen de limiet (${r.t.toFixed(0)} s, ${r.hersteld}x teruggezet)`, `limiet ${PG.LIMIT}`);
}
console.log(`bruggenrace_haalbaar_test: ${n - bad}/${n} ok`);
if (bad) process.exitCode = 1;
