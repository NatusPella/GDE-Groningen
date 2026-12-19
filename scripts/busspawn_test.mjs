// Waar een bus verschijnt en wat hij daar mag (#322): manageBusPopulation uit vehicle.js op een kleine kaart.
//   een bus met lijn begint op de weg waar zijn lijn loopt, niet op het parallelle woonstraatje ernaast;
//   zonder lijn in de buurt rijden bussen alleen over het busnet (geen woonstraat, geen pad);
//   een bus die ver van zijn lijn is, verdwijnt als niemand kijkt.
//   node scripts/busspawn_test.mjs
import './node3d.mjs';

// Deze test gaat over regels, niet over geluk. Met Math.random zaait de gewone buspopulatie soms een bus
// pal op de plek waar de live bus moet komen, en dan faalden 2 van de 6 runs op "één bus per live
// voertuig". Een vaste reeks maakt elke run hetzelfde en een echte fout dus reproduceerbaar.
let zaad = 0x9e3779b9;
Math.random = () => {
  zaad = (zaad + 0x6d2b79f5) | 0;
  let t = Math.imul(zaad ^ (zaad >>> 15), 1 | zaad);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const V = await import('../game/js/vehicle.js');
const B = await import('../game/js/busroutes.js');
const { overTeNemen } = await import('../game/js/vehicle/buspop.js');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };

const road = (name, y, o = {}) => ({ name, cat: 'normal', type: 'residential', width: 6.5, oneway: false, pts: [[-600, y], [0, y], [600, y]], ...o });
const near = (r, x, y, d) => r.pts.some((p, i) => i < r.pts.length - 1 && Math.abs(y - p[1]) < d && x > r.pts[i][0] - d && x < r.pts[i + 1][0] + d);
function kaart(roads) {
  return {
    roads, buildings: [],
    roadsNear: (x, y, d) => roads.filter((r) => near(r, x, y, d)),
    buildingsNear: () => [], waterNear: () => [], greenNear: () => [], treesNear: () => [],
    nearestRoadPoint(x, y, reach = 400) {
      let best = null;
      for (const r of roads) for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1], t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0])) / ((b[0] - a[0]) ** 2 || 1)));
        const px = a[0] + (b[0] - a[0]) * t, py = a[1], d2 = (x - px) ** 2 + (y - py) ** 2;
        if (d2 < reach * reach && (!best || d2 < best.d2)) best = { x: px, y: py, road: r, d2, dist2: d2 };
      }
      return best;
    },
  };
}
const wereld = (map, extra = {}) => ({ map, time: 0, clock: 12, player: { x: 0, y: 0 }, vehicles: [], props: [], particles: [], stats: {}, addMessage() {}, audioEvents: [], ...extra });
const rondje = (w, n = 60) => { for (let i = 0; i < n; i++) V.manageBusPopulation(w); };
// De live-bustest wil één live bus, niet de willekeurige lijnbussen die hetzelfde startpunt kunnen bezetten.
// Ruim die tussen de rondjes op, zodat de test deterministisch is; de live bus blijft staan.
const rondjeLive = (w, n = 20) => {
  for (let i = 0; i < n; i++) {
    w.vehicles = w.vehicles.filter((v) => !v.isBus || v.liveId === 'live-1');
    V.manageBusPopulation(w);
  }
};

// 1. de lijn loopt over de tertiaire weg (y 0); ernaast, 20 m verder, ligt een woonstraatje dat dichter bij het spawnpunt kan zijn
{
  const hoofd = road('Hoofdweg', 0, { type: 'tertiary', width: 8 });
  const steegje = road('Wilgenpad', 4, { width: 6.5 });   // 4 m ernaast: ligt in de strook, maar is een woonstraat die de lijn niet volgt?
  const kaartje = kaart([hoofd, steegje]);
  const lijn = B.prepareLine({ id: 'a', ref: '1', pts: [[-600, 0], [600, 0]], stops: [] });
  V.setBusLines([lijn]);
  const w = wereld(kaartje);
  rondje(w);
  const bussen = w.vehicles.filter((v) => v.isBus);
  ok(bussen.length > 0, 'er verschijnen bussen op de lijn', String(bussen.length));
  ok(bussen.every((v) => v.road === hoofd || v.road === steegje), 'alleen op de twee wegen van de kaart');
  // het steegje ligt binnen 12 m van de lijn en loopt er helemaal naast: dat mag voor deze lijn; test hieronder met 40 m ernaast
}
{
  const hoofd = road('Hoofdweg', 0, { type: 'tertiary', width: 8 });
  const steegje = road('Wilgenpad', 40, { width: 6.5 });
  const smal = road('Kijkstraat', -30, { width: 3.2, type: 'tertiary' });
  const kaartje = kaart([hoofd, steegje, smal]);
  const lijn = B.prepareLine({ id: 'a', ref: '1', pts: [[-600, 0], [600, 0]], stops: [] });
  V.setBusLines([lijn]);
  const w = wereld(kaartje);
  rondje(w);
  const bussen = w.vehicles.filter((v) => v.isBus);
  ok(bussen.length > 0 && bussen.every((v) => v.road === hoofd), 'met een lijn begint elke bus op de weg van zijn lijn', bussen.map((v) => v.road.name).join());
  ok(bussen.every((v) => v.busRun && v.busRun.line === lijn), 'elke bus heeft zijn rit');
  // een bus die ver van de lijn is geraakt, verdwijnt als niemand kijkt
  const dwaal = bussen[0];
  dwaal.y = 400; dwaal.x = 300;
  w.player.x = 0; w.player.y = 0;
  V.manageBusPopulation(w);
  ok(!w.vehicles.includes(dwaal), 'een bus die 400 m van zijn lijn is, verdwijnt');
}
// 2. een lijn die over een woonstraat loopt: daar mag de bus wel
{
  const wilgen = road('Wilgenpad', 0, { width: 6.5 });
  const kaartje = kaart([wilgen]);
  const lijn = B.prepareLine({ id: 'w', ref: '7', pts: [[-600, 0], [600, 0]], stops: [] });
  V.setBusLines([lijn]);
  const w = wereld(kaartje);
  rondje(w);
  ok(w.vehicles.some((v) => v.isBus && v.road === wilgen), 'een lijn over een woonstraat: de bus rijdt daar (de lijndata is de echte route)');
}
// 3. zonder lijn in de buurt: geen bussen (#922: geen willekeurige nep-bussen,
//    ook niet op het busnet; elke bus volgt een echte dienst of een live bus)
{
  const wilgen = road('Wilgenpad', 0, { width: 6.5 });
  const pad = road('Fietspad', 30, { cat: 'cycle', type: 'cycleway', width: 2 });
  const kaartje = kaart([wilgen, pad]);
  V.setBusLines([]);
  const w = wereld(kaartje);
  rondje(w);
  ok(w.vehicles.filter((v) => v.isBus).length === 0, 'zonder lijn en zonder busnet: geen bussen op een woonstraat of pad');
  const hoofd = road('Hoofdweg', 60, { type: 'secondary', cat: 'major', width: 9 });
  const w2 = wereld(kaart([wilgen, pad, hoofd]));
  rondje(w2);
  ok(w2.vehicles.filter((v) => v.isBus).length === 0, 'zonder lijn ook geen bus op de hoofdweg (#922)');
}
// 4. live bussen (#395, livebussen.js): een echte bus op de lijn in bereik wordt een bus met liveId, één per id; de echte bus
//    bepaalt de snelheid; is de echte bus weg of keert hij om, dan rijdt hij zijn eigen dienst
{
  const hoofd = road('Hoofdweg', 0, { type: 'tertiary', width: 8 });
  const kaartje = kaart([hoofd]);
  const lijn = B.prepareLine({ id: 'a', ref: '1', pts: [[-600, 0], [600, 0]], stops: [] });
  V.setBusLines([lijn]);
  let echt = { id: 'live-1', line: lijn, dir: 1, s: 750, x: 150, y: 0, angle: 0, speed: 0 };
  V.setLiveBussen({ positie: (id) => (echt && id === echt.id ? echt : null), kandidaten: () => (echt ? [{ ...echt, d: 150 }] : []) });
  const w = wereld(kaartje);
  rondjeLive(w, 20);
  const live = w.vehicles.filter((v) => v.liveId === 'live-1');
  ok(live.length === 1, 'één bus per live voertuig', String(live.length));
  ok(live[0] && live[0].busRun.line === lijn && live[0].busRun.dir === 1, 'de live bus rijdt zijn eigen lijn en richting');
  ok(live[0] && Math.abs(live[0].x - 150) < 40, 'hij begint bij de plek van de echte bus', live[0] && String(live[0].x));
  // de koers komt uit de feed, niet uit de dobbelsteen: een bus die de andere kant op kijkt werd eerder
  // afgekeurd en dan verscheen de live bus gewoon niet (#332)
  const hoekVerschil = (a, b) => Math.abs(((a - b + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
  ok(live[0] && hoekVerschil(live[0].angle, echt.angle) < Math.PI / 2,
    'de live bus kijkt de kant op die de feed zegt', live[0] && String(live[0].angle.toFixed(2)));
  if (live[0]) {
    V.updateTrafficAI(live[0], 0.05, kaartje, w);
    ok(live[0].liveScale != null && live[0].liveScale < 0.5, 'een stilstaande echte bus: de live bus rijdt niet door', String(live[0].liveScale));
    echt = { ...echt, s: 900, x: 300, speed: 10 };
    V.updateTrafficAI(live[0], 0.05, kaartje, w);
    ok(live[0].liveScale > 0.5, 'een rijdende echte bus ver vooruit: hij rijdt door', String(live[0].liveScale));
    echt = null;
    V.updateTrafficAI(live[0], 0.05, kaartje, w);
    ok(live[0].liveId == null && live[0].liveScale == null, 'echte bus weg: terug naar de eigen dienst');
  }

  // 5. staat er al een dienstbus op de plek van de echte bus, dan wint de echte bus (#332): zonder deze
  // regel liet de spawn de live bus vallen zodra de eigen dienst er net een bus had neergezet.
  {
    const w2 = wereld(kaartje);
    const bezet = V.spawnVehicleOnRoad(kaartje, hoofd, false, Math.random, false, true, { x: 150, y: 0 });
    bezet.busRun = { s: 150, dir: 1 };
    w2.vehicles.push(bezet);
    echt = { id: 'live-1', line: lijn, dir: 1, s: 750, x: 150, y: 0, angle: 0, speed: 0 };
    V.setLiveBussen({ positie: (id) => (echt && id === echt.id ? echt : null), kandidaten: () => [{ ...echt, d: 150 }] });
    rondje(w2, 10);
    const nu = w2.vehicles.filter((v) => v.isBus);
    ok(nu.some((v) => v.liveId === 'live-1'), 'de echte bus neemt de plek van de dienstbus over', String(nu.length));
    ok(!nu.includes(bezet), 'de dienstbus die in de weg stond is weg');
    echt = null;
  }
  // 6. rijdt er al een bus van de eigen dienst op dezelfde lijn en in dezelfde richting bij de echte bus, dan wordt DIE de live bus
  // (#922, overnemen): geen tweede bus erbij en niets dat verdwijnt of verschijnt (vroeger: geen live bus, lijnBezet)
  {
    const w3 = wereld(kaartje);
    const spot = V.spawnVehicleOnRoad(kaartje, hoofd, false, Math.random, false, true, { x: 150, y: 0 });
    spot.busRun = { line: lijn, s: 150, dir: 1 };
    const buur = V.spawnVehicleOnRoad(kaartje, hoofd, false, Math.random, false, true, { x: 200, y: 0 });
    buur.busRun = { line: lijn, s: 200, dir: 1 };
    w3.vehicles.push(spot, buur);
    echt = { id: 'live-1', line: lijn, dir: 1, s: 750, x: 150, y: 0, angle: 0, speed: 0 };
    V.setLiveBussen({ positie: (id) => (echt && id === echt.id ? echt : null), kandidaten: () => [{ ...echt, d: 150 }] });
    const voor = w3.vehicles.filter((v) => v.isBus).length;
    V.manageBusPopulation(w3);
    ok(spot.liveId === 'live-1' && buur.liveId == null, 'de dienstbus op de plek van de echte bus wordt de live bus (de dichtstbijzijnde langs de lijn)', `${spot.liveId} ${buur.liveId}`);
    ok(w3.vehicles.includes(spot) && w3.vehicles.includes(buur), 'niets verdwijnt', String(w3.vehicles.filter((v) => v.isBus).length));
    ok(w3.vehicles.filter((v) => v.liveId === 'live-1').length === 1, 'één live bus per echte bus');
    ok(w3.vehicles.filter((v) => v.isBus).length >= voor, 'geen bus weg');
    // een bus van een andere richting of een missiebus wordt nooit overgenomen
    const tegen = { isBus: true, busRun: { line: lijn, dir: -1 }, x: 150, y: 0 }, missie = { isBus: true, missionCar: true, busRun: { line: lijn, dir: 1 }, x: 150, y: 0 };
    ok(overTeNemen([tegen, missie], { line: lijn, dir: 1, s: 750 }) === null, 'tegenrichting of missiebus: niet overnemen');
    ok(overTeNemen([{ isBus: true, busRun: { line: lijn, dir: 1 }, x: -400, y: 0 }], { line: lijn, dir: 1, s: 750 }) === null, 'te ver langs de lijn: niet overnemen');
    echt = null;
  }
  V.setLiveBussen(null);
}
// 5. de echte dienstregeling (echtedienst.js, buspop.js setBusDienst): een bus verschijnt alleen waar een rit nu hoort te rijden
{
  const { setBusDienst } = await import('../game/js/vehicle/buspop.js');
  const hoofd = road('Hoofdweg', 0, { type: 'tertiary', width: 8 });
  const kaartje = kaart([hoofd]);
  const lijn = B.prepareLine({ id: 'd', ref: '5', pts: [[-600, 0], [600, 0]], stops: [] });
  V.setBusLines([lijn]);
  // geen enkele rit rijdt (de nacht, buiten de dienst): geen bus, hoe vaak de spawner het ook probeert
  setBusDienst({ actief: () => [] });
  let w = wereld(kaartje);
  rondje(w, 80);
  ok(w.vehicles.filter((v) => v.isBus).length === 0, 'de echte dienst kent geen rit: er verschijnt geen bus');
  // een lijn zonder echte tegenhanger (null): de oude spawn
  setBusDienst({ actief: () => null });
  w = wereld(kaartje);
  rondje(w, 80);
  ok(w.vehicles.filter((v) => v.isBus).length > 0, 'een lijn zonder echte dienst: de bussen verschijnen zoals voorheen');
  // twee ritten die nu rijden, op 300 m en 450 m: de bussen verschijnen op hun plek, in hun richting, elke rit één keer
  const ritten = [{ id: 'werk:1:100', dir: 1, s: 760, v: 8, pat: 1 }, { id: 'werk:2:200', dir: -1, s: 880, v: 8, pat: 2 }];
  setBusDienst({ actief: () => ritten });
  w = wereld(kaartje);
  rondje(w, 120);
  const b = w.vehicles.filter((v) => v.isBus && v.busRun);
  ok(b.length >= 1 && b.length <= 2, 'hooguit een bus per rit', String(b.length));
  ok(b.every((v) => v.busRun.ritId && ritten.some((r) => r.id === v.busRun.ritId && r.dir === v.busRun.dir)), 'elke bus draagt zijn rit en rijdt in de richting van die rit', b.map((v) => v.busRun.ritId).join());
  ok(new Set(b.map((v) => v.busRun.ritId)).size === b.length, 'geen twee bussen voor dezelfde rit');
  // een rit die al in de wereld rijdt krijgt geen tweede bus
  const aantal = b.length;
  rondje(w, 60);
  ok(w.vehicles.filter((v) => v.isBus && v.busRun && v.busRun.ritId).length === aantal, 'geen tweede bus voor een rit die al rijdt');
  setBusDienst(null);
}
V.setBusLines([]);
console.log(`busspawn_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
