// Audit (ov-overlap-29-11): staan er ooit twee treinen door elkaar? Draait de echte railway.js (rooster-treinen, ambient treinen, blokstelsel) op de
// echte kaart met het echte rooster over een speeldag, met de speler op elk station (de ambient treinen bestaan alleen binnen 800 m), en telt de paren
// die in elkaar staan, wagen tegen wagen (los van de regels waarmee railway.js ze weert). Ook voor vóór/na: --zonder zet het blokstelsel uit.
//   GAME_WORLD=<wereld> node scripts/train_overlap_audit.mjs [--dag=werk|za|zo] [--stap=1] [--spots=station|hub] [--zonder] [--json]
import fs from 'node:fs';
import { heeftStationkaart, laadStationKaart } from './lib/stationkaart.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DAG = arg('dag', 'werk'), STAP = +arg('stap', 1), SPOTS = arg('spots', 'station'), ZONDER = process.argv.includes('--zonder');
export async function auditTreinen({ dag = DAG, stap = STAP, spots = SPOTS, zonder = ZONDER, log = () => {} } = {}) {
  const K = await laadStationKaart();
  const RW = K.RW;
  const { createServiceSource } = await import('../game/js/trainservice.js');
  const rooster = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
  const mkWorld = (x, y) => ({ map: K.map, vehicles: [], pedestrians: [], player: { x, y, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, radius: 0.35 }, companion: null, time: 0, clock: 0, money: 0, wanted: 0, input: { isDown: () => false, wasPressed: () => false, consume() {}, reset() {} }, onRespawn: [], audioEvents: [], particles: [], addMessage() {}, health: 100, armor: 0 });
  const bron = () => createServiceSource({ rooster: () => rooster, routes: RW.getRoutes, dagsoort: () => dag, klok: (w) => w.clock || 0, opties: zonder ? {} : RW.treinDienstOpties });
  RW.BLOKSTELSEL.aan = !zonder;
  RW.initRailway(mkWorld(0, 0));
  const routes = RW.getRoutes();
  // de plekken voor de speler: elk station (gegroepeerd op 300 m) of alleen het knooppunt
  const plekken = [];
  for (const r of routes) for (const s of r.stops) {
    if (s.offmap || s.s < 0 || s.s > r.len) continue;
    const p = RW.routePoint(r, s.s);
    if (spots === 'hub' && s.name !== 'Groningen Hoofdstation') continue;
    if (!plekken.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 300)) plekken.push(p);
  }
  const idVan = (t) => (t.rit ? t.rit.leg.id : t.ambient ? `amb:${t.route.name}#${t.route.ambient.indexOf(t)}` : `pendel:${t.route.name}`);
  const paren = new Map();
  let frames = 0, maxTreinen = 0, hoogsteV = 0, somRooster = 0, somAmbient = 0;
  for (const [px, py] of plekken) {
    RW.initRailway(mkWorld(0, 0));
    RW.setTreinDienst(bron());
    const w = mkWorld(px + 8, py + 8);
    w.clock = 0;
    for (let t = 0; t < 1440; t += stap) {
      w.clock = t / 60;
      RW.updateRailway(stap, w);
      const ts = RW.getTrains().filter((x) => x.gastWeg !== true);
      frames++; maxTreinen = Math.max(maxTreinen, ts.length);
      for (const x of ts) { hoogsteV = Math.max(hoogsteV, x.v); if (x.rit) somRooster++; else if (x.ambient) somAmbient++; }
      for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
        const a = ts[i], b = ts[j];
        const mA = a.cars[a.cars.length >> 1], mB = b.cars[b.cars.length >> 1];
        if (Math.hypot(mA.x - mB.x, mA.y - mB.y) > a.halfLen + b.halfLen) continue;
        let bots = false;
        for (const ca of a.cars) { for (const cb of b.cars) if (Math.hypot(ca.x - cb.x, ca.y - cb.y) < (ca.len + cb.len) / 2 - 1) { bots = true; break; } if (bots) break; }
        if (!bots) continue;
        const ia = idVan(a), ib = idVan(b), k = [ia, ib].sort().join(' <> ');
        const soort = [a.ambient ? 'ambient' : a.rit ? 'rooster' : 'ander', b.ambient ? 'ambient' : b.rit ? 'rooster' : 'ander'].sort().join('+');
        const p = paren.get(k) || { n: 0, soort, eerste: t, dMin: 1e9 };
        p.n++; p.dMin = Math.min(p.dMin, Math.hypot(mA.x - mB.x, mA.y - mB.y));
        paren.set(k, p);
      }
    }
    log(`spot ${plekken.indexOf(plekken.find((q) => q[0] === px && q[1] === py)) + 1}/${plekken.length}: ${paren.size} paren`);
  }
  const perSoort = {};
  for (const p of paren.values()) perSoort[p.soort] = (perSoort[p.soort] || 0) + 1;
  return { somRooster, somAmbient, dag, frames, plekken: plekken.length, maxTreinen, hoogsteV, paren, perSoort };
}

if (!process.env.GDE_AUDIT_LIB) {
  if (!heeftStationkaart()) { console.log('SKIP train_overlap_audit: geen wereld (GAME_WORLD)'); process.exit(0); }
  const r = await auditTreinen({ log: (m) => process.stderr.write(m + '\n') });
  console.log(`dag ${r.dag}${ZONDER ? ' (zonder blokstelsel)' : ''}: ${r.plekken} plekken, ${r.frames} beelden, max ${r.maxTreinen} treinen tegelijk, hoogste snelheid ${r.hoogsteV.toFixed(1)} m/s, treinen per beeld: rooster ${(r.somRooster / r.frames).toFixed(2)}, ambient ${(r.somAmbient / r.frames).toFixed(2)}, ${r.paren.size} paar(en) door elkaar`, JSON.stringify(r.perSoort));
  if (!process.argv.includes('--json')) for (const [k, p] of [...r.paren].slice(0, 20)) console.log(' ', k, `${p.n} beelden, eerst ${p.eerste}s, dmin ${p.dMin.toFixed(1)} m`);
  process.exit(r.paren.size ? 1 : 0);
}
