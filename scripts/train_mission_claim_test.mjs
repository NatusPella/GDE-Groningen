// Een treinmissie wordt niet verpest door andere treinen (treinmissie-vrij-29-11): de missietrein heeft voorrang op een strook spoor voor en achter zich
// (trainservice.claimStrook/claimBezet, railway.js treinClaims). Pure delen altijd; het deel op de echte kaart (elke spoorlijn, rooster en ambient treinen
// over een speeldag, de missietrein rijdt een stuk langs het spoor) alleen met een gebouwde wereld (GAME_WORLD met index-provincie.json), anders SKIP.
//   node scripts/train_mission_claim_test.mjs
import './node3d.mjs';
import { heeftStationkaart, laadStationKaart } from './lib/stationkaart.mjs';
import fs from 'node:fs';

const { claimStrook, claimBezet, createServiceSource, CLAIM } = await import('../game/js/trainservice.js');
let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${i !== '' ? ' (' + i + ')' : ''}`); } };

// --- pure: de strook ---
{
  const st = claimStrook({ c: 1000, hl: 30, dir: 1, v: 0 });
  ok(st[0] === 1000 - 30 - CLAIM.stil && st[1] === 1000 + 30 + CLAIM.stil, 'stilstand: aan beide kanten vrij', st.join());
  const op = claimStrook({ c: 1000, hl: 30, dir: 1, v: 10 }), neer = claimStrook({ c: 1000, hl: 30, dir: -1, v: 10 });
  ok(op[1] - 1030 === CLAIM.voor && 970 - op[0] === CLAIM.achter, 'rijdend in +s: ver vooruit, kort achter', op.join());
  ok(970 - neer[0] === CLAIM.voor && neer[1] - 1030 === CLAIM.achter, 'rijdend in -s: gespiegeld', neer.join());
  ok(CLAIM.voor >= (32 * 32) / (2 * 2.2) + 200, 'de strook voor is langer dan de remweg van de bestuurde trein plus lucht');
}
// --- pure: wie staat erin (twee lijnen over hetzelfde spoor en een parallel spoor) ---
{
  const geo = (ri, c) => [c, ri === 2 ? 500 : 0];   // lijn 0 en 1 delen spoor, lijn 2 ligt 500 m ernaast
  const claims = () => [{ ri: 0, lo: 800, hi: 1600 }];
  const hl = 40;
  const items = [
    { id: 'zelfde-in', ri: 0, c: 1200, hl }, { id: 'zelfde-uit', ri: 0, c: 3000, hl },
    { id: 'andere-lijn-in', ri: 1, c: 1000, hl }, { id: 'andere-lijn-uit', ri: 1, c: 2500, hl },
    { id: 'parallel', ri: 2, c: 1200, hl }, { id: 'rand', ri: 0, c: 1600 + hl + 4, hl },
  ];
  const w = claimBezet(items, claims(), geo);
  ok(w.has('zelfde-in') && !w.has('zelfde-uit'), 'op dezelfde lijn: in de strook weg, erbuiten niet', [...w].join());
  ok(w.has('andere-lijn-in') && !w.has('andere-lijn-uit'), 'een lijn die over hetzelfde spoor loopt: ook weg in de strook', [...w].join());
  ok(!w.has('parallel'), 'een parallel spoor ernaast hoort er niet bij');
  ok(w.has('rand'), 'de rand telt de lengte van de trein mee (geen staart in de strook)');
  ok(claimBezet(items, [], geo).size === 0, 'zonder claims is niemand weg');
  const omgekeerd = claimBezet([...items].reverse(), claims(), geo);
  ok([...w].sort().join() === [...omgekeerd].sort().join(), 'deterministisch: de volgorde van de lijst doet er niet toe');
}

// --- de echte kaart ---
if (!heeftStationkaart()) {
  console.log('SKIP train_mission_claim_test (echte kaart): geen game/world met de provincie (zet GAME_WORLD)');
} else {
  const K = await laadStationKaart();
  const RW = K.RW;
  const rooster = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
  const mkWorld = (x, y) => ({ map: K.map, vehicles: [], pedestrians: [], player: { x, y, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, radius: 0.35 }, companion: null, time: 0, clock: 0, money: 0, wanted: 0, input: { isDown: () => false, wasPressed: () => false, consume() {}, reset() {} }, onRespawn: [], audioEvents: [], particles: [], addMessage() {}, health: 100, armor: 0 });
  const bron = () => createServiceSource({ rooster: () => rooster, routes: RW.getRoutes, dagsoort: () => 'werk', klok: (w) => w.clock || 0, opties: RW.treinDienstOpties });
  // wat er in de weg staat: een andere trein (geen missietrein) met een wagen binnen 6 m van het spoor in [c - hl - 8, c + hl + 8 + 250] van de missietrein
  const inDeWeg = (m, ander) => {
    const lo = m.c - m.halfLen - 8 - (m.dir < 0 ? 250 : 0), hi = m.c + m.halfLen + 8 + (m.dir > 0 ? 250 : 0);
    const lijn = [];
    for (let s = Math.max(0, lo); s <= Math.min(m.route.len, hi); s += 8) lijn.push(RW.routePoint(m.route, s));
    for (const o of ander) for (const car of o.cars) for (const q of lijn) if (Math.hypot(q[0] - car.x, q[1] - car.y) < 6) return true;
    return false;
  };
  // Eén missierit: de missietrein rijdt `rit` s lang met 18 m/s over een stuk van de lijn, op een speeldag-tijd; geeft hoe vaak er een andere trein in de weg stond
  // en hoe ver de missietrein kwam (een trein in de weg remt hem af: de timer van de missie).
  const rit = (route, s0, dir, uur, claim, stap = 1, duur = 100) => {
    RW.BLOKSTELSEL.claim = claim;
    const [x0, y0] = RW.routePoint(route, s0);
    RW.initRailway(mkWorld(0, 0));
    RW.setTreinDienst(bron());
    const r2 = RW.getRoutes().find((r) => r.name === route.name);
    const w = mkWorld(x0 + 6, y0 + 6);
    w.clock = uur;
    const m = RW.addMissionTrain(r2.name, r2.train, s0, dir);
    m.ctl.vWant = 18;
    let inWeg = 0, andere = 0, kop = 0;
    for (let t = 0; t < duur; t += stap) {
      w.clock = uur + t / 3600 * 60;
      RW.updateRailway(stap, w);
      const o = RW.getTrains().filter((x) => x !== m && x.state !== 'mission' && x.state !== 'player' && x.gastWeg !== true);
      andere += o.length;
      if (inDeWeg(m, o)) inWeg++;
    }
    kop = Math.abs(m.c - s0);
    RW.removeMissionTrain(m);
    return { inWeg, andere, afgelegd: kop };
  };
  RW.initRailway(mkWorld(0, 0));
  const lijnen = RW.getRoutes().filter((r) => r.pts && r.len > 1500);
  let somVoor = 0, somNa = 0, ritten = 0, trager = 0, snelNa = 0, snelVoor = 0;
  const uren = [6.5, 8.1, 12.3, 17.4, 21.6];
  for (const route of lijnen) {
    for (const f of [0.15, 0.4, 0.65]) {
      const [lo, hi] = RW.driveRange(route);
      const s0 = lo + (hi - lo) * f, dir = f < 0.5 ? 1 : -1;
      for (const uur of uren) {
        const voor = rit(route, s0, dir, uur, false), na = rit(route, s0, dir, uur, true);
        ritten++; somVoor += voor.inWeg; somNa += na.inWeg; snelVoor += voor.afgelegd; snelNa += na.afgelegd;
        if (na.afgelegd < voor.afgelegd - 1) trager++;
        ok(na.inWeg === 0, `${route.name} s=${s0.toFixed(0)} ${uur}u: geen andere trein in de weg van de missietrein`, `${na.inWeg} beelden (zonder claim: ${voor.inWeg})`);
      }
    }
  }
  RW.BLOKSTELSEL.claim = true;
  console.log(`echte kaart: ${lijnen.length} lijnen, ${ritten} missieritten van 100 s; andere trein in de weg: ${somVoor} beelden zonder claim, ${somNa} met; afgelegd gemiddeld ${(snelVoor / ritten).toFixed(0)} m zonder, ${(snelNa / ritten).toFixed(0)} m met`);
  ok(somVoor > 0, 'zonder de claim staat er wel een andere trein in de weg (de meting ziet het probleem)', String(somVoor));
  ok(trager === 0, 'met de claim komt de missietrein nooit minder ver dan zonder', String(trager));
  ok(snelNa >= snelVoor, 'met de claim rijdt de missietrein gemiddeld minstens zo ver', `${snelNa} ${snelVoor}`);
}
console.log(`train_mission_claim_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
