// De regels van een weg (game/js/roadrules.js, docs/WEGEN-REALISME.md): maxspeed lezen, de voorwaarden (nacht, nat, een
// laadvenster), de Nederlandse standaard per wegsoort, de categorie en de markering die erbij hoort, en de overwegsoort.
//   node scripts/roadrules_test.mjs
const R = await import('../game/js/roadrules.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// maxspeed
ok(R.parseMaxspeed('50') === 50, 'getal');
ok(R.parseMaxspeed(' 30 ') === 30, 'spaties');
ok(R.parseMaxspeed('NL:urban') === 50 && R.parseMaxspeed('NL:rural') === 80 && R.parseMaxspeed('NL:zone30') === 30, 'NL-namen');
ok(R.parseMaxspeed('walk') === 15 && R.parseMaxspeed('NL:living_street') === 15, 'stapvoets en woonerf');
ok(R.parseMaxspeed('30 mph') === 48, 'mph');
ok(R.parseMaxspeed('none') === null && R.parseMaxspeed('signals') === null && R.parseMaxspeed('') === null && R.parseMaxspeed(undefined) === null, 'geen getal');
ok(R.parseMaxspeed('999') === null, 'onzin');

// voorwaarden
{
  const c = R.parseConditional('100 @ (06:00-19:00); 130 @ (19:00-06:00)');
  ok(c.length === 2 && c[0].value === '100' && c[1].value === '130', 'twee delen', JSON.stringify(c));
  ok(R.conditionHolds(c[0].cond, { minute: 8 * 60 }) && !R.conditionHolds(c[0].cond, { minute: 20 * 60 }), 'dagvenster');
  ok(R.conditionHolds(c[1].cond, { minute: 23 * 60 }) && R.conditionHolds(c[1].cond, { minute: 2 * 60 }) && !R.conditionHolds(c[1].cond, { minute: 12 * 60 }), 'over middernacht');
  const w = R.parseConditional('80 @ wet');
  ok(w.length === 1 && R.conditionHolds(w[0].cond, { wet: true }) && !R.conditionHolds(w[0].cond, { wet: false }), 'nat');
  const d = R.parseConditional('delivery @ (Mo-Sa 06:00-11:00)');
  ok(d.length === 1 && d[0].cond.days.has(1) && d[0].cond.days.has(6) && !d[0].cond.days.has(0), 'dagen ma-za', JSON.stringify([...d[0].cond.days]));
  ok(!R.conditionHolds(d[0].cond, { minute: 8 * 60, weekday: 0 }), 'zondag dicht');
  ok(R.parseConditional('rommel').length === 0 && R.parseConditional('50 @ (morgen)').length === 0, 'onleesbaar valt weg');
  const multi = R.parseConditional('delivery @ (Mo-Fr 07:00-11:00,16:00-18:00)');
  ok(R.conditionHolds(multi[0].cond, { minute: 17 * 60, weekday: 3 }) && !R.conditionHolds(multi[0].cond, { minute: 13 * 60, weekday: 3 }), 'twee vensters');
}

// de limiet van een weg: de tag wint, per richting, met voorwaarde; anders de NL-standaard
{
  const lim = (road, ctx) => R.roadLimitKmh({ cat: 'normal', ...road }, ctx);
  ok(lim({ type: 'residential', vmax: 50 }) === 50, 'tag wint');
  ok(lim({ type: 'residential' }) === 30, 'erftoegang binnen 30');
  ok(lim({ type: 'residential', kom: 0 }) === 60, 'erftoegang buiten 60');
  ok(lim({ type: 'tertiary', kom: 1 }) === 50 && lim({ type: 'tertiary', kom: 0 }) === 60, 'tertiair 50/60');
  ok(lim({ type: 'secondary', kom: 0 }) === 80 && lim({ type: 'secondary', kom: 1 }) === 50, 'GOW 80/50');
  ok(lim({ type: 'secondary' }, { builtUp: false }) === 80, 'bebouwde kom uit de omgeving als de weg het niet weet');
  ok(lim({ type: 'secondary', kom: 1 }, { builtUp: false }) === 50, 'de weg weet het beter dan de omgeving');
  ok(R.roadLimitKmh({ cat: 'major', type: 'motorway' }) === 100, 'snelweg 100');
  ok(R.roadLimitKmh({ cat: 'major', type: 'motorway', vmaxC: '100 @ (06:00-19:00); 130 @ (19:00-06:00)' }, { minute: 22 * 60 }) === 130, 'snelweg 130 in de avond');
  ok(R.roadLimitKmh({ cat: 'major', type: 'motorway', vmax: 130, vmaxC: '100 @ (06:00-19:00)' }, { minute: 10 * 60 }) === 100, 'snelweg overdag 100');
  ok(lim({ type: 'living_street' }) === 15 && lim({ type: 'residential', zone: 'woonerf' }) === 15, 'woonerf 15');
  ok(lim({ type: 'residential', zone: 'fietsstraat' }) === 30, 'fietsstraat 30');
  ok(lim({ type: 'primary', vmax: 50, vmaxF: 70 }, { dir: 1 }) === 70 && lim({ type: 'primary', vmax: 50, vmaxF: 70 }, { dir: -1 }) === 50, 'per richting');
  ok(R.roadLimitKmh({ cat: 'cycle', type: 'cycleway', vmax: 30 }) === 0, 'fietspad geen autolimiet');
  ok(R.roadLimitKmh(null) === 0, 'geen weg');
  ok(lim({ type: 'residential', maxspeed: 50 }) === 50, 'road.maxspeed van de borden-agent telt als dezelfde limiet');
  ok(R.roadLimitKmh({ cat: 'major', type: 'trunk', kom: 1 }) === 70 && R.roadLimitKmh({ cat: 'major', type: 'trunk', kom: 0 }) === 100, 'autoweg 70 binnen, 100 buiten (gelijk aan de bordentabel)');
  ok(R.roadLimitKmh({ cat: 'minor', type: 'service' }) === 0, 'dienstweg zonder limiet');
  ok(R.cruiseCapMs({ cat: 'normal', type: 'residential', speed: 11 }) < 8.4, 'AI houdt zich aan 30');
  ok(Math.abs(R.cruiseCapMs({ cat: 'major', type: 'motorway', speed: 25 }) - 25) < 1e-9, 'AI op de snelweg op klassesnelheid');
  // dezelfde limiet als de borden (speedlimit.js legalLimitKmh, de ingang van de borden-agent) met een bekende kom
  const signs = await import('../game/js/speedlimit.js');
  for (const type of ['residential', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway', 'living_street', 'service']) {
    for (const kom of [1, 0]) {
      const sign = signs.legalLimitKmh({ cat: 'normal', type, kom }, 0, 0);
      const ours = R.roadLimitKmh({ cat: 'normal', type }, { builtUp: !!kom });
      ok(sign === ours, `bord en regel gelijk: ${type} ${kom ? 'binnen' : 'buiten'}`, `${sign} vs ${ours}`);
    }
  }
  { const r = { cat: 'major', type: 'motorway', vmax: 100, vmaxC: '80 @ wet', pts: [[0, 0], [100, 0]] };
    ok(signs.legalLimitKmh(r, 0, 0, signs.limitCtx(null, r, 0, 0, 0, 12, { active: true, intensity: 0.8 })) === 80 && signs.legalLimitKmh(r, 0, 0, signs.limitCtx(null, r, 0, 0, 0, 12, null)) === 100, 'regen: de natte limiet geldt'); }
  ok(signs.legalLimitKmh({ cat: 'normal', type: 'residential', kom: 1, vmax: 50 }, 0, 0) === 50, 'het bord leest vmax uit de wereldbouw');
  ok(signs.legalLimitKmh({ cat: 'normal', type: 'primary', kom: 1, vmaxC: '30 @ (22:00-06:00)' }, 0, 0, { minute: 23 * 60 }) === 30, 'het bord volgt de nachtlimiet');
}

// de context aan boord: richting, bebouwde kom, het moment, en de kruissnelheid van de AI
{
  const road = { cat: 'major', type: 'primary', speed: 18, pts: [[0, 0], [100, 0]] };
  ok(R.dirOnRoad(road, 50, 0, 0) === 1 && R.dirOnRoad(road, 50, 0, Math.PI) === -1, 'richting op de weg');
  const busy = { buildingsNear: () => [1, 2, 3] }, empty = { buildingsNear: () => [] };
  ok(R.roadKom(busy, { ...road }) === true && R.roadKom(empty, { ...road }) === false, 'kom uit de gebouwen');
  ok(R.roadKom(empty, { ...road, kom: 1 }) === true, 'de weg weet het zelf');
  ok(R.momentOf(25.5).minute === 90 && R.momentOf(undefined).minute === 720, 'moment uit de klok');
  ok(Math.abs(R.aiRoadCruise({ ...road }, busy) - 50 / 3.6) < 1e-9, 'AI binnen de kom op 50');
  ok(R.aiRoadCruise({ ...road }, empty) === 18, 'AI buiten de kom op de klassesnelheid (80 is meer)');
  const night = { ...road, vmax: 50, vmaxC: '30 @ (22:00-06:00)' };
  ok(Math.abs(R.aiRoadCruise(night, busy, 1, 8, 23) - 30 / 3.6) < 1e-9 && Math.abs(R.aiRoadCruise(night, busy, 1, 8, 12) - 50 / 3.6) < 1e-9, 'AI volgt de nachtlimiet');
}

// een inrijverbod op een autoweg is een eigen overtreding (roadaccess.js), geen 'voetpad'
{
  const RA = await import('../game/js/roadaccess.js');
  const c3 = { cat: 'normal', type: 'residential', acc: 1 | 2, pts: [[0, 0], [10, 0]] };
  ok(RA.offenceOf(c3, 'auto') === 'inrijverbod' && RA.offenceOf(c3, 'fiets') === null, 'C3: auto niet, fiets wel', RA.offenceOf(c3, 'auto'));
  ok(RA.oneWayFor({ oneway: true, type: 'primary', owb: 1 }, 'fiets') === false && RA.oneWayFor({ oneway: true, type: 'primary' }, 'fiets') === true, 'oneway:bicycle=no uit de tags');
  const { WANTED_WHY } = await import('../game/js/wantedwhy.js');
  ok(typeof WANTED_WHY.inrijverbod === 'string', 'de politie kan het inrijverbod noemen');
}

// het laadvenster in de wet (trafficlaw.js): binnen het venster geen overtreding voor een auto in een autovrije straat
{
  const L = await import('../game/js/trafficlaw.js');
  const road = { cat: 'foot', type: 'pedestrian', width: 6, pts: [[0, 0], [100, 0]], dlv: 'delivery @ (06:00-11:00)' };
  const map = { roadsNear: () => [road] };
  const at = (clock) => {
    L.resetTrafficLaw();
    const w = { map, clock, time: 0, health: 100, wanted: 0, player: { x: 50, y: 0, inVehicle: { isBike: false, x: 50, y: 0 } }, addMessage: () => {}, pedestrians: [{ isCop: true, state: 'walk', x: 60, y: 0 }], vehicles: [] };
    for (let t = 0; t < L.GRACE_S + 5; t += 0.1) L.updateTrafficLaw(0.1, w);
    return w.wanted;
  };
  ok(at(8) === 0, 'een auto in de winkelstraat om 8 uur (laadvenster): geen ster');
  ok(at(14) === 1, 'om 14 uur wel', at(14));
}

// laadvenster (voetgangersgebied met bezorgtijden)
{
  const road = { cat: 'foot', type: 'pedestrian', dlv: 'delivery @ (Mo-Sa 06:00-11:00)' };
  ok(R.loadingWindowOpen(road, { minute: 7 * 60, weekday: 2 }) === true, 'bezorger in het venster');
  ok(R.loadingWindowOpen(road, { minute: 7 * 60, weekday: 2 }, false) === false, 'gewone auto niet');
  ok(R.loadingWindowOpen(road, { minute: 13 * 60, weekday: 2 }) === false, 'buiten het venster dicht');
  ok(R.loadingWindowOpen({ cat: 'normal' }) === null, 'zonder venster geen tijdregel');
}

// categorie en markering (CROW, essentiele herkenbaarheidskenmerken)
{
  const plan = (road, ctx) => R.markingPlan({ cat: 'major', oneway: false, width: 7, ...road }, ctx);
  const p80 = plan({ type: 'secondary', kom: 0 });
  ok(p80.cat === 'gow80' && p80.edge === 'solid' && p80.centre === 'double', 'GOW 80: doorgetrokken kant, dubbele as', JSON.stringify(p80));
  const p50 = plan({ type: 'secondary', kom: 1 });
  ok(p50.cat === 'gow50' && p50.edge === null && p50.centre === 'dashed', 'GOW 50: onderbroken as', JSON.stringify(p50));
  const p60 = plan({ type: 'unclassified', cat: 'normal', kom: 0, width: 6 });
  ok(p60.cat === 'etw60' && p60.edge === 'dashed' && p60.centre === null && p60.suggest, 'ETW 60: onderbroken kant, suggestiestroken', JSON.stringify(p60));
  const p30 = plan({ type: 'residential', cat: 'normal', kom: 1 });
  ok(p30.cat === 'etw30' && !p30.edge && !p30.centre, 'ETW 30: geen strepen');
  const pmw = plan({ type: 'motorway', oneway: true, kom: 0 });
  ok(pmw.cat === 'stroomweg' && pmw.edge === 'solid' && pmw.lanes === 'dashed' && pmw.centre === null, 'stroomweg');
  ok(plan({ type: 'living_street', cat: 'minor' }).cat === 'woonerf', 'woonerf');
  ok(plan({ type: 'residential', cat: 'normal', zone: 'fietsstraat' }).cat === 'fietsstraat', 'fietsstraat');
  const lanes = plan({ type: 'tertiary', cat: 'normal', kom: 1, cyc: R.CYC.LANE_R | R.CYC.LANE_L, width: 9 });
  ok(lanes.cycleLanes === 2 && lanes.red, 'twee rode fietsstroken', JSON.stringify(lanes));
  ok(R.markingPlan({ cat: 'cycle', type: 'cycleway' }).cat === null, 'fietspad zelf geen autoplan');
  ok(R.cycleLaneWidth({ width: 10 }) === 1.8 && R.cycleLaneWidth({ width: 6 }) === 1.5, 'fietsstrookbreedte');
}

// overwegen, bakens en doorrijhoogte
{
  ok(R.levelCrossingKind({ 'crossing:barrier': 'full', 'crossing:light': 'yes', 'crossing:bell': 'yes' }).barrier === 'full', 'volle bomen');
  const half = R.levelCrossingKind({ 'crossing:barrier': 'half' });
  ok(half.barrier === 'half' && half.light === null, 'halve bomen, licht onbekend');
  const none = R.levelCrossingKind({ 'crossing:barrier': 'no', 'crossing:light': 'no', 'crossing:saltire': 'yes' });
  ok(none.barrier === 'no' && none.light === false && none.cross === true, 'onbewaakt met andreaskruis');
  ok(R.levelCrossingKind({}).barrier === null, 'zonder tags de oude regel');
  ok(R.crossingBeacons({ cat: 'normal', type: 'tertiary', kom: 0 }).map((b) => b.stripes).join() === '3,2,1', 'bakens 3-2-1');
  ok(R.crossingBeacons({ cat: 'normal', type: 'residential', kom: 1 }).length === 0, 'geen bakens in een 30-straat');
  ok(R.clearanceNeeded({ cat: 'normal', type: 'tertiary' }) === 4.2 && R.clearanceNeeded({ cat: 'major', type: 'motorway' }) === 4.6, 'doorrijhoogte');
  ok(R.clearanceNeeded({ cat: 'normal', maxheight: '3,8' }) === 3.8 && R.clearanceNeeded({ cat: 'cycle' }) === 2.5, 'maxheight en fietspad');
}

console.log(`${n - fails}/${n} ok`);
if (fails) process.exit(1);
