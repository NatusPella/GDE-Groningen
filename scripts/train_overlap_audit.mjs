// Audit (ov-overlap-29-11): staan er ooit twee treinen door elkaar? Rekent met de echte kaart (spoorlijnen), het echte rooster en het ambient-plan,
// over een speeldag, met de speler overal (alle ambient treinen bestaan: het strengste geval). Telt per paar treinen dat binnen elkaars lengte staat
// (op hetzelfde spoor, ook tussen lijnen die spoor delen) en rapporteert de oorzaak: rooster tegen rooster, ambient tegen rooster, ambient tegen ambient.
//   GAME_WORLD=<wereld> node scripts/train_overlap_audit.mjs [--dag=werk|za|zo] [--stap=0.5] [--json]
import fs from 'node:fs';
import { heeftStationkaart, laadStationKaart } from './lib/stationkaart.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DAG = arg('dag', 'werk'), STAP = +arg('stap', 0.5), JSONOUT = process.argv.includes('--json');
if (!heeftStationkaart()) { console.log('SKIP train_overlap_audit: geen wereld (GAME_WORLD)'); process.exit(0); }
const K = await laadStationKaart();
const RW = K.RW;
const { bouwDienst, actieveLegs } = await import('../game/js/trainservice.js');
const { ambientPlan, ambientStand, klokNaSeconden } = await import('../game/js/ambienttrains.js');
const rooster = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
const routes = RW.getRoutes();
const halfLen = (route) => { const c = RW.TRAIN_TYPES[route.train] || RW.TRAIN_TYPES.gtw; return (c.segments.reduce((a, g) => a + g.len, 0) + (c.segments.length - 1) * c.gap) / 2; };
export const dienstOpties = { geo: (ri, s) => RW.routePoint(routes[ri], s), halfLen: (ri) => halfLen(routes[ri]) };
const dienst = bouwDienst(rooster, DAG, routes, process.argv.includes('--zonder') ? {} : dienstOpties);
const plannen = routes.map((r) => (dienst.perLijn.has(r.name) ? ambientPlan(r, r.name) : null));

export function trainsAt(hours) {
  const nu = hours * 3600, R = klokNaSeconden(hours), uit = [];
  for (const a of actieveLegs(dienst, routes, nu, null)) {
    const r = routes[a.leg.routeIdx];
    uit.push({ id: a.leg.id, soort: 'rooster', route: r, ri: a.leg.routeIdx, c: a.stand.s, hl: halfLen(r), v: a.stand.v });
  }
  routes.forEach((r, ri) => {
    const pl = plannen[ri];
    if (!pl) return;
    pl.treinen.forEach((tr, i) => { const st = ambientStand(pl, tr, R); uit.push({ id: `amb:${r.name}#${i}`, soort: 'ambient', route: r, ri, c: st.s, hl: halfLen(r), v: st.v }); });
  });
  return uit;
}

export function overlaps(ts) {
  const xy = ts.map((t) => RW.routePoint(t.route, t.c));
  const res = [];
  for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
    const a = ts[i], b = ts[j];
    const d = a.ri === b.ri ? Math.abs(a.c - b.c) : Math.hypot(xy[i][0] - xy[j][0], xy[i][1] - xy[j][1]);
    if (d < a.hl + b.hl - 1) res.push([a, b, d]);
  }
  return res;
}

if (!process.env.GDE_AUDIT_LIB) {
  const paren = new Map();   // paar-sleutel -> { eerste, laatste, n, soort, d }
  let frames = 0, maxTrains = 0;
  for (let t = 0; t < 1440; t += STAP) {
    const uren = t / 60;
    const ts = trainsAt(uren);
    frames++; maxTrains = Math.max(maxTrains, ts.length);
    for (const [a, b, d] of overlaps(ts)) {
      const sleutel = [a.id, b.id].sort().join(' <> ');
      const p = paren.get(sleutel) || { n: 0, eerste: t, soort: [a.soort, b.soort].sort().join('+'), dMin: 1e9, s: a.c };
      p.n++; p.laatste = t; p.dMin = Math.min(p.dMin, d);
      paren.set(sleutel, p);
    }
  }
  const perSoort = {};
  for (const p of paren.values()) perSoort[p.soort] = (perSoort[p.soort] || 0) + 1;
  console.log(`dag ${DAG}: ${frames} beelden, max ${maxTrains} treinen tegelijk, ${paren.size} paar(en) door elkaar`, JSON.stringify(perSoort));
  if (!JSONOUT) for (const [k, p] of [...paren].slice(0, 25)) console.log(' ', k, `${p.n} beelden, vanaf ${p.eerste.toFixed(0)}s, dmin ${p.dMin.toFixed(1)} m`);
  process.exit(paren.size ? 1 : 0);
}
