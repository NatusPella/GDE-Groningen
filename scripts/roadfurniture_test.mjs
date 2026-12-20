// Wegmeubilair naar de Nederlandse praktijk (stoplichten, overwegen).
//   node scripts/roadfurniture_test.mjs
// - stoplicht: kop met drie lampen rood boven, oranje, groen onder, kap per lens, witte band, lenzen naar het verkeer;
// - fasen: groen, geel (2 tot 4 s), rood, alles-rood van minstens 1 s; nooit groen naast een kruisend groen;
// - overweg: per toegang Andreaskruis (twee balken), twee lampen naast elkaar, kappen, halve boom, paal rechts van het verkeer;
// - echte wereld (alleen met game/world): elke overweg en elke stoplichtpaal staat rechts van de rijrichting en niet op de rijbaan.
import './node3d.mjs';
const TL = await import('../game/js/trafficlights.js');
const { SpatialGrid } = await import('../game/js/spatialgrid.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 1. de kop van een stoplicht
{
  const g = TL.buildTrafficLightMesh3D();
  const y = {}, x = {};
  for (const ph of ['red', 'yellow', 'green']) {
    const lamp = g.userData.lamps[ph][0];
    lamp.geometry.computeBoundingBox();
    const bb = lamp.geometry.boundingBox;
    y[ph] = (bb.min.y + bb.max.y) / 2;
    x[ph] = (bb.min.x + bb.max.x) / 2;
  }
  ok(y.red > y.yellow && y.yellow > y.green, 'lampen van boven naar onder: rood, oranje, groen', JSON.stringify(y));
  ok(x.red < 0 && x.green < 0, 'de lenzen kijken naar het verkeer (-X)', JSON.stringify(x));
  ok(g.children.length >= 8, 'paal, kast, achterplaat, kappen, witte band en drie lampen', String(g.children.length));
  ok(Math.abs(y.red - y.yellow - (y.yellow - y.green)) < 1e-6, 'gelijke lampafstand');
  ok(y.red < 4 && y.green > 2.5, 'kop op 2,5 tot 4 m');
}

// 2. fasen en timing op een kleine kruising
{
  const roadA = { cat: 'normal', type: 'secondary', width: 8, pts: [[-60, 0], [0, 0], [60, 0]], bounds: [-60, -4, 60, 4] };
  const roadB = { cat: 'minor', type: 'residential', width: 6, pts: [[0, -60], [0, 0], [0, 60]], bounds: [-3, -60, 3, 60] };
  const roadGrid = new SpatialGrid(40);
  for (const r of [roadA, roadB]) roadGrid.insert(r, r.bounds);
  const map = {
    roads: [], meta: {}, roadGrid,
    roadsNear: (x, y, r) => roadGrid.query(x - r, y - r, x + r, y + r),
    _res: { roads: new Map([[0, { obj: roadA }], [1, { obj: roadB }]]) },
    junctionRows: new Map([['t0', [{ k: '0,0', p: [[0, 0]], c: 'signals', a: [[0, 1, 1, 1, 6, 1], [1, 1, 1, 1, 6, 1]] }]]]),
    junctionVer: 1, signalVer: 1,
  };
  const world = { map, weather: { wet: 0 }, time: 0 };
  TL.initTrafficLights(world);
  const ctrl = TL.getTrafficControllers()[0];
  ok(!!ctrl && ctrl.phases.length >= 2, 'een controller met fasen');
  if (ctrl) {
    for (const p of ctrl.phases) {
      if (p.idle) continue;
      const amber = p.amberEnd - p.greenEnd, red = p.end - p.amberEnd;
      ok(p.bike ? amber >= 2 && amber <= 4 : amber >= 3 && amber <= 4, 'geel duurt 3 tot 4 s (fietslicht 2 tot 4 s)', String(amber));
      ok(red >= 1, 'alles-rood van minstens 1 s', String(red));
      ok(p.greenEnd - p.start >= 3, 'groen minstens 3 s');
    }
    ok(ctrl.cycle <= 48.01, 'een omloop van hooguit 48 s', String(ctrl.cycle));
    for (let i = 1; i < ctrl.phases.length; i++) ok(Math.abs(ctrl.phases[i].start - ctrl.phases[i - 1].end) < 1e-9, 'fasen volgen elkaar op zonder overlap: nooit twee kruisende groenen');
  }
  // de volgorde per kop over meerdere omlopen: groen, geel, rood, groen
  const heads = TL.getTrafficLights();
  const seq = heads.map(() => []);
  for (let t = 0; t < 150; t += 0.1) {
    world.time = t;
    TL.updateTrafficLights(0.1, world);
    heads.forEach((h, i) => {
      const ph = TL.getTrafficLightPhase(h);
      const s = seq[i];
      if (s[s.length - 1] !== ph) s.push(ph);
    });
  }
  const next = { green: 'yellow', yellow: 'red', red: 'green' };
  heads.forEach((h, i) => {
    let good = seq[i].length > 2;
    for (let k = 1; k < seq[i].length; k++) if (next[seq[i][k - 1]] !== seq[i][k]) good = false;
    ok(good, 'kop ' + i + ': groen, geel, rood, groen', seq[i].join('>'));
  });
}

// 3. de overweg
const { buildApproach, CROSSING_LAMPS } = await import('../game/js/railway3d.js');
function checkApproach(r, sign, label) {
  const a = buildApproach(r, sign);
  const ux = r.ux * sign, uy = r.uy * sign;
  const rightX = -uy, rightY = ux;
  const px = a.root.position.x, py = a.root.position.z;
  const rel = (px - r.x) * rightX + (py - r.y) * rightY; // zijdelings, positief = rechts van de rijrichting
  ok(rel >= r.width / 2, label + ': de paal staat rechts van het verkeer en naast de rijbaan', rel.toFixed(2));
  ok(a.lamps.length === 2, label + ': twee knipperlichten naast elkaar');
  ok(a.lamps[0].position.z === -a.lamps[1].position.z && a.lamps[0].position.y === a.lamps[1].position.y, label + ': de lampen staan op gelijke hoogte naast elkaar');
  const facing = a.root.children[0];
  const beams = facing.children.filter((m) => m.geometry && m.geometry.parameters && m.geometry.parameters.depth === 1.25);
  ok(beams.length === 2 && Math.abs(beams[0].rotation.x + beams[1].rotation.x) < 1e-9 && beams[0].position.y > a.lamps[0].position.y, label + ': Andreaskruis van twee balken boven de lampen');
  const hoods = facing.children.filter((m) => m.geometry && m.geometry.parameters && m.geometry.parameters.width === 0.16 && m.geometry.parameters.height === 0.02);
  ok(hoods.length === 2, label + ': een kap boven elk licht', String(hoods.length));
  ok(a.pivot.rotation.z > 1.4, label + ': de boom staat open (omhoog) als er geen trein komt');
}
// tegenliggers: aan de overkant een tweede paar lichten (links van het verkeer), op een drukke weg ook de tweede boom
{
  const { crossingLeftUnit, crossingFullBarrier } = await import('../game/js/railway.js');
  const two = { x: 0, y: 0, ux: 1, uy: 0, t0: -2, t1: 2, width: 7, cat: 'normal', oneway: false };
  const busy = { ...two, cat: 'major', width: 10 };
  ok(crossingLeftUnit(two) && !crossingFullBarrier(two), 'een gewone tweerichtingsweg krijgt tegenliggerlichten maar halve bomen');
  ok(crossingLeftUnit(busy) && crossingFullBarrier(busy), 'een drukke weg krijgt tegenliggerlichten en volledige bomen');
  ok(!crossingLeftUnit({ ...two, cat: 'cycle', width: 2 }) && !crossingLeftUnit({ ...two, oneway: true }), 'een fietspad of eenrichtingsweg krijgt geen tweede paar');
  for (const [r, full] of [[two, false], [busy, true]]) {
    const L = buildApproach(r, 1, -1, full);
    const rel = (L.root.position.x - r.x) * 0 + (L.root.position.z - r.y) * 1; // rechts van oostwaarts verkeer is +y
    ok(rel <= -r.width / 2, 'het tweede paar staat links van het verkeer, naast de rijbaan', rel.toFixed(2));
    ok(L.lamps.length === 2, 'het tweede paar heeft twee lampen');
    ok(full ? L.pivot.children.length === 1 : L.pivot.children.length === 0, 'een boom alleen bij volledige bomen');
  }
}
ok(!!CROSSING_LAMPS.on && !!CROSSING_LAMPS.off && CROSSING_LAMPS.on !== CROSSING_LAMPS.off, 'aan en uit zijn verschillende materialen (emissief, geen PointLight)');
checkApproach({ x: 0, y: 0, ux: 1, uy: 0, t0: -2, t1: 2, width: 6, cat: 'normal', oneway: false }, 1, 'oostwaarts');
checkApproach({ x: 0, y: 0, ux: 1, uy: 0, t0: -2, t1: 2, width: 6, cat: 'normal', oneway: false }, -1, 'westwaarts');
checkApproach({ x: 10, y: 5, ux: 0, uy: 1, t0: -2, t1: 2, width: 8, cat: 'major', oneway: false }, 1, 'zuidwaarts');

// 4. echte wereld
const { loadGameWorld } = await import('./worldload.mjs');
const T = await loadGameWorld().catch(() => null);
if (!T) console.log('geen game/world: de echte-wereldstappen zijn overgeslagen');
else {
  const wmap = T.world.map || T.world;
  const crossings = wmap.levelCrossings || [];
  ok(crossings.length > 0, 'de wereld heeft overwegen', String(crossings.length));
  for (const c of crossings) {
    for (const r of c.roads) {
      const ux = Math.cos(r.angle), uy = Math.sin(r.angle), mid = (r.t0 + r.t1) / 2;
      const rr = { ...r, ux, uy, cx: r.x + ux * mid, cy: r.y + uy * mid };
      for (const sign of r.oneway ? [1] : [1, -1]) checkApproach(rr, sign, 'overweg ' + (r.name || r.cat) + ' ' + sign);
    }
  }
  TL.initTrafficLights({ map: wmap, weather: { wet: 0 }, time: 0 });
  const poles = TL.getSignalPoles().filter((p) => !p.ghost);
  ok(poles.length > 0, 'de stad heeft stoplichtpalen', String(poles.length));
  let wrongSide = 0, onRoad = 0;
  for (const p of poles) {
    const h = p.head;
    const rx = -h.hy, ry = h.hx;
    const rel = (p.x - h.x) * rx + (p.y - h.y) * ry;
    const half = ((h.road && h.road.width) || (h.bike ? 2 : 6)) / 2;
    if (rel < 0 && !(h.road && h.road.oneway)) wrongSide++;
    if (Math.abs(rel) < half - 0.05) onRoad++;
  }
  // links alleen als rechts geblokkeerd is door een andere rijbaan (een middenberm, een brede kruising): hooguit 2 procent
  console.log('  links van de rijrichting (niet-eenrichting): ' + wrongSide);
  ok(wrongSide <= poles.length * 0.02, 'stoplichtpalen staan rechts van de rijrichting (links hooguit 2 procent, alleen waar rechts geblokkeerd is)', wrongSide + ' van ' + poles.length);
  ok(onRoad === 0, 'geen stoplichtpaal op de eigen rijbaan', String(onRoad));
  // De verkeersborden (roadsigns/placement.js, docs/VERKEERSBORDEN.md): een bekende RVV-code, niet op een rijbaan, rechts van het
  // verkeer dat het bord leest en buiten de rijbaan van zijn eigen weg; een snelheidsbord toont de limiet van speedlimit.js
  const { yieldArms } = await import('../game/js/junctions.js');
  const PL = await import('../game/js/roadsigns/placement.js');
  const { SIGN_INDEX } = await import('../game/js/roadsigns/catalog.js');
  const { legalLimitKmh } = await import('../game/js/speedlimit.js');
  const signs = (() => { const g = PL.roadSignsForMapSteps(wmap); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
  const cnt = {};
  for (const sp of signs) cnt[sp.id] = (cnt[sp.id] || 0) + 1;
  for (const k of ['B1', 'B6', 'C2', 'C3', 'L2', 'D1', 'A1-30-ZB', 'A2-30-ZE']) ok((cnt[k] || 0) > 0, 'de wereld heeft borden ' + k, String(cnt[k] || 0));
  ok(signs.every((sp) => SIGN_INDEX.has(sp.id)), 'elk bord heeft een code uit de catalogus');
  let badSide = 0, onRd = 0, badType = 0;
  for (const sp of signs) {
    if (sp.stacked) continue;
    if (PL.onCarriageway(wmap, sp.x, sp.y, 0.2)) onRd++;
    // het verkeer rijdt tegen de bordnormaal in; rechts van dat verkeer is (sin a, -cos a)
    const rx = Math.sin(sp.a), ry = -Math.cos(sp.a);
    let best = Infinity, bx = 0, by = 0;
    const P = sp.road.pts || [];
    for (let k = 0; k < P.length - 1; k++) {
      const ax = P[k][0], ay = P[k][1], dx = P[k + 1][0] - ax, dy = P[k + 1][1] - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((sp.x - ax) * dx + (sp.y - ay) * dy) / l2)), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(sp.x - qx, sp.y - qy);
      if (d < best) { best = d; bx = qx; by = qy; }
    }
    if (P.length > 1 && ((sp.x - bx) * rx + (sp.y - by) * ry < 0 || best < (sp.road.width || 6) / 2)) badSide++;
    const m = /^A1-(\d+)$/.exec(sp.id);
    if (m && sp.rule === 'wissel') {
      // het bord geldt vanaf het bord: de limiet 25 m verder op dezelfde weg
      const L = legalLimitKmh(sp.road, sp.x - Math.cos(sp.a) * 25, sp.y - Math.sin(sp.a) * 25);
      if (L !== Number(m[1])) badType++;
    }
    if ((sp.id === 'C2' || sp.id === 'C3') && !sp.road.oneway) badType++;
    if (sp.id === 'L2' && !(sp.road.cat === 'normal' || sp.road.cat === 'major')) badType++;
  }
  ok(onRd === 0, 'geen bord op een rijbaan', String(onRd));
  ok(badSide <= signs.length * 0.01, 'een bord staat rechts van het verkeer en buiten de rijbaan van zijn weg (bochten: hooguit 1 procent)', badSide + ' van ' + signs.length);
  ok(badType === 0, 'elk bord past bij de weg (snelheid = speedlimit.js, eenrichting op eenrichtingswegen, zebra op hoofdwegen)', String(badType));
  const stops = yieldArms(wmap).filter((y) => y.stop);
  ok(stops.length > 0 && stops.every((y) => y.node.arms.length >= 4 && y.rank <= 2), 'stopborden alleen op een vierarmige kruising op een erftoegangsweg', String(stops.length));
  console.log(`  (${poles.length} palen, ${crossings.length} overwegen op de echte kaart)`);
}

console.log(fails ? `${fails} van ${n} FOUT` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
