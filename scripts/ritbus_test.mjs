// De rit van bus en trein (reisrit3d.js, ritpad.js): bus en trein tonen de reis zoals de taxi, zonder laadscherm.
//   node scripts/ritbus_test.mjs [--paren=N] [--treinparen=N]
// Op de echte kaart (game/world; zonder: alleen de pure controles): voor busparen (haltes van de lijnen) en stationparen (treinen)
// wordt de rit nagespeeld zonder DOM: elke reis heeft een pad, een duur binnen de grenzen (15 tot 45 s), een tijdsprong die de klok
// laat verlopen tot de aankomsttijd, haltes waar de rit echt stilstaat, en eindigt op de bestemming. Daarnaast een controle dat
// bus en trein via de echte rit lopen en niet via het laadscherm of de oude plaatjesscène.
import './node3d.mjs';
import fs from 'node:fs';
import { worldDirUrl } from './lib/worldlocator.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? +a.slice(k.length + 3) : d; };
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${i !== '' ? ` (${i})` : ''}`); } };
const P = await import('../game/js/ritpad.js');
const { busTrip } = await import('../game/js/ovopties.js');
const { ritRoute } = await import('../game/js/ridepath.js');

// ---- de pure kant: haltes als tijdsvervorming -------------------------------------------------------
{
  const basis = P.ritTijdplan(5000, { mode: 'bus', etaS: 600 });
  ok(basis.mode === 'bus' && basis.v === 13, 'de bus heeft zijn eigen kruissnelheid', JSON.stringify([basis.mode, basis.v]));
  const plan = P.metHaltes(basis, [{ name: 'A', s: 60 }, { name: 'B', s: 100 }, { name: 'M', s: 2500 }, { name: 'Z', s: 4900 }, { name: 'Y', s: 4950 }]);
  ok(plan.stops.length >= 2 && plan.stops.length <= P.HALTE.maxStops, 'hoogstens maxStops haltes met stilstand', String(plan.stops.length));
  ok(plan.overgeslagen.includes('M') && plan.houdS > basis.houdS, 'een halte in de tijdsprong wordt overgeslagen en genoemd in het zwart');
  const mid = P.ritStandMetHaltes(plan, plan.stops[0].a + P.HALTE.stilS + P.HALTE.remS * 1.5 + plan.openS - plan.stops[0].tau + plan.houdS / 2);
  ok(mid.fase === 'sprong' && mid.sprongHalte !== '', 'in het zwart staat de naam van een overgeslagen halte', mid.fase);
  ok(plan.totaalS > basis.totaalS, 'de haltes maken de rit langer');
  let lastS = -1; const gezien = new Set(); let vMax = 0, stil = 0;
  for (let t = 0; t <= plan.totaalS; t += 0.05) {
    const st = P.ritStandMetHaltes(plan, t);
    ok(st.s >= lastS - 1e-6, 'de rit loopt nooit terug', `t=${t.toFixed(2)}`);
    lastS = st.s; vMax = Math.max(vMax, st.v);
    if (st.halte) { gezien.add(st.halte); ok(st.v < 0.5, 'bij een halte staat de bus stil', st.v.toFixed(2)); stil += 0.05; }
  }
  ok(gezien.size === plan.stops.length, 'elke halte komt in beeld', [...gezien].join(','));
  ok(Math.abs(stil - plan.stops.length * P.HALTE.stilS) < 0.3 * plan.stops.length + 0.2, 'de stilstand duurt stilS per halte', stil.toFixed(2));
  const eind = P.ritStandMetHaltes(plan, plan.totaalS);
  ok(Math.abs(eind.s - 5000) < 1 && eind.v === 0 && eind.fase === 'aankomst', 'de rit eindigt op de bestemming en staat stil');
  ok(Math.abs(eind.minuten - plan.clockMin) < 0.5, 'de klok is bij de aankomst op de aankomsttijd', `${eind.minuten} vs ${plan.clockMin}`);
  ok(vMax <= 20.5, 'niet sneller dan de maximumsnelheid', vMax.toFixed(1));
  for (const h of plan.stops) { const st = P.ritStandMetHaltes(plan, h.a + P.HALTE.stilS / 2); ok(Math.abs(st.s - h.s) < 1.5, 'de bus staat op de plek van de halte', `${h.name}: ${st.s.toFixed(1)} vs ${h.s}`); }
  const kaal = P.metHaltes(basis, []);
  const k = P.ritStandMetHaltes(kaal, 3);
  ok(!kaal.stops && k.halte === '' && Math.abs(k.s - P.ritStand(basis, 3).s) < 1e-9, 'zonder haltes verandert er niets');
  ok(P.haltesVanLegs([{ kind: 'bus', length: 1000, haltes: [{ name: 'X', d: 400 }] }, { kind: 'walk', length: 50 }, { kind: 'bus', length: 800, haltes: [{ name: 'Y', d: 100 }] }], 'bus').map((h) => h.s).join() === '400,1100', 'de haltes van twee stukken liggen op de afgelegde weg');
  ok(P.haltesOmschrijving(['A', 'B', 'C', 'D']) === 'Langs A, B en 2 andere haltes' && P.haltesOmschrijving(['A']) === 'Langs A', 'de tekst over de overgeslagen haltes');
  ok(P.ritKanEcht('bus', { pad: [[0, 0], [100, 0]] }) && !P.ritKanEcht('bus', { pad: [[0, 0], [5, 0]] }), 'de bus rijdt echt over een pad van minstens 30 m');
  const cam = P.busRaamCamera({ x: 10, y: 20, z: 0, angle: 0 }, 0, 0);
  ok(cam.position.z > 1.5 && cam.lookAt.x > cam.position.x + 10 && cam.position.x > 10, 'de buscamera zit vooraan in de bus en kijkt door de voorruit de weg op');
}

// ---- de wiring: bus en trein gaan via de echte rit, niet via het laadscherm ---------------------------------
{
  const rit = fs.readFileSync(new URL('../game/js/reisrit.js', import.meta.url), 'utf8');
  const r3d = fs.readFileSync(new URL('../game/js/reisrit3d.js', import.meta.url), 'utf8');
  // G4: een gast krijgt alleen de korte scène in zijn eigen spel (de echte rit rijdt met de voertuigen van wie het spel opende)
  ok(/!gastReist\(world\) && \(plan\.mode === 'taxi' \|\| plan\.mode === 'trein' \|\| plan\.mode === 'bus'\)\) \{\s*const laadTeller/.test(rit), 'startMeerijden probeert de echte rit ook voor de bus (niet voor een gast)');
  ok(/plan\.mode === 'bus' \? bouwBus/.test(r3d), 'start3dRit bouwt de busrit');
  ok(/echt = start3dRit\(/.test(rit) && /active = rit;/.test(rit), 'de reisstatus is een lopende rit (active) zolang de echte scène speelt');
}

// ---- de echte kaart ------------------------------------------------------------------------------------------
const busFile = new URL('provincie-bus.json', worldDirUrl());
if (!fs.existsSync(busFile)) { console.log('  (geen game/world: alleen de pure controles)'); console.log(fails ? `${fails} van ${n} mislukt` : `ritbus_test: ok (${n} controles)`); process.exit(fails ? 1 : 0); }
const { loadGameWorld } = await import('./worldload.mjs');
const T = await loadGameWorld();
const map = T.world;
const B = await import('../game/js/busroutes.js');
const { insideBuilding } = await import('../game/js/routing.js');
const lines = B.prepareLines(JSON.parse(fs.readFileSync(busFile, 'utf8')).bus);

function speel(plan, naam, lengthM) {
  const stops = plan.stops || [];
  ok(plan.totaalS >= 15 && plan.totaalS <= 45, `${naam}: de duur ligt tussen 15 en 45 s`, plan.totaalS.toFixed(1));
  let lastS = -1, lastMin = -1; const namen = new Set();
  for (let t = 0; t <= plan.totaalS + 0.001; t += 0.1) {
    const st = P.ritStandMetHaltes(plan, t);
    if (!(st.s >= lastS - 1e-6) || !(st.minuten >= lastMin - 1e-6) || !(st.v >= 0)) { ok(false, `${naam}: s, klok en snelheid lopen vooruit`, t.toFixed(1)); return; }
    lastS = st.s; lastMin = st.minuten;
    if (st.halte) namen.add(st.halte);
  }
  const eind = P.ritStandMetHaltes(plan, plan.totaalS);
  ok(Math.abs(eind.s - lengthM) < 1 && eind.v === 0 && Math.abs(eind.minuten - plan.clockMin) < 0.5, `${naam}: de rit eindigt op de bestemming en de klok op de aankomsttijd`);
  ok(namen.size === stops.length, `${naam}: elke halte komt in beeld`, `${namen.size}/${stops.length}`);
  ok(!P.magSkippen(0.1, false) && P.magSkippen(P.RIT.skipGuardS + 0.1, false) && !P.magSkippen(5, true), `${naam}: overslaan kan na de eerste momenten, één keer`);
}

const stopsAll = [];
lines.forEach((l, li) => l.stops.forEach((st, si) => stopsAll.push({ li, si, x: st.x, y: st.y })));
const maxParen = arg('paren', 400);
let paren = 0, metOverstap = 0, pogingen = 0;
const geenRit = [];
const stap = Math.max(1, Math.floor((stopsAll.length * stopsAll.length) / (maxParen * 6)));
for (let i = 0; i < stopsAll.length && paren < maxParen; i++) {
  for (let j = (i * 7) % stap; j < stopsAll.length && paren < maxParen; j += stap) {
    const a = stopsAll[i], b = stopsAll[j];
    if (a === b || Math.hypot(a.x - b.x, a.y - b.y) < 1500) continue;
    pogingen++;
    const trip = busTrip(lines, [a.x, a.y], [b.x, b.y]);
    if (!trip) continue;
    const bl = trip.legs.filter((l) => l.kind === 'bus');
    const ruw = [];
    for (const l of bl) for (const p of l.pts) { const q = ruw[ruw.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) ruw.push([p[0], p[1]]); }
    if (!P.ritKanEcht('bus', { pad: ruw })) { geenRit.push(`${a.li}.${a.si}>${b.li}.${b.si}`); continue; }
    paren++; if (bl.length > 1) metOverstap++;
    const rr = ritRoute(ruw, { binnen: (x, y) => insideBuilding(map, x, y) });
    const som = bl.reduce((s, l) => s + l.length, 0);
    const plan = P.metHaltes(P.ritTijdplan(rr.pad.len, { mode: 'bus', etaS: trip.etaS }), P.haltesVanLegs(trip.legs, 'bus', rr.pad.len / som));
    const eindPlek = rr.pad.at(rr.pad.len), laatste = bl[bl.length - 1].pts.slice(-1)[0];
    ok(Math.hypot(eindPlek.x - laatste[0], eindPlek.y - laatste[1]) < 8, 'de rit eindigt bij de uitstaphalte', `${a.li}.${a.si}>${b.li}.${b.si}`);
    speel(plan, `bus ${a.li}.${a.si}>${b.li}.${b.si}`, rr.pad.len);
  }
}
console.log(`  ${paren} busparen met een rit (${metOverstap} met overstap), ${geenRit.length} zonder echt pad, van ${pogingen} geprobeerd`);
ok(paren >= 20, 'er zijn genoeg busreizen om te keuren', String(paren));
ok(geenRit.length === 0, 'elke busreis heeft een echt pad voor de rit', geenRit.slice(0, 5).join(' | '));

// treinen: de stationparen (zoals treinrit_stations_test), nu ook met de haltes onderweg
{
  const S = await import('../game/js/tilestore.js');
  const TW = await import('../game/js/tileworld.js');
  const PW = await import('../game/js/provinceworld.js');
  const root = worldDirUrl();
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
  const T2 = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  const m2 = T2.world;
  PW.initProvince({ index: T2.index, world: m2 });
  const F = await import('../game/js/countryfield.js');
  F.setCountryBounds(m2.meta.bounds);
  const { applyCityRoutes } = await import('../game/js/corridorrail.js');
  applyCityRoutes(m2, JSON.parse(fs.readFileSync(new URL('provincie-land.json', root), 'utf8')));
  const RW = await import('../game/js/railway.js');
  const { planTrainTrip } = await import('../game/js/routing.js');
  RW.initRailway({ map: m2, vehicles: [], pedestrians: [], player: { x: 0, y: 0, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, radius: 0.35 }, time: 0, clock: 10, addMessage() {} });
  const spoor = RW.getRoutes();
  const namen = new Map();
  for (const s of (m2.stations || []).concat(m2.countryStations || [])) if (s && Number.isFinite(s.x) && !namen.has(s.name)) namen.set(s.name, s);
  const stations = [...namen.values()];
  let tp = 0, metStops = 0, kort = 0, k = 0;
  const treinStap = Math.max(1, Math.floor((stations.length * stations.length) / arg('treinparen', 300)));
  for (const A of stations) for (const B of stations) {
    if (A === B || (k++ % treinStap)) continue;
    const trip = planTrainTrip(m2, [A.x, A.y], [B.x, B.y]);
    if (!trip) continue;
    const stukken = P.treinStukken(trip.legs, spoor);
    if (!P.ritKanEcht('trein', { stukken })) continue;
    tp++;
    const plan = P.metHaltes(P.ritTijdplan(stukken.lengthM, { mode: 'trein', etaS: trip.etaS }), P.haltesVanLegs(trip.legs, 'train'));
    if (plan.overgeslagen.length || (plan.stops && plan.stops.length)) metStops++;
    if (plan.kort) kort++;
    speel(plan, `trein ${A.name}>${B.name}`, stukken.lengthM);
  }
  console.log(`  ${tp} treinparen nagespeeld (${metStops} met een tussenstation waar de trein stopt, ${kort} korte)`);
  ok(tp >= 20, 'er zijn genoeg treinreizen om te keuren', String(tp));
  ok(metStops >= 1, 'minstens één treinreis stopt bij een tussenstation', String(metStops));
}
console.log(fails ? `${fails} van ${n} mislukt` : `ritbus_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
