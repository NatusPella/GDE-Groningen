// Ambient luchtverkeer (ambientaircraft.js): deterministisch, begrensd, onderdrukt in zones, elke vlucht door de fases in volgorde met een doorlopend pad,
// landing en start op de baan met de juiste koers, gestel per fase, niets onder 150 m buiten de baan, geen PointLights.
//   node scripts/ambient_aircraft_test.mjs
import fs from 'node:fs';
import * as A from '../game/js/ambientaircraft.js';
import { EELDE_STRIP } from '../game/js/planeclear.js';
import { aircraftLightState } from '../game/js/aircraftlights.js';

let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log('FAIL', m, i); } };

const s0 = EELDE_STRIP;
const rwy = { x: s0.x, y: s0.y, heading: s0.heading, length: s0.length, width: s0.width, gz: 1.5 };
// twee varianten: de vaste strook van Eelde en een gedraaide, langere baan (de echte kaart kiest zelf)
const ankers = [
  { rwy, stad: { x: -300, y: 3100 }, velden: [{ x: 3744, y: 11940, id: 'glimmen' }, { x: -900, y: 8380, id: 'neerwold' }] },
  { rwy: { x: 1800, y: 9900, heading: 2.2, length: 900, width: 40, gz: 4 }, stad: { x: -300, y: 3100 }, velden: [{ x: 3744, y: 11940, id: 'glimmen' }] },
];
const wrap = (a) => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

for (const [ai, ank] of ankers.entries()) {
  const plan = A.planDay(ank, 0);
  const tag = `anker ${ai + 1}`;
  ok(plan.length >= 6, `${tag}: er zijn genoeg vluchten op een dag`, String(plan.length));
  ok(plan.some((s) => s.kind === 'circuit') && plan.some((s) => s.kind === 'arrival') && plan.some((s) => s.kind === 'departure'), `${tag}: rondjes, aankomsten en vertrekken`);
  ok(plan.some((s) => s.craft === 'jet') && plan.some((s) => s.craft === 'glider'), `${tag}: jets en zweefvliegtuigen`);

  // deterministisch: dezelfde invoer, hetzelfde rooster (ook uit een lege cache) en dezelfde stand
  const again = A.planDay({ ...ank, velden: [...ank.velden] }, 0);
  ok(JSON.stringify(plan.map((s) => [s.id, s.t0, s.dur])) === JSON.stringify(again.map((s) => [s.id, s.t0, s.dur])), `${tag}: rooster is gelijk bij gelijke invoer`);
  const player = { x: ank.rwy.x + 800, y: ank.rwy.y + 300 };
  let same = true;
  for (let R = 0; R < A.DAG_S; R += 7) {
    const a = A.activeAt(plan, R, { player }), b = A.activeAt(again, R, { player });
    if (JSON.stringify(a.map((r) => [r.s.id, r.st.x, r.st.y, r.st.z])) !== JSON.stringify(b.map((r) => [r.s.id, r.st.x, r.st.y, r.st.z]))) same = false;
  }
  ok(same, `${tag}: host en gast zien op elk moment dezelfde toestellen op dezelfde plek`);

  // begrensd, ook op Laag/Middel; geen toestellen ver weg
  const hist = { laag: 0, middel: 0, hoog: 0 };
  for (const q of Object.keys(hist)) {
    for (let R = 0; R < A.DAG_S; R += 3) {
      const act = A.activeAt(plan, R, { quality: q, player });
      const nonJet = act.filter((r) => r.s.craft !== 'jet').length;
      hist[q] = Math.max(hist[q], nonJet);
      if (act.some((r) => Math.hypot(r.st.x - player.x, r.st.y - player.y) > A.CRAFT[r.s.craft].vis + 1)) hist.ver = 1;
      if (act.filter((r) => r.s.craft === 'jet').length > 1) hist.jets = 1;
    }
  }
  ok(hist.laag <= 1 && hist.middel <= 2 && hist.hoog <= 3, `${tag}: aantal begrensd (laag ${hist.laag}, middel ${hist.middel}, hoog ${hist.hoog})`);
  ok(!hist.ver && !hist.jets, `${tag}: niets buiten het zicht en hooguit één jet`);
  ok(hist.hoog >= 2, `${tag}: er is soms meer dan één kist tegelijk te zien (${hist.hoog})`);
  let laagRegio = false;
  for (let R = 0; R < A.DAG_S; R += 3) if (A.activeAt(plan, R, { quality: 'laag', player }).some((r) => r.s.craft === 'regional')) laagRegio = true;
  ok(!laagRegio, `${tag}: op Laag geen regionaal toestel`);

  // zones: niets binnen een afgesloten zone
  const zones = [{ x: ank.rwy.x, y: ank.rwy.y, r: 5000 }, { x: ank.stad.x, y: ank.stad.y, r: 9000 }];
  let inZone = 0;
  for (let R = 0; R < A.DAG_S; R += 3) for (const r of A.activeAt(plan, R, { player, zones })) if (zones.some((z) => Math.hypot(r.st.x - z.x, r.st.y - z.y) < z.r)) inZone++;
  ok(inZone === 0, `${tag}: onderdrukt in een missiezone`, String(inZone));
  ok(A.suppressedAll({ heliRun: {} }) && A.suppressedAll({ balloonRide: {} }) && !A.suppressedAll({}), `${tag}: heli-run en ballonrit zetten alles uit`);
  const z = A.zonesFrom({ vehicles: [{ isPlane: true, x: 50, y: 60, driver: null }, { isPlane: true, ambient: true, x: 9, y: 9 }, { isHeli: true, x: 1, y: 2 }], ambientAircraftZones: [{ x: 7, y: 8, r: 300 }] });
  ok(z.length === 3 && z.some((q) => q.x === 7 && q.r === 300), `${tag}: een echt toestel en een aangemelde zone sluiten af, het ambient toestel zelf niet`);

  // een echt toestel dat taxiet of rolt: het veld is bezet voor wat op de grond staat of rolt, de lucht blijft
  const bw = { vehicles: [{ isPlane: true, playerOwned: true, driver: {}, speed: 8, x: ank.rwy.x + 30, y: ank.rwy.y }] };
  ok(A.runwayBlocked(bw, ank.rwy) && !A.runwayBlocked({ vehicles: [{ isPlane: true, driver: {}, x: ank.rwy.x + 5000, y: ank.rwy.y }] }, ank.rwy) && !A.runwayBlocked({ vehicles: [{ isPlane: true, ambient: true, x: ank.rwy.x, y: ank.rwy.y }] }, ank.rwy), `${tag}: een rollend toestel bij de baan bezet het veld, een ver of ambient toestel niet`);
  let opGrond = 0, inLucht = 0;
  for (let R = 0; R < A.DAG_S; R += 2) {
    for (const r of A.activeAt(plan, R, { player, blockRunway: true })) if (r.s.runway && r.st.onGround) opGrond++;
    for (const r of A.activeAt(plan, R, { player })) if (r.s.runway && !r.st.onGround && r.st.agl > 60) inLucht++;
  }
  ok(opGrond === 0 && inLucht > 0, `${tag}: een bezette baan houdt de kisten van de grond, de lucht blijft`, `${opGrond}/${inLucht}`);

  // Kist Kees staat geparkeerd op de baan (Eelde): dat sluit het veld NIET af, het ambient verkeer plant eromheen
  const kees = { isPlane: true, playerOwned: true, onGround: true, driver: null, speed: 0, x: ank.rwy.x + Math.cos(ank.rwy.heading) * 30, y: ank.rwy.y + Math.sin(ank.rwy.heading) * 30 };
  const kw = { vehicles: [kees] };
  ok(!A.runwayBlocked(kw, ank.rwy), `${tag}: een geparkeerde kist op de baan sluit het veld niet af`);
  const hindernis = A.parkedObstacles(kw, ank.rwy);
  ok(hindernis.length === 1 && A.parkedObstacles({ vehicles: [{ ...kees, driver: {} }] }, ank.rwy).length === 0, `${tag}: alleen een geparkeerd toestel is een hindernis`);
  let metKees = 0, doorKees = 0, zonderKees = 0;
  for (let R = 0; R < A.DAG_S; R += 2) {
    const act = A.activeAt(plan, R, { player, obstacles: hindernis });
    metKees += act.filter((r) => r.s.runway).length;
    zonderKees += A.activeAt(plan, R, { player }).filter((r) => r.s.runway).length;
    for (const r of act) if (r.s.runway && (r.st.onGround || r.st.agl < 6) && Math.hypot(r.st.x - kees.x, r.st.y - kees.y) < A.PARKED_CLEAR_M) doorKees++;
  }
  ok(doorKees === 0, `${tag}: geen ambient kist rolt door de geparkeerde kist heen`, String(doorKees));
  ok(metKees > 0 && metKees >= zonderKees * 0.9, `${tag}: met Kees op de baan blijft het ambient verkeer bij Eelde zichtbaar (${metKees} van ${zonderKees} momenten)`);

  // nacht en regen: geen zweefvliegtuigen
  const gl = plan.find((s) => s.craft === 'glider');
  const tg = (gl.t0 + gl.dur / 2) % A.DAG_S;
  const gp = (() => { const st = A.stateAt(gl.path, gl.dur / 2); return { x: st.x, y: st.y }; })();
  ok(A.activeAt(plan, tg, { player: gp }).some((r) => r.s === gl), `${tag}: een zweefvliegtuig is overdag te zien`);
  ok(!A.activeAt(plan, tg, { player: gp, rain: true }).some((r) => r.s === gl) && !A.activeAt(plan, tg, { player: gp, night: 0.8 }).some((r) => r.s === gl), `${tag}: niet bij regen of in het donker`);

  // per vlucht: fases, continuïteit, baanuitlijning, gestel, hoogte
  const ORDER = { circuit: ['taxi', 'hold', 'roll', 'climb', 'crosswind', 'downwind', 'base', 'final', 'flare', 'rollout', 'taxioff'], departure: ['taxi', 'hold', 'roll', 'climb', 'depart'], arrival: ['inbound', 'base', 'final', 'flare', 'rollout', 'taxioff'] };
  for (const s of plan) {
    const P = s.path.pts, id = `${tag} ${s.id} ${s.kind}`;
    // fases in volgorde
    const seq = [];
    for (const p of P) if (seq[seq.length - 1] !== p.ph) seq.push(p.ph);
    if (ORDER[s.kind]) ok(JSON.stringify(seq) === JSON.stringify(ORDER[s.kind]), `${id}: fases in de juiste volgorde`, seq.join('>'));
    // continu: positie, snelheid, koers, hoogte
    let maxStep = 0, maxA = 0, maxDh = 0, maxDz = 0, maxPitch = 0, maxRoll = 0;
    for (let i = 1; i < P.length; i++) {
      const dt = P[i].t - P[i - 1].t;
      maxStep = Math.max(maxStep, Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
      if (dt > 1e-3 && P[i - 1].ph !== 'hold' && P[i].ph !== 'hold' && !(P[i - 1].ph === 'roll' && i - 1 < 3)) maxA = Math.max(maxA, Math.abs(P[i].v - P[i - 1].v) / dt);
      maxDh = Math.max(maxDh, Math.abs(P[i].h - P[i - 1].h));
      maxDz = Math.max(maxDz, Math.abs(P[i].z - P[i - 1].z) / Math.max(1, Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)));
      maxPitch = Math.max(maxPitch, Math.abs(P[i].pitch)); maxRoll = Math.max(maxRoll, Math.abs(P[i].roll));
    }
    ok(maxStep <= 15, `${id}: de positie springt niet (${maxStep.toFixed(1)} m)`);
    ok(maxA <= 4 || s.craft === 'regional' && maxA <= 5, `${id}: de snelheid springt niet (${maxA.toFixed(2)} m/s2)`);
    ok(maxDh <= 0.115, `${id}: de koers loopt vloeiend (${maxDh.toFixed(3)} rad per stap)`);
    ok(maxDz <= 0.3, `${id}: de hoogte loopt vloeiend (helling ${maxDz.toFixed(2)})`);
    ok(maxPitch <= 0.3 && maxRoll <= 0.5, `${id}: pitch en rol redelijk (${maxPitch.toFixed(2)}, ${maxRoll.toFixed(2)})`);
    // de stand op tijd is continu (geen sprongen bij tau)
    let jump = 0, prev = null;
    for (let tau = 0; tau <= s.dur; tau += 0.5) {
      const st = A.stateAt(s.path, tau);
      if (prev) jump = Math.max(jump, Math.hypot(st.x - prev.x, st.y - prev.y, st.z - prev.z));
      prev = st;
    }
    ok(jump <= (s.craft === 'jet' ? 100 : s.craft === 'regional' ? 50 : 35), `${id}: stateAt springt niet (${jump.toFixed(1)} m per halve seconde)`);
    ok(A.stateAt(s.path, -1) === null && A.stateAt(s.path, s.dur + 1) === null, `${id}: buiten de duur geen toestel`);

    // geen toestel onder 150 m buiten de baan, het platform en de aan- en uitvliegstrook
    if (s.rwy) {
      let low = 1e9;
      for (const p of P) if (!p.onGround && !A.inStrip(s.rwy, p.x, p.y)) low = Math.min(low, p.agl);
      ok(low >= A.MIN_AGL_M - 0.5, `${id}: niets onder ${A.MIN_AGL_M} m buiten de baanstrook (laagste ${low === 1e9 ? '-' : low.toFixed(0)} m)`);
      // in de strook zelf: altijd boven de grond
      ok(P.every((p) => p.z >= ank.rwy.gz - 1e-6), `${id}: nooit onder de grond`);
      // gestel: op de grond, in de nadering en bij het uitvlakken uit; na de start boven 20 m in de romp
      ok(P.filter((p) => p.onGround || ['final', 'flare', 'base'].includes(p.ph)).every((p) => p.gear), `${id}: gestel uit op de grond en in de nadering`);
      if (s.kind !== 'arrival') ok(P.some((p) => p.ph === 'climb' && !p.gear) && P.filter((p) => p.ph === 'climb' && p.agl <= 20).every((p) => p.gear), `${id}: gestel in na het opstijgen, niet eerder`);
      // fases en baan
      const H = s.rwy.H;
      if (s.kind !== 'arrival') {
        const r = P.filter((p) => p.ph === 'roll');
        ok(r.every((p) => Math.abs(wrap(p.h - H)) < 0.01), `${id}: de startrol loopt in de koers van de baan`);
        ok(r.every((p) => { const l = s.rwy.local(p.x, p.y); return l.u >= -1 && l.u <= s.rwy.L && Math.abs(l.w) <= s.rwy.width / 2; }), `${id}: de startrol blijft op de baan`);
        ok(r[0].v < 12 && r[r.length - 1].v >= A.CRAFT[s.craft].vr - 0.5, `${id}: versnelt van stilstand tot rotatiesnelheid`);
        const lift = P.find((p) => p.ph === 'climb');
        ok(s.rwy.local(lift.x, lift.y).u < s.rwy.L, `${id}: komt los voor het eind van de baan`);
        ok(P.filter((p) => p.ph === 'roll').some((p) => p.pitch > 0.05), `${id}: de neus gaat omhoog bij het loskomen`);
        const climb = P.filter((p) => p.ph === 'climb');
        ok(climb[climb.length - 1].z - climb[0].z > 100 && climb.every((p, i) => i === 0 || p.z >= climb[i - 1].z - 1e-6), `${id}: klimt gestaag`);
      }
      if (s.kind !== 'departure') {
        const fin = P.filter((p) => p.ph === 'final');
        ok(fin.slice(-20).every((p) => Math.abs(wrap(p.h - H)) < 0.03), `${id}: de nadering is uitgelijnd op de baan`);
        ok(fin.slice(-20).every((p) => Math.abs(s.rwy.local(p.x, p.y).w) < 12), `${id}: de nadering ligt op de middenlijn`);
        const flare = P.filter((p) => p.ph === 'flare');
        const first = P.find((p) => p.ph === 'rollout');
        const l = s.rwy.local(first.x, first.y);
        ok(l.u > 0 && l.u < s.rwy.L && Math.abs(l.w) < s.rwy.width / 2, `${id}: neerzetten op de baan (u ${l.u.toFixed(0)}, w ${l.w.toFixed(1)})`);
        ok(Math.abs(first.z - ank.rwy.gz) < 0.01 && flare.every((p) => p.z >= ank.rwy.gz - 1e-6), `${id}: touchdown op baanhoogte en de uitvlakking blijft erboven`);
        ok(Math.abs(wrap(first.h - H)) < 0.01, `${id}: neerzetten in de koers van de baan`);
        const sink = flare.map((p, i) => (i ? (flare[i - 1].z - p.z) / Math.max(1e-3, p.t - flare[i - 1].t) : 0));
        ok(Math.max(...sink) < 3.5, `${id}: zakt zacht (${Math.max(...sink).toFixed(1)} m/s)`);
        ok(first.v <= A.CRAFT[s.craft].vtd + 0.5 && P[P.length - 1].v < 0.5, `${id}: rolt uit tot stilstand op het platform`);
        const gl = fin.map((p) => p.z - ank.rwy.gz);
        ok(gl[0] > gl[gl.length - 1] && fin.every((p, i) => i === 0 || p.z <= fin[i - 1].z + 1e-6), `${id}: daalt op het glijpad`);
      }
    }
    if (s.craft === 'jet') ok(P.every((p) => p.agl >= 1200) && Math.abs(P[0].h - P[P.length - 1].h) < 1e-9, `${id}: jet vliegt hoog en recht`);
    if (s.craft === 'glider') ok(P.every((p) => p.agl >= 250), `${id}: zweefvliegtuig blijft boven 250 m`);
  }

  // de lichten: een toestel dat rolt of vliegt heeft lichten, een geparkeerd toestel niet
  const circ = plan.find((s) => s.kind === 'circuit') || plan.find((s) => s.runway);
  const mid = A.stateAt(circ.path, circ.dur * 0.4);
  const rec = { isPlane: true, driver: 'ambient', onGround: mid.onGround, airborne: !mid.onGround, speed: mid.v, throttle: 0.6, groundZ: mid.z - mid.agl, z: mid.z, model: {} };
  const ls = aircraftLightState(rec, 1);
  ok(ls.nav && ls.strobe && ls.beacon, `${tag}: een vliegend ambient toestel voert navigatielichten, strobe en beacon`);
}

// de tijdslus: een vlucht over middernacht loopt door
const fake = { t0: 1400, dur: 100, path: { pts: [{ x: 0, y: 0, z: 0, h: 0, v: 1, t: 0, pitch: 0, roll: 0, ph: 'a', onGround: false, gear: true, agl: 0 }, { x: 100, y: 0, z: 0, h: 0, v: 1, t: 100, pitch: 0, roll: 0, ph: 'a', onGround: false, gear: true, agl: 0 }], dur: 100 } };
ok(A.stateAt(fake.path, A.tauOf(fake, 30)) && Math.abs(A.stateAt(fake.path, A.tauOf(fake, 30)).x - 70) < 1e-6, 'een vlucht over middernacht loopt door in de volgende dag');

// bron: geen PointLights of SpotLights, geen echte merken, geluid en koppeling aanwezig
const src = ['ambientaircraft.js', 'ambientaircraftrun.js', 'ambientaircraft3d.js'].map((f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8')).join('\n');
ok(!/PointLight|SpotLight/.test(src.replace(/geen PointLights/g, '')), 'geen PointLights of SpotLights in de ambient vliegtuigen');
ok(/updatePlaneGear/.test(src) && /updateAircraftLights/.test(src), 'het gestel en de vliegtuiglichten van het spel worden gebruikt');
const sfx = fs.readFileSync(new URL('../game/js/sfx/aircraft.js', import.meta.url), 'utf8');
ok(/world\.ambientAircraft/.test(sfx), 'het geluid (sfx/aircraft.js) leest de ambient toestellen');
const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/updateAmbientAircraft\(animDt, world\)/.test(main), 'main.js roept het ambient verkeer elk beeld aan (host en gast)');
ok(/ambientaircraft/.test(fs.readFileSync(new URL('../scripts/perf/frame_budget.json', import.meta.url), 'utf8')), 'het frame-budget kent de probe ambientaircraft');

// de kosten van een beeld: een dag aan plannen en 10 minuten aan beelden
const t0 = process.hrtime.bigint();
A.planDay({ ...ankers[0], velden: [...ankers[0].velden] }, 3);
const planMs = Number(process.hrtime.bigint() - t0) / 1e6;
const plan0 = A.planDay(ankers[0], 0);
const t1 = process.hrtime.bigint();
for (let k = 0; k < 2000; k++) A.activeAt(plan0, (k * 0.5) % A.DAG_S, { player: { x: ankers[0].rwy.x, y: ankers[0].rwy.y } });
const frameMs = Number(process.hrtime.bigint() - t1) / 1e6 / 2000;
ok(frameMs < 0.3, `een beeld kost ${frameMs.toFixed(3)} ms (budget 0,3 ms), het dagplan eenmalig ${planMs.toFixed(0)} ms`);

console.log(bad ? `${bad} van ${n} mislukt` : `ambient_aircraft_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
