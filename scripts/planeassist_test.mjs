// De ontspannen vliegmodus (29-11): een onhandige piloot (vertraagde, ruisige, extreme invoer) vliegt met de echte vliegfysica van
// arcadeplane.js op, een rondje en landt zonder crash; stall-bescherming, automatische nivellering, de stuiter in plaats van een crash,
// de landingshulp, de uitleg van drie stappen en de cockpitdata. Pittig (zonder hulp) blijft het oude model.
//   node scripts/planeassist_test.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makePlane, stepPlane, PLANE } from '../game/js/arcadeplane.js';
import { attachPlane, flyPlaneVehicle, makeStrip } from '../game/js/planecontrol.js';
import {
  flightMode, hasAssist, flightModeFor, assistFor, cleanFlightSetting, FLIGHT_SETTING, EERSTE_LESSEN, speedBand, speedZone, landingGuide, nearestStrip, cockpitData, makeTutorial, stepTutorial,
} from '../game/js/planeassist.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const dt = 1 / 30;
const flat = () => 0;

// een vaste toevalsreeks, zodat de proef elke keer hetzelfde vliegt
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---- de standen ----------------------------------------------------------------------------------------------------------------
ok(flightMode('ontspannen') === 'ontspannen' && flightMode('standaard') === 'ontspannen' && flightMode('uitdagend') === 'pittig', 'standen: ontspannen en standaard met hulp, uitdagend pittig');
ok(hasAssist('standaard') && !hasAssist('uitdagend') && hasAssist(undefined), 'hasAssist');

// ---- een onhandige piloot -----------------------------------------------------------------------------------------------------
// Wat de piloot "wil" gaat door een vertraging van 0,35 s, krijgt ruis en soms een rare uitslag van een halve seconde (extreem).
function onhandig(seed, { strip, wind = null, trekt = true, maxT = 400 } = {}) {
  const r = rng(seed);
  const v = {};
  const at = strip.point(30);
  attachPlane(v, at.x, at.y, 0, strip.heading);
  const buf = [];
  let ga = false, glitch = 0, glitchKeys = new Set(), fase = 'start', draai = 0, last = strip.heading, t = 0, landed = null, remmen = 0;
  let minSpeed = Infinity, maxRoll = 0, maxPitch = 0, stalled = false, hoogsteAgl = 0;
  const onRunway = (x, y) => strip.contains(x, y);
  while (t < maxT && !v.wrecked) {
    const p = v.plane;
    const g = landingGuide(p, 0, [strip]);
    const want = new Set();
    // gas: bijna altijd vol, bij de landing terug
    const dichtbij = g && g.dist < 900;
    if (fase === 'start' || fase === 'klim' || fase === 'rondje' || (fase === 'aanvliegen' && !dichtbij)) want.add('w');
    if (fase === 'aanvliegen' && dichtbij && v.planeCtl.thr > 0.2) want.add('s');
    if (fase === 'landen' && v.planeCtl.thr > 0) want.add('s');
    if (fase === 'start' && trekt && p.speed >= PLANE.liftoff + 1) want.add(' ');
    if (fase === 'klim') { if (r() < 0.8) want.add(' '); if (p.z >= 90) fase = 'rondje'; }
    if (fase === 'rondje') {
      want.add('d');
      draai += Math.abs(Math.atan2(Math.sin(p.heading - last), Math.cos(p.heading - last)));
      if (draai > Math.PI * 2) fase = 'aanvliegen';
      if (p.z < 70 && r() < 0.5) want.add(' ');
    }
    last = p.heading;
    // te dichtbij en de baan ligt achter hem: doorstarten (rechtdoor en klimmen) tot er weer ruimte is voor een nette bocht
    if (fase === 'aanvliegen' && g) { if (g.dist < 350 && g.dist > 80 && g.agl > 8 && Math.abs(g.bearing) > 1.0) ga = true; else if (g.dist > 900) ga = false; }
    if (fase === 'aanvliegen' && ga) { if (p.z < 60) want.add(' '); else if (p.z > 110) want.add('control'); want.add('w'); want.delete('s'); }
    else if (fase === 'aanvliegen' && g) {
      const slecht = r() < 0.12;   // een verkeerde stuurbeweging
      if (g.bearing > 0.1) want.add(slecht ? 'a' : 'd'); else if (g.bearing < -0.1) want.add(slecht ? 'd' : 'a');
      if (g.dh > 6) want.add('control'); else if (g.dh < -10) want.add(' ');
    }
    if (fase === 'aanvliegen' && !g) { want.add('d'); }
    if (fase === 'aanvliegen' && p.onGround) { fase = 'landen'; }
    if (p.onGround && fase === 'landen') { remmen++; want.add('shift'); if (p.speed < 1 && remmen > 10) { landed = { t, x: p.x, y: p.y, inStrip: !!v.touch && strip.contains(v.touch.x, v.touch.y), touch: v.touch, landing: v.landedSoort }; break; } }
    if (p.landing && fase !== 'start') { v.landedSoort = p.landing; v.touch = { x: p.x, y: p.y, t }; }
    // extreme uitslag: een halve seconde alle richtingen vol
    if (glitch > 0) glitch -= dt;
    else if (r() < 0.012) { glitch = 0.5; glitchKeys = new Set([r() < 0.5 ? 'a' : 'd', r() < 0.5 ? ' ' : 'control']); }
    const keys = glitch > 0 ? new Set([...want, ...glitchKeys]) : want;
    buf.push(keys);
    const gebruikt = buf.length > 0.35 / dt ? buf.shift() : new Set();
    flyPlaneVehicle(v, dt, (k) => gebruikt.has(k), flat, onRunway, wind, true);
    const q = v.plane;
    if (process.env.EV && (q.landing || q.bump)) console.log('EV', t.toFixed(1), q.landing, q.bump, q.x.toFixed(0), q.y.toFixed(0), q.speed.toFixed(0), q.onGround, strip.contains(q.x, q.y));
    if (!q.onGround) { minSpeed = Math.min(minSpeed, q.speed); }
    maxRoll = Math.max(maxRoll, Math.abs(q.roll)); maxPitch = Math.max(maxPitch, Math.abs(q.pitch));
    hoogsteAgl = Math.max(hoogsteAgl, q.z);
    if (q.stalled) stalled = true;
    if (q.onGround && fase === 'start' && q.speed > 5) fase = 'rol';
    if (!q.onGround && (fase === 'start' || fase === 'rol')) fase = 'klim';
    t += dt;
    if (process.env.TRACE && Math.floor(t * 30) % (process.env.TRACE === "2" ? 60 : 300) === 0 && (process.env.TRACE !== "2" || (t > 0))) console.log(t.toFixed(0), fase, ga, g && g.dist, g && g.bearing.toFixed(2), q.z.toFixed(0), q.speed.toFixed(0), q.heading.toFixed(2));
  }
  return { v, landed, t, minSpeed, maxRoll, maxPitch, stalled, hoogsteAgl, fase };
}

let ver = 0;
for (const [i, heading] of [0.4, 2.5, -1.2, 5.0, 1.0, 3.9].entries()) {
  const strip = makeStrip({ x: 100, y: -50, heading, length: 560, width: 40 });
  const r = onhandig(1000 + i * 17, { strip });
  ver = Math.max(ver, r.t);
  ok(!r.v.plane.crashed && !r.v.wrecked, `koers ${heading}: geen crash (fase ${r.fase}, t ${r.t.toFixed(0)})`);
  ok(r.hoogsteAgl > 60, `koers ${heading}: de onhandige piloot komt op hoogte (${r.hoogsteAgl.toFixed(0)} m)`);
  ok(r.landed && r.landed.inStrip, `koers ${heading}: geland op de baan ${JSON.stringify(r.landed)} (fase ${r.fase}, t ${r.t.toFixed(0)}, ${JSON.stringify(landingGuide(r.v.plane, 0, [strip]))})`);
  ok(!r.stalled, `koers ${heading}: nooit overtrek`);
  ok(r.maxRoll <= 0.61 && r.maxPitch <= 0.35, `koers ${heading}: rol en neushoek blijven begrensd (${r.maxRoll.toFixed(2)}, ${r.maxPitch.toFixed(2)})`);
  ok(r.minSpeed > PLANE.stall * 1.05, `koers ${heading}: altijd boven overtreksnelheid (${r.minSpeed.toFixed(1)} m/s)`);
}
// met wind en een piloot die nooit optrekt
{
  const strip = makeStrip({ x: 0, y: 0, heading: 0.7, length: 560, width: 40 });
  const r = onhandig(77, { strip, trekt: false, wind: { x: 4, y: -3 } });
  ok(!r.v.plane.crashed && r.hoogsteAgl > 40, 'zonder ooit te trekken komt hij toch van de baan en klimt weg');
  ok(r.landed && r.landed.inStrip, `met wind en zonder trekken: toch een landing op de baan ${JSON.stringify(r.landed)}`);
}

// ---- stall-bescherming ---------------------------------------------------------------------------------------------------------
{
  const p = makePlane(0, 0, 200, 0); p.onGround = false; p.speed = 55;
  let min = 99, st = false;
  for (let t = 0; t < 90; t += dt) {
    stepPlane(p, { throttle: 0, pitch: 1, assist: true }, dt, flat, () => false);
    min = Math.min(min, p.speed); st = st || p.stalled;
  }
  ok(!st && !p.crashed, 'gas dicht en neus omhoog: nooit overtrek en geen crash');
  ok(min > PLANE.stall * 1.1, `de hulp geeft zelf gas bij (laagste snelheid ${min.toFixed(1)} m/s)`);
  ok(p.pitch < 0.36 && p.vz < 8, 'de neus blijft begrensd, geen tol');
  // zonder hulp is dezelfde invoer een overtrek (Pittig blijft het oude model)
  const q = makePlane(0, 0, 200, 0); q.onGround = false; q.speed = 55;
  let stq = false;
  for (let t = 0; t < 90; t += dt) { stepPlane(q, { throttle: 0, pitch: 1 }, dt, flat, () => false); stq = stq || q.stalled; }
  ok(stq, 'Pittig (zonder hulp): zelfde invoer geeft een overtrek');
}

// ---- automatische nivellering -----------------------------------------------------------------------------------------------------
{
  const p = makePlane(0, 0, 300, 0); p.onGround = false; p.speed = 48; p.throttle = 0.5;
  for (let t = 0; t < 3; t += dt) stepPlane(p, { throttle: 0.55, roll: 1, pitch: 1, assist: true }, dt, flat, () => false);
  ok(p.roll > 0.4 && p.roll <= 0.61 && p.pitch > 0.2, `volle uitslag: rol en neus blijven begrensd (${p.roll.toFixed(2)}, ${p.pitch.toFixed(2)})`);
  for (let t = 0; t < 6; t += dt) stepPlane(p, { throttle: 0.55, assist: true }, dt, flat, () => false);
  ok(Math.abs(p.roll) < 0.02 && Math.abs(p.pitch) < 0.02, `loslaten: terug naar horizontale vlucht (${p.roll.toFixed(3)}, ${p.pitch.toFixed(3)})`);
  ok(Math.abs(p.vz) < 0.5, 'en de stijgsnelheid zakt naar nul');
  // rondvliegen met een constant vol rolroer: gewoon een bocht, geen uit de hand gelopen rol
  const q = makePlane(0, 0, 300, 0); q.onGround = false; q.speed = 48; q.throttle = 0.55;
  let max = 0;
  for (let t = 0; t < 40; t += dt) { stepPlane(q, { throttle: 0.55, roll: 1, assist: true }, dt, flat, () => false); max = Math.max(max, Math.abs(q.roll)); }
  ok(max <= 0.61, 'een lange bocht houdt de rol onder de grens');
}

// ---- vergevingsgezind: een stuiter in plaats van een crash ---------------------------------------------------------------------------
{
  const strip = makeStrip({ x: 0, y: 0, heading: 0, length: 500, width: 30 });
  const p = makePlane(-600, 400, 40, 0); p.onGround = false; p.speed = 45;   // ver naast de baan, in een duik
  let bumps = 0, t = 0;
  while (t < 20) { stepPlane(p, { throttle: 0.6, pitch: -1, assist: true }, dt, flat, (x, y) => strip.contains(x, y)); if (p.bump) { bumps++; p.bump = false; } t += dt; }
  ok(!p.crashed && bumps > 0, `een duik naast de baan stuit terug de lucht in (${bumps} stuiters), geen crash`);
  // een steile duik op de baan met het gestel is een harde landing, geen crash
  const q = makePlane(-100, 0, 30, 0); q.onGround = false; q.speed = 60;
  let t2 = 0;
  while (t2 < 12 && !q.onGround) { stepPlane(q, { throttle: 0, pitch: -1, assist: true }, dt, flat, (x, y) => strip.contains(x, y)); t2 += dt; }
  ok(!q.crashed && q.onGround && ['zacht', 'hard'].includes(q.landing), `een duik op de baan is geen crash (${q.landing})`);
}

// ---- opstijgen zonder te trekken en zonder kleppen of gestel -------------------------------------------------------------------------
{
  const v = {}; attachPlane(v, 0, 0, 0, 0);
  let t = 0, los = null;
  const keys = new Set(['w']);
  while (t < 40) { flyPlaneVehicle(v, dt, (k) => keys.has(k), flat, () => true, null, true); if (los === null && !v.plane.onGround) los = t; t += dt; }
  ok(los !== null && los < 25, `gas vol en niets doen: hij komt na ${los && los.toFixed(1)} s van de baan`);
  ok(v.plane.z > 25 && !v.plane.crashed, 'en klimt zacht weg');
  ok(v.plane.gear === true && v.plane.flaps === 0, 'kleppen en gestel hoeven nergens voor');
  // K en G doen er niets toe
  const w = {}; attachPlane(w, 0, 0, 0, 0);
  const k2 = new Set(['w', 'k', 'g']);
  for (let t3 = 0; t3 < 5; t3 += dt) flyPlaneVehicle(w, dt, (k) => k2.has(k), flat, () => true, null, true);
  ok(w.plane.flaps === 0 && w.plane.gear === true, 'K en G veranderen niets in de ontspannen modus');
}

// ---- het gestel gaat vanzelf in en uit (planegear.js autoGear), alleen als weergavevlag v.gear ---------------------------------------
{
  const v = {}; attachPlane(v, 0, 0, 0, 0);
  const keys = new Set(['w']);
  let ingetrokken = null, flip = 0, prev = v.gear, hoogteBijIn = null;
  for (let t = 0; t < 40; t += dt) {
    flyPlaneVehicle(v, dt, (k) => keys.has(k), flat, () => true, null, true);
    if (v.gear !== prev) { flip++; prev = v.gear; if (!v.gear && ingetrokken === null) { ingetrokken = t; hoogteBijIn = v.plane.z; } }
  }
  ok(v.gear === false && flip === 1, `na het opstijgen trekt het gestel vanzelf in (een keer, ${flip} wissel)`);
  ok(hoogteBijIn > 9 && hoogteBijIn < 40, `en niet voor ~10 m hoogte (${hoogteBijIn && hoogteBijIn.toFixed(1)} m)`);
  ok(v.plane.gear === true, 'het vlieggedrag zelf (p.gear) blijft ongewijzigd');
  // het geluid en de animatie lezen dezelfde vlag: een wisseling in de lucht is een geluid-event en de mesh volgt
  const { gearEvent } = await import('../game/js/sfx/aircraftmap.js');
  const { updatePlaneGear } = await import('../game/js/planegear.js');
  ok(gearEvent(true, false, true), 'de wisseling van v.gear in de lucht speelt het gestelgeluid');
  const m = { userData: { gearUnits: [{ rotation: { x: 0, z: 0 }, userData: { kind: 'nose', side: 1, inner: { visible: true } } }] } };
  for (let i = 0; i < 70; i++) updatePlaneGear(m, v, dt);
  ok(m.userData.gearT === 1, 'de animatie loopt mee naar ingetrokken');
  // nadering: laag en langzaam, gas eraf: het gestel klapt weer uit
  v.plane.z = 20; v.plane.speed = PLANE.stall * 1.1; v.plane.onGround = false; v.plane.vz = 0;
  flyPlaneVehicle(v, dt, () => false, flat, () => true, null, true);
  ok(v.gear === true, 'bij de nadering (laag en langzaam) is het gestel weer uit');
  for (let i = 0; i < 70; i++) updatePlaneGear(m, v, dt);
  ok(m.userData.gearT === 0, 'en de animatie klapt de poten weer uit');
  // Pittig: de G-toets blijft het enige wat het gestel bedient
  const w = {}; attachPlane(w, 0, 0, 0, 0);
  for (let t = 0; t < 40; t += dt) flyPlaneVehicle(w, dt, (k) => k === 'w', flat, () => true, null, false);
  ok(w.gear === true, 'zonder hulp trekt het gestel niet vanzelf in');
}

// ---- de landingshulp ------------------------------------------------------------------------------------------------------------------
{
  const strip = makeStrip({ x: 1000, y: 0, heading: 0, length: 500, width: 30 });
  const p = makePlane(0, 0, 100, 0); p.onGround = false; p.speed = 40;
  ok(nearestStrip(p, [strip]) === strip && nearestStrip(p, []) === null, 'nearestStrip');
  p.x = -1000;
  let g = landingGuide(p, 0, [strip]);
  ok(g && g.on && g.dist > 2000 && /recht voor je/.test(g.hint), `ver weg en recht: ${g && g.hint}`);
  p.x = 0;
  p.heading = -1; g = landingGuide(p, 0, [strip]);
  ok(g.bearing > 0 && /rechts/.test(g.hint) && g.bar > 0 && g.level === 'turn', 'de baan ligt rechts: draai naar rechts');
  p.heading = 1; g = landingGuide(p, 0, [strip]);
  ok(g.bearing < 0 && /links/.test(g.hint) && g.bar < 0, 'de baan ligt links: draai naar links');
  const q = makePlane(500, 0, 150, 0); q.onGround = false; q.speed = 40;
  g = landingGuide(q, 0, [strip]);
  ok(g.level === 'high' && /omlaag/.test(g.hint) && g.glide > 0, `te hoog: ${g.hint}`);
  q.z = 5; g = landingGuide(q, 0, [strip]);
  ok(g.level === 'flare' && /Gas terug/.test(g.hint) && /omhoog/.test(g.hint), `laag en dichtbij: ${g.hint}`);
  q.z = 5; q.x = 100; g = landingGuide(q, 0, [strip]);
  ok(g.dist > 800, 'afstand klopt');
  ok(landingGuide({ ...q, onGround: true }, 0, [strip]) === null && landingGuide(q, 0, []) === null, 'op de grond of zonder baan: geen hulp');
  q.x = -5000; ok(landingGuide(q, 0, [strip]) === null, 'ver weg: geen hulp');
}

// ---- de uitleg van drie stappen -----------------------------------------------------------------------------------------------------------
{
  const p = makePlane(0, 0, 0, 0);
  const tu = makeTutorial();
  let r = stepTutorial(tu, p, dt);
  ok(/Stap 1 van 3/.test(r.text) && /\{W\}/.test(r.text) && /\{BACKSPACE\}/.test(r.text), `stap 1: gas ${r.text}`);
  p.speed = 12; r = stepTutorial(tu, p, dt);
  ok(/Stap 2 van 3/.test(r.text) && /\{SPACE\}/.test(r.text) && /108 km\/u/.test(r.text), `stap 2: optrekken ${r.text}`);
  p.onGround = false; p.z = 5; r = stepTutorial(tu, p, dt);
  ok(/Stap 3 van 3/.test(r.text) && /\{A\}/.test(r.text), 'stap 3: bocht');
  for (let i = 0; i < 12; i++) { p.heading += 0.1; r = stepTutorial(tu, p, dt); }
  ok(/Goed zo/.test(r.text) && !tu.done, 'na de bocht: een bemoediging');
  let klaar = false;
  for (let i = 0; i < 6 * 30 + 5; i++) { r = stepTutorial(tu, p, dt); klaar = klaar || r.finished; }
  ok(tu.done && klaar && r.text === '', 'na een paar seconden is de uitleg klaar (en wordt hij bewaard)');
  // overslaan met één toets, in elke stap
  const t2 = makeTutorial(); stepTutorial(t2, makePlane(0, 0, 0, 0), dt);
  r = stepTutorial(t2, makePlane(0, 0, 0, 0), dt, { skip: true });
  ok(t2.done && t2.skipped && r.finished && r.text === '', 'één toets slaat de uitleg over');
  // al in de lucht (een missie): alleen de bocht
  const t3 = makeTutorial(); const lucht = makePlane(0, 0, 100, 0); lucht.onGround = false;
  ok(/Stap 3 van 3/.test(stepTutorial(t3, lucht, dt).text), 'al in de lucht: direct de bocht');
}

// ---- de cockpitdata ---------------------------------------------------------------------------------------------------------------------
{
  const b = speedBand();
  ok(b.rood < b.oranje && b.oranje < b.hoog && b.hoog < b.max, `de veilige band loopt op ${JSON.stringify(b)}`);
  ok(speedZone(60) === 'rood' && speedZone(100) === 'oranje' && speedZone(150) === 'groen' && speedZone(240) === 'oranje', 'zones: rood, oranje, groen, oranje');
  const v = {}; attachPlane(v, 0, 0, 0, 0);
  let d = cockpitData(v);
  ok(d.onGround && /Gas met \{W\}/.test(d.hint) && d.speedKmh === 0 && d.altM === 0, `op de grond: de startwenk ${d.hint}`);
  v.plane.onGround = false; v.plane.z = 120; v.plane.speed = 40; v.groundZ = 20;
  d = cockpitData(v, { guide: { hint: 'Mooi', dist: 700, bar: 0, glide: 0, on: true } });
  ok(d.altM === 100 && d.speedKmh === 144 && d.zone === 'groen' && d.hint === 'Mooi', 'in de lucht: hoogte boven de grond, zone groen, de hint van de landingshulp');
  v.plane.speed = 24; d = cockpitData(v);
  ok(d.zone === 'rood' && /langzaam/.test(d.hint), 'te langzaam: rood en een hint');
  d = cockpitData(v, { bump: true });
  ok(/stuiteren/.test(d.hint), 'na een stuiter: een geruststellende hint');
  d = cockpitData(v, { uitleg: 'Stap 1 van 3' }); ok(d.hint === 'Stap 1 van 3' || /langzaam/.test(d.hint) === false, 'de uitleg gaat voor');
  ok(cockpitData({}) === null, 'zonder vliegtuig: geen data');
  // geen overbodige instrumenten: de data heeft geen kompas, stijgsnelheid, kleppen of gestel
  const sleutels = Object.keys(cockpitData(v));
  ok(!['graden', 'vz', 'flaps', 'gear', 'letters'].some((k) => sleutels.includes(k)), 'geen kompas, stijgsnelheid, kleppen of gestel in de ontspannen cockpit');
}

// ---- de eigen vlieginstelling los van de moeilijkheid (golf 4 g4) ---------------------------------------------------------------
ok(flightModeFor('uitdagend', 'volg') === 'pittig' && flightModeFor('standaard', 'volg') === 'ontspannen', 'volg: de moeilijkheid beslist');
ok(flightModeFor('uitdagend', 'ontspannen') === 'ontspannen' && flightModeFor('standaard', 'pittig') === 'pittig', 'een eigen keuze wint van de moeilijkheid');
ok(cleanFlightSetting('rommel') === 'volg' && cleanFlightSetting(undefined) === 'volg' && FLIGHT_SETTING.every((x) => cleanFlightSetting(x) === x), 'een kapotte waarde wordt volg');
ok(assistFor({}, 'standaard', 'pittig') === false && assistFor({}, 'uitdagend', 'ontspannen') === true && assistFor(null, 'standaard', 'volg') === false, 'assistFor voor de vrije kist');
ok(assistFor({ schoolKist: true, schoolLes: 'vt-recht' }, 'standaard', 'volg') === false, 'de schoolkist blijft pittig zolang de speler niets kiest');
ok(assistFor({ schoolKist: true, schoolLes: 'vt-recht' }, 'uitdagend', 'ontspannen') === true && EERSTE_LESSEN.length === 5, 'de eerste vijf lessen volgen Ontspannen');
ok(assistFor({ schoolKist: true, schoolLes: 'vt-landen' }, 'standaard', 'ontspannen') === false && assistFor({ schoolKist: true, schoolLes: 'hk-plek' }, 'standaard', 'ontspannen') === false, 'latere lessen en de heli-lessen blijven op het gevorderde model');
{ const src = readFileSync(new URL('../game/js/settings.js', import.meta.url), 'utf8');
  ok(/vliegstand: 'volg'/.test(src) && /out\.vliegstand/.test(src), 'settings.js kent vliegstand met een standaardwaarde en een controle'); }

console.log(`planeassist_test: ${n} controles ok (traagste vlucht ${Math.round(ver)} s)`);
