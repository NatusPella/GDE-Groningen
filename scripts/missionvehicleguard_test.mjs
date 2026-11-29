// Het missievoertuig blijft instapbaar na 1 tot 10 keer doodgaan en opnieuw proberen (29-11, melding Jonathan: het vliegtuig
// van Roelfien was na een paar keer doodgaan niet meer in te stappen). Puur in node: de echte planestage.js op een nepwereld,
// plus de regels van missionvehicleguard.js over alle missies met een voertuig in de missiedata.
//   node scripts/missionvehicleguard_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const G = await import('../game/js/missionvehicleguard.js');
const { enterPlaneStage, updatePlaneStage, releasePlaneStage, tryBoardPlane } = await import('../game/js/planestage.js');
const { canEnterVehicle, findEnterableVehicle } = await import('../game/js/vehicle/enter.js');
const { makeStrip } = await import('../game/js/planecontrol.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// --- de regels ---
{
  const v = { driver: null, health: 100 }; const w = [v];
  ok(G.boardBlockers(v, w).length === 0, 'een leeg voertuig is instapbaar');
  ok(G.boardBlockers(v, []).includes('niet-in-wereld'), 'niet in de wereld wordt gezien');
  for (const [k, val, reden] of [['wrecked', true, 'wrak'], ['disabled', true, 'uitgeschakeld'], ['sinking', {}, 'zinkt'], ['driver', 'cine', 'spookbestuurder'], ['driver', 7, 'spookbestuurder']]) {
    const x = { driver: null, [k]: val };
    ok(G.boardBlockers(x, [x]).includes(reden), `reden ${reden}`);
    ok(canEnterVehicle(x) === (G.boardBlockers(x, [x]).length === 0), `blokkers kloppen met canEnterVehicle (${reden})`);
    G.readyMissionVehicle(x);
    ok(G.boardBlockers(x, [x]).length === 0 && canEnterVehicle(x), `readyMissionVehicle maakt het instapbaar (${reden})`);
  }
  const tank = { fuel: 3, fuelMax: 80 }; G.readyMissionVehicle(tank);
  ok(tank.fuel === 80, 'getankt');
  const a = { t: 1 }, b = { t: 1 }, c = { t: 1, driver: 'player' };
  const list = [a, b, c];
  ok(G.dropStaleTwins(list, a, 't') === 1 && list.length === 2 && list.includes(c), 'kopieen weg, bezette kopie blijft');
  const home = { x: 0, y: 0 };
  const g = (v, vs, actor) => G.guardMissionVehicle({ v, vehicles: vs, home, actor }).action;
  const fine = { x: 1, y: 1, driver: null };
  ok(g(fine, [fine], null) === 'ok', 'vangnet: ok');
  ok(g(null, [], null) === 'respawn', 'vangnet: weg geeft respawn');
  ok(g(fine, [], null) === 'respawn', 'vangnet: niet in wereld geeft respawn');
  ok(g({ x: 0, y: 0, wrecked: true }, null, null) === 'respawn', 'vangnet: wrak geeft respawn');
  ok(g({ x: 0, y: 0, disabled: true }, null, null) === 'ready', 'vangnet: uitgeschakeld geeft ready');
  ok(g({ x: 900, y: 0 }, null, null) === 'home', 'vangnet: ver weg geeft home');
  ok(g({ x: NaN, y: 0 }, null, null) === 'home', 'vangnet: NaN geeft home');
  const zit = { x: 900, y: 0 };
  ok(g(zit, null, { inVehicle: zit }) === 'ok', 'vangnet: de speler zit erin, niets doen');
}

// --- de levenscyclus van het vliegtuig van Roelfien, echte planestage.js ---
const STRIP = { x: 100, y: 200, heading: 0.4, length: 520 };
const vorig = (seed) => { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; };
function nepWereld() {
  const p = {
    x: 105, y: 205, z: 0, inVehicle: null, angle: 0,
    enterVehicle(v) { if (!canEnterVehicle(v)) return; v.driver = 'player'; this.inVehicle = v; },
    exitVehicle() { if (this.inVehicle) { this.inVehicle.driver = null; this.inVehicle = null; } },
  };
  return { vehicles: [], player: p, players: [], map: { groundHeightAt: () => 0 }, addMessage() {}, time: 0 };
}
const st = { kind: 'plane', strip: STRIP, label: 'Stap in het vliegtuig' };
const planes = (w) => w.vehicles.filter((v) => v.isPlane);
const at = makeStrip(STRIP).point(30);

for (const stoornis of ['lucht-dood', 'grond-dood', 'water', 'wrak', 'spookstoel', 'disabled', 'verdwenen', 'ver-weg', 'bezet-door-speler']) {
  for (let N = 1; N <= 10; N++) {
    const w = nepWereld();
    let bad = '';
    for (let poging = 0; poging <= N && !bad; poging++) {
      const S = {};
      enterPlaneStage(w, st, S);
      const lijst = planes(w);
      if (lijst.length !== 1) { bad = `poging ${poging}: ${lijst.length} vliegtuigen`; break; }
      w.player.inVehicle = null; w.player.x = at.x + 3; w.player.y = at.y;
      const dichtbij = findEnterableVehicle(w.player.x, w.player.y, w.vehicles);
      if (dichtbij !== lijst[0]) { bad = `poging ${poging}: het dichtstbijzijnde instapbare voertuig is het vliegtuig niet`; break; }
      const v = lijst[0];
      if (poging === N) {
        // de laatste poging: de stoornis staat er al; het vangnet van de stap moet het oplossen
        if (stoornis === 'wrak') { v.wrecked = true; v.health = 0; }
        if (stoornis === 'spookstoel') v.driver = 'cine';
        if (stoornis === 'disabled') v.disabled = true;
        if (stoornis === 'verdwenen') w.vehicles.splice(w.vehicles.indexOf(v), 1);
        if (stoornis === 'ver-weg') { v.x += 3000; v.y -= 2000; }
        if (stoornis === 'water') { v.sinking = { t: 0 }; v.z = -4; }
        if (stoornis === 'bezet-door-speler') { v.driver = 'player'; w.player.inVehicle = v; }
        for (let k = 0; k < 3; k++) updatePlaneStage(0.1, w, st, S);
        const l2 = planes(w);
        const doel = l2.find((q) => !q.wrecked && !q.sinking);
        const blijft = stoornis === 'bezet-door-speler';
        if (!doel) { bad = `${stoornis}: geen heel vliegtuig na de vangnetstap`; break; }
        if (!blijft && !canEnterVehicle(doel)) { bad = `${stoornis}: niet instapbaar na het vangnet`; break; }
        if (l2.length > 1 && !blijft) { bad = `${stoornis}: ${l2.length} vliegtuigen na het vangnet`; break; }
        if (!blijft) {
          w.player.inVehicle = null; w.player.x = doel.x + 3; w.player.y = doel.y;
          if (!(tryBoardPlane(w) && w.player.inVehicle === doel)) bad = `${stoornis}: de speler kan niet instappen`;
        }
        break;
      }
      // poging mislukt: dood in de lucht / op de grond / in water; het toestel blijft zoals het is
      if (stoornis === 'lucht-dood') { v.z = 300; v.plane.onGround = false; v.driver = 'player'; w.player.inVehicle = v; w.player.exitVehicle(); v.speed = 40; }
      if (stoornis === 'grond-dood') { v.x += 80; v.y += 40; v.driver = null; }
      if (stoornis === 'water') { v.sinking = { t: 1 }; v.wrecked = true; v.x += 500; }
      if (stoornis === 'wrak') { v.wrecked = true; v.health = 0; }
      releasePlaneStage(w);
    }
    ok(!bad, `vliegtuig ${stoornis} na ${N}x dood`, bad);
  }
}

// --- alle missies met een voertuig: na 1 tot 10 doden is het voertuig instapbaar ---
const kaal = new Proxy({}, { get: (t, k) => (['landmarks', 'buildings', 'roads', 'shops'].includes(k) ? [] : () => []) });
const pt = (x, y) => ({ x, y, road: null });
const defs = [];
for (const [mod, fn, args] of [
  ['missions_defs.js', 'buildDefsVoorMuseum', { map: kaal, walk: pt, drive: pt }],
  ['missions_defs.js', 'buildDefsNaMuseum', { walk: pt, drive: pt }],
  ['missions_nieuw.js', 'buildNieuwDefs', { map: kaal, walk: pt, drive: pt }],
  ['missions_akte2.js', 'buildAkte2Defs', {}],
  ['missions_akte4.js', 'buildAkte4Defs', undefined],
  ['missions_akte5.js', 'buildAkte5Defs', { map: kaal, walk: pt, drive: pt }],
  ['missions_akte6.js', 'buildAkte6Defs', undefined],
  ['missionsdata_zij.js', 'buildZijDefs', { map: kaal, walk: pt }],
]) {
  try { defs.push(...(await import(`../game/js/${mod}`))[fn](args)); } catch (e) { ok(false, `${mod} ${fn} bouwt`, e.message); }
}
const metVoertuig = defs.filter((d) => d && !d.retired && d.start && (d.vehicle || d.heroCar || d.type === 'deliver' || d.type === 'boat' || (d.stages || []).some((s) => s.kind === 'plane')));
ok(metVoertuig.length >= 10, 'missies met een voertuig gevonden', metVoertuig.length);
ok(metVoertuig.some((d) => (d.stages || []).some((s) => s.kind === 'plane')), 'de vliegtuigmissie zit erbij');
for (const d of metVoertuig) {
  for (let N = 1; N <= 10; N++) {
    const w = []; const home = { x: d.start.x, y: d.start.y };
    let v = { x: home.x + 2, y: home.y, driver: null, missionCar: true, health: 100 }; w.push(v);
    const rnd = vorig(N * 7919 + String(d.label).length);
    for (let dood = 0; dood < N; dood++) {
      const k = Math.floor(rnd() * 6);
      if (k === 0) v.wrecked = true;
      if (k === 1) v.driver = 'cine';
      if (k === 2) v.disabled = true;
      if (k === 3) w.splice(w.indexOf(v), 1);
      if (k === 4) v.x += 900;
      if (k === 5) v.sinking = {};
      for (let tick = 0; tick < 3; tick++) {
        const r = G.guardMissionVehicle({ v, vehicles: w, home, actor: { x: home.x, y: home.y, inVehicle: null } });
        if (r.action === 'respawn') { const i = w.indexOf(v); if (i >= 0) w.splice(i, 1); v = { x: home.x, y: home.y, driver: null, missionCar: true, health: 100 }; w.push(v); }
        else if (r.action === 'home') { v.x = home.x; v.y = home.y; G.readyMissionVehicle(v); }
        else if (r.action === 'ready') G.readyMissionVehicle(v);
      }
    }
    ok(w.includes(v) && canEnterVehicle(v) && Math.hypot(v.x - home.x, v.y - home.y) <= G.MAX_AWAY_M, `${d.label}: instapbaar na ${N}x dood`);
  }
}

// --- de bron: het vangnet hangt aan de missielus en de vliegtuigstap ---
const mis = fs.readFileSync(new URL('../game/js/missions.js', import.meta.url), 'utf8');
ok(/readyMissionVehicle\(mv\)/.test(mis), 'missions.js roept het vangnet aan');
const ps = fs.readFileSync(new URL('../game/js/planestage.js', import.meta.url), 'utf8');
ok(/dropStaleTwins/.test(ps) && /guardPlane\(world, st\)/.test(ps), 'planestage.js ruimt kopieen op en bewaakt de instapstap');

console.log(fails ? `${fails} van ${n} missievoertuigchecks mislukt` : `missionvehicleguard_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
